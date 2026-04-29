import { useState, useEffect, useCallback } from 'react';
import { Quiz, QuizAttempt, User, Role } from '../types';
import { supabase } from '../lib/supabase';

export function useStore() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [activeTest, setActiveTest] = useState<Quiz | null>(null);

  const fetchProfile = async (id: string, email: string) => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, role')
        .eq('id', id)
        .single();

      if (error) throw error;

      setCurrentUser({
        id,
        name: data.full_name || email.split('@')[0],
        role: data.role as Role
      });
    } catch (err) {
      console.error('Error fetching profile:', err);
      // Fallback if profile not created yet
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
    const storedActiveTest = localStorage.getItem('autoexam_active_test');

    if (storedQuizzes) setQuizzes(JSON.parse(storedQuizzes));
    if (storedAttempts) setAttempts(JSON.parse(storedAttempts));
    if (storedActiveTest) setActiveTest(JSON.parse(storedActiveTest));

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

  const updateActiveTest = useCallback((quiz: Quiz | null) => {
    setActiveTest(quiz);
    if (quiz) {
      localStorage.setItem('autoexam_active_test', JSON.stringify(quiz));
    } else {
      localStorage.removeItem('autoexam_active_test');
    }
  }, []);

  const saveAttempt = useCallback((attempt: QuizAttempt) => {
    setAttempts((prev) => {
      const updated = [attempt, ...prev];
      localStorage.setItem('autoexam_attempts', JSON.stringify(updated));
      return updated;
    });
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
    setActiveTest: updateActiveTest
  };
}
