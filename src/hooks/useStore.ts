import { useState, useEffect, useCallback } from 'react';
import { Quiz, QuizAttempt, User } from '../types';

export function useStore() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);

  useEffect(() => {
    const storedUser = localStorage.getItem('autoexam_user');
    const storedQuizzes = localStorage.getItem('autoexam_quizzes');
    const storedAttempts = localStorage.getItem('autoexam_attempts');

    if (storedUser) setCurrentUser(JSON.parse(storedUser));
    if (storedQuizzes) setQuizzes(JSON.parse(storedQuizzes));
    if (storedAttempts) setAttempts(JSON.parse(storedAttempts));
  }, []);

  const login = useCallback((user: User) => {
    setCurrentUser(user);
    localStorage.setItem('autoexam_user', JSON.stringify(user));
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
    localStorage.removeItem('autoexam_user');
  }, []);

  const saveQuiz = useCallback((quiz: Quiz) => {
    setQuizzes((prev) => {
      const updated = [quiz, ...prev];
      localStorage.setItem('autoexam_quizzes', JSON.stringify(updated));
      return updated;
    });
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
    saveAttempt
  };
}
