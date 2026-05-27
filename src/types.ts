export type Role = 'admin' | 'student';

/**
 * Multi-segment org model. type discriminates how the workspace behaves:
 *  - school     → classroom workspace, students join via code
 *  - public     → open catalog like CPNS that anyone can browse/join
 *  - corporate  → assessments inside a company (future)
 */
export type OrganizationType = 'school' | 'public' | 'corporate';

/**
 * Curriculum bucket inside a quiz. Lets one app host multiple banks of
 * questions without mixing them up.
 *  - school → classroom curriculum
 *  - cpns   → CPNS / public-service prep
 *  - umum   → generic tryout / open category
 */
export type Segment = 'school' | 'cpns' | 'umum';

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

export interface Quiz {
  id: string;
  title: string;
  questions: Question[];
  durationSeconds: number;
  rules?: string;
  proctorMode?: boolean;
  segment?: Segment;
  /** Catalog mode: when true, the quiz is permanently available in the catalog. */
  isPublished?: boolean;
  /** Live mode (school): when true, the quiz is the currently activated assessment. */
  isActive?: boolean;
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
