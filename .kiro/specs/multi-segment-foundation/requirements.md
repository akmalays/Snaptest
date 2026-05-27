# Requirements Document

## Introduction

Snaptest currently models tenancy around a single `schools` table and a `school_id` column propagated to most domain tables (profiles, quizzes, quiz_folders, file_folders, files, attempts, notifications, learning_modules). Row Level Security uses `get_my_school_id()` which reads the caller's single `profiles.school_id`. Realtime channels and the registration flow are also school-shaped.

This foundation refactor generalizes tenancy from "school" to a polymorphic **organization** that has a `type` (initially `'school'` and `'public'`, designed to extend to additional types like `'corporate'` and `'training'` without schema rewrites). It introduces a many-to-many membership between users and organizations so the same person can belong to a school AND a public catalog (e.g., CPNS exam prep), and adds a workspace switcher so the user picks the active organization for each session. Question banks and all tenant-scoped content remain isolated per organization, including across organizations of different types.

Migration is non-destructive: existing schools are converted into organizations with `type = 'school'`, all `school_id` foreign keys are mapped to `organization_id`, every existing user gets a membership in their current school, and post-migration application behavior for existing users is observably identical to pre-migration behavior.

This spec is foundation only. Test bundles, monetization, billing, and public discovery/SEO are out of scope and tracked in later specs. The structure produced here must not block them.

## Glossary

- **Organization**: A tenant boundary that owns content (questions, quizzes, files, modules, attempts, notifications). Replaces the prior "school" concept. Has an `id`, `name`, `type`, and `slug`.
- **Organization_Type**: A string discriminator on Organization. Initial allowed values: `'school'`, `'public'`. Future values (`'corporate'`, `'training'`) MUST be addable by data change only, without altering the schema of dependent tables.
- **School_Organization**: An Organization whose `type = 'school'`. Behaves like the legacy school tenant.
- **Public_Organization**: An Organization whose `type = 'public'`. Hosts public test catalogs such as CPNS exam prep where any authenticated user can join without admin invite.
- **Membership**: A row in `organization_members` linking one user to one organization with a role (`'admin'` or `'student'`). A user MAY have multiple memberships across different organizations.
- **Active_Membership**: The single Membership currently selected by a user for the active session, identifying which Organization the client is acting in. Stored on `profiles.active_organization_id`.
- **Workspace_Switcher**: The UI control that lets a user view their Memberships and select which one is the Active_Membership.
- **Question_Bank**: The set of Questions reachable from Quizzes belonging to one Organization. Each Organization has its own Question_Bank; banks of different Organizations are disjoint.
- **Tenant_Scoped_Table**: A table that holds Organization-owned content. Initial set: `quizzes`, `quiz_folders`, `file_folders`, `files`, `attempts`, `notifications`, `learning_modules`. `questions` inherits scope from its `quiz_id`.
- **System**: The Snaptest application as a whole, comprising the Postgres database, RLS policies, Edge Functions, and the React client.
- **Database**: The Supabase Postgres instance with RLS enforced.
- **Client**: The React + TypeScript browser application.
- **Migration**: The forward-only schema change that introduces organizations, memberships, the workspace switcher, and renames `school_id` to `organization_id` on all Tenant_Scoped_Tables.
- **Legacy_School**: A row that existed in the `schools` table before Migration runs.
- **Default_Active_Membership_Rule**: The deterministic rule used during Migration to pick `profiles.active_organization_id` for an existing user: the Membership corresponding to that user's prior `profiles.school_id`.

## Requirements

### Requirement 1: Polymorphic Organization model

**User Story:** As a platform owner, I want one tenant model that supports schools and public catalogs (and future types), so that I can run multiple segments in one codebase without schema rewrites per segment.

#### Acceptance Criteria

1. THE Database SHALL provide an `organizations` table with columns `id UUID PRIMARY KEY`, `name TEXT NOT NULL`, `slug TEXT NOT NULL UNIQUE`, `type TEXT NOT NULL`, and `created_at TIMESTAMPTZ NOT NULL`.
2. THE Database SHALL constrain `organizations.type` to a value drawn from a configurable allow-list whose initial members are `'school'` and `'public'`.
3. WHERE a new Organization_Type is added, THE Database SHALL accept it as a data-only change (allow-list extension) without altering the schema of any Tenant_Scoped_Table.
4. THE Database SHALL reject inserts and updates to `organizations` that produce a `type` outside the current allow-list with a constraint violation error.
5. THE Database SHALL reject inserts and updates to `organizations` that produce duplicate values of `slug`.
6. WHEN any Tenant_Scoped_Table row is created or updated, THE Database SHALL require its `organization_id` to reference an existing row in `organizations`.

### Requirement 2: Rename school_id to organization_id across tenant-scoped tables

**User Story:** As a backend developer, I want a single, consistent column name (`organization_id`) on every tenant-scoped table, so that RLS, indexes, and queries follow one rule.

#### Acceptance Criteria

1. THE Database SHALL expose `organization_id UUID NOT NULL REFERENCES organizations(id)` on each of `profiles`, `quizzes`, `quiz_folders`, `file_folders`, `files`, `attempts`, `notifications`, and `learning_modules`.
2. THE Database SHALL NOT expose any column named `school_id` on the tables listed in criterion 1 after Migration completes.
3. WHEN any Tenant_Scoped_Table row is inserted with a non-null `organization_id`, THE Database SHALL verify the value references an existing `organizations.id` and reject the insert otherwise.
4. THE Database SHALL provide a function `get_active_organization_id()` that returns the caller's `profiles.active_organization_id` and is `STABLE SECURITY DEFINER`.
5. THE Database SHALL replace every existing RLS policy that referenced `get_my_school_id()` or a `school_id` column with an equivalent policy referencing `get_active_organization_id()` and `organization_id`.

### Requirement 3: Membership model (multiple organizations per user)

**User Story:** As a user who is both a high-school student and a CPNS test taker, I want one account that belongs to my school AND the public CPNS catalog, so that I do not need separate logins per segment.

#### Acceptance Criteria

1. THE Database SHALL provide an `organization_members` table with columns `user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE`, `organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE`, `role TEXT NOT NULL CHECK (role IN ('admin','student'))`, `joined_at TIMESTAMPTZ NOT NULL DEFAULT now()`, and a primary key of `(user_id, organization_id)`.
2. THE Database SHALL allow a single `user_id` to appear in multiple rows of `organization_members` provided each row has a distinct `organization_id`.
3. WHEN a row is inserted into `organization_members` whose `(user_id, organization_id)` already exists, THE Database SHALL reject the insert with a uniqueness violation.
4. WHERE an Organization has `type = 'school'`, THE Database SHALL require a Membership to be created either by an admin of that Organization or by the registration trigger associated with that Organization.
5. WHERE an Organization has `type = 'public'`, THE Database SHALL allow any authenticated user to insert a Membership for themselves into that Organization with `role = 'student'`.
6. WHEN a user has zero rows in `organization_members`, THE Database SHALL set `profiles.active_organization_id` to NULL.

### Requirement 4: Active organization context and workspace switcher

**User Story:** As a user with memberships in multiple organizations, I want to switch my active workspace, so that the app shows me content for one organization at a time without leaking data across organizations.

#### Acceptance Criteria

1. THE Database SHALL provide an `active_organization_id UUID` column on `profiles` referencing `organizations(id)`.
2. WHEN `profiles.active_organization_id` is set to a non-null value V for user U, THE Database SHALL verify that a row `(user_id = U, organization_id = V)` exists in `organization_members` and reject the update otherwise.
3. WHEN a user requests their list of memberships, THE Database SHALL return exactly the rows in `organization_members` where `user_id = auth.uid()`, joined to the corresponding `organizations` row for `name`, `slug`, and `type`.
4. WHEN a user invokes the Workspace_Switcher to choose Membership M, THE Client SHALL update `profiles.active_organization_id` to `M.organization_id` and refresh the in-memory session state before issuing further tenant-scoped queries.
5. WHILE `profiles.active_organization_id` is NULL for the calling user, THE Database SHALL return zero rows from any Tenant_Scoped_Table via RLS-governed queries.
6. WHEN `profiles.active_organization_id` changes for the calling user, THE Client SHALL unsubscribe from realtime channels namespaced by the previous Organization and subscribe to the new Organization's channels before resuming realtime updates.

### Requirement 5: Question bank isolation across organizations

**User Story:** As a school admin, I want my school's questions to never leak into a public catalog (and vice versa), so that exam content stays where it was authored.

#### Acceptance Criteria

1. FOR ALL pairs of Organizations (O1, O2) where `O1.id != O2.id`, THE Database SHALL ensure the Question_Bank of O1 and the Question_Bank of O2 are disjoint as sets of `questions.id`.
2. WHEN a user U with `active_organization_id = O` issues a SELECT against `questions`, THE Database SHALL return only rows whose owning Quiz has `organization_id = O`.
3. WHEN a user U with `active_organization_id = O` issues an INSERT into `questions` with `quiz_id = Q`, THE Database SHALL verify that the Quiz Q has `organization_id = O` and reject the insert otherwise.
4. WHEN a user U with `active_organization_id = O` issues an UPDATE or DELETE on `questions` row R, THE Database SHALL verify that the Quiz owning R has `organization_id = O` and reject the operation otherwise.
5. IF an attempt is made to set `questions.quiz_id` to a Quiz whose `organization_id` differs from the row's prior owning Quiz `organization_id`, THEN THE Database SHALL reject the update.

### Requirement 6: Cross-table tenant isolation invariant

**User Story:** As a security reviewer, I want a single, mechanically checkable rule for tenant isolation, so that I can audit it with property tests rather than reading every policy.

#### Acceptance Criteria

1. FOR ALL users U with `active_organization_id = O`, FOR ALL Tenant_Scoped_Tables T, THE Database SHALL ensure that any row r returned to U from T satisfies `r.organization_id = O`.
2. FOR ALL users U with `active_organization_id = O`, FOR ALL Tenant_Scoped_Tables T, IF U attempts to INSERT a row r into T with `r.organization_id != O`, THEN THE Database SHALL reject the insert.
3. FOR ALL users U with `active_organization_id = O`, FOR ALL Tenant_Scoped_Tables T, IF U attempts to UPDATE a row r in T such that the post-update `r.organization_id != O`, THEN THE Database SHALL reject the update.
4. FOR ALL users U with `active_organization_id = O`, FOR ALL Tenant_Scoped_Tables T, IF U attempts to UPDATE or DELETE a row r in T whose pre-existing `r.organization_id != O`, THEN THE Database SHALL reject the operation.
5. WHILE `profiles.active_organization_id IS NULL` for user U, THE Database SHALL return zero rows to U from every Tenant_Scoped_Table.

### Requirement 7: Migration of existing data is non-destructive

**User Story:** As an existing school admin or student, I want my account, quizzes, files, attempts, and notifications to keep working unchanged after the upgrade, so that the refactor is invisible to me.

#### Acceptance Criteria

1. WHEN Migration runs against a database that contains N rows in `schools`, THE Database SHALL create exactly N rows in `organizations` such that for each Legacy_School L there is exactly one Organization O with `O.name = L.name`, `O.type = 'school'`, and a deterministic mapping `M(L.id) = O.id`.
2. WHEN Migration runs, THE Database SHALL set `organization_id = M(school_id)` on every row of every Tenant_Scoped_Table for which the prior `school_id` was non-null.
3. WHEN Migration runs, FOR EACH row in `profiles` with non-null prior `school_id` S, THE Database SHALL insert a row into `organization_members` with `user_id = profiles.id`, `organization_id = M(S)`, and `role = profiles.role`, and set `profiles.active_organization_id = M(S)` per the Default_Active_Membership_Rule.
4. WHEN Migration completes, THE Database SHALL contain zero rows in any Tenant_Scoped_Table whose `organization_id` is NULL.
5. WHEN Migration completes, FOR EACH existing user U, THE System SHALL produce, for every observable read query Q used by the application before Migration, a result set after Migration that is equal as a set to the result set before Migration.
6. WHEN Migration completes, THE Database SHALL retain the original `schools` table only as a read-only archival view OR drop it; the chosen option SHALL be documented in the migration script and in the design document.

### Requirement 8: Registration and onboarding for school and public organizations

**User Story:** As a new user, I want to either create a school, join a school by code, or join a public catalog like CPNS, so that I can start using the segment that fits me.

#### Acceptance Criteria

1. WHEN a new user signs up with `role = 'admin'` and a non-empty `organization_name` and `organization_type = 'school'`, THE Database SHALL create one Organization with `type = 'school'`, insert one row into `organization_members` with `(user_id = new.id, organization_id = new_org.id, role = 'admin')`, and set `profiles.active_organization_id = new_org.id`.
2. WHEN a new user signs up with `role = 'student'` and a non-empty `organization_id` referencing a `type = 'school'` Organization, THE Database SHALL insert one row into `organization_members` with `(user_id = new.id, organization_id = supplied, role = 'student')` and set `profiles.active_organization_id = supplied`.
3. WHEN any authenticated user requests to join a Public_Organization P, THE Database SHALL insert a row `(user_id = auth.uid(), organization_id = P.id, role = 'student')` into `organization_members` if no such row exists, and SHALL set `profiles.active_organization_id = P.id` only if the user previously had no Active_Membership.
4. IF a sign-up payload references an `organization_id` that does not exist or whose `type` does not match the requested onboarding flow, THEN THE Database SHALL reject the sign-up with a validation error and SHALL NOT create a profile, organization, or membership.
5. THE Client SHALL surface at least the three onboarding paths defined above (create school, join school by code, join public organization) and SHALL NOT permit submission of a path with empty required fields.

### Requirement 9: Realtime channels and notifications scoped to active organization

**User Story:** As a student in two organizations, I want realtime updates and notifications to only fire for the workspace I am currently in, so that I am not interrupted by activity in another segment.

#### Acceptance Criteria

1. WHEN the Client subscribes to a realtime channel for tenant-scoped events, THE Client SHALL name the channel using the form `{event}-{active_organization_id}`.
2. WHEN a row is inserted into `notifications`, THE Database SHALL require `notifications.organization_id` to be non-null and to equal the inserting user's `active_organization_id`, except when inserted by the service role.
3. WHEN a user U queries `notifications`, THE Database SHALL return only rows where `notifications.user_id = auth.uid()` AND `notifications.organization_id = get_active_organization_id()`.
4. WHEN `profiles.active_organization_id` for user U changes from O_old to O_new, THE Client SHALL stop receiving broadcasts on `*-{O_old}` and start receiving broadcasts on `*-{O_new}` before issuing the next tenant-scoped read.
5. IF a notification row exists with `organization_id = O` for user U but U's current `active_organization_id != O`, THEN THE Database SHALL exclude that row from U's notification queries.

### Requirement 10: Performance baseline for ~500 concurrent users

**User Story:** As an admin running a busy school dashboard while public users browse the CPNS catalog, I want list pages and dashboard aggregates to stay fast under realistic load, so that the app remains usable at the target scale.

#### Acceptance Criteria

1. THE Database SHALL provide a composite index on `(organization_id, created_at DESC)` for each of `quizzes`, `attempts`, `notifications`, `learning_modules`, `files`, `quiz_folders`, and `file_folders`.
2. THE Database SHALL provide a composite index on `(organization_id, user_id)` for `organization_members`.
3. THE Database SHALL provide a composite index on `(user_id, is_read, created_at DESC)` for `notifications`.
4. WHEN the Client requests a list of quizzes, attempts, notifications, files, or learning modules for the active organization, THE Client SHALL request a bounded page of at most 50 rows per request and SHALL provide a cursor or offset for the next page.
5. WHEN the Client renders the admin dashboard, THE Client SHALL read aggregate counts (quizzes, students, recent attempts) from a database view or function whose result is computed in a single round trip.
6. WHEN simulated load of 500 concurrent authenticated read sessions is applied across at least two Organizations, THE System SHALL satisfy median response time for each list and dashboard endpoint of at most 500 ms and 95th-percentile response time of at most 1500 ms, measured in a documented benchmark scenario.

### Requirement 11: Future-readiness for additional organization types

**User Story:** As a product owner, I want to add `'corporate'` or `'training'` organization types later by configuration, so that we do not pay schema-rewrite cost per new segment.

#### Acceptance Criteria

1. WHEN a new value is added to the Organization_Type allow-list, THE Database SHALL accept new `organizations` rows with that value without modifying any Tenant_Scoped_Table schema.
2. WHEN a new Organization_Type is introduced, THE Database SHALL apply the same RLS policies, isolation invariants, and notification rules to Organizations of that new type as it does to existing types.
3. WHERE a feature is type-specific, THE System SHALL gate that feature on `organizations.type` rather than on the presence or absence of a column.
4. THE Database SHALL NOT introduce a separate `school_id` or `public_id` column on any table to satisfy a type-specific requirement; type-specific behavior SHALL be expressed through `organization_id` plus a check on `organizations.type`.

### Requirement 12: Backwards-compatible client contracts during rollout

**User Story:** As an existing user who has the old client cached in their browser, I want the app to continue working until I refresh, so that the rollout does not break in-flight sessions.

#### Acceptance Criteria

1. WHILE the deployment window is active, THE Database SHALL accept reads that filter by `organization_id` and SHALL NOT require any client to send a `school_id` parameter.
2. WHEN the new Client loads, THE Client SHALL stop sending `school_id` parameters and SHALL send `organization_id` parameters instead.
3. IF the Client encounters a profile whose `active_organization_id` is NULL but who has at least one Membership, THEN THE Client SHALL prompt the Workspace_Switcher and SHALL block tenant-scoped reads until a selection is made.
4. WHEN the Client receives an RLS denial on a tenant-scoped query, THE Client SHALL surface an actionable error indicating that the active organization is missing or invalid and SHALL offer the Workspace_Switcher.

### Requirement 13: Parser/serializer round-trip for organization slugs

**User Story:** As a developer building public organization landing routes later, I want a robust slug parser/serializer pair, so that user-facing organization URLs are stable and reversible.

#### Acceptance Criteria

1. THE System SHALL provide a `slugify(name: string) -> string` function whose output is non-empty, contains only `[a-z0-9-]`, has no leading or trailing `-`, has no consecutive `--`, and is at most 64 characters.
2. THE System SHALL provide a `parseSlug(slug: string) -> { ok: true, value: string } | { ok: false, error: string }` function that accepts any string and returns `ok: true` only for strings that satisfy the constraints in criterion 1.
3. FOR ALL strings s for which `parseSlug(s).ok` is true, `slugify(parseSlug(s).value)` SHALL equal `s` (round-trip property).
4. FOR ALL non-empty strings n, `parseSlug(slugify(n)).ok` SHALL be true (slugify produces parseable output).
5. IF `slugify` is invoked with an empty string or a string that contains no characters in `[a-z0-9]` after normalization, THEN THE System SHALL return a default slug of the form `org-{8-hex}` and SHALL NOT throw.

### Requirement 14: Out-of-scope guardrails

**User Story:** As a stakeholder reviewing this foundation refactor, I want explicit boundaries, so that scope does not creep into bundles, billing, or SEO during implementation.

#### Acceptance Criteria

1. THE System SHALL NOT introduce a `test_bundles` or multi-section test schema as part of this Migration.
2. THE System SHALL NOT introduce billing, subscription, or payment columns or tables as part of this Migration.
3. THE System SHALL NOT introduce public discovery or SEO landing routes as part of this Migration.
4. WHERE any of the out-of-scope concerns above need a placeholder column to avoid future migration churn, THE System SHALL document the placeholder in the design document and SHALL leave it nullable and unused.
