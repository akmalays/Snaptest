export type Role = 'admin' | 'student';

export interface User {
  id: string;
  name: string;
  email?: string;
  role: Role;
  schoolId?: string;
  schoolName?: string;
}

export interface Question {
  id: string;
  type: 'multiple-choice' | 'essay';
  text: string;
  options?: string[]; // Optional for essay
  correctAnswerIndex?: number; // Optional for essay
  correctAnswerText?: string; // For essay answer key
  imageUrl?: string;
  optionImages?: string[];
}

export interface Quiz {
  id: string;
  title: string;
  questions: Question[];
  durationSeconds: number;
  rules?: string;
  proctorMode?: boolean;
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
