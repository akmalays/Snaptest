import { useState, useEffect, useCallback } from 'react';
import { Quiz, QuizAttempt, User, Role } from '../types';
import { supabase } from '../lib/supabase';
import { useToast } from './useToast';

export function useStore() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [activeTest, setActiveTest] = useState<Quiz | null>(null);

  // --- FIX 2: Fetch quizzes from Supabase (school-isolated via RLS), not localStorage ---
  const fetchSchoolQuizzes = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('quizzes')
        .select('*, questions(*)')
        .order('created_at', { ascending: false });

      if (data) {
        setQuizzes(data.map((q: any) => ({
          ...q,
          durationSeconds: q.duration_seconds || 1200,
          rules: q.rules || '',
          proctorMode: !!q.proctor_mode,
          questions: (q.questions || []).map((question: any) => ({
            id: question.id,
            type: question.type || 'multiple-choice',
            text: question.text,
            options: question.options,
            correctAnswerIndex: question.correct_answer_index,
            correctAnswerText: question.correct_answer_text,
            imageUrl: question.image_url,
            optionImages: question.option_images,
          })),
        })));
      }
    } catch (err) {
      console.error('Error fetching school quizzes:', err);
    }
  }, []);

  const fetchProfile = async (id: string, email: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(`
          full_name, 
          role,
          school_id,
          schools (name)
        `)
        .eq('id', id)
        .single();

      if (error) throw error;

      setCurrentUser({
        id,
        name: data.full_name || email.split('@')[0],
        email,
        role: data.role as Role,
        schoolId: data.school_id,
        schoolName: Array.isArray(data.schools) ? data.schools[0]?.name : (data.schools as any)?.name
      });

      // Fetch quizzes after profile is loaded (school_id now known for RLS)
      await fetchSchoolQuizzes();
    } catch (err) {
      console.error('Error fetching profile:', err);
      setCurrentUser({ id, name: email.split('@')[0], role: 'student' });
    }
  };

  useEffect(() => {
    // 1. Initial Session Check
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email!);
      }
      setLoading(false);
    });

    // 2. Auth State Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email!);
      } else {
        setCurrentUser(null);
        setQuizzes([]); // Clear quizzes on logout
        setActiveTest(null);
      }
      setLoading(false);
    });

    // 3. Load attempts from localStorage (personal data, also isolated by RLS in Supabase)
    const storedAttempts = localStorage.getItem('autoexam_attempts');
    if (storedAttempts) setAttempts(JSON.parse(storedAttempts));

    return () => subscription.unsubscribe();
  }, []);

  const login = useCallback(async (user: User) => {
    setCurrentUser(user);
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
    setQuizzes([]);
    setActiveTest(null);
  }, []);

  // saveQuiz refreshes from Supabase to stay school-isolated and in sync
  const saveQuiz = useCallback(async (_quiz: Quiz) => {
    await fetchSchoolQuizzes();
  }, [fetchSchoolQuizzes]);

  // --- FIX 1: updateActiveTest scoped to current user's school_id only ---
  const updateActiveTest = useCallback(async (quiz: Quiz | null) => {
    if (!currentUser?.schoolId) {
      console.error('Cannot activate test: school_id not available.');
      return;
    }

    try {
      // 1. Deactivate ONLY this school's quizzes — not all schools
      await supabase
        .from('quizzes')
        .update({ is_active: false })
        .eq('school_id', currentUser.schoolId);

      if (quiz) {
        // 2. Activate the target quiz (with school_id guard)
        await supabase
          .from('quizzes')
          .update({ is_active: true })
          .eq('id', quiz.id)
          .eq('school_id', currentUser.schoolId);
      }

      setActiveTest(quiz);

      // --- FIX 3: Broadcast only to THIS school's channel ---
      supabase.channel(`active-test-${currentUser.schoolId}`).send({
        type: 'broadcast',
        event: 'TEST_CHANGED',
        payload: { quizId: quiz?.id || null }
      });

      toast({
        type: 'success',
        title: quiz ? 'Test Activated' : 'Test Deactivated',
        description: quiz ? 'Students can now begin the assessment.' : 'Assessment is no longer public.'
      });

      // ── Notify all students in this school ──
      const { data: students } = await supabase
        .from('profiles')
        .select('id')
        .eq('school_id', currentUser.schoolId)
        .eq('role', 'student');

      if (students && students.length > 0) {
        const notifPayload = students.map((s: any) => ({
          user_id: s.id,
          school_id: currentUser.schoolId,
          type: quiz ? 'test_active' : 'test_inactive',
          title: quiz ? 'New Assessment Available' : 'Assessment Closed',
          message: quiz
            ? `"${quiz.title}" is now live. Good luck!`
            : 'The active assessment has been closed by your administrator.',
        }));
        await supabase.from('notifications').insert(notifPayload);
      }
    } catch (err: any) {
      console.error('Error activating test:', err.message);
    }
  }, [currentUser, toast]);

  // --- FIX 3: Real-time channels namespaced per school_id ---
  useEffect(() => {
    if (!currentUser?.schoolId) return;

    const schoolId = currentUser.schoolId;

    const fetchAndSetSelected = async () => {
      const { data } = await supabase
        .from('quizzes')
        .select('*, questions(*)')
        .eq('is_active', true)
        .eq('school_id', schoolId) // defense-in-depth on top of RLS
        .maybeSingle();

      if (data) {
        setActiveTest({
          ...data,
          durationSeconds: data.duration_seconds || 1200,
          rules: data.rules || '',
          proctorMode: !!data.proctor_mode,
          questions: data.questions.map((q: any) => ({
            id: q.id,
            type: q.type || 'multiple-choice',
            text: q.text,
            options: q.options,
            correctAnswerIndex: q.correct_answer_index,
            correctAnswerText: q.correct_answer_text,
            imageUrl: q.image_url,
            optionImages: q.option_images
          }))
        });
      } else {
        setActiveTest(null);
      }
    };

    fetchAndSetSelected();

    // DB changes: channel name + postgres filter both scoped to school
    const dbChannel = supabase
      .channel(`school-quizzes-${schoolId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quizzes', filter: `school_id=eq.${schoolId}` },
        () => {
          fetchAndSetSelected();
          fetchSchoolQuizzes();
        }
      )
      .subscribe();

    // Broadcasts: school-specific channel — other schools never receive this
    const broadcastChannel = supabase
      .channel(`active-test-${schoolId}`)
      .on('broadcast', { event: 'TEST_CHANGED' }, () => {
        fetchAndSetSelected();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(dbChannel);
      supabase.removeChannel(broadcastChannel);
    };
  }, [currentUser?.schoolId, fetchSchoolQuizzes]);

  const saveAttempt = useCallback(async (attempt: QuizAttempt) => {
    try {
      // Calculate percentage score for the database
      const percentage = Math.round((attempt.score / attempt.totalQuestions) * 100);

      const { error } = await supabase
        .from('attempts')
        .insert({
          student_id: attempt.userId,
          quiz_id: attempt.quizId,
          score: percentage,
          total_questions: attempt.totalQuestions,
          correct_answers: attempt.score,
          answers: attempt.answers,
          school_id: currentUser?.schoolId,
          status: 'pending'
        });

      if (error) throw error;

      setAttempts((prev) => [attempt, ...prev]);

      // ── Notify admin(s) of new submission ──
      const { data: admins } = await supabase
        .from('profiles')
        .select('id')
        .eq('school_id', currentUser?.schoolId)
        .eq('role', 'admin');

      if (admins && admins.length > 0) {
        const adminNotifs = admins.map((a: any) => ({
          user_id: a.id,
          school_id: currentUser?.schoolId,
          type: 'new_submission',
          title: 'New Submission',
          message: `A student has submitted their responses. Check the Scores page to review.`,
        }));
        await supabase.from('notifications').insert(adminNotifs);
      }
    } catch (err) {
      console.error('Error saving attempt to Supabase:', err);
    }
  }, [currentUser?.schoolId]);

  const refreshProfile = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) {
      await fetchProfile(session.user.id, session.user.email!);
    }
  }, []);

  return {
    currentUser,
    login,
    logout,
    quizzes,
    saveQuiz,
    attempts,
    saveAttempt,
    activeTest,
    setActiveTest: updateActiveTest,
    refreshProfile
  };
}
