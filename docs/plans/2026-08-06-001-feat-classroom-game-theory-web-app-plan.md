---
title: Classroom Game Theory Web App - Plan
type: feat
date: 2026-08-06
topic: classroom-game-theory-web-app
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-brainstorm
execution: code
deepened: 2026-08-06
---

# Classroom Game Theory Web App - Plan

## Goal Capsule

| Field | Value |
|---|---|
| Objective | Build an online, mobile-first web app where teachers run live classroom game theory sessions and students play from their phones. |
| Product authority | The Product Contract below owns classroom behavior, privacy boundaries, game catalog, matching rules, scoring, exports, account roles, and scope boundaries. |
| Planning authority | The Planning Contract owns the full-stack web architecture, data model boundaries, realtime protocol, verification posture, and implementation sequencing. |
| Execution profile | Software implementation plan for a greenfield replatform from the current Expo prototype to a full-stack web app. |
| Stop conditions | Stop before implementation if a Product Contract rule must change, if password/session security cannot meet KTD6, or if the realtime server cannot prevent private-data leakage. |
| Tail ownership | `ce-work` or an equivalent executor owns implementation, simplification, code review, verification, and shipping after this plan. |

---

## Product Contract

### Summary

Build an online classroom game theory web app where teachers create live sessions, students join by code from their phones, and rounds run with automatic matching, preset payoffs, immediate pair feedback, delayed scoreboard updates, and exportable results.
The app supports persistent teacher and student accounts, private real-name data for teachers, public nickname-based play, and a catalog of classic games plus focal-point exercises.

### Problem Frame

Classroom game theory activities need fast setup, low device friction, controlled anonymity, and results that can be discussed immediately.
Native app installation would slow the room down; a mobile web app lets students join from a link or QR code and keeps the teacher in control of session flow.

The teaching value depends on preserving experimental conditions.
Students need to know opponents in some games, remain blind in others, reveal sex category only when the game rule requires it, and see payoffs without leaking class-wide scoreboard information before the round is closed.

### Key Decisions

- **Mobile web app first** (session-settled: user-approved - chosen over native-only app: classroom joining should not require app-store or Expo installation). Governs R1, R2.
- **Persistent accounts for teachers and students** (session-settled: user-directed - chosen over device-only re-entry: students should be able to re-enter sessions and keep history). Governs R5, R8, R9, R43.
- **Nickname is the global public username** (session-settled: user-directed - chosen over separate username plus nickname: one public identity is simpler and must be globally unique). Governs R6, R10, R13, R40, R44.
- **Student signup is join-code gated** (session-settled: user-directed - chosen over open student registration: student accounts should originate from a teacher session). Governs R8.
- **Automatic random matching** (session-settled: user-directed - chosen over manual pairing or repeat-avoidance constraints: class flow should stay fast and random). Governs R19, R24, R25, R26.
- **Preset normalized payoffs** (session-settled: user-directed - chosen over teacher-editable payoff tables: each game should be easy to launch and comparable on a -10 to +10 scale). Governs R37, R38, R39.
- **Pair results are immediate but scoreboards wait for round close** (session-settled: user-directed - chosen over class-wide immediate scoreboard updates: matched students need feedback without leaking aggregate progress). Governs R33, R40, R41.
- **Focal-point equivalence is teacher-merged** (session-settled: user-directed - chosen over automatic-only text matching: the teacher should preserve original answers while grouping equivalent responses). Governs R50, R51, R52, R54.
- **Soft deletion with super-admin access** (session-settled: user-directed - chosen over hard deletion by teachers: teachers can clean their own view while super admin preserves access). Governs R57, R58, R59, R60.

### Actors

- A1. **Super admin:** The owner account with access to all teachers, students, sessions, deleted sessions, results, and administrative controls.
- A2. **Teacher:** A registered account holder who creates and runs their own class sessions, sees private student data for those sessions, and exports their own results.
- A3. **Student:** A registered account holder who joins sessions by code, plays rounds, sees nickname-only public information, and keeps personal all-time history.
- A4. **Class audience:** The set of students in the current session who can see public session scoreboard information by nickname.

### Requirements

**Product Shape and Sessions**

- R1. The app must be an online, mobile-first web app that students can use from phone browsers.
- R2. Teachers must be able to create a live class session with a join code and QR-friendly link.
- R3. Each teacher account may have one active class session at a time, while previous sessions remain archived records.
- R4. A class session must have a default date-based name that the teacher can rename.
- R5. Students must be able to re-enter sessions they joined before.

**Accounts and Identity**

- R6. Student nickname must be the student's globally unique public username and login identifier.
- R7. Student account creation must collect nickname, password, real name, and sex category with exactly `boy` or `girl`.
- R8. Students must create or access accounts through a valid teacher join code, not through an open public student signup page.
- R9. Students must be able to join multiple teachers' sessions over time with the same account.
- R10. Students and super admin must be able to change a student's nickname, subject to global uniqueness.
- R11. Teacher accounts must support self-registration and be usable immediately.
- R12. The app must include one super admin account with authority over all teacher accounts and all data.

**Privacy and Access Control**

- R13. Public student-facing surfaces must identify students by nickname only unless a game-specific rule reveals sex category.
- R14. Real name and sex category must be visible to the teacher for that teacher's own sessions and to the super admin globally.
- R15. Teachers must see only sessions, students, results, and exports associated with sessions they created.
- R16. Students must not see other students' real names or sex categories outside game modes where sex category is part of the rule.
- R17. In sex-specific Battle of the Sexes modes, students may know the opponent's sex category because the game rule depends on it.

**Game Catalog and Matching**

- R18. The game catalog must include Prisoner's Dilemma known pair, Prisoner's Dilemma blind pair, Battle of the Sexes by pair, Battle of the Sexes same-sex, Battle of the Sexes boy-vs-girl, Ultimatum known pair, Ultimatum blind pair, Centipede, Chicken, Matching Pennies, Stag Hunt, Coordination Games, and Focal Points.
- R19. Pair games must automatically assign random matches when the teacher starts a round.
- R20. Known-pair games must show the opponent nickname before students choose.
- R21. Blind-pair games must hide opponent nickname unless the session-level blind reveal toggle is on.
- R22. Same-sex matching must pair students with others of the same sex category when possible.
- R23. Boy-vs-girl matching must pair boys against girls when possible.
- R24. When exact pairing is impossible in a sex-specific or regular pair game, the app may reuse one eligible student as the opponent for two students; in sex-specific games the reused opponent must satisfy the relevant sex-category rule.
- R25. A reused student must submit one choice that applies to both matches.
- R26. Random pairing does not need to avoid repeat opponents across rounds.

**Gameplay and Round Timing**

- R27. Students must see short English explanatory text for each game concept before play.
- R28. Students in simultaneous games must see the payoff matrix before choosing.
- R29. Students in sequential games must see the relevant role, game tree or payoff explanation, and available decision before choosing.
- R30. Ultimatum and Centipede roles must be assigned randomly each round.
- R31. Students may change their submitted choice until their match has all required choices and locks.
- R32. Once a match locks, the match result is final and no teacher unlock flow is required.
- R33. Matched students must see their match result immediately once their match locks.
- R34. The teacher dashboard must show live round status, pending students, completed matches, and results.
- R35. The teacher must be able to close a match or round for missing submissions.
- R36. A missing submission defaults the missing student to 0 points; if a match cannot be fully scored because of missing input, other affected participants receive 0 by default for that match unless the teacher adjusts affected scores before round close.

**Scoring, Scoreboards, and Leaderboards**

- R37. Each game round must produce a normalized score contribution with maximum +10 points.
- R38. Games that allow losses must allow scores down to -10 points.
- R39. A reused student's multiple match outcomes in one round must be averaged and capped to the game's -10 to +10 range before adding to that student's total.
- R40. A public session scoreboard must show nicknames and accumulated session totals to students.
- R41. The public session scoreboard must update only when the teacher closes the whole round.
- R42. Students must be able to open the public session scoreboard between games.
- R43. Student profiles must show personal all-time history and all-time net score across sessions.
- R44. Global student ranking must use all-time net score, including negative scores, and show public ranking by nickname only.
- R45. Teachers must see only scores from their own sessions, not a student's all-time history from other teachers.

**Blind Reveal**

- R46. The teacher must have a session-level toggle to reveal blind opponents to students.
- R47. When the blind reveal toggle is on, it must reveal opponent nicknames for all previous and future blind rounds in that session.
- R48. The teacher and exports must always retain the actual match identities for blind games.

**Focal Points**

- R49. Focal Points must ask two class-wide free-response questions: official song title and place in this city.
- R50. Focal Points must automatically group exact normalized matches before teacher review.
- R51. The teacher must manually merge equivalent focal-point answer groups without changing any student's original submitted text.
- R52. Focal Points must preserve and export both original submitted text and final merged group.
- R53. Focal Points must award up to 10 total points, with the two questions worth up to 5 points each.
- R54. Focal-point scores must depend on how many students arrive at the same final merged answer group.

**Exports, Retention, and Administration**

- R55. Teachers must be able to export their own session results as CSV or equivalent spreadsheet-ready data.
- R56. Exports must include real name, nickname, sex category, session, date, game, round, role, match identity, choices, score, cumulative session total, and teacher-closed or manually adjusted markers where applicable.
- R57. Student data and results must be retained indefinitely by default.
- R58. Teachers must be able to delete class sessions from their own account view.
- R59. Super admin must retain access to teacher-deleted sessions.
- R60. Deleted sessions must continue to count toward student all-time history and global ranking unless the super admin later permanently excludes them.
- R61. Super admin must be able to view and disable teacher accounts.

### Key Flows

- F1. Student joins a session
  - **Trigger:** A student opens a teacher join code or QR link.
  - **Actors:** A2, A3
  - **Steps:** Student enters the code, logs in with nickname and password or creates a gated account, joins the session lobby, and appears to the teacher.
  - **Outcome:** Teacher sees real name, nickname, and sex category; classmates see nickname only.
  - **Covered by:** R2, R6, R7, R8, R13, R14.

- F2. Teacher runs a pair-game round
  - **Trigger:** Teacher selects a game and starts a round.
  - **Actors:** A2, A3
  - **Steps:** App creates random valid matches, students view the game explanation and payoff structure, students submit choices, choices remain editable until match lock, and completed matches show pair results.
  - **Outcome:** Students get immediate match feedback, while public session scores wait for teacher round close.
  - **Covered by:** R18, R19, R20, R21, R27, R28, R31, R33, R41.

- F3. Teacher closes an incomplete round
  - **Trigger:** One or more students have not submitted and the teacher decides to close.
  - **Actors:** A2, A3
  - **Steps:** Teacher reviews pending students, closes missing submissions, accepts the default 0 scores or adjusts affected scores, and closes the round.
  - **Outcome:** The round becomes scoreable and exportable with missing-submission markers.
  - **Covered by:** R34, R35, R36, R41, R56.

- F4. Teacher runs Focal Points
  - **Trigger:** Teacher starts the Focal Points game.
  - **Actors:** A2, A3, A4
  - **Steps:** Students answer both prompts, the app groups exact normalized matches, teacher merges equivalent groups, and teacher confirms scoring.
  - **Outcome:** Original answers are preserved, merged groups determine points, and the class can discuss coordination around focal points.
  - **Covered by:** R49, R50, R51, R52, R53, R54.

- F5. Students check scoreboards
  - **Trigger:** A student opens the scoreboard or profile area between games.
  - **Actors:** A3, A4
  - **Steps:** Student views session scoreboard by nickname, or views their own all-time history and global nickname ranking.
  - **Outcome:** Session competition is visible within the class, and all-time ranking remains nickname-only.
  - **Covered by:** R40, R42, R43, R44, R45.

```mermaid
flowchart TB
  Teacher["Teacher creates session"] --> Join["Students join by code"]
  Join --> Lobby["Lobby by nickname"]
  Lobby --> Round["Teacher starts round"]
  Round --> Match["App assigns matches or class-wide prompt"]
  Match --> Submit["Students submit choices"]
  Submit --> PairResult["Match result appears when locked"]
  PairResult --> Close["Teacher closes round"]
  Close --> SessionScore["Session scoreboard updates"]
  Close --> History["Student all-time history updates"]
  Close --> Export["Teacher export includes private fields"]
```

### Acceptance Examples

- AE1. **Covers R6, R7, R8.**
  - **Given** a new student opens a valid join code
  - **When** they choose a globally unused nickname, enter real name, choose boy or girl, and set a password
  - **Then** the account is created and the student joins the session.

- AE2. **Covers R6, R7, R8.**
  - **Given** a new student opens a valid join code
  - **When** they choose a nickname already used by another student account
  - **Then** the app rejects the nickname and asks for a unique one.

- AE3. **Covers R20, R21, R46, R47.**
  - **Given** a blind Prisoner's Dilemma round has already been played
  - **When** the teacher turns on blind opponent reveal for the session
  - **Then** students can see opponent nicknames for that past blind round and any future blind round in the session.

- AE4. **Covers R22, R23, R24, R25, R39.**
  - **Given** a sex-specific Battle of the Sexes round has an uneven split
  - **When** one student must serve as opponent for two valid matches
  - **Then** that student submits one choice, both matches use it, and that student's round score is averaged and capped before accumulation.

- AE5. **Covers R31, R32, R33.**
  - **Given** a simultaneous pair game is unresolved
  - **When** one student changes their choice before the opponent has submitted
  - **Then** the new choice replaces the prior choice.

- AE6. **Covers R31, R32, R33.**
  - **Given** both students in a match have submitted all required choices
  - **When** the match locks
  - **Then** neither student can change choices and both see the match result immediately.

- AE7. **Covers R40, R41, R42.**
  - **Given** some pairs finish before others in a round
  - **When** students open the public session scoreboard before teacher round close
  - **Then** the scoreboard still shows totals from the last closed round.

- AE8. **Covers R49, R50, R51, R52, R54.**
  - **Given** students submit `New York`, `new york`, and `NYC` for a focal-point place prompt
  - **When** exact normalized grouping runs and the teacher merges equivalent groups
  - **Then** the original submissions remain visible and scoring uses the merged group.

- AE9. **Covers R35, R36, R56.**
  - **Given** a student never submits
  - **When** the teacher closes the round for that student
  - **Then** affected default scores are 0 unless the teacher adjusts them, and the export marks the missing submission and teacher close.

- AE10. **Covers R43, R44, R45, R60.**
  - **Given** a teacher deletes an old session from their account view
  - **When** a student checks all-time ranking
  - **Then** that session's scores still count unless super admin permanently excludes them.

### Scope Boundaries

- Native iOS and Android apps are not the active product shape for this scope.
- Teacher-editable payoff tables are not included; preset classroom payoffs are required.
- Manual teacher pairing is not included; matching is automatic and random.
- The app does not need to avoid repeated pairings across rounds.
- Teachers cannot change student nicknames; students and super admin can.
- Teacher approval of new teacher accounts is not included; self-registered teachers can use the app immediately.
- Teacher-account abuse controls should preserve immediate use through rate limits, audit logging, and super-admin disable rather than pre-approval.
- Teacher unlock or override of locked submitted matches is not included, except for missing-submission scoring adjustment.
- Student email accounts are not required; nickname plus password is the login.
- Automatic semantic matching for focal-point answers is not enough by itself; teacher merge review is required.

### Dependencies / Assumptions

- Students and teachers have internet access during class.
- The teacher can share a join code or QR link with students.
- Planning may choose the hosting, authentication, realtime, and data storage approach as long as the product rules in this contract remain true.
- Default payoff tables must be designed during planning so every listed game fits the -10 to +10 scoring rule.
- The exact displayed city label for the focal-point place prompt can be supplied by the teacher or phrased generically as "this city."

### Sources / Research

- `App.tsx` currently contains an Expo native prototype screen with static game-theory scenario exploration. This plan supersedes that product shape for the next implementation direction.

---

## Planning Contract

### Product Contract Preservation

Product Contract preserved with implementation-enabling clarifications from review; the enrichment keeps the R/A/F/AE IDs and session-settled product decisions intact while adding implementation decisions, units, verification, and done criteria.

### Key Technical Decisions

- KTD1. **Replatform to a full-stack TypeScript web app.** Replace the Expo runtime with a Vite React client and a Node/Express server in one deployable service. This instantiates R1 and R2 by making phone-browser use and online hosting the primary path.
- KTD2. **Use Prisma with PostgreSQL for durable relational data.** Accounts, sessions, joins, rounds, matches, choices, scores, focal groups, and soft-deleted archives need relational integrity and migrations; exports are generated on demand from source records. This supports R3, R5, R14, R15, R43, R55, R57, R59, and R60.
- KTD3. **Keep game rules in pure domain modules.** Game catalog, payoff normalization, matching, focal-point grouping, privacy projection, and scoreboard calculations should be deterministic functions with unit tests before they are wired to the UI or server. This supports R18 through R54.
- KTD4. **Make the server authoritative for identity, privacy, and scoring.** Clients may render choices and provisional local UI state, but access checks, match locks, missing submissions, blind reveal, score accumulation, and exports must be computed server-side. This supports R13 through R17, R31 through R48, and R55 through R61.
- KTD5. **Use Socket.IO rooms for live session state.** Session rooms broadcast lobby, round, match, and scoreboard events only to authorized participants; private match results go to participant-specific rooms. This supports R20, R21, R33, R34, R40, R41, R46, and R47.
- KTD6. **Use nickname/password sessions with adaptive password hashing.** Store password hashes only, prefer Argon2id, and use HTTP-only `Secure` and `SameSite` session cookies or an equivalent server-validated session boundary. State-changing routes need CSRF protection, and API plus Socket.IO handshakes need same-origin or explicit CORS allowlists. This supports R6 through R12.
- KTD7. **Treat privacy and scoreboard timing as first-class test surfaces.** Domain tests, API integration tests, realtime tests, and browser tests must prove real names, sex category, blind identities, deleted sessions, teacher-owned exports, and early scoreboard updates do not leak. This supports R13 through R17, R40, R41, R45, R48, R56, R59, and R60.
- KTD8. **Keep deployment provider-neutral but production-shaped.** Implement a Node service with `DATABASE_URL`, session secret configuration, build/start scripts, and optional Docker/runtime docs. Before U5 and U8 are considered complete, verify the chosen host supports Socket.IO or WebSocket transport, HTTP-only cookies, PostgreSQL connectivity, and any needed sticky-session or adapter configuration.

### Game Payoff Presets

All scores are normalized to the Product Contract range. The implementer may tune labels and explanatory copy, but these payoff shapes are the default implementation contract.

| Game | Choices / role decisions | Preset scoring |
|---|---|---|
| Prisoner's Dilemma known and blind | Cooperate or defect | C/C = 6,6; C/D = -5,10; D/C = 10,-5; D/D = 0,0 |
| Battle of the Sexes pair, same-sex, boy-vs-girl | Option A or Option B with role-specific preference | Coordinated preferred = 10,5 or 5,10; mismatch = 0,0 |
| Ultimatum known and blind | Proposer offers 0-10; responder accepts or rejects | Accept = 10-offer, offer; reject = 0,0 |
| Centipede | Random first mover A; A and B alternate take/pass through four decision nodes | A takes at node 1 = 4,1; B takes at node 2 = 2,6; A takes at node 3 = 8,3; B takes at node 4 = 4,10; B passes at node 4 = 8,8 |
| Chicken | Swerve or straight | S/S = 3,3; S/T = 0,10; T/S = 10,0; T/T = -10,-10 |
| Matching Pennies | Heads or tails | Match = first player 10, second player -10; mismatch = first player -10, second player 10 |
| Stag Hunt | Stag or hare | Stag/Stag = 10,10; Stag/Hare = 0,6; Hare/Stag = 6,0; Hare/Hare = 4,4 |
| Coordination Games | Shared option set selected by teacher default | Match = 10,10; mismatch = 0,0 for pair mode; class-wide variants score by group size with max 10 |
| Focal Points | Official song title; place in this city | Each prompt gives one point per other student in the final merged group, capped at 5 per prompt |

### High-Level Technical Design

```mermaid
flowchart TB
  Browser["Mobile browser client"] --> Router["React routes and role screens"]
  Router --> Api["Express JSON API"]
  Router --> Socket["Socket.IO client"]
  Socket --> Realtime["Socket.IO server rooms"]
  Api --> Services["Server services"]
  Realtime --> Services
  Services --> Domain["Pure domain modules"]
  Services --> Db["Prisma client"]
  Db --> Postgres["PostgreSQL"]
  Services --> Export["CSV export builder"]
```

The app has three layers: client routes render role-specific views, server services own authorization and state transitions, and pure domain modules own game rules that can be tested without sockets or persistence.

```mermaid
stateDiagram-v2
  [*] --> Lobby
  Lobby --> RoundOpen: teacher starts round
  RoundOpen --> MatchPending: matches created
  MatchPending --> MatchLocked: required choices submitted
  MatchPending --> TeacherClosed: teacher closes missing submissions
  MatchLocked --> ResultVisible: pair result shown
  TeacherClosed --> ResultVisible
  ResultVisible --> RoundClosed: teacher closes whole round
  RoundClosed --> ScoreboardUpdated
  ScoreboardUpdated --> Lobby
```

Score contribution is not added to the public session scoreboard until `RoundClosed`, even when `ResultVisible` has already shown pair feedback.

```mermaid
flowchart TB
  Request["API or socket event"] --> SessionCheck{"Valid session?"}
  SessionCheck -->|no| Deny["Reject"]
  SessionCheck -->|yes| RoleCheck{"Role allowed?"}
  RoleCheck -->|no| Deny
  RoleCheck -->|yes| Ownership{"Owns or joined target?"}
  Ownership -->|no| Deny
  Ownership -->|yes| Projection["Build role-specific projection"]
  Projection --> Student["Student: nickname-only public fields"]
  Projection --> Teacher["Teacher: own-session private fields"]
  Projection --> Admin["Super admin: global private fields"]
```

Every API response and socket payload should be built through a role-specific projection boundary rather than filtering private fields ad hoc in UI components.

### Output Structure

The implementation is expected to replace the current root Expo shape with this web-app structure:

```text
index.html
vite.config.ts
tsconfig.json
package.json
prisma/
  schema.prisma
  migrations/
  seed.ts
src/
  client/
    main.tsx
    App.tsx
    routes/
    components/
    styles.css
  domain/
    games/
    matching/
    scoring/
    focal-points/
    privacy/
  server/
    index.ts
    app.ts
    auth/
    routes/
    services/
    realtime/
    db/
  shared/
    types/
    validation/
tests/
  domain/
  server/
  realtime/
e2e/
```

### Assumptions

- The implementation can remove Expo-only app configuration once the web app is in place.
- A local PostgreSQL database or test database will be available through `DATABASE_URL`; production deployment will provide the same contract.
- No email-based password recovery is included because the Product Contract chooses nickname plus password without email; student recovery uses teacher- or super-admin-issued one-time reset codes for students already visible to that teacher or admin.
- Super-admin bootstrapping uses a one-time environment-driven setup flow that rejects known defaults in production, requires first-login password rotation, and never logs the initial secret.
- The exact online host is not chosen here; the app is built as a deployable Node service with standard environment variables and verified realtime compatibility.

### System-Wide Impact

- Authentication and authorization become core product infrastructure, not just UI routing.
- Persistent student data creates privacy obligations around real names, sex category, session ownership, exports, soft deletion, and global ranking.
- Realtime events must be treated as privileged server responses because socket payloads can leak the same data as API responses.
- The current Expo prototype, app metadata, and README are superseded and must be updated so future contributors do not run the wrong product shape.

### Risks & Dependencies

| Risk | Mitigation |
|---|---|
| Private data leaks to students through API, socket, export, or leaderboard payloads | Centralize role-based projection and write negative tests for real name, sex category, blind identities, and teacher-owned exports |
| Join codes are guessed or reused after a session should be inaccessible | Generate high-entropy random codes, scope them to active sessions, allow teacher rotation, expire them on archive or delete, and return generic invalid-code errors |
| Cross-site requests mutate authenticated teacher or admin state | Use hardened session cookies, CSRF protection, same-origin/CORS allowlists, and negative tests for cross-origin state changes |
| Spreadsheet exports execute student-submitted formula text | Neutralize formula-prefixed CSV cells on export while preserving original database values and teacher review text |
| Public scoreboard updates before round close | Keep match results separate from score accumulation and test the unresolved/locked/closed state transitions |
| Concurrent submissions and teacher close actions create duplicate or contradictory round state | Use transactional state-machine guards, idempotent socket event emission, and unique score-entry constraints |
| Random matching edge cases create invalid pairings | Test odd counts, uneven boy/girl splits, reused opponents, and one-choice-applies-to-two scoring |
| Focal-point merges overwrite evidence | Store original answers separately from merged groups and test export fields |
| Password-only accounts have no email recovery | Support one-time reset codes for teacher-visible students and super-admin reset, with audit logging and no password disclosure |
| Self-registered teacher accounts are abused to collect student data | Rate-limit signup and session creation, audit teacher activity, and give super admin immediate disable access |
| Greenfield replatform causes broad churn | Implement in dependency order and keep Product Contract intent, IDs, and settled decisions stable |

### Sources & Research

- Repo research found a single-file Expo prototype in `App.tsx`, no backend, no persistence, no auth, no realtime layer, and no test framework.
- Vite official docs support React/TypeScript scaffolding and the `index.html` project-root model for browser apps: https://vite.dev/guide/
- Socket.IO official docs describe low-latency bidirectional communication and server-side rooms for targeted broadcasts: https://socket.io/docs/v4/
- Prisma official docs describe Prisma Migrate and relational modeling for PostgreSQL-backed TypeScript apps: https://www.prisma.io/docs/orm/prisma-migrate
- Express official docs describe serving built client assets from a Node server: https://expressjs.com/en/5x/starter/static-files/
- OWASP Password Storage guidance recommends adaptive password hashing and Argon2id when available: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- OWASP CSRF guidance says cookie-authenticated apps still need CSRF protections and SameSite is defense-in-depth rather than a complete replacement: https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html
- OWASP CSV Injection guidance identifies spreadsheet formula execution risk from untrusted CSV fields: https://owasp.org/www-community/attacks/CSV_Injection
- OWASP Forgot Password guidance recommends single-use expiring reset tokens before account changes: https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
- Vitest official docs position Vitest as Vite-native and TypeScript-aware: https://vitest.dev/
- Playwright official docs cover browser automation across Chromium, Firefox, and WebKit for end-to-end tests: https://playwright.dev/

---

## Implementation Units

### U1. Replatform The Web Shell

- **Goal:** Replace the Expo-native scaffold with a Vite React web shell and a Node server entrypoint.
- **Requirements:** R1, R2.
- **Dependencies:** None.
- **Files:** `package.json`, `pnpm-lock.yaml`, `tsconfig.json`, `index.html`, `vite.config.ts`, `src/client/main.tsx`, `src/client/App.tsx`, `src/client/styles.css`, `src/server/index.ts`, `src/server/app.ts`, `README.md`, `app.json`.
- **Approach:**
  1. Remove Expo-only scripts and dependencies that no longer serve the web app.
  2. Add Vite, React, Express, TypeScript server tooling, build scripts, and a server start path that serves the built client.
  3. Preserve the `Games GT` name and mobile-first visual direction while moving UI code into `src/client`.
  4. Update README run instructions around web development, server start, database setup, and deployment-shaped environment variables.
- **Execution note:** This is mostly replatforming and tooling; use install, build, server-smoke, and typecheck proof rather than product behavior tests.
- **Patterns to follow:** Preserve the typed data shape habit, compact payoff UI style, and 8px card radii from `App.tsx`; do not preserve hard-coded scenario state.
- **Test scenarios:**
  - Test expectation: none for product behavior because this unit creates the runtime shell.
  - Server smoke: built client assets are served by the Node server route.
  - Build smoke: the client and server compile under the new TypeScript configuration.
- **Verification:** App can be installed, built, and served locally as a browser web app; README no longer tells users to run a native Expo app for the main product.

### U2. Add Persistence And Data Access

- **Goal:** Add the database schema, migrations, seed path, and typed data access needed by accounts, sessions, games, rounds, scores, exportable results, and soft deletion.
- **Requirements:** R3, R4, R5, R6, R7, R9, R12, R14, R15, R18, R35, R36, R43, R44, R55, R56, R57, R58, R59, R60, R61.
- **Dependencies:** U1.
- **Files:** `prisma/schema.prisma`, `prisma/migrations/`, `prisma/seed.ts`, `src/server/db/client.ts`, `src/server/db/repositories.ts`, `src/shared/types/models.ts`, `tests/server/db.test.ts`.
- **Approach:**
  1. Model users with roles, globally unique nicknames, private real names, student-required sex category as exactly `boy` or `girl`, password hashes, reset-code audit fields, and disabled-state metadata; sex category is nullable or absent only for non-student roles.
  2. Model teacher-owned sessions, participants, rounds, matches, match participants, choices, score entries, focal responses, focal groups, soft-delete timestamps, and the super-admin exclusion flag; do not persist generated export files as a separate lifecycle.
  3. Enforce uniqueness and ownership constraints in the schema where they are invariant.
  4. Add seed support for a super admin and representative game/session data for local testing.
- **Execution note:** Start with persistence tests that prove uniqueness, soft-delete visibility, and session ownership before wiring UI.
- **Patterns to follow:** Use KTD2 as the data ownership boundary; do not store game definitions only in the database if they are code-owned presets.
- **Test scenarios:**
  - Creating two students with the same nickname fails.
  - A teacher can have one active session and multiple archived sessions.
  - A teacher-deleted session remains queryable for super admin and all-time scoring.
  - A round can store matches, match participants, choices, and score entries without losing blind match identity.
  - Covers AE10. A soft-deleted session still contributes to student all-time totals unless a super-admin exclusion flag is set.
  - Generated exports can be reproduced from stored source records without export-record persistence.
- **Verification:** Migrations apply cleanly to an empty database, seed data creates a usable super admin, and persistence tests pass.

### U3. Implement Auth And Access Control

- **Goal:** Implement teacher self-registration, join-code gated student signup/login, super-admin identity, password hashing, session cookies, and role-scoped access checks.
- **Requirements:** R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R45, R61.
- **Dependencies:** U1, U2.
- **Files:** `src/server/auth/passwords.ts`, `src/server/auth/session.ts`, `src/server/auth/access.ts`, `src/server/routes/auth.ts`, `src/server/routes/admin.ts`, `src/shared/validation/auth.ts`, `src/client/routes/JoinSession.tsx`, `src/client/routes/Login.tsx`, `src/client/routes/Account.tsx`, `tests/server/auth.test.ts`, `tests/server/access.test.ts`.
- **Approach:**
  1. Hash passwords with an OWASP-aligned adaptive algorithm and never store plaintext passwords.
  2. Add hardened HTTP-only session cookies, CSRF protection for state-changing routes, and same-origin or explicit CORS allowlists for API and Socket.IO handshakes.
  3. Add teacher self-registration and login with rate limits, audit logging, and super-admin disable controls that preserve immediate use.
  4. Add student login and student signup only after a valid join code is supplied.
  5. Add one-time password reset codes for teacher-visible students and super-admin reset, preserving the existing student account and history without exposing the old password.
  6. Add nickname-change flows for students and super admin only.
  7. Centralize access checks for teacher-owned sessions, student participation, and super-admin override.
- **Execution note:** Implement privacy and access tests before role screens to avoid UI-driven leakage fixes later.
- **Patterns to follow:** KTD4 owns privacy and server authority; every route should return a role-specific projection.
- **Test scenarios:**
  - Covers AE1. A student can create an account from a valid join code with nickname, password, real name, and boy/girl.
  - Covers AE2. Duplicate nickname signup is rejected.
  - Student signup without a valid join code is rejected.
  - Teacher self-registration creates an immediately usable teacher account.
  - Teacher signup and session creation are rate-limited and audited without adding approval delay.
  - Teacher cannot view sessions owned by another teacher.
  - Student API responses do not include other students' real names or sex category.
  - Teacher cannot change a student nickname; student and super admin can.
  - Teacher-issued reset code preserves an existing student account and does not expose previous password data.
  - Disabled teacher accounts cannot create or manage sessions.
  - Cross-origin state-changing requests and socket handshakes outside the allowlist are rejected.
- **Verification:** Auth and access tests pass and role-projected payloads do not expose private fields outside Product Contract rules.

### U4. Build Game, Matching, Scoring, And Focal-Point Domain Logic

- **Goal:** Implement the full game catalog, payoff presets, random matching modes, score normalization, focal-point grouping, and privacy projection as pure domain logic.
- **Requirements:** R18, R19, R20, R21, R22, R23, R24, R25, R26, R27, R28, R29, R30, R37, R38, R39, R49, R50, R51, R52, R53, R54.
- **Dependencies:** U2.
- **Files:** `src/domain/games/catalog.ts`, `src/domain/games/payoffs.ts`, `src/domain/matching/randomMatching.ts`, `src/domain/scoring/scoreRound.ts`, `src/domain/focal-points/grouping.ts`, `src/domain/privacy/projections.ts`, `src/shared/types/games.ts`, `tests/domain/games.test.ts`, `tests/domain/matching.test.ts`, `tests/domain/scoring.test.ts`, `tests/domain/focal-points.test.ts`, `tests/domain/privacy.test.ts`.
- **Approach:**
  1. Represent each listed game with metadata, explanation text, choice schema, role strategy, payoff display, and scoring function.
  2. Implement known, blind, same-sex, boy-vs-girl, reused-opponent, pair, and class-wide matching modes.
  3. Use the reused-opponent mechanism for odd regular pair-game counts as well as uneven sex-specific counts; the reused student's one choice applies to both matches.
  4. Implement normalized score outputs, default 0 handling for teacher-closed incomplete matches, and the reused-student averaging/capping rule.
  5. Implement exact normalized focal grouping separately from teacher merge groups.
  6. Implement student, teacher, and super-admin projections for game, match, and scoreboard data.
- **Execution note:** Implement this unit test-first because most high-risk behavior can be proven without a server or browser.
- **Patterns to follow:** KTD3 owns domain purity; no database or socket calls should be required to test these functions. Matching tests should inject a seeded random source so odd-count and reused-opponent failures are reproducible.
- **Test scenarios:**
  - Every required game in R18 exists in the catalog with explanation text and payoff display data.
  - Prisoner's Dilemma known and blind variants share payoff logic but differ in identity projection.
  - Matching Pennies produces equal and opposite +10/-10 outcomes.
  - Centipede produces each concrete four-step terminal outcome in the preset table and all outputs remain within 0 through 10.
  - Odd regular pair-game counts create a reused-opponent match, one choice applies to both matches, and reused scoring is averaged and capped.
  - Sex-specific matching handles even counts and uneven counts with reused opponents.
  - Covers AE4. Reused opponent scoring averages multiple match outcomes and caps to -10 through +10.
  - Covers AE8. Focal grouping normalizes exact matches while preserving original submitted answers.
  - Focal prompt scoring caps each question at 5 points and awards more points for larger merged groups.
  - Student projection hides blind opponent nickname when the session reveal toggle is off.
- **Verification:** Domain tests cover every game family, matching mode, focal merge case, and privacy projection rule.

### U5. Implement Sessions, Rounds, Realtime, And Score Accumulation

- **Goal:** Wire server services, API routes, and Socket.IO events for live lobbies, round creation, submissions, match locking, immediate pair results, teacher close, focal-point review, and scoreboard updates.
- **Requirements:** R2, R3, R4, R5, R19, R20, R21, R30, R31, R32, R33, R34, R35, R36, R40, R41, R46, R47, R48, R49, R50, R51, R52, R53, R54.
- **Dependencies:** U2, U3, U4.
- **Files:** `src/server/services/sessionService.ts`, `src/server/services/roundService.ts`, `src/server/services/submissionService.ts`, `src/server/services/scoreboardService.ts`, `src/server/realtime/socketServer.ts`, `src/server/realtime/events.ts`, `src/server/routes/sessions.ts`, `src/server/routes/rounds.ts`, `src/client/realtime/socketClient.ts`, `tests/server/rounds.test.ts`, `tests/realtime/socket-events.test.ts`.
- **Approach:**
  1. Add teacher session creation, rename, high-entropy join-code lookup, code rotation, lobby state, and one-active-session enforcement; expired, archived, deleted, or guessed codes return generic invalid-code responses.
  2. Add round start that creates server-side matches from U4 and broadcasts role-specific state.
  3. Add choice submission with edit-until-lock semantics and lock-on-complete semantics.
  4. Wrap choice submission, match lock, teacher close, score-entry creation, and scoreboard publication in transactional state-machine guards with idempotent socket event emission and unique score-entry constraints.
  5. Add immediate pair result payloads for locked matches without public scoreboard mutation.
  6. Add focal response submission, exact grouping, teacher merge confirmation, score commit, and scoreboard timing under the same round lifecycle.
  7. Add teacher close for missing submissions and round close that commits score entries and updates scoreboards.
  8. Add session-level blind opponent reveal that retroactively changes student projections.
- **Execution note:** Add integration tests around the round state machine before building final screens.
- **Patterns to follow:** Socket.IO rooms are server-only channels; do not rely on client-side filtering for privacy.
- **Test scenarios:**
  - Covers AE3. Turning on blind reveal exposes prior blind opponent nicknames to students while preserving real-name privacy.
  - Covers AE5. A student can change a simultaneous-game choice before the match locks.
  - Covers AE6. A completed match locks and rejects later choice changes.
  - Covers AE7. The public scoreboard does not change while some matches are locked but the round is not closed.
  - Covers AE9. Teacher close defaults missing submission score to 0 and records the missing marker.
  - Simultaneous submissions and close-vs-submit races create one final lock state, one score entry per participant per round, and no duplicate broadcasts.
  - Guessed, expired, archived-session, and rotated join codes are rejected without revealing which condition occurred.
  - Focal answers can be submitted, grouped, teacher-merged, confirmed, scored, and held from the public scoreboard until round close.
  - Realtime student payloads for blind games do not include opponent nickname while reveal is off.
  - Teacher dashboard realtime payloads include pending counts and completed match results for the teacher's own session only.
- **Verification:** API and socket integration tests pass for lobby, round, submission, lock, close, reveal, and scoreboard timing flows.

### U6. Build Teacher, Super-Admin, Export, And Focal Review UI

- **Goal:** Build the teacher-facing and super-admin-facing web screens for running sessions, managing rounds, reviewing focal groups, exporting data, soft-deleting sessions, and disabling teacher accounts.
- **Requirements:** R2, R3, R4, R11, R12, R14, R15, R34, R35, R36, R46, R47, R48, R50, R51, R52, R55, R56, R58, R59, R60, R61.
- **Dependencies:** U3, U4, U5.
- **Files:** `src/client/routes/teacher/Dashboard.tsx`, `src/client/routes/teacher/SessionLobby.tsx`, `src/client/routes/teacher/RoundControl.tsx`, `src/client/routes/teacher/FocalReview.tsx`, `src/client/routes/teacher/Exports.tsx`, `src/client/routes/admin/AdminDashboard.tsx`, `src/server/routes/exports.ts`, `src/server/services/exportService.ts`, `src/server/services/adminService.ts`, `tests/server/export.test.ts`, `tests/server/admin.test.ts`, `tests/client/teacher-ui.test.tsx`.
- **Approach:**
  1. Build teacher dashboard views around the same server state transitions from U5.
  2. Add focal review controls for unreviewed groups, selected groups, merged groups, original-answer visibility, unmerge/undo, empty or singleton groups, and final confirm-scoring state.
  3. Add CSV export generation with private teacher fields, date, missing-close and manual-adjustment markers, and formula-neutralized spreadsheet cells while preserving original stored text.
  4. Add consequence-aware teacher actions for blind reveal, missing-close, round close, and soft deletion: affected-items preview, confirm/cancel, success/error feedback, and post-action state.
  5. Add teacher session delete/archive view backed by soft deletion.
  6. Add super-admin teacher list, disable control, deleted-session visibility, and deleted-session exclusion control.
- **Execution note:** Pair UI tests with server export tests because export privacy cannot be proven by UI snapshots alone.
- **Patterns to follow:** Use compact operational UI, dense but scannable tables, and restrained mobile-responsive controls.
- **Test scenarios:**
  - Teacher can create, rename, start, close, and soft-delete a session they own.
  - Teacher cannot see or export another teacher's session.
  - Focal review merges answer groups while original answers remain visible and exportable.
  - Export includes real name, nickname, sex category, session, date, game, round, role, match identity, choices, score, cumulative total, teacher-closed markers, and manual-adjustment markers.
  - Export neutralizes formula-prefixed focal answers or choices for spreadsheet safety while the review UI and database preserve original submitted text.
  - Blind reveal, missing close, round close, and soft deletion require preview and confirmation before changing visibility, scores, or archive state.
  - Super admin can see teacher-deleted sessions, disable a teacher account, and exclude a deleted session from all-time/global score calculations.
- **Verification:** Teacher/admin UI tests and export integration tests pass; generated CSV is spreadsheet-readable and scoped to the requesting teacher unless super admin is exporting.

### U7. Build Student Mobile Gameplay, Scoreboard, And Profile UI

- **Goal:** Build the student-facing phone UI for gated signup/login, lobby, game play, immediate results, public session scoreboard, own history, and global leaderboard.
- **Requirements:** R1, R5, R6, R7, R8, R9, R13, R16, R17, R20, R21, R27, R28, R29, R31, R33, R40, R42, R43, R44, R45, R49.
- **Dependencies:** U3, U4, U5.
- **Files:** `src/client/routes/student/Join.tsx`, `src/client/routes/student/Lobby.tsx`, `src/client/routes/student/GamePlay.tsx`, `src/client/routes/student/Result.tsx`, `src/client/routes/student/SessionScoreboard.tsx`, `src/client/routes/student/Profile.tsx`, `src/client/routes/student/GlobalLeaderboard.tsx`, `src/client/components/PayoffMatrix.tsx`, `src/client/components/GameTree.tsx`, `src/client/components/ChoiceControls.tsx`, `tests/client/student-ui.test.tsx`, `e2e/student-flow.spec.ts`.
- **Approach:**
  1. Build phone-first routes with large controls, clear state, and no marketing landing page.
  2. Show opponent nickname before choice only when Product Contract rules allow it.
  3. Show payoff matrix or game tree before choice.
  4. Show immediate match result when the server sends a locked result.
  5. Keep public session scoreboard accessible between games and show all-time history/global ranking in profile.
  6. Handle initial loading, reconnecting/offline, submit-in-progress, submit-failed retry, server-rejected choice, match-locked, round-closed, and stale-client refresh states explicitly.
  7. Make payoff matrices, game trees, choice controls, results, and realtime status accessible with keyboard operation, non-visual summaries, large touch targets, and status announcements.
- **Execution note:** Use browser/e2e tests for multi-role student behavior because several privacy issues only appear across two clients.
- **Patterns to follow:** Preserve compact payoff-card readability from the prototype, but use web-native components and responsive CSS.
- **Test scenarios:**
  - Student can create an account through join code and re-enter the same session later.
  - Known-pair game shows opponent nickname before choosing.
  - Blind-pair game hides opponent nickname before and after result while reveal is off.
  - Sex-specific game may reveal sex category but not real name.
  - Simultaneous game choice can be changed before lock and cannot be changed after lock.
  - Public session scoreboard shows nicknames and totals from the last closed round only.
  - Student profile shows own all-time total and global nickname ranking without real names or sex categories.
  - Payoff matrix and game tree components expose understandable accessible names and non-visual summaries.
  - Offline, reconnect, failed-submit, stale-client, and server-rejected states guide the student without exposing private data.
- **Verification:** Student UI tests pass at mobile viewport widths, and e2e tests cover two-student play with known and blind identity modes.

### U8. Add End-To-End Verification, Deployment Shape, And Documentation

- **Goal:** Add cross-role browser tests, production build checks, environment documentation, and deployment-shaped runtime artifacts.
- **Requirements:** R1, R2, R13, R14, R15, R16, R40, R41, R45, R55, R56, R57, R59, R60.
- **Dependencies:** U1 through U7.
- **Files:** `playwright.config.ts`, `e2e/teacher-round.spec.ts`, `e2e/privacy.spec.ts`, `e2e/focal-points.spec.ts`, `.env.example`, `README.md`, `package.json`, `tests/setup.ts`; optional `Dockerfile`.
- **Approach:**
  1. Add Playwright tests that run teacher and multiple student browser contexts through representative flows.
  2. Add privacy-focused e2e tests for real name, sex category, blind reveal, and export boundaries.
  3. Add browser accessibility checks for payoff matrix, game tree, choice controls, result, and realtime status surfaces.
  4. Add environment documentation for `DATABASE_URL`, session secret, port, super-admin seed, and production start.
  5. Add a deployment compatibility checklist for Socket.IO/WebSocket support, HTTP-only cookies, PostgreSQL connectivity, and sticky-session or adapter needs.
  6. Add deployable runtime shape without binding the plan to a specific hosting provider; keep Docker optional until a host choice makes it useful.
- **Execution note:** Prefer full browser validation for final user-visible flows; unit tests alone are not enough for this work.
- **Patterns to follow:** Playwright assertions should use accessible roles and labels that reflect actual student and teacher screens.
- **Test scenarios:**
  - Teacher creates a session, two students join, play a known-pair game, and see immediate pair results.
  - Teacher closes the round and only then the public scoreboard updates.
  - Blind identity remains hidden until teacher enables the session reveal toggle.
  - Teacher exports their session and cannot export another teacher's session.
  - Focal points preserve original answers after teacher merges equivalent groups.
  - Deleted session remains absent from teacher normal view but present in super-admin archive and student all-time score.
  - Super-admin exclusion removes a deleted session from all-time/global score calculations while preserving archive visibility.
  - Deployment documentation names the realtime compatibility checks needed before online hosting.
- **Verification:** Full verification contract passes, README can guide a fresh checkout through setup, and the app has a documented path to online hosting.

---

## Verification Contract

| Gate | Command | Covers | Expected Result |
|---|---|---|---|
| Install | `pnpm install` | U1 through U8 | Dependencies install and lockfile is current |
| Database migration | `pnpm db:migrate` | U2 through U8 | Schema applies to the configured test or dev database |
| Typecheck | `pnpm typecheck` | U1 through U8 | Client, server, shared, and test TypeScript compile |
| Unit and integration tests | `pnpm test` | U2 through U7 | Domain, auth, access, API, export, and realtime tests pass |
| Browser tests | `pnpm test:e2e` | U6 through U8 | Teacher and student multi-client flows pass in Playwright |
| Production build | `pnpm build` | U1, U6, U7, U8 | Client and server production artifacts build |
| Local production smoke | `pnpm start` | U1, U8 | Built app serves the client and API from the Node service |

If the system PATH still lacks Node, run these commands with the bundled workspace Node and pnpm paths used by Codex, then document any PATH assumptions in README.

---

## Definition of Done

- The artifact remains a single implementation-ready unified plan with Product Contract decisions preserved.
- The Expo-native runtime is replaced or made non-primary so the product launches as an online mobile web app.
- All implementation units are completed with their listed tests or documented no-test exceptions.
- Every listed game exists with preset payoff logic and short English explanatory copy.
- Students can sign up through a join code, log in by globally unique nickname and password, join sessions, play rounds, see results, and view public/private scoreboards according to Product Contract rules.
- Teachers can self-register, create one active session, run rounds, see live status, close missing submissions, toggle blind reveal, export results, and soft-delete sessions they own.
- Super admin can see global data, disabled teachers, and teacher-deleted sessions.
- Real names, sex category, blind identities, and teacher-owned exports are protected by server-side access checks and negative tests.
- Session scoreboards update only after teacher round close; pair results remain immediate.
- Focal-point original answers are preserved and teacher-merged groups drive scoring.
- Verification Contract gates pass or have a documented environment blocker.
- README explains local setup, database setup, environment variables, verification commands, and deployment-shaped start.
- Dead-end code from the discarded Expo-native approach is removed from the final diff unless kept only as documented visual reference.
