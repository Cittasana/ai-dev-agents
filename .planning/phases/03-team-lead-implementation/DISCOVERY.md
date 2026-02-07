# Phase 3 Discovery: Team Lead Implementation

## Research Question
How to implement Team Lead agent using Claude Code Agent Teams API?

## Findings

### Agent Teams Spawn API

#### Overview
Claude Code Agent Teams (experimental feature launched Feb 5, 2026) allows one session to act as Team Lead, coordinating multiple independent Claude Code sessions working together. The Team Lead coordinates work, assigns tasks, and synthesizes results while teammates work independently in their own context windows.

#### Enabling Agent Teams
Set environment variable or add to `~/.claude/settings.json`:
```json
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  }
}
```

#### Team Creation Process

**Step 1: Create Team**
```typescript
// Using TeammateTool (internal Claude Code tool)
Teammate({
  operation: "spawnTeam",
  team_name: "feature-auth",
  description: "Implementing OAuth2 authentication"
})
```

**Creates:**
- `~/.claude/teams/feature-auth/config.json` - Team metadata and members list
- `~/.claude/tasks/feature-auth/` - Shared task list directory
- `~/.claude/teams/feature-auth/inboxes/` - Message mailboxes for each teammate

**Step 2: Spawn Teammates**
```typescript
// Using Task tool with team parameters
Task({
  team_name: "feature-auth",        // Required: which team to join
  name: "security-reviewer",        // Required: teammate's name
  subagent_type: "security-sentinel", // Agent type/role
  prompt: "Review all authentication code for vulnerabilities. Send findings to team-lead.",
  run_in_background: true          // Teammates usually run in background
})
```

**Key Distinction:**
- `Task({ subagent_type: "X" })` - Creates short-lived subagent that returns result
- `Task({ team_name: "Y", name: "Z" })` - Creates persistent teammate joining team

#### TeammateTool Operations

**Core Team Operations:**
- `spawnTeam` - Create team, become leader
- `discoverTeams` - List available teams not yet joined
- `cleanup` - Remove team directories (requires all teammates inactive)

**Membership Management:**
- `requestJoin` - Ask to join existing team (params: `team_name`, `proposed_name`, `capabilities`)
- `approveJoin` / `rejectJoin` - Leader accepts/denies requests (params: `target_agent_id`, `request_id`, optional `reason`)

**Communication:**
- `write` - Send targeted message (params: `operation: "write"`, `target_agent_id`, `value`)
- `broadcast` - Message to all teammates (params: `operation: "broadcast"`, `name`, `value`)

**Lifecycle Management:**
- `requestShutdown` - Ask teammate to shut down (params: `target_agent_id`)
- `approveShutdown` / `rejectShutdown` - Teammate responds (params: `request_id`, optional `reason`)

**Plan Approval (for plan mode):**
- `approvePlan` / `rejectPlan` - Leader reviews teammate plans with feedback

#### Built-in Agent Types

Available without plugins:
- `general-purpose` - Full toolset, adaptable to any task
- `Explore` - Research and codebase understanding (read-only)
- `Plan` - Architecture and planning (read-only)
- `Bash` - Command execution specialist
- `claude-code-guide` - Claude Code documentation help
- `statusline-setup` - Claude Code configuration assistance

#### Spawning Parameters

**Essential:**
- `team_name` - Which team to join
- `name` - Teammate's identifier
- `subagent_type` - Type of agent (defaults to general-purpose)
- `prompt` - Detailed spawn instructions defining role and tasks

**Optional:**
- `run_in_background: true` - Typical for teammates (async execution)
- Model selection via spawn prompt or Agent Teams API

#### Context Loading

When spawned, teammates automatically load:
- CLAUDE.md from working directory
- MCP servers configured in project
- Skills available in `.claude/` directories
- Spawn prompt from Team Lead

**Important:** Teammates do NOT inherit Lead's conversation history.

### Delegate Mode

#### What It Is
Delegate mode restricts the Team Lead to coordination-only tools, preventing it from implementing code itself. The Lead can only:
- Spawn teammates (TeammateTool)
- Send messages (SendMessage tool)
- Manage tasks (TaskCreate, TaskUpdate, TaskList, TaskGet)
- Request teammate shutdown

The Lead CANNOT use:
- Read, Edit, Write (file operations)
- Bash (command execution)
- Other implementation tools

#### How to Activate
Press **Shift+Tab** during a session to cycle into delegate mode.

Can also be set as default in `~/.claude/settings.json`:
```json
{
  "defaultMode": "delegate"
}
```

#### When to Use
- Team Lead keeps implementing tasks itself instead of delegating
- You want pure orchestration without code changes from Lead
- Tasks are broken down and ready for delegation
- Multiple teammates are handling implementation

#### Best Practices
- Start team first, then toggle delegate mode
- Give Lead explicit criteria for approving work ("only approve if tests pass")
- Use when you have 3+ teammates doing parallel work
- Lead focuses on: breaking down work, assigning tasks, synthesizing results

### Teammate Lifecycle Management

#### Spawning States

**1. Creation**
```typescript
Task({
  team_name: "my-project",
  name: "developer-1",
  subagent_type: "general-purpose",
  prompt: "Implement authentication module...",
  run_in_background: true
})
```

Teammate is spawned as new Claude Code session with:
- Own context window (separate from Lead)
- Own agent ID (UUID)
- Entry in team config.json
- Inbox file created

**2. Active**
- Teammate is executing tasks
- Can claim tasks from shared task list
- Can send/receive messages
- Shows in team member list

**3. Idle**
- Teammate completes current work
- Automatically sends `idle_notification` to Lead
- **This is normal and expected behavior**
- Teammate can still receive messages and resume work

**4. Inactive (Crashed)**
- 5-minute heartbeat timeout
- Automatically marked inactive in config.json
- Lead should spawn replacement

#### Monitoring Teammate State

**Via Team Config:**
```typescript
// Read team config to see all members
const config = JSON.parse(
  fs.readFileSync('~/.claude/teams/{team-name}/config.json')
);

config.members.forEach(member => {
  console.log(`${member.name}: ${member.agent_type} (${member.agent_id})`);
});
```

**Via Message Inbox:**
```typescript
// Check for idle notifications
const inbox = JSON.parse(
  fs.readFileSync('~/.claude/teams/{team}/inboxes/{agent}.json')
);

// Messages include: idle_notification, task_completed, etc.
```

**Via Task List:**
```typescript
// See which tasks teammates are working on
TaskList() // Shows task status, owner, dependencies
```

#### Shutdown Sequence

**Step 1: Request shutdown for each teammate**
```typescript
Teammate({
  operation: "requestShutdown",
  target_agent_id: "worker-1"
})
```

**Step 2: Teammate receives request and responds**
Teammate can:
- Approve: `approveShutdown({ request_id: "..." })` - terminates session
- Reject: `rejectShutdown({ request_id: "...", reason: "Still working on task #3" })`

**Step 3: Verify all teammates inactive**
Check `config.json` to ensure all teammates have shut down.

**Step 4: Cleanup team resources**
```typescript
Teammate({ operation: "cleanup" })
```

**Critical:** Only Lead should run cleanup. Teammates may not have correct team context.

#### Heartbeat & Crash Detection
- 5-minute timeout for teammate heartbeat
- Automatic marking as inactive on timeout
- Lead should monitor and spawn replacements if needed

### Message Routing

#### Built-in Message Delivery

Agent Teams provides **automatic message delivery**:
- Messages are delivered to recipients automatically
- No manual inbox polling required
- Lead receives idle notifications automatically
- Teammates receive messages without checking inbox

#### Message Types

**1. Regular Messages** (via Teammate write operation)
```typescript
Teammate({
  operation: "write",
  target_agent_id: "developer-1",
  value: "Please review the authentication module"
})
```

**2. Broadcast Messages** (to all teammates)
```typescript
Teammate({
  operation: "broadcast",
  name: "team-update",
  value: "New security requirements added to task list"
})
```

**IMPORTANT:** Broadcast is expensive - each teammate gets separate message delivery. Use sparingly for critical team-wide notifications only.

**3. Structured Messages** (JSON in message text)

SendMessage tool provides structured message types:

- `message` - Direct message to one teammate
- `broadcast` - Message to all teammates (use sparingly)
- `shutdown_request` - Request teammate shutdown
- `shutdown_response` - Approve/reject shutdown
- `plan_approval_request` - Teammate seeks plan approval
- `plan_approval_response` - Leader approves/rejects plan
- `idle_notification` - Auto-sent when agent goes idle
- `task_completed` - Notify of task completion

#### SendMessage Tool API

**Direct Message:**
```typescript
SendMessage({
  type: "message",
  recipient: "security-agent",
  content: "Found vulnerability in auth.ts line 42",
  summary: "Security issue found" // 5-10 word preview for UI
})
```

**Shutdown Request:**
```typescript
SendMessage({
  type: "shutdown_request",
  recipient: "developer-1",
  content: "Task complete, wrapping up the session"
})
```

**Shutdown Response (from teammate):**
```typescript
// Approve
SendMessage({
  type: "shutdown_response",
  request_id: "abc-123",
  approve: true
})

// Reject
SendMessage({
  type: "shutdown_response",
  request_id: "abc-123",
  approve: false,
  content: "Still working on task #3, need 5 more minutes"
})
```

**Plan Approval Response:**
```typescript
// Approve
SendMessage({
  type: "plan_approval_response",
  request_id: "abc-123",
  recipient: "architect",
  approve: true
})

// Reject with feedback
SendMessage({
  type: "plan_approval_response",
  request_id: "abc-123",
  recipient: "architect",
  approve: false,
  content: "Please add error handling for API calls"
})
```

#### Communication Patterns

**Pattern 1: Leader → Specialist**
```typescript
// Leader delegates specific task
SendMessage({
  type: "message",
  recipient: "security-sentinel",
  content: "Review authentication module for vulnerabilities",
  summary: "Security review request"
})
```

**Pattern 2: Peer-to-Peer**
```typescript
// Developer asks QA for clarification
SendMessage({
  type: "message",
  recipient: "qa-tester",
  content: "What test coverage is required for API endpoints?",
  summary: "Test coverage question"
})
```

**Pattern 3: Self-Organizing Swarm**
- Teammates poll `TaskList()` periodically
- Self-claim pending tasks (lowest ID first by convention)
- Mark tasks complete via `TaskUpdate()`
- Automatic dependency resolution

#### Message Storage

**File Structure:**
```
~/.claude/teams/{team-name}/
├── config.json                    # Team members, metadata
├── inboxes/
│   ├── {agent-1}.json            # Agent 1's message inbox
│   ├── {agent-2}.json            # Agent 2's message inbox
└── messages/{session-id}/         # Message archives
```

**Message Format:**
```json
{
  "from": "team-lead",
  "text": "Review authentication module",
  "timestamp": "2026-02-07T12:00:00Z",
  "read": false
}
```

#### Critical Communication Rule

**"Teammates cannot hear you if you don't use the tools."**

Plain text output from teammates is NOT visible to the team. Must use:
- `Teammate({ operation: "write" })` for TeammateTool messages
- `SendMessage({ type: "message" })` for structured messages

## Recommended Approach

### Phase 3 Implementation Strategy

**Plan 03-01: Team Lead Core Orchestration**
- Implement `spawnTeam()` wrapper calling TeammateTool
- Create team configuration management (read/write config.json)
- Implement teammate spawning via Task tool with `team_name` + `name` parameters
- Build teammate registry tracking active/idle/inactive states
- Implement basic message routing using SendMessage tool
- Add delegate mode activation via Shift+Tab or settings
- **Success criteria:** Can spawn team, create teammates, send messages, verify delegate mode restricts implementation tools

**Plan 03-02: Teammate Lifecycle Management**
- Implement shutdown request flow (requestShutdown → approval/rejection → cleanup)
- Build heartbeat monitoring with 5-minute timeout
- Add crashed teammate detection and replacement spawning
- Implement graceful cleanup sequence (shutdown all → verify inactive → cleanup)
- Create teammate status monitoring (check config.json and inboxes)
- **Success criteria:** Can shut down teammates gracefully, detect crashes, clean up team resources

**Plan 03-03: Message Routing & Coordination**
- Implement SendMessage tool for all message types (message, broadcast, shutdown_*, plan_approval_*)
- Add automatic message delivery handling (listen for incoming messages)
- Build broadcast mechanism with cost warnings
- Implement structured message parsing for different types
- Create message persistence layer (write to inbox files)
- Add idle notification handling from teammates
- **Success criteria:** Teammates can communicate peer-to-peer, Lead receives idle notifications, structured messages work correctly

### Integration with Existing MCP Server

**Leverage Phase 2 Resources:**
- Use existing shared memory resource for team state
- Extend task list resource with teammate ownership tracking
- Add message routing through inter-agent messaging resource

**Additional MCP Tools Needed:**
- `spawn_team` - Wrapper for TeammateTool spawnTeam operation
- `spawn_teammate` - Task tool wrapper with validation
- `send_message` - SendMessage tool wrapper for structured messaging
- `shutdown_teammate` - Graceful shutdown request flow
- `get_team_status` - Read config.json and return teammate states
- `cleanup_team` - Full cleanup sequence with validation

### Architecture Pattern

```
Team Lead (Claude Code Session)
│
├── MCP Server (ai-dev-agents)
│   ├── Team Management Tools
│   │   ├── spawn_team()
│   │   ├── spawn_teammate()
│   │   └── cleanup_team()
│   │
│   ├── Message Routing
│   │   ├── send_message()
│   │   ├── broadcast()
│   │   └── handle_incoming_message()
│   │
│   └── Lifecycle Management
│       ├── shutdown_teammate()
│       ├── monitor_heartbeat()
│       └── get_team_status()
│
├── TeammateTool (built-in)
│   ├── spawnTeam
│   ├── write/broadcast
│   └── requestShutdown/cleanup
│
├── Task Tool (built-in)
│   └── Spawn teammates with team_name + name
│
└── SendMessage Tool (built-in)
    └── Structured messaging (message, broadcast, shutdown_*, plan_approval_*)
```

### Implementation Order

1. **Team Creation** - spawnTeam wrapper, config.json management
2. **Teammate Spawning** - Task tool wrapper with validation and registry
3. **Basic Messaging** - SendMessage direct messages only
4. **Lifecycle Management** - Shutdown flow, heartbeat monitoring
5. **Advanced Messaging** - Broadcast, structured types, idle notifications
6. **Delegate Mode** - Restriction enforcement and validation
7. **Cleanup** - Full shutdown sequence and resource cleanup

### Delegate Mode Implementation

**Option 1: Process-level (recommended)**
- Use Shift+Tab to toggle delegate mode in Claude Code UI
- No custom implementation needed
- Claude Code enforces tool restrictions automatically

**Option 2: MCP Tool-level validation**
- Check current permission mode before executing tools
- Return error if Lead attempts implementation tools in delegate mode
- Useful for programmatic enforcement

### Team Spawning Workflow

```typescript
// 1. Lead spawns team
const teamName = "feature-auth";
await spawnTeam(teamName, "Implementing OAuth2 authentication");

// 2. Lead spawns teammates
await spawnTeammate({
  teamName,
  name: "architect",
  type: "Plan",
  prompt: "Design authentication system architecture"
});

await spawnTeammate({
  teamName,
  name: "developer-1",
  type: "general-purpose",
  prompt: "Implement authentication routes and middleware"
});

await spawnTeammate({
  teamName,
  name: "security-agent",
  type: "security-sentinel",
  prompt: "Review code for security vulnerabilities"
});

// 3. Lead creates tasks
await taskCreate({
  subject: "Design auth architecture",
  owner: "architect"
});

await taskCreate({
  subject: "Implement auth routes",
  owner: "developer-1",
  blockedBy: ["1"] // Blocked by architecture task
});

// 4. Lead activates delegate mode
// Press Shift+Tab in UI or set defaultMode: "delegate"

// 5. Teammates work and communicate
// (Automatic via Agent Teams coordination)

// 6. Lead shuts down team
await shutdownTeammate("architect");
await shutdownTeammate("developer-1");
await shutdownTeammate("security-agent");
await cleanupTeam(teamName);
```

## Risks & Unknowns

### Known Limitations

1. **No session resumption with teammates** - `/resume` doesn't restore in-process teammates. After resuming, Lead may try to message non-existent teammates. Need to spawn new teammates if session resumed.

2. **One team per session** - Lead can only manage one team at a time. Must cleanup before starting new team.

3. **No nested teams** - Teammates cannot spawn their own teams. Only Lead manages team structure.

4. **Permissions set at spawn** - All teammates start with Lead's permission mode. Can change individually after spawning, but can't set per-teammate modes at spawn time.

5. **Task status can lag** - Teammates sometimes fail to mark tasks complete, blocking dependent tasks. Need monitoring and manual intervention.

6. **Shutdown can be slow** - Teammates finish current request/tool call before shutting down.

7. **Split panes require tmux/iTerm2** - In-process mode works in any terminal, but split-pane mode not supported in VS Code, Windows Terminal, or Ghostty.

### Unknown Areas

1. **Heartbeat implementation details** - Documentation mentions 5-minute timeout, but exact heartbeat mechanism unclear. Need to test crash detection.

2. **Message delivery guarantees** - Is message delivery guaranteed? What happens if teammate crashes before receiving message?

3. **Concurrent task claiming** - Documentation mentions file locking for task claims. Need to test race conditions with multiple teammates.

4. **Cost/token usage patterns** - Each teammate has own context window. What's the actual token usage for different team sizes?

5. **Plan approval workflow details** - How does `require plan approval` flag work in spawn? What's the exact flow?

6. **Idle state persistence** - How long do idle teammates remain available? When do they get garbage collected?

7. **Error propagation** - If teammate errors, how does it report to Lead? Is there automatic retry logic?

### Validation Needed

- [ ] Test heartbeat timeout behavior with crashed teammate
- [ ] Verify message delivery with high-frequency communication
- [ ] Test concurrent task claiming with 3+ teammates
- [ ] Measure actual token costs for 5-teammate team over 1-hour session
- [ ] Test session resumption edge cases (what breaks, what persists)
- [ ] Validate cleanup behavior with active vs inactive teammates
- [ ] Test plan approval workflow end-to-end

### Migration Considerations

**From documentation to implementation:**
- Agent Teams is experimental - expect API changes
- Feature flagged with `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1`
- Community examples (gists, blog posts) may use outdated patterns
- Official docs are source of truth: https://code.claude.com/docs/en/agent-teams

**For our Phase 4+ plans:**
- Specialized teammate roles will use spawn prompts (Phase 4)
- Plan approval workflow needs investigation before Phase 6
- Quality gate hooks (TeammateIdle, TaskCompleted) are documented but need testing (Phase 7)

## References

### Official Documentation
- [Claude Code Agent Teams](https://code.claude.com/docs/en/agent-teams) - Complete Agent Teams documentation
- [Agent SDK Subagents](https://platform.claude.com/docs/en/agent-sdk/subagents) - Subagent vs Agent Teams comparison
- [Claude Code Agent Teams Announcement](https://www.threads.com/@boris_cherny/post/DUYr3wwkxHH) - Feb 5, 2026 launch

### Technical Guides
- [Claude Code Swarm Orchestration Skill](https://gist.github.com/kieranklaassen/4f2aba89594a4aea4ad64d753984b2ea) - Comprehensive TeammateTool guide with examples
- [Claude Code Multi-Agent Orchestration System](https://gist.github.com/kieranklaassen/d2b35569be2c7f1412c64861a219d51f) - Source code analysis of hidden TeammateTool
- [TeammateTool System Prompt](https://github.com/Piebald-AI/claude-code-system-prompts/blob/main/system-prompts/tool-description-teammatetool.md) - Complete tool description

### Community Resources
- [Claude Code Agent Teams Setup Guide](https://www.marc0.dev/en/blog/claude-code-agent-teams-multiple-ai-agents-working-in-parallel-setup-guide-1770317684454) - Marco Patzelt's setup tutorial
- [Complete Guide to Claude Code Agent Teams](https://jangwook.net/en/blog/en/claude-agent-teams-guide/) - Building with OpenClaw
- [Claude Code's Hidden Multi-Agent System](https://paddo.dev/blog/claude-code-hidden-swarm/) - Discovery of feature-flagged system
- [AddyOsmani.com - Claude Code Swarms](https://addyosmani.com/blog/claude-code-agent-teams/) - Practical examples and patterns
- [Claude Code Agent Teams Guide](https://www.eesel.ai/blog/claude-code-multiple-agent-systems-complete-2026-guide) - 2026 complete guide
- [How to Set Up Agent Teams](https://darasoba.medium.com/how-to-set-up-and-use-claude-code-agent-teams-and-actually-get-great-results-9a34f8648f6d) - Dára Sobaloju's Medium guide

### API Examples
- [Claude Agent SDK TypeScript](https://github.com/anthropics/claude-agent-sdk-typescript) - Official SDK repository
- [Claude Agent Team Example](https://github.com/bradms98/claude-agent-team) - Modular specialized AI agents example
- [Claude MPM](https://github.com/bobmatnyc/claude-mpm) - Multi-agent project manager with 47+ agents

### Discussion & Issues
- [Support for Agent Teams](https://github.com/obra/superpowers/issues/429) - GitHub issue discussing TeammateTool, SendMessage, TaskList
- [Missing Delegate Mode Documentation](https://github.com/anthropics/claude-code/issues/14297) - Issue about delegate mode docs

---

**Research completed:** 2026-02-07
**Phase status:** Ready for planning
**Next step:** Create implementation plans 03-01, 03-02, 03-03 based on recommended approach
