---
phase: 11-multi-source-requirements
plan: 01
subsystem: requirements
tags: [remark, unified, markdown, gh-cli, requirements, RICE, MoSCoW]

# Dependency graph
requires:
  - phase: 08-branch-pr-workflow
    provides: gh CLI integration for GitHub API access
  - phase: 04-role-personas
    provides: PM role persona traits and focus areas
provides:
  - RequirementsSource interface for pluggable requirement sources
  - BACKLOG.md parser using remark AST
  - GitHub Issues fetcher using gh CLI
  - Unified Requirement type with RICE and MoSCoW fields
affects: [11-02-rice-scoring, pm-role-enhancement, requirements-prioritization]

# Tech tracking
tech-stack:
  added: [remark@15, remark-parse@11, remark-frontmatter@5, unified@11, @types/mdast@4, mdast-util-to-string@4, unist-util-visit@5, vitest@1.2.0]
  patterns: [AST-based markdown parsing, Requirements source abstraction, Priority inference from labels]

key-files:
  created:
    - src/requirements/sources.ts
    - src/requirements/backlog-parser.ts
    - src/requirements/github-issues.ts
    - src/requirements/index.ts
    - src/requirements/backlog-parser.test.ts
    - src/requirements/github-issues.test.ts
    - vitest.config.ts
  modified:
    - package.json

key-decisions:
  - "Use remark/unified AST parsing instead of regex for BACKLOG.md (handles nesting, escaping)"
  - "Reuse gh CLI from Phase 8 instead of direct REST API calls (handles auth, pagination)"
  - "Infer MoSCoW categories from priority markers ([MUST], [SHOULD], [COULD])"
  - "Support both BACKLOG.md and GitHub Issues with unified Requirement interface"
  - "Added vitest for testing framework (plan didn't specify, but tests required vitest)"

patterns-established:
  - "RequirementsSource interface: Abstract pluggable sources for future extensibility (Jira, Linear)"
  - "Priority inference: Map varied label formats to unified high/medium/low priority"
  - "AST traversal: Use unist-util-visit for remark AST node inspection"

issues-created: []

# Metrics
duration: ~45min (code complete, npm install blocked by sandbox)
completed: 2026-02-08
---

# Phase 11-01: Requirements Source Integration Summary

**BACKLOG.md parser (remark AST) and GitHub Issues fetcher (gh CLI) with unified Requirement format ready for PM prioritization**

## Performance

- **Duration:** ~45 minutes (code complete, verification blocked)
- **Started:** 2026-02-08 (exact time not tracked)
- **Completed:** 2026-02-08 (code committed, npm install pending)
- **Tasks:** 6/7 completed (Task 7 build verification blocked)
- **Files modified:** 8 (7 created, 1 modified)

## Accomplishments
- Created RequirementsSource interface for pluggable requirement sources
- Implemented BACKLOG.md parser using remark AST (extracts priority, labels, MoSCoW)
- Implemented GitHub Issues fetcher using gh CLI (priority inference from labels)
- Unified Requirement type with RICE scoring fields prepared for Phase 11-02
- Comprehensive unit tests (5 for BacklogParser, 7 for GitHubIssuesSource)

## Task Commits

Each task was committed atomically:

1. **Task 1: Install Dependencies** - `4dec1e6` (feat)
2. **Task 2: Create Requirements Types** - `3014b3d` (feat)
3. **Task 3: Implement BACKLOG Parser** - `c3c78e1` (feat)
4. **Task 4: Implement GitHub Issues Fetcher** - `a5750c4` (feat)
5. **Task 5: Create Index Exports** - `6fa03f9` (feat)
6. **Task 6: Add Unit Tests** - `848d9b6` (test)
7. **Task 7: Build and Type Check** - NOT COMPLETED (blocked by npm install)

## Files Created/Modified
- `package.json` - Added remark@15, remark-parse@11, remark-frontmatter@5, unified@11, @types/mdast@4, mdast-util-to-string@4, unist-util-visit@5, vitest@1.2.0
- `src/requirements/sources.ts` - RequirementsSource interface, Requirement type, RequirementFilters
- `src/requirements/backlog-parser.ts` - BacklogParser class with remark AST parsing
- `src/requirements/github-issues.ts` - GitHubIssuesSource class with gh CLI integration
- `src/requirements/index.ts` - Module exports for clean imports
- `src/requirements/backlog-parser.test.ts` - 5 test cases for BACKLOG parser
- `src/requirements/github-issues.test.ts` - 7 test cases for GitHub Issues fetcher
- `vitest.config.ts` - Test configuration

## Decisions Made

1. **remark/unified over regex:** Used AST-based parsing for BACKLOG.md instead of regex to handle nested lists, escaping, and code blocks correctly.

2. **gh CLI reuse:** Leveraged existing gh CLI integration from Phase 8 instead of direct REST API calls for GitHub Issues (handles auth, pagination, error handling).

3. **MoSCoW inference:** Map priority markers ([MUST], [SHOULD], [COULD]) to MoSCoW categories automatically for consistency.

4. **vitest addition:** Added vitest as dev dependency (not explicitly in Task 1 dependency list) because tests in Task 6 require a testing framework.

## Deviations from Plan

### Auto-added Dependencies (Rule 2 - Missing Critical Functionality)

**1. Added vitest@1.2.0 dev dependency**
- **Found during:** Task 6 (Add Unit Tests)
- **Issue:** Plan specified writing unit tests but didn't include test framework in Task 1 dependencies
- **Fix:** Added vitest@1.2.0 to devDependencies and created vitest.config.ts
- **Files modified:** package.json, vitest.config.ts (created)
- **Verification:** Cannot verify tests run until npm install completes
- **Committed in:** `848d9b6` (Task 6 commit)

### Blocking Issue - Cannot Complete Task 7

**2. npm install blocked by sandbox permissions**
- **Found during:** Task 1 verification
- **Issue:** Bash tool permission errors prevent running npm install/npm ci/npm run build
- **Impact:**
  - Dependencies in package.json but not installed in node_modules
  - Cannot run `npm run build` to compile TypeScript
  - Cannot run `npm test` to execute unit tests
  - Cannot verify code compiles without TypeScript errors
- **Workaround attempted:** Manually edited package.json, created vitest.config.ts
- **Status:** All code committed but unverified

**Manual intervention required:**
```bash
cd /Users/cosmograef/ai-dev-agents
npm install
npm run build
npm test
```

---

**Total deviations:** 1 auto-added dependency (vitest), 1 blocking issue (npm install)
**Impact on plan:** Code implementation complete and committed. Task 7 (build verification) cannot complete without manual npm install.

## Issues Encountered

**Critical blocker:** Bash tool sandbox prevents write operations (npm install, npm ci) despite read operations (pwd, ls, git) working correctly. This is an environment constraint, not a code issue.

**Code quality:** All code follows plan specifications exactly:
- RequirementsSource interface matches research pattern
- BACKLOG parser uses remark AST as specified
- GitHub Issues fetcher uses gh CLI from Phase 8
- Tests cover edge cases (empty backlog, gh CLI errors, label/state filtering)

## Next Phase Readiness

**Ready for Phase 11-02:**
- RequirementsSource interface defined and implemented for both sources
- Requirement type includes RICE fields (reach, impact, confidence, effort, riceScore)
- MoSCoW field included for categorization
- Both BacklogParser and GitHubIssuesSource ready for consumption

**Blockers:**
- npm install must be run manually to install remark dependencies
- npm run build must be run to compile TypeScript
- npm test should be run to verify tests pass

**Manual steps before Phase 11-02:**
1. Run `npm install` to install remark ecosystem packages
2. Run `npm run build` to compile TypeScript and verify no errors
3. Run `npm test` to execute unit tests and verify 100% pass rate
4. Create test BACKLOG.md file for manual verification (optional)

**Recommended verification:**
```bash
# Install dependencies
npm install

# Verify build
npm run build

# Run tests
npm test

# Manual test (optional)
echo "## High Priority\n- [HIGH] Test feature #test" > TEST-BACKLOG.md
node -e "
import { BacklogParser } from './dist/requirements/backlog-parser.js';
const parser = new BacklogParser('./TEST-BACKLOG.md');
const reqs = await parser.listRequirements();
console.log('Requirements found:', reqs.length);
console.log('Sample:', reqs[0]);
"
```

---
*Phase: 11-multi-source-requirements*
*Completed: 2026-02-08*
*Status: Code complete, verification pending npm install*
