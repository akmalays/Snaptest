export type Role = 'admin' | 'student';

export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface Question {
  id: string;
  text: string;
  options: string[];
  correctAnswerIndex: number;
}

export interface Quiz {
  id: string;
  title: string;
  questions: Question[];
  durationSeconds: number;
  rules?: string;
  createdAt: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  userId: string;
  userName: string;
  answers: Record<string, number>;
  score: number;
  totalQuestions: number;
  completedAt: number;
}
