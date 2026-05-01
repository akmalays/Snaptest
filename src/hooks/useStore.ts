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
      }
      setLoading(false);
    });

    // 3. Load Local Data (non-auth sensitive)
    const storedQuizzes = localStorage.getItem('autoexam_quizzes');
    const storedAttempts = localStorage.getItem('autoexam_attempts');

    if (storedQuizzes) setQuizzes(JSON.parse(storedQuizzes));
    if (storedAttempts) setAttempts(JSON.parse(storedAttempts));

    return () => subscription.unsubscribe();
  }, []);

  const login = useCallback(async (user: User) => {
    // This is now handled by the auth listener, but we keep the type for compatibility if needed
    setCurrentUser(user);
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
  }, []);

  const saveQuiz = useCallback((quiz: Quiz) => {
    setQuizzes((prev) => {
      const updated = [quiz, ...prev];
      localStorage.setItem('autoexam_quizzes', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const updateActiveTest = useCallback(async (quiz: Quiz | null) => {
    try {
      // 1. Set all to inactive
      await supabase.from('quizzes').update({ is_active: false }).neq('id', '00000000-0000-0000-0000-000000000000');
      
      if (quiz) {
        // 2. Set target to active
        await supabase.from('quizzes').update({ is_active: true }).eq('id', quiz.id);
      }
      
      setActiveTest(quiz);

      // Broadcast the change to everyone immediately
      supabase.channel('active-test-channel').send({
        type: 'broadcast',
        event: 'TEST_CHANGED',
        payload: { quizId: quiz?.id || null }
      });

      toast({ type: 'success', title: quiz ? 'Test Activated' : 'Test Deactivated', description: quiz ? 'Students can now begin the assessment.' : 'Assessment is no longer public.' });
    } catch (err: any) {
      console.error('Error activating test:', err.message);
    }
  }, [toast]);

  // Real-time listener for active test
  useEffect(() => {
    const fetchAndSetSelected = async () => {
      const { data, error } = await supabase
        .from('quizzes')
        .select('*, questions(*)')
        .eq('is_active', true)
        .maybeSingle();
      
      if (data) {
        setActiveTest({
          ...data,
          durationSeconds: data.duration_seconds || 1200,
          rules: data.rules || '',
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

    // 1. Listen for Database Changes (Fallback)
    const dbChannel = supabase
      .channel('public:quizzes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quizzes' }, () => {
        fetchAndSetSelected();
      })
      .subscribe();

    // 2. Listen for Real-time Broadcasts (Instant)
    const broadcastChannel = supabase
      .channel('active-test-channel')
      .on('broadcast', { event: 'TEST_CHANGED' }, () => {
        console.log("Real-time: Test status changed via broadcast");
        fetchAndSetSelected();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(dbChannel);
      supabase.removeChannel(broadcastChannel);
    };
  }, []);

  const saveAttempt = useCallback((attempt: QuizAttempt) => {
    setAttempts((prev) => {
      const updated = [attempt, ...prev];
      localStorage.setItem('autoexam_attempts', JSON.stringify(updated));
      return updated;
    });
  }, []);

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
