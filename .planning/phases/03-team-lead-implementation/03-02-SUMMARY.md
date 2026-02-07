---
phase: 03-team-lead-implementation
plan: 02
subsystem: infrastructure
tags: [agent-teams, lifecycle-management, heartbeat, shutdown, mcp, typescript]

# Dependency graph
requires:
  - phase: 03-01
    provides: TeamRegistry singleton, team management types, teammate status tracking
provides:
  - HeartbeatMonitor singleton with 5-minute timeout crash detection
  - ShutdownManager for graceful shutdown with approval/rejection tracking
  - MCP tools: request_teammate_shutdown, get_team_status, cleanup_team
  - Automatic inactive marking for crashed teammates
affects: [03-03, 04-specialized-agents]

# Tech tracking
tech-stack:
  added: []
  patterns: [heartbeat monitoring, graceful shutdown flow, crash detection]

key-files:
  created: [src/lifecycle.ts]
  modified: [src/server.ts]

key-decisions:
  - "5-minute heartbeat timeout for crash detection (300000ms)"
  - "1-minute default monitoring interval (60000ms) for periodic checks"
  - "Shutdown requests use crypto.randomUUID() for unique tracking"
  - "cleanup_team verifies all teammates inactive before stopping monitoring"
  - "Unified tool handler pattern maintained for lifecycle tools"

patterns-established:
  - "HeartbeatMonitor updates lastHeartbeat via TeamRegistry on any teammate activity"
  - "ShutdownManager tracks pending/approved/rejected states for shutdown requests"
  - "Lifecycle tool handlers follow Phase 2 unified pattern (getTools + callTool helpers)"

issues-created: []

# Metrics
duration: 8min
completed: 2026-02-07
---

# Phase 3 Plan 2: Teammate Lifecycle Management Summary

**Heartbeat monitoring with 5-minute timeout, graceful shutdown flow with approval/rejection, and team cleanup capabilities**

## Performance

- **Duration:** 8 min
- **Started:** 2026-02-07T20:18:00Z
- **Completed:** 2026-02-07T20:26:00Z
- **Tasks:** 3
- **Files modified:** 2 (1 created)

## Accomplishments

- Implemented HeartbeatMonitor singleton with configurable monitoring intervals
- Created ShutdownManager for graceful shutdown request tracking with approval/rejection
- Added three lifecycle management MCP tools registered in unified handler pattern
- Automatic crash detection marking teammates inactive after 5-minute heartbeat timeout
- Team cleanup verification ensuring all teammates inactive before resource cleanup

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement heartbeat monitoring and crash detection** - `f237c51` (feat)
2. **Task 2: Implement shutdown request flow with approval/rejection** - (included in Task 1 commit)
3. **Task 3: Register lifecycle management tools in MCP server** - `24c185e` (feat)

## Files Created/Modified

- `src/lifecycle.ts` - HeartbeatMonitor and ShutdownManager singletons with tool handlers (created)
- `src/server.ts` - Registered lifecycle tools in unified handler pattern

## Decisions Made

- **5-minute heartbeat timeout**: Balances crash detection speed with avoiding false positives from temporary network issues
- **1-minute monitoring interval**: Frequent enough for timely detection without excessive overhead
- **crypto.randomUUID() for request IDs**: Standard Node.js UUID generation for unique shutdown tracking
- **Cleanup verification**: Prevents premature resource cleanup by verifying all teammates inactive
- **Unified tool handler pattern**: Maintains consistency with Phase 2 architecture (getLifecycleTools + callLifecycleTool)

## Deviations from Plan

None - plan executed exactly as written. All tasks completed without issues.

## Issues Encountered

None - straightforward implementation following established Phase 2 unified handler pattern.

## Next Phase Readiness

Ready for 03-03-PLAN.md (Message Routing & Coordination). Lifecycle management in place with:
- HeartbeatMonitor operational for crash detection
- ShutdownManager tracking shutdown requests with approval/rejection
- Three MCP tools registered and validated (request_teammate_shutdown, get_team_status, cleanup_team)
- Integration with TeamRegistry for status updates
- Ready for message routing to coordinate shutdown flow with teammates

---
*Phase: 03-team-lead-implementation*
*Completed: 2026-02-07*
