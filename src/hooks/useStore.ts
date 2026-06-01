import { useState, useEffect, useCallback } from 'react';
import {
  Quiz,
  QuizAttempt,
  User,
  Role,
  OrganizationType,
  Membership,
} from '../types';
import { supabase } from '../lib/supabase';
import { useToast } from './useToast';
import {
  mergeQuizQuestions,
  QUIZ_WITH_QUESTIONS_SELECT,
} from '../lib/quizQuestions';

/**
 * Central app state.
 *
 * Multi-membership model:
 *   A user has many `memberships`, each linking them to one organization with
 *   a role. Exactly one membership is `is_default = true` — that's the active
 *   workspace. Switching workspaces simply flips which membership is default;
 *   RLS policies on the server pick that up automatically through
 *   get_my_organization_id().
 *
 *   The currentUser shape mirrors this: `currentUser` reflects the active
 *   membership, while `memberships` holds the full list for the workspace
 *   switcher UI.
 */
export function useStore() {
  const { toast } = useToast();
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [activeTest, setActiveTest] = useState<Quiz | null>(null);

  // ─── Quiz fetching (org-isolated via RLS) ───────────────────────────────────
  const fetchOrganizationQuizzes = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('quizzes')
        .select(QUIZ_WITH_QUESTIONS_SELECT)
        .order('created_at', { ascending: false });

      if (data) {
        setQuizzes(
          data.map((q: any) => ({
            ...q,
            durationSeconds: q.duration_seconds || 1200,
            rules: q.rules || '',
            proctorMode: !!q.proctor_mode,
            trackId: q.track_id ?? undefined,
            isPublished: !!q.is_published,
            isActive: !!q.is_active,
            randomizeQuestions: !!q.randomize_questions,
            randomPoolSize: q.random_pool_size ?? undefined,
            randomPoolFilter: q.random_pool_filter ?? undefined,
            questions: mergeQuizQuestions(q),
          })),
        );
      }
    } catch (err) {
      console.error('Error fetching org quizzes:', err);
    }
  }, []);

  /**
   * Build the User from the active (is_default) membership and refresh the
   * workspace list. Called after sign in and after a workspace switch.
   */
  const fetchProfileAndMemberships = async (userId: string, email: string) => {
    try {
      // 1. Personal info from profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', userId)
        .maybeSingle();

      // 2. All memberships for this user with their orgs
      const { data: rows, error: mErr } = await supabase
        .from('memberships')
        .select(
          `id, role, is_default, joined_at,
           organization:organizations(id, name, type, code)`,
        )
        .eq('user_id', userId)
        .order('joined_at', { ascending: true });

      if (mErr) throw mErr;

      const list: Membership[] = (rows || []).map((r: any) => {
        const org = Array.isArray(r.organization) ? r.organization[0] : r.organization;
        return {
          id: r.id,
          organizationId: org?.id ?? '',
          organizationName: org?.name ?? '',
          organizationType: (org?.type as OrganizationType) ?? 'school',
          organizationCode: org?.code ?? '',
          role: (r.role as Role) ?? 'student',
          isDefault: !!r.is_default,
          joinedAt: new Date(r.joined_at).getTime(),
        };
      });

      setMemberships(list);

      const active =
        list.find((m) => m.isDefault) ??
        list[0] ??
        null;

      // Self-heal: if we resolved an active membership but none is flagged default in DB,
      // update the database to set this active one as default so client and server RLS are in sync.
      if (active && !list.some((m) => m.isDefault)) {
        supabase
          .from('memberships')
          .update({ is_default: true })
          .eq('id', active.id)
          .then(({ error }) => {
            if (error) console.error('Failed to self-heal default membership:', error);
            else console.log('Self-healed default membership in database.');
          });
      }

      if (active) {
        setCurrentUser({
          id: userId,
          name: profile?.full_name || email.split('@')[0],
          email,
          role: active.role,
          organizationId: active.organizationId,
          organizationName: active.organizationName,
          organizationType: active.organizationType,
          organizationCode: active.organizationCode,
          activeMembershipId: active.id,
        });
        await fetchOrganizationQuizzes();
      } else {
        // User authenticated but no membership yet — show a minimal user shell.
        setCurrentUser({
          id: userId,
          name: profile?.full_name || email.split('@')[0],
          email,
          role: 'student',
        });
        setQuizzes([]);
      }
    } catch (err) {
      console.error('Error fetching profile/memberships:', err);
      setCurrentUser({ id: userId, name: email.split('@')[0], role: 'student' });
    }
  };

  useEffect(() => {
    // 1. Initial Session Check
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfileAndMemberships(session.user.id, session.user.email!);
      }
      setLoading(false);
    });

    // 2. Auth State Listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfileAndMemberships(session.user.id, session.user.email!);
      } else {
        setCurrentUser(null);
        setMemberships([]);
        setQuizzes([]);
        setActiveTest(null);
      }
      setLoading(false);
    });

    // 3. Load attempts cache from localStorage (for fast first paint)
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
    setMemberships([]);
    setQuizzes([]);
    setActiveTest(null);
  }, []);

  /**
   * Switch the active workspace. Implementation: flip is_default on the
   * chosen membership; the trigger we installed clears is_default on the
   * others. Then re-fetch profile+memberships to pick up the new context.
   */
  const switchMembership = useCallback(
    async (membershipId: string) => {
      if (!currentUser) return;
      const target = memberships.find((m) => m.id === membershipId);
      if (!target) return;

      try {
        const { error } = await supabase
          .from('memberships')
          .update({ is_default: true })
          .eq('id', membershipId)
          .eq('user_id', currentUser.id);
        if (error) throw error;

        // Reset transient session state before reload so we don't show stale data.
        setActiveTest(null);
        setQuizzes([]);

        await fetchProfileAndMemberships(currentUser.id, currentUser.email!);

        toast({
          type: 'success',
          title: 'Workspace switched',
          description: target.organizationName,
        });
      } catch (err: any) {
        toast({
          type: 'error',
          title: 'Switch failed',
          description: err.message,
        });
      }
    },
    [currentUser, memberships, toast],
  );

  /**
   * Join an existing organization by code. Creates a membership with the
   * role default to 'student' (catalog members) — admins are provisioned
   * through the signup flow.
   */
  const joinOrganization = useCallback(
    async (code: string, role: Role = 'student') => {
      if (!currentUser) return false;

      const trimmed = code.trim();
      if (!trimmed) return false;

      try {
        const { data: org, error: orgErr } = await supabase
          .from('organizations')
          .select('id, name')
          .or(`code.eq.${trimmed},id.eq.${trimmed}`)
          .maybeSingle();

        if (orgErr || !org) {
          toast({
            type: 'error',
            title: 'Workspace not found',
            description: 'Check the code and try again.',
          });
          return false;
        }

        const { error: insErr } = await supabase
          .from('memberships')
          .upsert(
            {
              user_id: currentUser.id,
              organization_id: org.id,
              role,
              is_default: false,
            },
            { onConflict: 'user_id,organization_id' },
          );

        if (insErr) throw insErr;

        toast({
          type: 'success',
          title: 'Joined workspace',
          description: org.name,
        });

        await fetchProfileAndMemberships(currentUser.id, currentUser.email!);
        return true;
      } catch (err: any) {
        toast({
          type: 'error',
          title: 'Join failed',
          description: err.message,
        });
        return false;
      }
    },
    [currentUser, toast],
  );

  // saveQuiz refreshes from Supabase to keep sync with RLS-filtered list
  const saveQuiz = useCallback(
    async (_quiz: Quiz) => {
      await fetchOrganizationQuizzes();
    },
    [fetchOrganizationQuizzes],
  );

  // ─── Activate / deactivate a test (school live mode, scoped to active org) ──
  const updateActiveTest = useCallback(
    async (quiz: Quiz | null) => {
      if (!currentUser?.organizationId) {
        console.error('Cannot activate test: organization_id not available.');
        return;
      }
      const orgId = currentUser.organizationId;

      try {
        await supabase
          .from('quizzes')
          .update({ is_active: false })
          .eq('organization_id', orgId);

        if (quiz) {
          await supabase
            .from('quizzes')
            .update({ is_active: true })
            .eq('id', quiz.id)
            .eq('organization_id', orgId);
        }

        setActiveTest(quiz);

        supabase.channel(`active-test-${orgId}`).send({
          type: 'broadcast',
          event: 'TEST_CHANGED',
          payload: { quizId: quiz?.id || null },
        });

        toast({
          type: 'success',
          title: quiz ? 'Test Activated' : 'Test Deactivated',
          description: quiz
            ? 'Students can now begin the assessment.'
            : 'Assessment is no longer public.',
        });

        // Notify all student-members in this org
        const { data: studentMembers } = await supabase
          .from('memberships')
          .select('user_id')
          .eq('organization_id', orgId)
          .eq('role', 'student');

        if (studentMembers && studentMembers.length > 0) {
          const notifPayload = studentMembers.map((m: any) => ({
            user_id: m.user_id,
            organization_id: orgId,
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
    },
    [currentUser, toast],
  );

  // ─── Real-time: active-test sync per org ───────────────────────────────────
  useEffect(() => {
    if (!currentUser?.organizationId) return;

    const orgId = currentUser.organizationId;

    const fetchAndSetSelected = async () => {
      const { data } = await supabase
        .from('quizzes')
        .select(QUIZ_WITH_QUESTIONS_SELECT)
        .eq('is_active', true)
        .eq('organization_id', orgId)
        .maybeSingle();

      if (data) {
        setActiveTest({
          ...data,
          durationSeconds: data.duration_seconds || 1200,
          rules: data.rules || '',
          proctorMode: !!data.proctor_mode,
          trackId: data.track_id ?? undefined,
          isPublished: !!data.is_published,
          isActive: !!data.is_active,
          randomizeQuestions: !!data.randomize_questions,
          randomPoolSize: data.random_pool_size ?? undefined,
          randomPoolFilter: data.random_pool_filter ?? undefined,
          questions: mergeQuizQuestions(data),
        });
      } else {
        setActiveTest(null);
      }
    };

    fetchAndSetSelected();

    const dbChannel = supabase
      .channel(`org-quizzes-${orgId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'quizzes',
          filter: `organization_id=eq.${orgId}`,
        },
        () => {
          fetchAndSetSelected();
          fetchOrganizationQuizzes();
        },
      )
      .subscribe();

    const broadcastChannel = supabase
      .channel(`active-test-${orgId}`)
      .on('broadcast', { event: 'TEST_CHANGED' }, () => {
        fetchAndSetSelected();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(dbChannel);
      supabase.removeChannel(broadcastChannel);
    };
  }, [currentUser?.organizationId, fetchOrganizationQuizzes]);

  // ─── Persist attempt + notify admins ───────────────────────────────────────
  const saveAttempt = useCallback(
    async (attempt: QuizAttempt) => {
      try {
        const percentage = Math.round((attempt.score / attempt.totalQuestions) * 100);

        const { error } = await supabase.from('attempts').insert({
          student_id: attempt.userId,
          quiz_id: attempt.quizId,
          score: percentage,
          total_questions: attempt.totalQuestions,
          correct_answers: attempt.score,
          answers: attempt.answers,
          organization_id: currentUser?.organizationId,
          status: 'pending',
        });

        if (error) throw error;

        setAttempts((prev) => [attempt, ...prev]);

        // Notify admins in this org via memberships
        const { data: admins } = await supabase
          .from('memberships')
          .select('user_id')
          .eq('organization_id', currentUser?.organizationId)
          .eq('role', 'admin');

        if (admins && admins.length > 0) {
          const adminNotifs = admins.map((a: any) => ({
            user_id: a.user_id,
            organization_id: currentUser?.organizationId,
            type: 'new_submission',
            title: 'New Submission',
            message:
              'A student has submitted their responses. Check the Scores page to review.',
          }));
          await supabase.from('notifications').insert(adminNotifs);
        }
      } catch (err) {
        console.error('Error saving attempt to Supabase:', err);
      }
    },
    [currentUser?.organizationId],
  );

  const refreshProfile = useCallback(async () => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session?.user) {
      await fetchProfileAndMemberships(session.user.id, session.user.email!);
    }
  }, []);

  /**
   * Set a specific catalog quiz as the "current" test.
   * Catalog mode: there's no admin "activate" — the user picks a quiz from the
   * catalog and runs it on demand. We reuse the activeTest slot so StudentTest
   * can render it without changes.
   */
  const startCatalogQuiz = useCallback(async (quizId: string) => {
    const { data, error } = await supabase
      .from('quizzes')
      .select(QUIZ_WITH_QUESTIONS_SELECT)
      .eq('id', quizId)
      .eq('is_published', true)
      .maybeSingle();

    if (error || !data) {
      console.error('Catalog quiz not found:', error);
      return false;
    }

    setActiveTest({
      ...data,
      durationSeconds: data.duration_seconds || 1200,
      rules: data.rules || '',
      proctorMode: !!data.proctor_mode,
      trackId: data.track_id ?? undefined,
      isPublished: !!data.is_published,
      isActive: !!data.is_active,
      randomizeQuestions: !!data.randomize_questions,
      randomPoolSize: data.random_pool_size ?? undefined,
      randomPoolFilter: data.random_pool_filter ?? undefined,
      questions: mergeQuizQuestions(data),
    });
    return true;
  }, []);

  return {
    currentUser,
    memberships,
    switchMembership,
    joinOrganization,
    login,
    logout,
    quizzes,
    saveQuiz,
    attempts,
    saveAttempt,
    activeTest,
    setActiveTest: updateActiveTest,
    startCatalogQuiz,
    refreshProfile,
    loading,
  };
}
