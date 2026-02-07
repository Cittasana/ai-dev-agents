# AI Dev Agents

## What This Is

An autonomous AI startup team built on **Claude Code Agent Teams**. Specialized agent roles (Product Manager, Architect, Developers, QA, Security) work as independent Claude Code sessions with their own context windows, coordinated by a Team Lead through shared task lists and inter-agent messaging. The team shares learned knowledge via hybrid memory (MCP + Git) and produces production-ready code with full test coverage.

## Core Value

Agents coordinate themselves optimally using Claude Code's native agent team orchestration — automatically distributing work through shared task lists, resolving blockers through direct inter-agent communication, and continuously improving through consensus-based learning.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] **Enable Agent Teams experimental feature** — Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` in environment or settings.json
- [ ] **MCP Server for team coordination** — Custom MCP server handling shared memory, task list, and inter-agent messaging beyond built-in Agent Teams capabilities
- [ ] **Claude Code Agent Teams architecture** — Team Lead spawns teammates as independent Claude Code sessions, each with own context window
- [ ] **Specialized agent roles as teammates**: Product Manager, Architect, Developer(s), QA/Tester, Security Agent (each as separate Claude Code session)
- [ ] **Shared task list coordination** — teammates self-claim tasks with automatic dependency resolution and file-based locking
- [ ] **Inter-agent messaging system** — teammates communicate directly with each other without going through Team Lead
- [ ] **Dynamic developer spawning** — Team Lead spawns specialized developers based on task type (frontend, backend, API, DB, etc.)
- [ ] **Agent personas with role-specific traits** — PM is cautious, Dev is pragmatic, QA is thorough, Security is paranoid (implemented via spawn prompts)
- [ ] **Hybrid shared learning system** — MCP Memory for real-time inter-agent coordination + Git-based persistent knowledge accumulation
- [ ] **Learning content includes**: code patterns, error fixes, project context, team communication patterns (accessible to all teammates)
- [ ] **Consensus-based validation** — multiple teammates review and confirm patterns before marking as validated knowledge
- [ ] **Feature branch + PR workflow** — teammates create branches, submit PRs, peer-review each other's code using direct messaging
- [ ] **Plan approval workflow** — teammates work in plan mode, submit plans to Team Lead for approval before implementation
- [ ] **Security agent capabilities**: dependency scanning, code security review, secret detection, compliance checks
- [ ] **Comprehensive QA coverage**: unit tests, integration tests, E2E tests, visual regression testing
- [ ] **QA-triggered deployments** — QA agent gives green light after validation
- [ ] **Collaborative error handling** — teammates message each other to debug before escalating to Team Lead or human
- [ ] **Quality gate hooks** — `TeammateIdle` and `TaskCompleted` hooks enforce quality standards (code review, tests passing)
- [ ] **Delegate mode for Team Lead** — Lead focuses purely on coordination without implementing code itself
- [ ] **Context sharing via CLAUDE.md** — project-specific guidance loaded by all teammates from working directory
- [ ] **Claude Code Skill for quick start** — `/ai-dev-team` skill spawns full team with predefined roles automatically
- [ ] **Skill configuration file** — `.claude/ai-dev-team-config.json` for customizing team composition, roles, and spawn prompts
- [ ] **Comprehensive CLAUDE.md documentation** — manual team control instructions for advanced use cases and customization
- [ ] **Multi-source requirements**: User input + BACKLOG.md + GitHub Issues, PM teammate prioritizes autonomously
- [ ] **Status dashboard** (CLI) showing real-time teammate activity via in-process or split-pane display modes
- [ ] **File ownership strategy** — task assignment ensures each teammate owns different files to avoid edit conflicts
- [ ] **Team cleanup process** — Lead shuts down all teammates before running cleanup to remove shared resources
- [ ] **Graceful teammate shutdown** — teammates can approve/reject shutdown requests with explanations
- [ ] **Permission inheritance** — teammates start with Lead's permission settings (can be adjusted individually after spawn)
- [ ] **Success metrics**: Feature in <24h + Zero intervention for 1 week + Test coverage >80%

### Out of Scope

- Multi-repo support — Only single repo at a time in v1, focusing on perfecting single-project coordination before adding cross-repo complexity (aligns with Agent Teams limitation)
- External ML training services — Learning happens within the system through interaction, not via external APIs (adds complexity and cost)
- Web-based UI — Agent Teams CLI dashboard sufficient for v1, web interface would distract from core coordination mechanics
- Standalone CLI application — No separate `ai-dev-team` binary; use native Claude Code with Skill instead (reduces maintenance burden)
- Split-pane display mode — In-process mode sufficient for v1, tmux/iTerm2 integration adds complexity without clear benefit
- Session resumption with teammates — Agent Teams limitation: `/resume` doesn't restore teammates, must spawn new ones if needed
- Nested team structures — Agent Teams limitation: only Team Lead can spawn teammates, no hierarchical team structures

## Context

**Existing Infrastructure:**
- GSD system available for phase/plan management
- **Claude Code Agent Teams** (experimental feature) for multi-agent coordination
- MCP Memory for shared task list and inter-agent messaging
- User has experience with todo-app projects and web development (React, Node.js)

**Development Environment:**
- macOS (Darwin 25.2.0)
- Git workflow expected
- GitHub integration required for PRs and Issues
- **Agent Teams activation required**: Set `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1` in environment or `~/.claude/settings.json`

**Key Insights:**
- The system must be self-improving — each sprint should demonstrably increase team effectiveness through accumulated learned knowledge
- Agent Teams provides native coordination — leverage shared task lists, inter-agent messaging, and independent context windows instead of building custom orchestration
- Teammates are full Claude Code sessions — they load CLAUDE.md, MCP servers, and skills automatically, giving consistent project context
- **Dual interface approach** — Skill provides quick one-command start for colleagues, CLAUDE.md enables power users to customize team structure and behavior
- MCP server extends Agent Teams with custom coordination logic while maintaining compatibility with native features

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
*Last updated: 2026-02-07 after project initialization*
