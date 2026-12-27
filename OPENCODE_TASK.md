# OPENCODE_TASK.md

## Project Objective

Evolve the existing `latihan-cpns` repository into a reliable personal CPNS preparation platform that can run locally and work offline.

The project should prioritize helping the owner prepare effectively for SKD and, where relevant, SKB. It is a study tool, not an official CAT/SSCASN system. Do not imply affiliation with BKN, SSCASN, or any government institution.

## Mandatory Working Rules

1. **Inspect before editing.** Start by auditing the existing repository and understanding its structure, current behavior, and dependencies.
2. **Preserve working features.** Do not rewrite the application from scratch or remove existing functionality without a clear reason and explicit approval.
3. **Work incrementally.** Make small, coherent changes. Avoid unrelated refactoring.
4. **Do not invent official rules.** Never fabricate CPNS regulations, SKD/SKB formats, passing grades, scoring formulas, question counts, or exam durations.
5. **Make rules configurable and traceable.** Any exam configuration or scoring rule must be tied to a source and version/date. If a rule has not been verified, label it as configurable or illustrative.
6. **Keep it local-first.** The application should work without an account, backend, cloud service, or internet connection after its assets and question data are available.
7. **Explain meaningful changes.** After each implementation phase, report files changed, behavior added or changed, tests performed, and known limitations.
8. **Do not claim tests passed unless they were actually run.**

## Technology Constraints

Prefer the repository's existing stack and conventions.

Target direction, only where compatible with the current project:

- HTML5
- CSS3
- Vanilla JavaScript
- IndexedDB for structured local data
- Service Worker for offline support
- Modular JavaScript where it improves maintainability

Avoid introducing these unless explicitly requested or justified by a concrete technical limitation:

- React, Next.js, Vue, or another frontend framework
- ASP.NET Core or another backend
- Authentication and user accounts
- Cloud databases or synchronization
- Paid services or APIs
- Large dependencies for features that can be implemented simply

Do not add a build system merely for architectural fashion. Keep setup and usage straightforward.

## Product Scope

### 1. Dashboard

Provide a concise overview of the user's preparation:

- Available question counts by section: TWK, TIU, and TKP
- Recent practice and exam activity
- Latest exam result
- Progress and accuracy trends, when enough data exists
- Weak topics that need attention
- A clear route to start practice or a simulated exam

Do not display fabricated statistics. Show an empty state when there is not enough data.

### 2. Question Bank

Organize questions by:

- Section: TWK, TIU, TKP
- Topic and subtopic
- Difficulty, if available
- Question source/reference
- Explanation and answer rationale

Each question should support the fields appropriate to its type, such as:

- Stable ID
- Section
- Topic/subtopic
- Question text
- Answer options
- Correct answer or scoring weights
- Explanation
- Source/reference
- Creation/update metadata

For TKP, support weighted answer options rather than assuming there is only one correct answer.

Provide a maintainable way to add, edit, import, export, and validate question data. Do not silently accept malformed imports or duplicate IDs.

### 3. CAT-Style Exam Simulator

Build an exam experience that supports:

- Configurable exam sections and question selection
- Configurable duration and scoring rules
- Countdown timer
- Question navigation
- Question palette showing answered, unanswered, and marked-for-review states
- Mark/unmark for review
- Previous/next navigation
- Answer persistence during the session
- Automatic submission when time expires
- Confirmation before manual submission
- Result summary after submission

Use an absolute end timestamp for the timer rather than relying only on decrementing a counter. This prevents timer drift when the page is suspended or refreshed.

Persist an active exam session so a page refresh does not silently erase progress. Handle expired sessions consistently.

The simulator must clearly identify whether a configuration is an official, source-verified configuration or a user-defined practice configuration.

### 4. Scoring Engine

Keep scoring logic separate from the user interface.

Requirements:

- Support different scoring behavior for TWK, TIU, and TKP.
- Make scoring rules configurable and versioned.
- Record which scoring configuration was used for each completed exam.
- Keep raw answers and calculated results so results can be recalculated if necessary.
- Explain the calculation in the result view.

Do not hardcode a passing threshold or present an illustrative threshold as an official one. Store the source, effective date, and configuration version for any official rule.

### 5. Practice Mode

Keep practice sessions separate from simulated exam sessions.

Practice mode should support:

- Practice by section or topic
- Immediate or deferred feedback
- Explanations after answering
- Optional question randomization
- Session summaries

Do not mix practice-mode scores with formal simulated-exam history unless the UI clearly distinguishes them.

### 6. Analytics and Progress

When sufficient data exists, provide:

- Accuracy by section
- Accuracy by topic/subtopic
- Historical score trends
- Average response time, if recorded reliably
- Frequently missed topics
- Progress across practice sessions and simulated exams

Avoid misleading charts from very small datasets. Explain what each metric means.

### 7. Mistake Journal

Allow the user to review questions they answered incorrectly or want to revisit.

Store useful context, including:

- Question ID and a snapshot or stable reference to the question
- User's selected answer
- Correct answer or TKP scoring weights
- Explanation
- Section and topic
- Date of the attempt
- Review status or notes

The journal should make it easy to revisit recurring mistakes.

### 8. Local Data, Backup, and Import/Export

Use IndexedDB for structured application data if appropriate for the existing architecture.

Provide:

- Export/backup of question data and user progress
- Import with schema validation
- Clear error messages for invalid files
- Duplicate-ID handling
- A documented backup format/version

Do not erase existing user data during upgrades. If a schema migration is needed, make it explicit and safe.

### 9. Offline Support

If the project structure allows it, implement a Service Worker to cache the application shell and required static assets.

Requirements:

- The app should remain usable offline after the first successful load.
- Handle cache versioning and updates.
- Do not cache sensitive or unnecessary data.
- Provide a clear offline or update status where useful.

## Suggested Data Stores

Adapt these to the existing implementation; do not create them blindly.

- `questions`
- `examinations`
- `examinationAnswers`
- `practiceSessions`
- `mistakes`
- `settings`

Use stable IDs and explicit schema versions. Keep data access code separate from UI rendering.

## Quality and Testing Requirements

At minimum, verify:

- Application starts and loads without console errors.
- Existing features still work after changes.
- Timer behavior is correct across refresh and tab suspension.
- Answers persist during an active exam.
- Manual and automatic submission work.
- TWK/TIU/TKP scoring follows the selected configuration.
- TKP weighted scoring is handled correctly.
- Import validation rejects malformed data safely.
- Exported data can be imported again.
- Offline behavior works after the first load, if Service Worker support is implemented.
- Empty states and error states are usable.

Add automated tests where the current project setup makes them practical. Otherwise, provide a clear manual test checklist and state which checks were actually performed.

## Implementation Roadmap

### Phase 0 — Repository Audit

Audit the entire existing repository before changing source code.

Inspect:

- Project structure and entry points
- HTML, CSS, and JavaScript files
- Existing features and user flows
- Current question data and its format
- Local storage or persistence mechanisms
- Dependencies and external assets
- Existing bugs, duplicated logic, and maintainability risks
- Accessibility and responsive behavior

Deliver:

1. A concise description of the current architecture.
2. An inventory of existing features.
3. Issues grouped by severity: critical, high, medium, and low.
4. A proposed target structure that fits the existing project.
5. A phased implementation plan.
6. Risks, assumptions, and questions that need the owner's decision.

**Phase 0 is audit-only. Do not modify source files until the audit and plan have been presented and approved.**

### Phase 1 — Stabilization and Refactoring

After approval:

- Fix critical defects.
- Separate data, scoring, and UI responsibilities where useful.
- Improve naming and remove duplicated logic carefully.
- Preserve existing behavior.
- Add basic validation and error handling.

### Phase 2 — Exam Experience

- Improve exam configuration.
- Implement reliable timer behavior.
- Add question palette and review markers.
- Persist active exam sessions.
- Improve submission and result flows.

### Phase 3 — Question Management

- Improve question-bank organization.
- Add safe import/export.
- Add validation and duplicate detection.
- Support question explanations and references.

### Phase 4 — Scoring and Analytics

- Separate and test scoring logic.
- Add versioned scoring configurations.
- Add progress analytics and the Mistake Journal.

### Phase 5 — Offline Support and Polish

- Add Service Worker support if appropriate.
- Improve responsive layouts and accessibility.
- Improve empty, loading, success, and error states.
- Update project documentation.

## UI/UX Direction

Use a clean, focused interface designed for repeated study sessions.

Priorities:

- Readable question text and answer options
- Clear distinction between selected, answered, unanswered, and review-marked questions
- Minimal distraction during exams
- Responsive layout for desktop and mobile
- Keyboard accessibility where practical
- Consistent spacing, typography, and component behavior

Do not redesign the entire interface before understanding the current one. Preserve visual elements that already work.

## Documentation

Keep the README accurate and useful. Document:

- Project purpose and non-official status
- Requirements and how to run locally
- Offline behavior and limitations
- Question data format
- Backup/import/export process
- How scoring configurations are defined and sourced
- Known limitations

## First Assignment for OpenCode

Read this file completely, then execute **Phase 0 — Repository Audit only**.

Inspect the actual repository before making assumptions. Do not modify, create, delete, or reformat source files during this first assignment.

Return the audit findings and proposed implementation plan. Wait for approval before proceeding to Phase 1.
