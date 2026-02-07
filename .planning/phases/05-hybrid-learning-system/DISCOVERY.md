# Phase 5: Hybrid Learning System - Discovery

**Research Depth:** Level 2 (Standard Research)
**Date:** 2026-02-07
**Researched by:** Claude Sonnet 4.5

## Discovery Goal

Understand how to integrate MCP Memory for real-time coordination and implement Git-based persistent knowledge storage with consensus-based validation for the AI Dev Agents team.

## Research Findings

### MCP Memory Overview

**What it is:**
- Official Anthropic MCP server (`@modelcontextprotocol/server-memory`)
- Persistent knowledge graph stored as local JSONL file
- Three core components: Entities, Relations, Observations
- Survives across chat sessions
- Privacy-first (all data local)

**Installation:**
```bash
npm install @modelcontextprotocol/server-memory
```

**Configuration (in claude_desktop_config.json or MCP client):**
```json
{
  "mcpServers": {
    "memory": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-memory"]
    }
  }
}
```

### MCP Memory Architecture

**Resources:**
- `memory://graph` - Full knowledge graph
- `memory://entities` - All entities
- `memory://relations` - All relations
- `memory://observations` - All observations

**Tools:**
- `create-entity` - Create knowledge graph nodes
- `create-relation` - Link entities (directed, active voice)
- `add-observation` - Attach information to entities
- `search-entities` - Query by name/type
- `open-nodes` - Retrieve node details

**Storage:**
- JSONL file format (one JSON object per line)
- Default location: `~/.mcp/memory/graph.jsonl`
- Can be configured via environment variable

### Standard Stack for Phase 5

Based on research and project architecture:

1. **MCP Memory Integration:**
   - Use official `@modelcontextprotocol/server-memory` package
   - Configure in `.claude/config.json` for teammate access
   - Teammates read/write via MCP resources and tools
   - Real-time coordination during session

2. **Git-Based Persistent Learning:**
   - Store validated patterns in `.learning/` directory
   - JSONL format for consistency with MCP Memory
   - Files organized by category: `patterns.jsonl`, `errors.jsonl`, `decisions.jsonl`
   - Committed to Git for true persistence

3. **Consensus Validation:**
   - Require N teammates (configurable, default 2) to validate before persisting
   - Validation states: `proposed` → `validating` → `validated` → `persisted`
   - Metadata tracks: proposer, validators, vote count, timestamp

### Architecture Patterns

**Hybrid Approach:**
```
Session Start:
1. Teammates load .learning/ files into MCP Memory (ephemeral)
2. Work happens in MCP Memory (fast, real-time)
3. Consensus reached on patterns
4. Validated patterns written to .learning/ (persistent)
5. Committed to Git

Session End:
- MCP Memory cleared
- Only validated patterns survive in Git
```

**Knowledge Categories:**

1. **Code Patterns** (patterns.jsonl)
   - Reusable solutions
   - Architecture decisions
   - Library usage patterns

2. **Error Fixes** (errors.jsonl)
   - Bug patterns and solutions
   - Common pitfalls
   - Error messages and resolutions

3. **Project Context** (context.jsonl)
   - Architecture overview
   - File ownership rules
   - Team conventions

4. **Communication Patterns** (communication.jsonl)
   - Effective collaboration strategies
   - Message routing patterns
   - Coordination improvements

### Implementation Strategy

**Phase 5 should deliver:**

1. **MCP Memory Integration (Plan 1):**
   - Install and configure MCP Memory server
   - Add to `.claude/config.json` for all teammates
   - Create helper tools for teammates to access memory
   - Test basic entity/relation/observation operations

2. **Git-Based Persistence Layer (Plan 2):**
   - Create `.learning/` directory structure
   - Define JSONL schemas for each category
   - Implement load/save operations
   - Session startup: load into MCP Memory
   - Session validated: save to Git

3. **Consensus Validation System (Plan 3):**
   - Add validation workflow to MessageRouter
   - Track proposal → validation → persistence flow
   - Require N validators (configurable)
   - MCP tools: `propose_pattern`, `validate_pattern`, `reject_pattern`
   - Automatic persistence when threshold met

### Don't Hand-Roll Solutions

**DO NOT custom-build:**
- Knowledge graph storage (use MCP Memory)
- Entity/relation data structures (MCP Memory provides)
- JSONL parsing/writing (Node.js fs + JSON.parse/stringify)

**DO custom-build:**
- Consensus validation logic (project-specific)
- Git persistence layer (coordinates MCP + Git)
- Knowledge category schema (team-specific)
- Load/sync operations (hybrid coordination)

### Common Pitfalls

1. **Memory without persistence:** MCP Memory is ephemeral per-session - MUST have Git persistence
2. **No consensus validation:** Single agent can pollute knowledge base with false patterns
3. **Large graph loading:** Don't load entire history every session - use recent/relevant subsets
4. **Conflicting updates:** Use message coordination to prevent simultaneous writes
5. **Schema evolution:** JSONL supports schema changes gracefully - add version field

### Code Examples

**Loading learning into MCP Memory (startup):**
```typescript
async function loadLearningToMemory(): Promise<void> {
  const categories = ['patterns', 'errors', 'context', 'communication'];

  for (const category of categories) {
    const filePath = `.learning/${category}.jsonl`;
    if (!fs.existsSync(filePath)) continue;

    const lines = fs.readFileSync(filePath, 'utf-8').split('\n').filter(Boolean);
    for (const line of lines) {
      const entry = JSON.parse(line);
      // Create entity in MCP Memory via tool call
      await mcpClient.callTool('create-entity', {
        name: entry.name,
        entityType: category,
        observations: [entry.description]
      });
    }
  }
}
```

**Persisting validated pattern (after consensus):**
```typescript
async function persistValidatedPattern(pattern: ValidatedPattern): Promise<void> {
  const filePath = `.learning/${pattern.category}.jsonl`;
  const entry = {
    name: pattern.name,
    description: pattern.description,
    validated_by: pattern.validators,
    validated_at: new Date().toISOString(),
    metadata: pattern.metadata
  };

  fs.appendFileSync(filePath, JSON.stringify(entry) + '\n');

  // Commit to Git
  await git.add(filePath);
  await git.commit(`learn: add validated ${pattern.category} pattern - ${pattern.name}`);
}
```

## Recommendations

### Plan Breakdown

**Plan 05-01: MCP Memory Integration**
- Install `@modelcontextprotocol/server-memory`
- Configure in `.claude/config.json`
- Add helper functions for teammates
- Test basic operations
- **TDD candidate:** NO (integration, no testable business logic)

**Plan 05-02: Git-Based Persistence Layer**
- Create `.learning/` directory structure
- Define JSONL schemas (patterns, errors, context, communication)
- Implement load operations (Git → MCP Memory on startup)
- Implement save operations (MCP Memory → Git when validated)
- **TDD candidate:** YES (load/save operations are testable)

**Plan 05-03: Consensus Validation Workflow**
- Add validation state machine
- Implement MCP tools: propose_pattern, validate_pattern, reject_pattern
- Track validators and vote counts
- Auto-persist when threshold met
- Integrate with MessageRouter for coordination
- **TDD candidate:** YES (validation logic is testable)

### Estimated Complexity

- **Plan 1:** Simple (MCP integration, configuration)
- **Plan 2:** Medium (File I/O, schema design, Git operations)
- **Plan 3:** Medium-High (State machine, coordination, consensus logic)

Total: 3 plans for Phase 5 (comprehensive depth appropriate)

## Next Steps

Proceed to `/gsd:plan-phase 5` to create executable PLAN.md files based on this discovery.
