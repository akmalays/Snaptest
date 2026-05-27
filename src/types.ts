export type Role = 'admin' | 'student';

/**
 * Multi-segment org model. type discriminates how the workspace behaves:
 *  - school     → classroom workspace, students join via code
 *  - public     → open catalog like CPNS that anyone can browse/join
 *  - corporate  → assessments inside a company (future)
 */
export type OrganizationType = 'school' | 'public' | 'corporate';

export interface User {
  id: string;
  name: string;
  email?: string;
  role: Role;

  organizationId?: string;
  organizationName?: string;
  organizationType?: OrganizationType;
  organizationCode?: string;

  /** Active membership id — used by the workspace switcher. */
  activeMembershipId?: string;
}

/** A user's link to one organization. One user can have many memberships. */
export interface Membership {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationType: OrganizationType;
  organizationCode: string;
  role: Role;
  isDefault: boolean;
  joinedAt: number;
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

/** A track / category inside an org. Used by Career Prep for CPNS/BUMN/BPS/etc. */
export interface Track {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  color?: string;
  sortOrder: number;
  isEnabled: boolean;
}

export interface Quiz {
  id: string;
  title: string;
  questions: Question[];
  durationSeconds: number;
  rules?: string;
  proctorMode?: boolean;
  /** Optional track tag (Career Prep uses this for CPNS/BUMN/etc). */
  trackId?: string;
  /** Catalog mode: when true, the quiz is permanently available in the catalog. */
  isPublished?: boolean;
  /** Live mode (school): when true, the quiz is the currently activated assessment. */
  isActive?: boolean;
  /** When true, each attempt sees a shuffled subset of size `randomPoolSize`. */
  randomizeQuestions?: boolean;
  /** How many questions a student sees per attempt when randomization is on. */
  randomPoolSize?: number;
  /** Optional filter for pool-from-bank mode. See quiz_randomization.sql. */
  randomPoolFilter?: {
    trackId?: string;
    topic?: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    tags?: string[];
  };
  createdAt: number;
}

/** A public organization shown in the explore/catalog landing page. */
export interface PublicOrganization {
  id: string;
  name: string;
  code: string;
  description?: string;
  type: OrganizationType;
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


/** Multi-section assessment for Career Prep (CPNS-style). */
export interface TestBundle {
  id: string;
  organizationId: string;
  trackId?: string;
  title: string;
  description?: string;
  rules?: string;
  proctorMode: boolean;
  isPublished: boolean;
  allowRetake: boolean;
  createdAt: number;
  sections: BundleSection[];
}

export interface BundleSection {
  id: string;
  bundleId: string;
  quizId: string;
  position: number;
  label?: string;
  durationSeconds?: number;
  weight?: number;
  passingGrade?: number;
  // Quiz info (denormalized at fetch time for the UI)
  quizTitle?: string;
  quizQuestionCount?: number;
}

export interface BundleAttempt {
  id: string;
  bundleId: string;
  studentId: string;
  organizationId: string;
  startedAt: number;
  completedAt?: number;
  totalScore?: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  proctorViolations?: number;
  proctorTerminated?: boolean;
}

export interface BundleSectionAttempt {
  id: string;
  bundleAttemptId: string;
  sectionId: string;
  attemptId?: string;
  answers: Record<string, number | string>;
  sectionScore?: number;
  correctAnswers?: number;
  totalQuestions?: number;
  startedAt: number;
  completedAt?: number;
  timeSpentSeconds?: number;
}


// ─── Question Bank ────────────────────────────────────────────────
// Reusable per-workspace question library. See question_bank.sql.

export type BankItemStatus = 'draft' | 'published' | 'archived';
export type BankItemVisibility = 'private' | 'org';
export type BankItemDifficulty = 'easy' | 'medium' | 'hard';

export interface BankQuestion {
  id: string;
  organizationId: string;
  trackId?: string;
  visibility: BankItemVisibility;
  status: BankItemStatus;

  // Question content
  type: 'multiple-choice' | 'essay';
  text: string;
  options?: string[];
  correctAnswerIndex?: number;
  correctAnswerText?: string;
  imageUrl?: string;
  optionImages?: string[];
  explanation?: string;

  // Discovery metadata
  topic?: string;
  difficulty?: BankItemDifficulty;
  tags: string[];
  source?: string;

  createdBy?: string;
  createdAt: number;
  updatedAt: number;
}
