# Roadmap: AI Dev Agents

## Overview

Build an autonomous AI startup team using Claude Code Agent Teams architecture. The journey starts with enabling the experimental feature and building the MCP coordination layer, then implements the Team Lead and specialized teammate roles (PM, Architect, Devs, QA, Security). Add hybrid learning (MCP + Git), plan approval workflow, quality gates, and PR coordination. Finally, create a Skill for easy team spawning and comprehensive documentation for manual control. The system coordinates itself through shared task lists and inter-agent messaging, continuously improving through consensus-based learning.

## Domain Expertise

None (general software engineering project using Claude Code Agent Teams)

## Phases

- [x] **Phase 1: Foundation & Setup** - Enable Agent Teams, scaffold MCP server, initialize project structure (Completed: 2026-02-07)
- [x] **Phase 2: MCP Server Core** - Shared memory management, task list coordination, inter-agent messaging (Completed: 2026-02-07)
- [x] **Phase 3: Team Lead Implementation** - Team spawning logic, delegate mode, teammate lifecycle management (Completed: 2026-02-07)
- [x] **Phase 4: Specialized Teammate Roles** - PM, Architect, Developer, QA, Security personas with spawn prompts (Completed: 2026-02-07)
- [x] **Phase 5: Hybrid Learning System** - MCP Memory integration, Git-based knowledge persistence, consensus validation (Completed: 2026-02-07)
- [x] **Phase 6: Plan Approval Workflow** - Teammates in plan mode, Lead review/approval, feedback iteration (Completed: 2026-02-07)
- [x] **Phase 7: Quality Gate Hooks** - TeammateIdle and TaskCompleted hooks with enforcement logic (Completed: 2026-02-07)
- [x] **Phase 8: Feature Branch & PR Workflow** - Branch creation, peer review messaging, merge coordination (Completed: 2026-02-08)
- [x] **Phase 9: Claude Code Skill** - /ai-dev-team skill with auto-spawn and config file handling (Completed: 2026-02-08)
- [x] **Phase 10: CLAUDE.md Documentation** - Manual control instructions, advanced patterns, troubleshooting guide (Completed: 2026-02-08)
- [x] **Phase 11: Multi-source Requirements** - BACKLOG.md + GitHub Issues integration, PM prioritization (Completed: 2026-02-08)
- [x] **Phase 12: Integration & Polish** - File ownership strategy, graceful shutdown, end-to-end testing (Completed: 2026-02-08)

## Phase Details

### Phase 1: Foundation & Setup
**Goal**: Enable Agent Teams experimental feature, create MCP server skeleton, initialize project structure with package.json and TypeScript config
**Depends on**: Nothing (first phase)
**Research**: Unlikely (project setup, established patterns)
**Status**: Complete (2026-02-07)

Plans:
- [x] 01-01: Enable Agent Teams & Initialize Project ✓
- [x] 01-02: MCP Server Scaffold ✓

### Phase 2: MCP Server Core
**Goal**: Build custom MCP server handling shared memory, task list coordination beyond Agent Teams built-in capabilities, and inter-agent messaging infrastructure
**Depends on**: Phase 1
**Research**: Likely (new MCP server architecture)
**Research topics**: MCP SDK/protocol documentation, MCP server scaffolding patterns, TypeScript MCP server implementation examples
**Status**: Complete (2026-02-07)

Plans:
- [x] 02-01: Shared Memory Resource ✓
- [x] 02-02: Task List Resource ✓
- [x] 02-03: Inter-agent Messaging ✓

### Phase 3: Team Lead Implementation
**Goal**: Implement Team Lead agent that spawns teammates, routes messages, operates in delegate mode (coordination only), and manages teammate lifecycle
**Depends on**: Phase 2
**Research**: Likely (Agent Teams API)
**Research topics**: Claude Code Agent Teams spawn API (current docs), teammate management patterns, message routing implementation
**Plans**: TBD

Plans:
- [ ] (Plans will be defined during phase planning)

### Phase 4: Specialized Teammate Roles
**Goal**: Define agent personas (PM cautious, Dev pragmatic, QA thorough, Security paranoid) with role-specific spawn prompts and behaviors
**Depends on**: Phase 3
**Research**: Unlikely (spawn prompts are internal configuration)
**Status**: Complete (2026-02-07)

Plans:
- [x] 04-01: Define role personas and integrate with spawn_teammate tool ✓

### Phase 5: Hybrid Learning System
**Goal**: Integrate MCP Memory for real-time coordination and Git-based persistent knowledge storage with consensus-based validation across multiple teammates
**Depends on**: Phase 4
**Research**: Completed
**Status**: Complete (2026-02-07)

Plans:
- [x] 05-01: MCP Memory Integration ✓
- [x] 05-02: Git-Based Persistence Layer ✓
- [x] 05-03: Consensus Validation Workflow ✓

### Phase 6: Plan Approval Workflow
**Goal**: Enable teammates to work in plan mode, submit plans to Team Lead for review, handle approval/rejection with feedback iteration
**Depends on**: Phase 5
**Research**: Unlikely (internal coordination logic)
**Status**: Complete (2026-02-07)

Plans:
- [x] 06-01: Plan Approval State Management & MCP Tools ✓

### Phase 7: Quality Gate Hooks
**Goal**: Implement Claude Code hooks (TeammateIdle, TaskCompleted) that enforce quality standards, prevent completion on failing tests, and maintain code review requirements
**Depends on**: Phase 6
**Research**: Likely (hooks system)
**Research topics**: Claude Code hooks API documentation, TeammateIdle hook patterns, TaskCompleted hook implementation
**Status**: Complete (2026-02-07)

Plans:
- [x] 07-01: Hooks Infrastructure & TeammateIdle ✓
- [x] 07-02: TaskCompleted Hook Implementation ✓

### Phase 8: Feature Branch & PR Workflow
**Goal**: Enable teammates to create feature branches, submit PRs, peer-review each other's code via direct messaging, and coordinate merges
**Depends on**: Phase 7
**Research**: Unlikely (established Git patterns)
**Status**: Complete (2026-02-08)

Plans:
- [x] 08-01: Branch Management Infrastructure ✓
- [x] 08-02: Peer Review Infrastructure ✓
- [x] 08-03: GitHub PR Workflow ✓

### Phase 9: Claude Code Skill
**Goal**: Create /ai-dev-team skill that auto-spawns full team with predefined roles, reads .claude/ai-dev-team-config.json for customization
**Depends on**: Phase 8
**Research**: Completed (Discovery phase)
**Status**: Complete (2026-02-08)

Plans:
- [x] 09-01: Skill Structure & Configuration ✓
- [x] 09-02: Reference Documentation & Examples ✓

### Phase 10: CLAUDE.md Documentation
**Goal**: Write comprehensive CLAUDE.md with manual team control instructions, advanced usage patterns, troubleshooting guide for power users
**Depends on**: Phase 9
**Research**: Unlikely (documentation writing)
**Status**: Complete (2026-02-08)

Plans:
- [x] 10-01: CLAUDE.md Manual Control Documentation ✓

### Phase 11: Multi-source Requirements
**Goal**: Integrate BACKLOG.md parsing and GitHub Issues API, enable PM teammate to autonomously prioritize from multiple sources
**Depends on**: Phase 10
**Research**: Completed (11-RESEARCH.md, PM-ENHANCEMENTS.md)
**Research topics**: GitHub Issues API (current endpoints), BACKLOG.md parsing patterns, prioritization logic
**Status**: Complete (2026-02-08)

Plans:
- [x] 11-01: Requirements Source Integration (remark parser + gh CLI) ✓
- [x] 11-02: Prioritization & PM MCP Tools (RICE scoring + 5 tools) ✓
- [x] 11-03: PM Role Enhancement (spawn prompt + CLAUDE.md) ✓

### Phase 12: Integration & Polish
**Goal**: Implement file ownership strategy to avoid conflicts, graceful teammate shutdown with approval/reject, permission inheritance, comprehensive end-to-end testing
**Depends on**: Phase 11
**Research**: Unlikely (testing and refinement)
**Status**: Complete (2026-02-08)

Plans:
- [x] 12-01: File Ownership Strategy ✓
- [x] 12-02: Shutdown & Permission Testing ✓
- [x] 12-03: End-to-End Integration Tests ✓

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation & Setup | 2/2 | Complete | 2026-02-07 |
| 2. MCP Server Core | 3/3 | Complete | 2026-02-07 |
| 3. Team Lead Implementation | 3/3 | Complete | 2026-02-07 |
| 4. Specialized Teammate Roles | 1/1 | Complete | 2026-02-07 |
| 5. Hybrid Learning System | 3/3 | Complete | 2026-02-07 |
| 6. Plan Approval Workflow | 1/1 | Complete | 2026-02-07 |
| 7. Quality Gate Hooks | 2/2 | Complete | 2026-02-07 |
| 8. Feature Branch & PR Workflow | 3/3 | Complete | 2026-02-08 |
| 9. Claude Code Skill | 2/2 | Complete | 2026-02-08 |
| 10. CLAUDE.md Documentation | 1/1 | Complete | 2026-02-08 |
| 11. Multi-source Requirements | 3/3 | Complete | 2026-02-08 |
| 12. Integration & Polish | 3/3 | Complete | 2026-02-08 |
