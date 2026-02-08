# Phase 9 Discovery: Claude Code Skill Structure & Configuration

## Research Objective

Understand Claude Code skill format, configuration patterns, and team spawning integration for creating `/ai-dev-team` skill.

## 1. Skill SKILL.md Format

### Required Frontmatter
```yaml
---
name: skill-name                    # Identifier (required)
description: "Trigger conditions"   # When Claude invokes (required)
---
```

### Optional Frontmatter
```yaml
version: 1.0.0                              # Semantic version
argument-hint: "<arg> [optional]"           # CLI hints for user invocation
allowed-tools: Read, Grep, Glob, Bash       # Restrict tool access
disable-model-invocation: true              # User-only (for side effects)
user-invocable: false                       # Claude-only (for background)
context: fork                               # Run in isolated subagent
agent: Explore                              # Which agent type when forked
```

### Invocation Control

| Setting | User | Claude | Use Case |
|---------|------|--------|----------|
| (default - omit both) | ✓ | ✓ | General-purpose skills |
| `disable-model-invocation: true` | ✓ | ✗ | Side effects (deploy, commit, send) |
| `user-invocable: false` | ✗ | ✓ | Background knowledge, conventions |

## 2. File Structure Recommendation

```
.claude/skills/ai-dev-team/
├── SKILL.md                          # Main skill definition
├── config/
│   └── team-defaults.json           # Default team configuration
├── templates/
│   ├── team-config.template.json    # Config file template
│   └── team-session.template.md     # Session tracking template
├── scripts/
│   └── validate-config.sh           # Config validation script
├── references/
│   ├── team-patterns.md             # Team coordination patterns
│   ├── role-guide.md                # Role persona reference
│   └── memory-protocol.md           # MCP Memory coordination
└── examples/
    ├── basic-team.json              # Simple 3-member team
    ├── fullstack-team.json          # PM + Architect + Devs + QA + Security
    └── minimal-team.json            # Single dev for small tasks
```

## 3. Team Spawning Integration

### Approach: Direct Agent Teams Integration

Use existing Team Lead infrastructure from Phases 3-8:

1. **Skill reads config**: `.claude/ai-dev-team-config.json` (or defaults)
2. **Skill spawns Team Lead**: Via `Task` tool with `subagent_type: general-purpose`
3. **Team Lead spawns teammates**: Using `spawn_teammate` MCP tool (Phase 3)
4. **Coordination**: Via MCP Memory (Phase 2) + Git (Phase 5)

### Config Schema

```json
{
  "team": {
    "name": "ai-dev-team",
    "description": "Autonomous AI startup team",
    "roles": ["pm", "architect", "developer", "qa", "security"]
  },
  "defaults": {
    "spawn_mode": "on-demand",
    "max_teammates": 5,
    "memory_provider": "mcp-memory",
    "learning_enabled": true
  },
  "roles": {
    "pm": {
      "enabled": true,
      "spawn_priority": 1
    },
    "architect": {
      "enabled": true,
      "spawn_priority": 2
    },
    "developer": {
      "enabled": true,
      "spawn_priority": 3,
      "count": 2
    },
    "qa": {
      "enabled": true,
      "spawn_priority": 4
    },
    "security": {
      "enabled": true,
      "spawn_priority": 5
    }
  }
}
```

## 4. Skill Description Best Practices

Descriptions are trigger conditions for Claude's skill invocation:

**Pattern:**
```
This skill should be used when the user asks to "[phrase1]", "[phrase2]", mentions "[keyword]", or discusses [topic-area].
```

**For ai-dev-team:**
```yaml
description: Create and manage AI development teams for multi-agent projects. Use when user asks to "spawn team", "create dev team", "start AI agents", mentions "multi-agent development", or wants autonomous coding assistance with specialized roles (PM, Architect, Developer, QA, Security).
```

## 5. Skill Content Structure

Recommended sections:
1. **When to Use** - Activation conditions
2. **Overview** - What the skill does
3. **Configuration** - Settings and defaults
4. **Workflow Phases** - Step-by-step execution
5. **Team Coordination** - How teammates interact
6. **Verification** - Quality gates
7. **References** - Links to supporting files

## 6. Integration Points

### With Existing System

| Component | Integration |
|-----------|-------------|
| **Team Lead** (Phase 3) | Skill spawns Team Lead, who spawns teammates |
| **Role Personas** (Phase 4) | Config maps to `roleRegistry.buildSpawnPrompt()` |
| **MCP Memory** (Phase 5) | Team coordination via shared memory |
| **Plan Approval** (Phase 6) | Optional workflow if `plan_mode_required: true` |
| **Quality Gates** (Phase 7) | Automatic enforcement via hooks |
| **PR Workflow** (Phase 8) | Teammates use branch/review/PR tools |

### Config File Loading

**Search order:**
1. `.claude/ai-dev-team-config.json` (project-specific)
2. `~/.claude/skills/ai-dev-team/config/team-defaults.json` (user defaults)
3. Hardcoded defaults in SKILL.md

### Dynamic Context

Skills support live command injection:
```markdown
## Current Team State
- Active teammates: !`cat ~/.claude/teams/current/members.json | jq '.members | length'`
- Branch: !`git branch --show-current`
```

## 7. Key Decisions

1. **Config location**: `.claude/ai-dev-team-config.json` (follows Claude Code convention)
2. **Team spawning**: Skill → Team Lead (via Task tool) → Teammates (via spawn_teammate MCP)
3. **Coordination**: MCP Memory for real-time, Git for persistence (existing Phase 5 system)
4. **Role mapping**: Config `roles` array maps to `roleRegistry` personas from Phase 4
5. **Invocation**: User-only (`disable-model-invocation: true`) to prevent accidental spawns

## 8. TDD Assessment

**Skip TDD for this phase.** Reason:
- Skill creation is configuration and documentation (SKILL.md content)
- Config file handling is simple JSON read/parse
- No complex business logic requiring test-first approach
- Integration testing more appropriate (manual verification)

## 9. Checkpoints Required

- **Checkpoint after Skill creation**: User verifies `/ai-dev-team` appears in skill list
- **Checkpoint after Team spawn**: User confirms Team Lead spawns correctly with teammates
- **Checkpoint for Config handling**: User tests custom config file loads correctly

## 10. Summary

Claude Code skills are:
- **Minimal Core**: SKILL.md with frontmatter + markdown content
- **Rich Extensions**: Optional templates, scripts, examples
- **Config-Driven**: Read `.claude/` project config or `~/.claude/skills/` defaults
- **Integration-Ready**: Leverage existing MCP tools (spawn_teammate, memory, messaging)

For ai-dev-team:
- **Single entry point**: `/ai-dev-team` command
- **Flexible config**: Project overrides user overrides hardcoded defaults
- **Leverage existing infra**: Phases 2-8 provide all coordination primitives
- **User-initiated only**: Prevent accidental expensive multi-agent spawns

---
*Research completed: 2026-02-08*
*Discovery level: Standard (Level 2)*
