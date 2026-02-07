# AI Dev Agents

## What This Is

An autonomous AI startup team that coordinates itself to build software. Specialized agent roles (Product Manager, Architect, Developers, QA, Security) collaborate through an orchestrator, share learned knowledge via hybrid memory (MCP + Git), and produce production-ready code with full test coverage.

## Core Value

Agents coordinate themselves optimally without human intervention — automatically distributing work, resolving blockers through collaboration, and continuously improving through consensus-based learning.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] **Self-coordinating agent system** with central orchestrator routing communication between specialized roles
- [ ] **Specialized agent roles**: Product Manager, Architect, Developer(s), QA/Tester, Security Agent
- [ ] **Dynamic developer spawning** — agents spawn based on task type (frontend, backend, API, DB, etc.)
- [ ] **Agent personas with role-specific traits** — PM is cautious, Dev is pragmatic, QA is thorough, Security is paranoid
- [ ] **Hybrid shared learning system** — MCP Memory for real-time coordination + Git-based persistent knowledge
- [ ] **Learning content includes**: code patterns, error fixes, project context, team communication patterns
- [ ] **Consensus-based validation** — multiple agents must confirm a pattern before marking it as validated knowledge
- [ ] **Feature branch + PR workflow** — agents create branches, submit PRs, peer-review each other's code
- [ ] **Security agent capabilities**: dependency scanning, code security review, secret detection, compliance checks
- [ ] **Comprehensive QA coverage**: unit tests, integration tests, E2E tests, visual regression testing
- [ ] **QA-triggered deployments** — QA agent gives green light after validation
- [ ] **Collaborative error handling** — agents help each other debug before escalating to human
- [ ] **Multi-source requirements**: User input + BACKLOG.md + GitHub Issues, PM prioritizes autonomously
- [ ] **Status dashboard** (CLI) showing real-time agent activity
- [ ] **Success metrics**: Feature in <24h + Zero intervention for 1 week + Test coverage >80%

### Out of Scope

- Multi-repo support — Only single repo at a time in v1, focusing on perfecting single-project coordination before adding cross-repo complexity
- External ML training services — Learning happens within the system through interaction, not via external APIs (adds complexity and cost)
- Web-based UI — CLI dashboard sufficient for v1, web interface would distract from core coordination mechanics

## Context

**Existing Infrastructure:**
- GSD system available for phase/plan management
- Orchestrator skill for multi-agent spawning with MCP Memory coordination
- User has experience with todo-app projects and web development (React, Node.js)

**Development Environment:**
- macOS (Darwin 25.2.0)
- Git workflow expected
- GitHub integration required for PRs and Issues

**Key Insight:**
The system must be self-improving — each sprint should demonstrably increase team effectiveness through accumulated learned knowledge.

## Constraints

- **Foundation**: Must build on existing GSD + Orchestrator infrastructure — proven systems reduce risk and accelerate development
- **Single Repo**: v1 operates on one repository at a time — simplifies coordination logic before scaling
- **GitHub Integration**: Must work with GitHub for PR workflow, Issues, and deployments — primary collaboration platform
- **Consensus Requirement**: Learned patterns require multiple agent validation — prevents false positives from polluting knowledge base
- **Quality Gates**: No deployment without passing all test levels (unit, integration, E2E, visual) — maintains production-ready standard

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Central orchestrator vs event bus | Need tight coordination in early versions, can refactor to event-driven later | — Pending |
| MCP + Git hybrid memory | MCP for real-time (ephemeral coordination), Git for persistent (knowledge accumulation) | — Pending |
| Dynamic dev agent spawning | Allows specialization without predefined team size, adapts to project needs | — Pending |
| QA-triggered deployment | Ensures quality gate before production, aligns with "quality metrics" success criteria | — Pending |
| Consensus-based learning | Prevents single-agent biases from polluting shared knowledge, increases reliability | — Pending |
| Feature branch workflow | Enables peer review between agents, catches issues before main branch | — Pending |
| CLI dashboard first | Faster to build than web UI, sufficient for monitoring agent coordination | — Pending |

---
*Last updated: 2026-02-07 after project initialization*
