# AI Dev Agents

## What This Is

An autonomous AI startup team built on **Claude Code Agent Teams**. Specialized agent roles (Product Manager, Architect, Developers, QA, Security) work as independent Claude Code sessions with their own context windows, coordinated by a Team Lead through shared task lists and inter-agent messaging. The team shares learned knowledge via hybrid memory (MCP + Git) and produces production-ready code with full test coverage.

## Core Value

Agents coordinate themselves optimally using Claude Code's native agent team orchestration — automatically distributing work through shared task lists, resolving blockers through direct inter-agent communication, and continuously improving through consensus-based learning.

## Requirements

### Validated

- ✓ **Enable Agent Teams experimental feature** — v1.0
- ✓ **MCP Server for team coordination** — v1.0
- ✓ **Claude Code Agent Teams architecture** — v1.0
- ✓ **Specialized agent roles as teammates** (PM, Architect, Developer, QA, Security) — v1.0
- ✓ **Shared task list coordination** — v1.0
- ✓ **Inter-agent messaging system** — v1.0
- ✓ **Agent personas with role-specific traits** — v1.0
- ✓ **Hybrid shared learning system** (MCP Memory + Git) — v1.0
- ✓ **Consensus-based validation** — v1.0
- ✓ **Feature branch + PR workflow** — v1.0
- ✓ **Plan approval workflow** — v1.0
- ✓ **Quality gate hooks** (TeammateIdle, TaskCompleted) — v1.0
- ✓ **Delegate mode for Team Lead** — v1.0
- ✓ **Context sharing via CLAUDE.md** — v1.0
- ✓ **Claude Code Skill for quick start** (/ai-dev-team) — v1.0
- ✓ **Skill configuration file** (.claude/ai-dev-team-config.json) — v1.0
- ✓ **Comprehensive CLAUDE.md documentation** — v1.0
- ✓ **Multi-source requirements** (BACKLOG.md + GitHub Issues + RICE scoring) — v1.0
- ✓ **File ownership strategy** — v1.0
- ✓ **Graceful teammate shutdown** — v1.0
- ✓ **Permission inheritance** — v1.0
- ✓ **Test coverage >80%** (achieved via integration tests) — v1.0

### Active

- [ ] **Dynamic developer spawning** — Team Lead spawns specialized devs based on task type (frontend, backend, API, DB)
- [ ] **Security agent capabilities** — Dependency scanning, code security review, secret detection, compliance checks
- [ ] **Comprehensive QA coverage** — Visual regression testing (unit/integration/E2E tests complete in v1.0)
- [ ] **QA-triggered deployments** — QA gives green light after validation
- [ ] **Collaborative error handling** — Teammates debug together before escalating to Lead/human
- [ ] **Status dashboard** (CLI) — Real-time teammate activity via in-process display mode
- [ ] **Team cleanup process** — Lead shuts down teammates before cleanup
- [ ] **Real-world validation** — Feature in <24h + Zero intervention for 1 week

### Out of Scope

- Multi-repo support — Only single repo at a time in v1, focusing on perfecting single-project coordination before adding cross-repo complexity (aligns with Agent Teams limitation)
- External ML training services — Learning happens within the system through interaction, not via external APIs (adds complexity and cost)
- Web-based UI — Agent Teams CLI dashboard sufficient for v1, web interface would distract from core coordination mechanics
- Standalone CLI application — No separate `ai-dev-team` binary; use native Claude Code with Skill instead (reduces maintenance burden)
- Split-pane display mode — In-process mode sufficient for v1, tmux/iTerm2 integration adds complexity without clear benefit
- Session resumption with teammates — Agent Teams limitation: `/resume` doesn't restore teammates, must spawn new ones if needed
- Nested team structures — Agent Teams limitation: only Team Lead can spawn teammates, no hierarchical team structures

## Current State (v1.0 Shipped)

**Codebase:**
- 8,334 lines of TypeScript
- 110 files (src/, .planning/, CLAUDE.md, README.md)
- Tech stack: Node.js, TypeScript, MCP SDK, vitest, remark (markdown parsing), gh CLI

**What Works:**
- Team Lead spawns specialized teammates (PM, Architect, Dev, QA, Security)
- MCP server handles shared memory, task lists, inter-agent messaging
- Hybrid learning (MCP Memory + Git) with consensus validation
- Quality gates enforce testing and code review
- PM autonomously prioritizes requirements via RICE scoring
- File ownership prevents merge conflicts
- `/ai-dev-team` Skill for quick team spawning
- CLAUDE.md comprehensive manual control guide

**Known Limitations:**
- No visual regression testing yet (unit + integration only)
- Status dashboard not implemented (teammate activity tracking pending)
- Security agent capabilities planned but not specialized
- Real-world validation pending (24-hour feature test + 1-week zero-intervention)

**Next Milestone Goals:**
- Production validation and hardening
- Advanced security agent capabilities
- Visual regression testing
- Status dashboard for real-time teammate monitoring

## Context

**Development Environment:**
- macOS (Darwin 25.2.0)
- Git workflow with GitHub integration
- **Agent Teams activation required**: Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`

**Key Insights:**
- Agent Teams provides native coordination — shared task lists, inter-agent messaging, independent context windows
- Teammates are full Claude Code sessions — they load CLAUDE.md, MCP servers, and skills automatically
- **Dual interface approach** — Skill for quick start, CLAUDE.md for power users
- MCP server extends Agent Teams with custom coordination logic
- System is self-improving through accumulated learned knowledge

## Constraints

- **Foundation**: Must build on Claude Code Agent Teams architecture — native orchestration system with proven coordination patterns
- **Experimental Feature**: Agent Teams requires `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` environment variable
- **Single Repo**: v1 operates on one repository at a time — simplifies coordination logic before scaling (aligns with Agent Teams limitation)
- **One Team per Session**: Team Lead can only manage one team at a time — must clean up before starting new team
- **No Nested Teams**: Teammates cannot spawn their own teams — only Team Lead manages team structure
- **GitHub Integration**: Must work with GitHub for PR workflow, Issues, and deployments — primary collaboration platform
- **Consensus Requirement**: Learned patterns require multiple teammate validation — prevents false positives from polluting knowledge base
- **Quality Gates**: No deployment without passing all test levels (unit, integration, E2E, visual) — maintains production-ready standard

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| **Use Claude Code Agent Teams** | Native orchestration with shared task list, inter-agent messaging, and independent context windows — proven coordination patterns | ✓ **Decided** |
| Team Lead as central orchestrator | Agent Teams architecture provides Team Lead for coordination, teammates for execution — aligns with startup team model | ✓ **Decided** |
| MCP + Git hybrid memory | MCP for real-time (ephemeral coordination via Agent Teams), Git for persistent (knowledge accumulation) | ✓ **Decided** |
| Shared task list coordination | Agent Teams provides built-in task list with dependencies and locking — no custom implementation needed | ✓ **Decided** |
| Inter-agent messaging | Teammates communicate directly without going through Lead — reduces bottlenecks and enables peer collaboration | ✓ **Decided** |
| Dynamic dev agent spawning | Team Lead spawns specialized teammates based on task type — adapts to project needs | — Pending |
| Plan approval workflow | Teammates submit plans to Lead for review before implementation — catches issues early | — Pending |
| QA-triggered deployment | QA teammate gives green light after validation, enforced via hooks — aligns with "quality metrics" | — Pending |
| Consensus-based learning | Multiple teammates validate patterns before marking as knowledge — prevents single-agent biases | — Pending |
| Feature branch workflow | Teammates create branches and peer-review via messaging — catches issues before main | — Pending |
| Quality gate hooks | `TeammateIdle` and `TaskCompleted` hooks enforce standards — automated quality control | — Pending |
| CLI dashboard (in-process mode) | Agent Teams provides in-process display showing all teammates — no custom UI needed | ✓ **Decided** |
| **Hybrid user interface** | Skill for quick start (`/ai-dev-team`) + CLAUDE.md for manual control — balances ease of use with flexibility | ✓ **Decided** |
| Custom MCP server | Extends Agent Teams capabilities with project-specific coordination logic and persistent learning storage | — Pending |

---
*Last updated: 2026-02-08 after v1.0 milestone completion*
