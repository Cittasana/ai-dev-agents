# AI Dev Team - Manual Control Guide

Comprehensive manual control documentation for power users who want fine-grained orchestration of AI development teams beyond the `/ai-dev-team` Skill interface.

## Overview

The AI Dev Team system enables autonomous multi-agent development using Claude Code's Agent Teams architecture. A Team Lead coordinates specialized teammates (PM, Architect, Developer, QA, Security) through shared task lists and direct messaging, with work tracked in Git for persistent learning.

### When to Use Manual Control vs Skill

**Use the Skill (`/ai-dev-team`):**
- Quick team spawning with sensible defaults
- Standard team compositions (3-5 roles)
- Learning the system basics
- Most production workflows

**Use Manual Control:**
- Custom team compositions beyond defaults
- Fine-grained spawn prompt customization
- Troubleshooting coordination issues
- Advanced orchestration patterns
- Contributing to or extending the system
- Testing specific role combinations

### Prerequisites

1. **Agent Teams Experimental Feature:**
   ```bash
   # Enable in Claude Code settings
   export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1
   ```

2. **MCP Server Running:**
   - Located at: `/Users/cosmograef/ai-dev-agents`
   - Configured in: `~/.claude/settings.json` under `mcpServers`
   - Provides: `ai-dev-agents-mcp` server with team coordination tools

3. **Git Repository:**
   - Required for persistent learning and branch workflow
   - Work persists across sessions via commits

---

## Manual Team Spawning

Manual spawning gives you full control over team composition and initialization.

### Step 1: Spawn Team Lead

The Team Lead orchestrates teammates in **delegate mode** (coordination only, no code writing).

```javascript
// Using Task tool from Claude Code
Task({
  description: "Spawn Team Lead for AI dev team",
  prompt: `You are the Team Lead for the ai-dev-team project.

## Your Role
Coordinate a team of specialized AI agents via Agent Teams architecture. You operate in **delegate mode** - you orchestrate work but teammates write the code.

## Core Responsibilities
- Spawn teammates using spawn_teammate MCP tool
- Distribute work via shared task list
- Route messages between teammates
- Monitor progress and unblock teammates
- Review plans from cautious teammates (PM, Architect)
- Coordinate feature branch and PR workflow

## Team Composition
Spawn these roles as needed:
- PM (Product Manager): Cautious, user-focused, clarifies requirements
- Architect: Systematic, designs scalable systems
- Developer (1-3): Pragmatic, writes working code
- QA: Thorough, ensures quality and test coverage
- Security: Paranoid, prevents vulnerabilities

## MCP Tools Available
- spawn_teammate: Create new teammate with role persona
- send_structured_message: Send DMs to specific teammates
- get_inbox: Check for messages from teammates
- memory read/write: Access shared team state
- list_tasks: View shared task list
- claim_task: Assign task to teammate
- complete_task: Mark task done

## Workflow
1. Understand the project requirements
2. Spawn teammates based on complexity (3-5 roles typical)
3. Break work into parallelizable tasks
4. Assign tasks to teammates via shared task list
5. Monitor progress via get_inbox and task list
6. Coordinate branch creation and PR workflow
7. Review and approve teammate plans (PM, Architect use plan mode)

Begin by checking the current project state and determining which teammates to spawn.`,

  subagent_type: "general-purpose",
  mode: "delegate",  // Critical: delegate mode for coordination-only
  name: "team-lead"
});
```

**Key parameters:**
- `mode: "delegate"`: Team Lead coordinates but doesn't write code
- `subagent_type: "general-purpose"`: Has access to all tools
- `name`: Human-readable identifier for messaging

### Step 2: Team Lead Spawns Teammates

Once the Team Lead is active, it uses the `spawn_teammate` MCP tool:

```typescript
// Team Lead invokes this MCP tool
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'developer-agent',
  role: 'developer',  // Auto-generates spawn prompt from RoleRegistry
  subagentType: 'general-purpose',
  runInBackground: false
});
```

**MCP Tool Schema:**
```typescript
interface SpawnTeammateParams {
  teamName: string;          // Team identifier
  name: string;              // Teammate identifier (for messaging)
  role?: AgentRole;          // Optional: 'pm' | 'architect' | 'developer' | 'qa' | 'security'
  subagentType?: string;     // Claude Code agent type
  prompt: string;            // Spawn prompt (auto-generated if role provided)
  runInBackground?: boolean; // Default: false
}
```

**Role-based auto-prompt generation:**
When `role` is provided, the spawn prompt is auto-generated from `RoleRegistry` (see `src/roles.ts`). This ensures personality traits, communication style, focus areas, and avoidances are consistent.

**Custom prompt override:**
Omit `role` and provide a custom `prompt` for non-standard teammates:

```typescript
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'devops-agent',
  subagentType: 'general-purpose',
  prompt: `You are the DevOps specialist for ai-dev-team.

  Your focus: CI/CD pipelines, infrastructure, deployment automation.

  Use MCP tools for coordination:
  - send_structured_message: Communicate with teammates
  - get_inbox: Check messages
  - TaskUpdate: Claim and complete tasks

  Check the task list for deployment and infrastructure work.`
});
```

### Step 3: Verify Team Active

After spawning, verify teammates are responsive:

```typescript
// Team Lead checks active teammates
const inbox = await mcpClient.callTool('get_inbox', {
  agentId: 'team-lead'
});

// Verify teammates sent initialization messages
const initMessages = inbox.messages.filter(m =>
  m.content.includes('ready for work') ||
  m.content.includes('checking task list')
);

console.log(`Active teammates: ${initMessages.length}`);
```

---

## Task Coordination

Teammates coordinate through a shared task list stored in MCP Memory.

### Shared Task List Structure

**Task States:**
- `pending`: Ready to claim (no owner, dependencies satisfied)
- `in_progress`: Actively being worked on (has owner)
- `completed`: Done and verified

**Task Fields:**
```typescript
interface Task {
  taskId: string;         // Unique identifier
  subject: string;        // Brief description
  description: string;    // Detailed requirements
  owner: string | null;   // Teammate name (null if unclaimed)
  status: 'pending' | 'in_progress' | 'completed';
  blockedBy: string[];    // Task IDs that must complete first
  blocks: string[];       // Task IDs waiting on this one
  metadata?: {
    priority?: 'low' | 'medium' | 'high';
    tags?: string[];
    fileOwnership?: string[];  // Files this task modifies
  };
}
```

### Task Claiming Pattern

**Standard workflow:**
```typescript
// 1. Check TaskList for available work
const taskList = await mcpClient.callTool('list_tasks', {});
const availableTasks = taskList.tasks.filter(t =>
  t.status === 'pending' &&
  !t.owner &&
  t.blockedBy.length === 0
);

// 2. Claim task with TaskUpdate
if (availableTasks.length > 0) {
  const task = availableTasks[0];
  await mcpClient.callTool('update_task', {
    taskId: task.taskId,
    owner: 'developer-agent',  // Your name
    status: 'in_progress'
  });

  // 3. Execute task
  // ... do the work ...

  // 4. Mark completed
  await mcpClient.callTool('update_task', {
    taskId: task.taskId,
    status: 'completed'
  });

  // 5. Check for next work
  // ... loop back to step 1 ...
}
```

### File Ownership to Avoid Conflicts

**Pattern:** Assign file ownership in task metadata to prevent parallel modifications.

```typescript
// Team Lead creates tasks with file ownership
await mcpClient.callTool('create_task', {
  subject: 'Implement user authentication',
  description: 'Add JWT auth middleware',
  metadata: {
    fileOwnership: [
      'src/middleware/auth.ts',
      'src/types/user.ts'
    ]
  }
});

// Teammates check file ownership before claiming
const task = availableTasks.find(t => {
  const files = t.metadata?.fileOwnership || [];
  // Only claim if no file conflicts with current work
  return !files.some(f => myCurrentFiles.includes(f));
});
```

### Inter-Agent Messaging

Teammates communicate peer-to-peer without routing through Team Lead.

**MCP Tools:**
- `send_structured_message`: Send message to specific teammate
- `get_inbox`: Retrieve unread messages
- `mark_read`: Mark messages as read

**Message Types:**
```typescript
enum MessageType {
  MESSAGE = "message",                        // Direct communication
  BROADCAST = "broadcast",                    // Team-wide announcement
  PLAN_APPROVAL_REQUEST = "plan_approval_request",   // Teammate submits plan for review
  REVIEW_REQUEST = "code_review_request",     // Request peer code review
  SHUTDOWN_REQUEST = "shutdown_request"       // Graceful shutdown coordination
}
```

**Example: Request help from teammate**
```typescript
await mcpClient.callTool('send_structured_message', {
  type: 'message',
  recipient: 'architect-agent',
  content: 'I\'m implementing user auth. Should I use sessions or JWT? Consider we need mobile API support.',
  summary: 'Auth strategy question'
});
```

**Example: Check inbox and respond**
```typescript
const inbox = await mcpClient.callTool('get_inbox', {
  agentId: 'developer-agent'
});

for (const msg of inbox.messages.filter(m => !m.read)) {
  console.log(`From ${msg.sender}: ${msg.content}`);

  // Respond if needed
  if (msg.content.includes('question')) {
    await mcpClient.callTool('send_structured_message', {
      type: 'message',
      recipient: msg.sender,
      content: 'For mobile API support, JWT is better. Here\'s why...',
      summary: 'Auth strategy recommendation'
    });
  }

  // Mark as read
  await mcpClient.callTool('mark_read', {
    messageId: msg.id
  });
}
```

---

## Advanced Patterns

### Custom Role Combinations

Beyond the default 5 roles, create custom teammates for specialized needs:

**Example: DevOps Specialist**
```typescript
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'devops-agent',
  subagentType: 'general-purpose',
  prompt: `You are the DevOps specialist.

  Personality: Automation-focused, reliability-obsessed, pragmatic
  Focus: CI/CD, infrastructure as code, monitoring, deployment
  Avoids: Manual deployments, undocumented infra, vendor lock-in

  Use MCP tools (send_structured_message, get_inbox, TaskUpdate) for coordination.
  Claim tasks related to deployment, infrastructure, and automation.`
});
```

**Example: Data Engineer**
```typescript
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'data-agent',
  subagentType: 'general-purpose',
  prompt: `You are the Data Engineer.

  Personality: Performance-focused, data-quality-obsessed, analytical
  Focus: Database design, ETL pipelines, query optimization, data modeling
  Avoids: N+1 queries, missing indexes, data duplication

  Use MCP tools for coordination. Claim tasks for database schema, migrations, and data pipelines.`
});
```

### Minimal Teams

For simple tasks, spawn only what you need:

**Solo Developer (simplest)**
```javascript
// Just spawn one developer, no Team Lead overhead
Task({
  description: "Solo developer for simple feature",
  prompt: `You are implementing [feature description].

  Work independently, write code, run tests, commit changes.
  No team coordination needed - you own the entire implementation.`,

  subagent_type: "general-purpose",
  name: "solo-dev"
});
```

**Minimal Pair (Dev + QA)**
```typescript
// Team Lead spawns just 2 teammates
await mcpClient.callTool('spawn_teammate', {
  teamName: 'minimal-team',
  name: 'developer-agent',
  role: 'developer'
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'minimal-team',
  name: 'qa-agent',
  role: 'qa'
});
```

### Specialized Teams

Optimize team composition for specific scenarios:

**Security-Critical Team**
```typescript
// PM to clarify requirements
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'pm-agent',
  role: 'pm'
});

// Security engineer as primary implementer
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'security-agent',
  role: 'security'
});

// Developer for implementation under security review
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'developer-agent',
  role: 'developer'
});

// QA for penetration testing focus
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'qa-agent',
  role: 'qa'
});
```

Use cases: Authentication systems, payment processing, sensitive data handling

**Testing-Heavy Team**
```typescript
// Single developer for implementation
await mcpClient.callTool('spawn_teammate', {
  teamName: 'test-team',
  name: 'developer-agent',
  role: 'developer'
});

// Multiple QA engineers for comprehensive coverage
await mcpClient.callTool('spawn_teammate', {
  teamName: 'test-team',
  name: 'qa-functional-agent',
  role: 'qa'
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'test-team',
  name: 'qa-integration-agent',
  role: 'qa'
});
```

Use cases: Regression-prone areas, critical user paths, complex business logic

### Plan Approval Workflow

Cautious teammates (PM, Architect) work in **plan mode** and submit plans for Team Lead review.

**How it works:**
1. Teammate enters plan mode (via Task tool `mode: "plan"`)
2. Teammate creates implementation plan
3. Teammate calls `submit_plan_approval` MCP tool
4. Team Lead receives `PLAN_APPROVAL_REQUEST` message
5. Team Lead reviews plan and responds with approval/rejection
6. If approved: Teammate exits plan mode and implements
7. If rejected: Teammate revises based on feedback

**Example: PM in plan mode**
```typescript
// Team Lead spawns PM in plan mode
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'pm-agent',
  role: 'pm',
  // PM will create plans before implementation
  // (plan mode configured via Task tool mode parameter)
});

// PM submits plan for approval
await mcpClient.callTool('submit_plan_approval', {
  requestId: crypto.randomUUID(),
  planContent: `# Feature: User Registration

  ## Requirements
  - Email/password signup
  - Email verification flow
  - Password strength validation

  ## Implementation Plan
  1. Create User model (Prisma schema)
  2. POST /auth/register endpoint
  3. Email verification token generation
  4. Sendgrid integration for verification emails

  ## Acceptance Criteria
  - User can register with valid email/password
  - Verification email sent automatically
  - Can't login until email verified`,
  submittedAt: new Date().toISOString()
});

// Team Lead receives PLAN_APPROVAL_REQUEST in inbox
const inbox = await mcpClient.callTool('get_inbox', {
  agentId: 'team-lead'
});

const planRequest = inbox.messages.find(m =>
  m.type === 'PLAN_APPROVAL_REQUEST'
);

// Team Lead approves
await mcpClient.callTool('respond_plan_approval', {
  requestId: planRequest.requestId,
  approved: true,
  feedback: 'Plan looks good. Proceed with implementation.'
});

// PM receives approval and exits plan mode to implement
```

### Quality Gate Hooks

Automatic quality enforcement via Claude Code hooks (Phase 7).

**TeammateIdle Hook:**
Triggers when teammate goes idle. Enforces quality checks before allowing shutdown.

```typescript
// Hook checks (automatic, no manual invocation needed):
// - All tests passing
// - No uncommitted changes
// - No merge conflicts
// - Type checking passes
// - Linting passes

// If quality checks fail, hook blocks idle state and notifies teammate
```

**TaskCompleted Hook:**
Triggers when teammate marks task completed. Validates completion criteria.

```typescript
// Hook checks:
// - Task verification command passed (if specified in task metadata)
// - Required code review completed (if task.metadata.requiresReview: true)
// - Minimum approvals met (if task.metadata.minimumApprovals specified)
// - Proper commit format

// If validation fails, hook blocks completion and requests fixes
```

**Manual hook testing:**
```bash
# Trigger TeammateIdle hook manually
node -e "
  import { executeHook } from './src/hooks.js';
  executeHook('TEAMMATE_IDLE', {
    teammateId: 'developer-agent',
    teammateName: 'Developer'
  });
"

# Trigger TaskCompleted hook manually
node -e "
  import { executeHook } from './src/hooks.js';
  executeHook('TASK_COMPLETED', {
    teammateId: 'developer-agent',
    teammateName: 'Developer',
    taskId: 'task-123',
    taskName: 'Implement user auth'
  });
"
```

### Branch and PR Coordination

Feature branch workflow for parallel development (Phase 8).

**Branch Creation:**
```typescript
// Developer creates feature branch
await mcpClient.callTool('create_branch', {
  branchName: 'feature/user-auth',
  ownerId: 'developer-agent',
  ownerAgentId: 'dev-123',
  baseBranch: 'main'
});

// Branch tracked in MCP Memory
const branchInfo = await mcpClient.callTool('get_branch', {
  branchName: 'feature/user-auth'
});
```

**Peer Code Review:**
```typescript
// Developer requests review from QA
await mcpClient.callTool('request_review', {
  requestId: crypto.randomUUID(),
  taskId: 'task-123',
  requesterId: 'developer-agent',
  reviewerId: 'qa-agent',
  branchName: 'feature/user-auth'
});

// QA receives CODE_REVIEW_REQUEST message
// QA reviews code and responds
await mcpClient.callTool('respond_review', {
  requestId: '...',
  approved: true,
  comments: ['Looks good', 'Added test coverage for edge cases']
});
```

**PR Creation:**
```typescript
// After review approval, create PR via GitHub CLI
await mcpClient.callTool('create_pr', {
  branchName: 'feature/user-auth',
  title: 'Add user authentication',
  description: 'Implements JWT auth with email verification',
  authorId: 'developer-agent',
  baseBranch: 'main'
});

// PR tracked in MCP Memory with review request links
const pr = await mcpClient.callTool('get_pr', {
  branchName: 'feature/user-auth'
});
```

### Learning System Integration

Hybrid learning: MCP Memory (real-time) + Git (persistent).

**Propose Pattern:**
```typescript
// Developer proposes learned pattern
await mcpClient.callTool('propose_learning_pattern', {
  category: 'pattern',
  entity: {
    name: 'auth-middleware-pattern',
    category: 'pattern',
    description: 'JWT validation middleware for protected routes',
    metadata: {
      files: ['src/middleware/auth.ts'],
      usage: 'Apply to protected API routes'
    }
  }
});
```

**Consensus Validation:**
```typescript
// Other teammates validate (requires 2+ validators)
await mcpClient.callTool('validate_learning_pattern', {
  proposalId: 'pattern-123',
  validatorName: 'architect-agent',
  comments: 'Good pattern, handles token expiry correctly'
});

await mcpClient.callTool('validate_learning_pattern', {
  proposalId: 'pattern-123',
  validatorName: 'security-agent',
  comments: 'Security review passed, no vulnerabilities'
});

// After 2 validations, pattern persists to Git
// Commit: "learn: auth middleware pattern validated by architect+security"
```

**Load Patterns:**
```typescript
// Teammates load learned patterns from Git
const patterns = await mcpClient.callTool('load_learned_patterns', {
  categories: ['pattern'],
  limit: 10
});

// Patterns guide future implementations
```

---

## Troubleshooting

### Team Spawning Issues

**Problem: Agent Teams feature not enabled**
```
Error: Agent Teams experimental feature required
```

**Solution:**
```bash
# Enable in environment
export CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1

# Or in Claude Code settings
# Add to ~/.claude/settings.json:
{
  "experimental": {
    "agentTeams": true
  }
}

# Restart Claude Code after enabling
```

**Problem: MCP server not running**
```
Error: MCP server 'ai-dev-agents-mcp' not found
```

**Solution:**
```bash
# Verify MCP server configured in settings.json
cat ~/.claude/settings.json | jq '.mcpServers["ai-dev-agents-mcp"]'

# Should show:
# {
#   "command": "node",
#   "args": ["/Users/cosmograef/ai-dev-agents/build/server.js"],
#   "env": {}
# }

# Check if server is built
ls /Users/cosmograef/ai-dev-agents/build/server.js

# If missing, rebuild:
cd /Users/cosmograef/ai-dev-agents
npm run build

# Restart Claude Code to load MCP server
```

**Problem: Task tool spawn fails**
```
Error: Failed to spawn agent in delegate mode
```

**Solution:**
```bash
# Check Claude Code version (Agent Teams requires recent version)
claude --version

# Verify Task tool syntax:
# - mode: "delegate" (not "plan" or "default")
# - subagent_type: "general-purpose"
# - Prompt is well-formed string

# Check logs for specific error:
tail -f ~/.claude/logs/agent-teams.log
```

**Problem: Delegate mode not activating**
```
Warning: Team Lead writing code directly
```

**Solution:**
The Team Lead should coordinate but not write code. Verify:
1. Task tool called with `mode: "delegate"`
2. Spawn prompt explicitly states "You operate in delegate mode - teammates write code, you coordinate"
3. If Lead writes code anyway, remind it: "You are in delegate mode. Assign this work to a teammate instead."

### Coordination Failures

**Problem: Messages not arriving**
```
Developer: "I sent a message to architect-agent but got no response"
```

**Debugging:**
```typescript
// 1. Verify message was sent
await mcpClient.callTool('send_structured_message', {
  type: 'message',
  recipient: 'architect-agent',  // Check spelling!
  content: 'Test message',
  summary: 'Test'
});

// 2. Check recipient inbox
const inbox = await mcpClient.callTool('get_inbox', {
  agentId: 'architect-agent'
});
console.log(`Unread messages: ${inbox.messages.filter(m => !m.read).length}`);

// 3. Verify recipient name matches spawned teammate
const team = await mcpClient.callTool('get_team', {
  teamName: 'ai-dev-team'
});
console.log('Active teammates:', team.members.map(m => m.name));
```

**Common causes:**
- Typo in recipient name (use exact name from spawn_teammate)
- Recipient agent crashed or stopped
- Recipient not checking inbox (add inbox check to teammate loop)

**Problem: Task list not updating**
```
Error: MCP Memory connection failed
```

**Solution:**
```bash
# Check MCP Memory server status
# (ai-dev-agents-mcp wraps @modelcontextprotocol/server-memory)

# Verify memory resource accessible
node -e "
  import { getMemoryResources } from './src/memory.js';
  console.log(getMemoryResources());
"

# Should list: memory:///team, memory:///tasks, memory:///patterns

# If memory server not running, check dependencies:
cd /Users/cosmograef/ai-dev-agents
npm list @modelcontextprotocol/server-memory

# Rebuild if needed:
npm install
npm run build
```

**Problem: Teammates not claiming tasks**
```
Team Lead: "Created 5 tasks but no one is claiming them"
```

**Debugging:**
```typescript
// 1. Check task format
const tasks = await mcpClient.callTool('list_tasks', {});
console.log('Pending tasks:', tasks.filter(t => t.status === 'pending'));

// Tasks should have:
// - subject: string (brief description)
// - description: string (detailed requirements)
// - status: 'pending'
// - owner: null
// - blockedBy: [] (no blocking dependencies)

// 2. Check teammate task claiming logic
// Teammates should loop:
//   1. Check task list
//   2. Claim task with update_task
//   3. Execute task
//   4. Mark completed
//   5. Loop

// 3. Verify teammates are active
const team = await mcpClient.callTool('get_team', {
  teamName: 'ai-dev-team'
});
const activeMembers = team.members.filter(m => m.status === 'active');
console.log(`Active: ${activeMembers.length}/${team.members.length}`);
```

**Problem: File conflicts from overlapping ownership**
```
Error: Git merge conflict in src/middleware/auth.ts
```

**Solution:**
Assign explicit file ownership in task metadata:

```typescript
// Team Lead creates tasks with file ownership
await mcpClient.callTool('create_task', {
  subject: 'Add auth middleware',
  description: 'JWT validation for protected routes',
  metadata: {
    fileOwnership: ['src/middleware/auth.ts', 'src/types/user.ts']
  }
});

await mcpClient.callTool('create_task', {
  subject: 'Add rate limiting middleware',
  description: 'Prevent brute force attacks',
  metadata: {
    fileOwnership: ['src/middleware/ratelimit.ts']  // Different files
  }
});

// Teammates check file ownership before claiming
// Only claim tasks that don't conflict with current work
```

### MCP Tool Debugging

**Problem: How to verify MCP server is loaded**
```bash
# Check Claude Code startup logs
tail -f ~/.claude/logs/mcp.log | grep ai-dev-agents-mcp

# Should show:
# [INFO] Loading MCP server: ai-dev-agents-mcp
# [INFO] MCP Server ready (memory resources, task resources, ...)
```

**Problem: Testing MCP tools directly**
```bash
# Use Claude Code MCP inspector (if available)
# Or test via node REPL:

node
> import { callTeamTool } from './src/team.js'
> await callTeamTool('spawn_teammate', {
    teamName: 'test-team',
    name: 'test-agent',
    role: 'developer'
  })
```

**Problem: Common tool error messages**

```
Error: Unknown tool: spawn_teamate
```
**Fix:** Typo - should be `spawn_teammate`

```
Error: Team not found: ai-dev-team
```
**Fix:** Create team first with Team Lead spawn, or check teamName spelling

```
Error: Unknown role: dev
```
**Fix:** Valid roles are: 'pm', 'architect', 'developer', 'qa', 'security'

```
Error: Required parameter 'recipient' missing
```
**Fix:** send_structured_message requires recipient field

**Problem: Validating tool parameters**
```typescript
// Reference src/server.ts for tool schemas
// Example: spawn_teammate tool schema

interface SpawnTeammateParams {
  teamName: string;          // Required
  name: string;              // Required
  role?: AgentRole;          // Optional: auto-generates prompt
  subagentType?: string;     // Optional: defaults to 'general-purpose'
  prompt: string;            // Required (auto-generated if role provided)
  runInBackground?: boolean; // Optional: defaults to false
}

// Validate params match schema before calling tool
```

### Quality Gate Issues

**Problem: TeammateIdle hook firing unexpectedly**
```
Warning: Cannot go idle - quality checks failed
```

**Debugging:**
```bash
# Check what quality check failed
# Hook runs these checks:
# 1. npm test (or pytest, cargo test, etc.)
# 2. git status --porcelain (no uncommitted changes)
# 3. Type checking (tsc --noEmit, mypy, etc.)
# 4. Linting (eslint, pylint, etc.)
# 5. No merge conflicts

# Run checks manually:
npm test          # Should pass
git status        # Should show clean working tree
npm run typecheck # Should pass
npm run lint      # Should pass
git diff main     # Should show no merge conflicts

# If checks fail, fix issues before going idle
```

**Problem: TaskCompleted hook blocking progress**
```
Error: Cannot complete task - verification failed
```

**Debugging:**
```typescript
// Check task verification metadata
const task = await mcpClient.callTool('get_task', {
  taskId: 'task-123'
});

console.log('Verification:', task.metadata?.verification);

// TaskVerification fields:
// - command?: string (e.g., "npm test")
// - requiresReview?: boolean
// - minimumApprovals?: number

// If command specified, run it manually:
// $ npm test
// Should pass before marking task completed

// If requiresReview: true, ensure code review completed:
const reviews = await mcpClient.callTool('get_review_requests', {
  taskId: 'task-123'
});
const approved = reviews.filter(r => r.approved);
console.log(`Approvals: ${approved.length}/${task.metadata.verification.minimumApprovals}`);
```

**Problem: Plan approval stuck in pending state**
```
PM: "Submitted plan 10 minutes ago, no response from Team Lead"
```

**Debugging:**
```typescript
// 1. Check plan approval state
const proposal = await mcpClient.callTool('get_plan_approval', {
  requestId: 'request-123'
});
console.log('State:', proposal.state);  // Should be 'awaiting_review'

// 2. Verify Team Lead received PLAN_APPROVAL_REQUEST
const inbox = await mcpClient.callTool('get_inbox', {
  agentId: 'team-lead'
});
const planRequest = inbox.messages.find(m =>
  m.type === 'PLAN_APPROVAL_REQUEST' &&
  m.requestId === 'request-123'
);

if (!planRequest) {
  console.error('Plan approval request not delivered to Team Lead');
  // Re-send request
}

// 3. Team Lead should respond with respond_plan_approval
await mcpClient.callTool('respond_plan_approval', {
  requestId: 'request-123',
  approved: true,
  feedback: 'Approved'
});
```

**Problem: Review requests not linking to PRs**
```
Warning: Review request created but PR not found
```

**Solution:**
```typescript
// Ensure PR created before requesting review
// Workflow:
// 1. Create branch
// 2. Commit changes
// 3. Push branch
// 4. Create PR via gh CLI
// 5. Request review (links to PR via branchName)

await mcpClient.callTool('create_pr', {
  branchName: 'feature/user-auth',
  title: 'Add user authentication',
  description: 'JWT auth implementation',
  authorId: 'developer-agent',
  baseBranch: 'main'
});

// Now request review
await mcpClient.callTool('request_review', {
  requestId: crypto.randomUUID(),
  taskId: 'task-123',
  requesterId: 'developer-agent',
  reviewerId: 'qa-agent',
  branchName: 'feature/user-auth'  // Links to PR
});
```

### Learning System Issues

**Problem: Consensus validation not triggering**
```
Developer: "Proposed pattern 2 hours ago, still in 'proposed' state"
```

**Debugging:**
```typescript
// Check proposal state
const proposal = await mcpClient.callTool('get_learning_proposal', {
  proposalId: 'pattern-123'
});

console.log('State:', proposal.state);
console.log('Validators:', proposal.validators);
console.log('Required:', proposal.requiredValidators);

// Pattern needs requiredValidators (default: 2) to reach 'validated'
// Prompt other teammates to validate:

// Architect validates
await mcpClient.callTool('validate_learning_pattern', {
  proposalId: 'pattern-123',
  validatorName: 'architect-agent',
  comments: 'Pattern looks good'
});

// Security validates
await mcpClient.callTool('validate_learning_pattern', {
  proposalId: 'pattern-123',
  validatorName: 'security-agent',
  comments: 'No security issues'
});

// After 2 validations, state becomes 'validated'
// Pattern persists to Git automatically
```

**Problem: Git commits not persisting patterns**
```
Error: Pattern validated but not found in Git history
```

**Debugging:**
```bash
# Check if learning commit was made
git log --grep="learn:" --oneline

# Should show commits like:
# abc123f learn: auth middleware pattern validated by dev+security

# If no commits, check Git repository status
git status

# Verify .team-knowledge/ directory exists
ls -la .team-knowledge/

# Pattern files should be JSONL format
cat .team-knowledge/patterns.jsonl

# If directory missing, create it:
mkdir -p .team-knowledge
git add .team-knowledge/
git commit -m "chore: initialize learning directory"
```

**Problem: MCP Memory patterns not accessible to teammates**
```
Developer: "Can't load learned patterns from MCP Memory"
```

**Debugging:**
```typescript
// Check if patterns stored in MCP Memory
const memory = await mcpClient.callTool('memory', 'read', {
  key: 'learning:patterns'
});

console.log('Stored patterns:', JSON.parse(memory));

// If empty, patterns might only be in Git
// Load from Git and sync to MCP Memory:
const patterns = await mcpClient.callTool('load_learned_patterns', {
  categories: ['pattern']
});

// Patterns should now be accessible in MCP Memory
```

---

## Configuration Examples

### Minimal Solo Developer

**When to use:** Simple features, prototypes, single-file changes

**Team composition:** 1 developer

```javascript
// No Team Lead, no coordination overhead
Task({
  description: "Implement user profile page",
  prompt: `You are implementing the user profile page.

  Requirements:
  - Display user info (name, email, avatar)
  - Allow editing profile data
  - Save changes via API

  Work independently. Write code, tests, commit changes.
  No team coordination needed - you own the entire implementation.

  File ownership:
  - src/pages/profile.tsx
  - src/api/user.ts (update endpoint)
  - src/tests/profile.test.tsx`,

  subagent_type: "general-purpose",
  name: "solo-dev"
});
```

**Pros:**
- Minimal overhead
- Fast for simple tasks
- No coordination complexity

**Cons:**
- No code review
- Single perspective
- No quality gate enforcement

### Standard Team (3 roles)

**When to use:** Most features, standard workflows

**Team composition:** PM + Developer + QA

```typescript
// Team Lead spawns 3-member team
await mcpClient.callTool('spawn_teammate', {
  teamName: 'standard-team',
  name: 'pm-agent',
  role: 'pm'  // Clarifies requirements, manages scope
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'standard-team',
  name: 'developer-agent',
  role: 'developer'  // Implements working code
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'standard-team',
  name: 'qa-agent',
  role: 'qa'  // Tests and verifies quality
});
```

**Workflow:**
1. PM clarifies requirements with user
2. PM creates tasks with acceptance criteria
3. Developer implements and runs unit tests
4. QA performs integration testing
5. QA approves or requests fixes

**Pros:**
- Balanced quality and speed
- Requirements clarity from PM
- Quality assurance from QA
- Suitable for most features

**Cons:**
- No architectural review for complex systems
- No security-focused review
- Limited parallelization (1 developer)

### Full-Stack Team (5 roles)

**When to use:** Complex features, production systems, multi-component work

**Team composition:** PM + Architect + Developer×2 + QA + Security

```typescript
// Spawn full team with multiple developers
await mcpClient.callTool('spawn_teammate', {
  teamName: 'fullstack-team',
  name: 'pm-agent',
  role: 'pm'
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'fullstack-team',
  name: 'architect-agent',
  role: 'architect'
});

// Multiple developers for parallel work
await mcpClient.callTool('spawn_teammate', {
  teamName: 'fullstack-team',
  name: 'frontend-dev-agent',
  role: 'developer',
  prompt: `${roleRegistry.buildSpawnPrompt('developer', {
    teamName: 'fullstack-team',
    teamDescription: 'Full-stack AI team'
  })}

  **Your specialization:** Frontend development (React, TypeScript, UI/UX)`
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'fullstack-team',
  name: 'backend-dev-agent',
  role: 'developer',
  prompt: `${roleRegistry.buildSpawnPrompt('developer', {
    teamName: 'fullstack-team',
    teamDescription: 'Full-stack AI team'
  })}

  **Your specialization:** Backend development (Node.js, APIs, databases)`
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'fullstack-team',
  name: 'qa-agent',
  role: 'qa'
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'fullstack-team',
  name: 'security-agent',
  role: 'security'
});
```

**Workflow:**
1. PM clarifies requirements and user stories
2. Architect designs system (database schema, API contracts, component structure)
3. Frontend and Backend devs work in parallel
4. QA tests integration points
5. Security reviews for vulnerabilities
6. Code review between devs for cross-domain knowledge

**Pros:**
- Parallelization (2+ developers)
- Architectural oversight
- Security review
- Comprehensive quality assurance
- Separation of concerns (frontend/backend)

**Cons:**
- Higher coordination overhead
- More complex task decomposition
- Slower for simple features

### Security-Critical Team

**When to use:** Authentication, payment processing, sensitive data, compliance

**Team composition:** PM + Security + Developer + QA

```typescript
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'pm-agent',
  role: 'pm'
});

// Security as primary reviewer
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'security-agent',
  role: 'security'
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'developer-agent',
  role: 'developer'
});

// QA with security testing focus
await mcpClient.callTool('spawn_teammate', {
  teamName: 'security-team',
  name: 'qa-agent',
  role: 'qa',
  prompt: `${roleRegistry.buildSpawnPrompt('qa', {
    teamName: 'security-team',
    teamDescription: 'Security-focused AI team'
  })}

  **Additional focus:** Security testing, penetration testing, input validation`
});
```

**Workflow:**
1. PM defines security requirements
2. Security engineer reviews design before implementation
3. Developer implements with security best practices
4. Security engineer reviews code for vulnerabilities
5. QA performs penetration testing
6. Security engineer approves before merge

**Pros:**
- Security-first approach
- Multiple security reviews (before + after)
- Specialized security expertise
- Compliance awareness

**Cons:**
- Slower due to multiple reviews
- May be overkill for low-risk features

### Testing-Heavy Team

**When to use:** Regression-prone areas, critical user paths, complex business logic

**Team composition:** Developer + QA×2

```typescript
await mcpClient.callTool('spawn_teammate', {
  teamName: 'test-team',
  name: 'developer-agent',
  role: 'developer'
});

// Multiple QA for comprehensive coverage
await mcpClient.callTool('spawn_teammate', {
  teamName: 'test-team',
  name: 'qa-functional-agent',
  role: 'qa',
  prompt: `${roleRegistry.buildSpawnPrompt('qa', {
    teamName: 'test-team',
    teamDescription: 'Testing-focused AI team'
  })}

  **Your specialization:** Functional testing, user workflows, UI testing`
});

await mcpClient.callTool('spawn_teammate', {
  teamName: 'test-team',
  name: 'qa-integration-agent',
  role: 'qa',
  prompt: `${roleRegistry.buildSpawnPrompt('qa', {
    teamName: 'test-team',
    teamDescription: 'Testing-focused AI team'
  })}

  **Your specialization:** Integration testing, API contracts, database validation`
});
```

**Workflow:**
1. Developer implements feature with unit tests
2. Functional QA tests user workflows end-to-end
3. Integration QA tests API contracts and data flow
4. Both QA must approve before merge

**Pros:**
- Comprehensive test coverage
- Multiple testing perspectives
- Catches edge cases and integration issues
- Reduces regression risk

**Cons:**
- Slower due to thorough testing
- Higher coordination between QA teammates
- May be overkill for simple features

---

## Best Practices

### Permission Modes

**Team Lead: Delegate Mode**
```javascript
Task({
  description: "Team Lead for ai-dev-team",
  prompt: "...",
  mode: "delegate",  // Critical: coordination-only
  subagent_type: "general-purpose",
  name: "team-lead"
});
```

Team Lead **coordinates** but does NOT write code. If Lead starts writing code, remind it to delegate to teammates.

**Teammates: Default Mode**
```typescript
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'developer-agent',
  role: 'developer'
  // mode defaults to 'default' - can write code
});
```

Teammates **implement** - they write code, run tests, commit changes.

**Permission Inheritance:**
- Lead's permissions inherited by teammates
- If Lead has file access restrictions, teammates inherit them
- If Lead runs in sandbox, teammates run in sandbox

### Task Decomposition

**Break features into parallelizable tasks:**
```typescript
// Bad: Single monolithic task
await mcpClient.callTool('create_task', {
  subject: 'Implement user authentication',
  description: 'Everything: schema, API, UI, tests'
});

// Good: Decomposed into parallel tasks
await mcpClient.callTool('create_task', {
  subject: 'Create User model schema',
  description: 'Prisma schema for User and Session',
  metadata: { fileOwnership: ['prisma/schema.prisma'] }
});

await mcpClient.callTool('create_task', {
  subject: 'Auth API endpoints',
  description: 'POST /auth/login and /auth/logout',
  metadata: {
    fileOwnership: ['src/api/auth/*.ts'],
    blockedBy: ['task-user-schema']  // Depends on schema
  }
});

await mcpClient.callTool('create_task', {
  subject: 'Login UI component',
  description: 'React login form with validation',
  metadata: {
    fileOwnership: ['src/components/LoginForm.tsx'],
    blockedBy: ['task-auth-api']  // Depends on API
  }
});

await mcpClient.callTool('create_task', {
  subject: 'Auth integration tests',
  description: 'End-to-end auth flow testing',
  metadata: {
    fileOwnership: ['tests/auth.test.ts'],
    blockedBy: ['task-auth-api', 'task-login-ui']
  }
});
```

**File ownership assignment:**
Explicit file ownership prevents parallel edit conflicts:
```typescript
metadata: {
  fileOwnership: [
    'src/middleware/auth.ts',
    'src/types/user.ts'
  ]
}
```

Teammates check file ownership before claiming to avoid conflicts.

**Dependency specification:**
```typescript
// Task B depends on Task A
metadata: {
  blockedBy: ['task-a-id']
}

// Task C depends on both A and B
metadata: {
  blockedBy: ['task-a-id', 'task-b-id']
}
```

Teammates only claim tasks with no `blockedBy` or all blocking tasks completed.

### Communication Patterns

**When to use direct messaging:**
- Asking questions ("Should I use sessions or JWT?")
- Requesting help ("I'm blocked on X, can you review?")
- Coordinating dependencies ("I finished task A, you can start B")
- Sharing findings ("I found a bug in the auth middleware")

**When to use task list:**
- Distributing work (Team Lead creates tasks)
- Claiming ownership (teammate claims task)
- Reporting completion (teammate marks completed)
- Tracking progress (Team Lead monitors status)

**Plan approval workflow usage:**
Cautious teammates (PM, Architect) should use plan mode for:
- Complex features requiring design review
- Architectural changes affecting multiple components
- Features with unclear requirements needing clarification
- Security-critical implementations

```typescript
// PM in plan mode submits plan before implementation
await mcpClient.callTool('submit_plan_approval', {
  requestId: crypto.randomUUID(),
  planContent: '# Feature Plan\n\n...',
  submittedAt: new Date().toISOString()
});

// Team Lead reviews and approves/rejects
await mcpClient.callTool('respond_plan_approval', {
  requestId: '...',
  approved: true,
  feedback: 'Plan approved, proceed with implementation'
});
```

**Review request flow:**
```typescript
// After implementation, request peer review
await mcpClient.callTool('request_review', {
  requestId: crypto.randomUUID(),
  taskId: 'task-123',
  requesterId: 'developer-agent',
  reviewerId: 'qa-agent',  // Or another developer for code review
  branchName: 'feature/user-auth'
});

// Reviewer responds after reviewing code
await mcpClient.callTool('respond_review', {
  requestId: '...',
  approved: true,
  comments: ['Good test coverage', 'Consider edge case: empty password']
});
```

### Learning Optimization

**When to trigger consensus validation:**
- After implementing a reusable pattern
- After solving a novel problem
- After making architectural decisions
- After fixing recurring bugs

**Pattern documentation best practices:**
```typescript
await mcpClient.callTool('propose_learning_pattern', {
  category: 'pattern',
  entity: {
    name: 'error-handling-pattern',
    category: 'pattern',
    description: 'Centralized error handling with error codes and user messages',
    metadata: {
      files: ['src/lib/errors.ts', 'src/middleware/errorHandler.ts'],
      usage: 'Import ErrorCode enum, throw AppError with code and message',
      example: 'throw new AppError(ErrorCode.UNAUTHORIZED, "Invalid token")'
    }
  }
});
```

**Good metadata:**
- `files`: Where pattern is implemented
- `usage`: How to apply the pattern
- `example`: Code snippet showing usage
- `rationale`: Why this approach was chosen

**Git commit message format:**
```bash
# Learning commits follow this format:
learn: <pattern-name> validated by <validator1>+<validator2>

# Examples:
git commit -m "learn: auth middleware pattern validated by dev+security"
git commit -m "learn: error handling pattern validated by architect+dev"
git commit -m "learn: database query optimization validated by dev+qa"
```

This format enables:
- Easy filtering: `git log --grep="learn:"`
- Attribution: Who validated the pattern
- Searchability: Pattern name in commit message

---

### PM Requirements Workflow (Phase 11)

**Pattern:** PM autonomously prioritizes requirements from BACKLOG.md and GitHub Issues using RICE scoring and stakeholder simulation.

**Prerequisites:**
- BACKLOG.md exists in repository root (optional)
- GitHub repository with Issues enabled (optional)
- PM teammate spawned with Phase 11 enhancements

**Workflow:**

1. **PM lists all requirements:**
```typescript
const result = await mcpClient.callTool('list_requirements', {
  source: 'all',              // BACKLOG.md + GitHub Issues
  prioritize: true,           // Apply RICE scoring
  includeStakeholderScores: true  // Run stakeholder simulation
});
```

2. **PM evaluates top requirements with stakeholder simulation:**
```typescript
const evaluation = await mcpClient.callTool('evaluate_stakeholder_impact', {
  requirementId: 'backlog-1',
  personas: ['end-user', 'admin', 'business-stakeholder']
});

// Output:
// Sarah - End User: 5/6 - Addresses usability goal; Solves slow performance pain point
// Alex - Admin: 2/6 - No strong alignment
// Jordan - Business: 4/6 - Aligns with analytics priorities
// Aggregated RICE Impact: 3 (High)
```

3. **For vague requirements, PM requests clarification using CIRCLES:**
```typescript
await mcpClient.callTool('request_requirement_clarification', {
  requirementId: 'gh-123',
  questions: [
    {
      question: 'What type of notifications? (Email, in-app, push, SMS?)',
      category: 'what',
      priority: 'critical'
    },
    {
      question: 'Who receives notifications? (All users, admins, specific segments?)',
      category: 'who',
      priority: 'critical',
      targetRole: 'architect'
    },
    {
      question: 'Real-time or batched delivery?',
      category: 'how',
      priority: 'important',
      targetRole: 'developer'
    }
  ]
});

// PM then sends questions to Team Lead or specific teammates via send_structured_message
```

4. **PM makes autonomous decisions based on confidence:**

**High confidence (operational, >80%):**
```typescript
// PM creates tasks directly without approval
await mcpClient.callTool('create_task', {
  subject: 'Implement user authentication',
  description: 'RICE score: 150 (top priority)\nStakeholder impact: High for end users\nMoSCoW: Must have',
  metadata: { requirementId: 'backlog-1', riceScore: 150 }
});

// Notify Team Lead
await mcpClient.callTool('send_structured_message', {
  type: 'message',
  recipient: 'team-lead',
  summary: 'Created task for top-priority requirement',
  content: 'Created task for "User authentication" (RICE: 150, confidence: 95%)'
});
```

**Medium confidence (prioritization, >70%):**
```typescript
// PM proceeds autonomously but documents decision
await mcpClient.callTool('submit_pm_decision', {
  decision: 'Prioritize dashboard feature in current sprint',
  type: 'prioritization',
  confidence: 0.75,
  rationale: 'RICE score 120, aligns with 2/3 stakeholder personas, clear requirements',
  alternatives: [
    { option: 'Defer to next sprint', risk: 'Business stakeholder expectations not met' }
  ]
});

// Decision proceeds without approval, PM notifies Team Lead
```

**Low confidence (scope, <70%):**
```typescript
// PM uses plan approval workflow
await mcpClient.callTool('submit_plan_approval', {
  requestId: crypto.randomUUID(),
  planContent: `# Requirements Prioritization Plan

## Situation
Reviewed 23 requirements (15 BACKLOG.md + 8 GitHub Issues)
Top 5 by RICE score identified

## Issue
"Admin panel redesign" has high RICE score (200) but unclear scope
Could be 10 days or 100 days based on interpretation

## Recommendation
Defer to next milestone, schedule scoping session with users first

## Alternatives
- Option A: Include now, risk timeline overrun
- Option B: Defer, admin users wait longer
- Option C: Phase it, but needs user input to phase correctly`,
  submittedAt: new Date().toISOString()
});

// Team Lead reviews and approves/rejects
```

5. **PM monitors task list and responds to questions:**
```typescript
// Check inbox for questions from teammates
const inbox = await mcpClient.callTool('get_inbox', { agentId: 'pm-agent' });

// Respond to clarification requests
for (const msg of inbox.messages.filter(m => !m.read && m.content.includes('question'))) {
  await mcpClient.callTool('send_structured_message', {
    type: 'message',
    recipient: msg.sender,
    summary: 'Clarification on requirements',
    content: 'Based on stakeholder simulation, recommend...'
  });
}
```

**BACKLOG.md Format:**

The PM can parse any markdown format, but structured formats work best:

```markdown
# Product Backlog

## High Priority

- [HIGH] User authentication with email/password #auth #security
  - Reach: 100 users/month
  - Impact: 3 (high - blocks core features)
  - Confidence: 100%
  - Effort: 5 days
- [HIGH] Dashboard with real-time metrics #dashboard #analytics
  - Reach: 50
  - Impact: 2
  - Confidence: 80%
  - Effort: 8 days

## Medium Priority

- [MEDIUM] Export data to CSV #export #data
  - Reach: 20
  - Impact: 1
  - Confidence: 90%
  - Effort: 2 days

## Backlog

- Dark mode theme #ui #accessibility
- Bulk actions on items #ui #productivity
```

**RICE Metadata:**
- Reach: Number of users affected per time period
- Impact: 1=low, 2=medium, 3=high (or use stakeholder simulation)
- Confidence: 0-1 (100%=1.0, 80%=0.8, 50%=0.5)
- Effort: Person-days estimate

**Priority Markers:**
- `[HIGH]`, `[P1]`, `[MUST]` → High priority, MoSCoW: Must
- `[MEDIUM]`, `[P2]`, `[SHOULD]` → Medium priority, MoSCoW: Should
- `[LOW]`, `[P3]`, `[COULD]` → Low priority, MoSCoW: Could

**GitHub Issues Integration:**

PM fetches open issues and infers priority from labels:
- Labels: `priority: high`, `critical`, `urgent`, `p1` → High
- Labels: `priority: medium`, `important`, `p2` → Medium
- Default → Low

**Success Metrics:**
- Autonomous decision rate: Target 60% of prioritization decisions made autonomously
- Clarification effectiveness: <10% of requirements remain vague after CIRCLES round
- Stakeholder alignment: >80% of prioritized features align with stakeholder personas

---

**Example: Full PM Workflow**

```typescript
// 1. PM spawned by Team Lead
await mcpClient.callTool('spawn_teammate', {
  teamName: 'ai-dev-team',
  name: 'pm-agent',
  role: 'pm'
});

// 2. PM lists requirements (autonomous)
const requirements = await mcpClient.callTool('list_requirements', {
  source: 'all',
  prioritize: true,
  includeStakeholderScores: true
});

// 3. PM evaluates top 3 (autonomous)
for (const req of requirements.requirements.slice(0, 3)) {
  const evaluation = await mcpClient.callTool('evaluate_stakeholder_impact', {
    requirementId: req.id
  });
  // Impact score fed into RICE calculation
}

// 4. PM creates tasks for high-confidence requirements (autonomous)
await mcpClient.callTool('create_task', {
  subject: `Implement ${requirements.requirements[0].title}`,
  description: `RICE: ${requirements.requirements[0].riceScore}, MoSCoW: ${requirements.requirements[0].moscow}`,
  metadata: { requirementId: requirements.requirements[0].id }
});

// 5. PM requests clarification for vague requirement (autonomous)
await mcpClient.callTool('request_requirement_clarification', {
  requirementId: 'gh-45',
  questions: [
    { question: 'What data should be exported?', category: 'what', priority: 'critical' }
  ]
});

// 6. PM notifies Team Lead (autonomous)
await mcpClient.callTool('send_structured_message', {
  type: 'message',
  recipient: 'team-lead',
  summary: 'Prioritized 3 requirements, requested 1 clarification',
  content: 'Created tasks for top 3 by RICE. Requested clarification on "Export feature" (vague scope).'
});
```

---

## Permission Model

Teammates spawned via Agent Teams automatically inherit permissions from the Team Lead. This ensures consistent security and access control across the team while allowing individual adjustments when needed.

### Inheritance from Team Lead

When a teammate is spawned using the `spawn_teammate` MCP tool, the Claude Code Agent Teams framework automatically applies the following inheritance:

**Permission Mode Inheritance:**
- Team Lead in delegate mode spawns teammates in default mode (standard orchestration pattern)
- Team Lead's file access restrictions are inherited by all teammates
- Team Lead's sandbox settings propagate to spawned teammates
- All permission enforcement happens at the Claude Code Agent Teams level (not MCP server)

**What Gets Inherited:**
1. **File Access Restrictions:** If Lead can only access `/src` directory, teammates inherit this restriction
2. **Sandbox Settings:** Isolated filesystem, network restrictions, etc.
3. **Tool Access:** Available MCP tools and capabilities
4. **Working Directory:** Initial working directory context

**Example: Restricted File Access**
```javascript
// Team Lead has restricted access to /src directory only
// Spawns developer teammate

Task({
  description: "Spawn Developer with inherited permissions",
  prompt: `You are the Developer for ai-dev-team.

  Focus: Implement features, write tests, commit code
  File Access: Inherited from Team Lead (/src directory only)

  Use spawn_teammate tool for coordination.`,

  subagent_type: "general-purpose",
  mode: "default",  // Can write code (unlike Lead's delegate mode)
  name: "developer-agent"
});

// Developer inherits Lead's /src-only restriction
// Attempts to access /docs will be denied by Claude Code framework
```

### Adjusting Permissions

After spawning, individual teammate permissions can be adjusted through Claude Code settings:

**Method 1: Via Claude Code UI**
1. Open agent settings for the specific teammate
2. Navigate to permissions section
3. Adjust file access restrictions, sandbox settings, or tool access
4. Changes take effect immediately for active agents

**Method 2: Via settings.json**
1. Locate teammate's agent configuration in `~/.claude/settings.json`
2. Update the `permissions` object:
```json
{
  "agents": {
    "developer-agent": {
      "permissions": {
        "fileAccess": {
          "allowed": ["/src", "/docs"],
          "denied": ["/secrets"]
        },
        "sandbox": false
      }
    }
  }
}
```
3. Restart teammate agent if currently running
4. Changes persist across sessions

**Common Adjustment Scenarios:**
- **Grant additional access:** QA agent needs `/tests` directory access for integration tests
- **Restrict sensitive files:** Prevent non-security teammates from accessing `/config/secrets`
- **Adjust sandbox:** Grant specific teammate real filesystem access for deployment testing
- **Modify tool access:** Limit which MCP tools specific teammates can call

### Common Scenarios

**Scenario 1: Restricted File Access**

**Setup:**
- Team Lead restricted to `/src` directory only
- Spawns Developer, QA, and Security teammates

**Inherited Behavior:**
- All teammates initially restricted to `/src` only
- Attempts to access `/docs`, `/config`, etc. denied

**Adjustment:**
- Grant QA agent access to `/tests` directory for integration testing
- Grant Security agent access to `/config` for security audits
- Developer maintains `/src`-only restriction

**Example adjustment for QA:**
```bash
# Via Claude Code CLI
claude agents update qa-agent --allow-path /tests

# Or edit settings.json
{
  "agents": {
    "qa-agent": {
      "permissions": {
        "fileAccess": {
          "allowed": ["/src", "/tests"]
        }
      }
    }
  }
}
```

**Scenario 2: Delegate Mode Inheritance**

**Setup:**
- Team Lead runs in delegate mode (coordination only, no code writing)
- Spawns teammates for implementation work

**Inherited Behavior:**
- Teammates spawned in default mode (CAN write code)
- Lead's delegate mode does NOT propagate to teammates
- Standard orchestration pattern: Lead coordinates, teammates implement

**Why This Works:**
- Team Lead needs to coordinate but not implement
- Teammates need to write code, run tests, commit changes
- Separate permission modes enable proper delegation

**No Adjustment Needed:**
This is the standard pattern. Lead delegates work, teammates execute.

**Scenario 3: Sandbox Mode**

**Setup:**
- Team Lead runs in sandbox mode (isolated filesystem)
- All file operations virtualized

**Inherited Behavior:**
- Teammates inherit sandbox settings
- All agents operate in isolated environment
- Changes to files don't affect real filesystem

**Use Cases:**
- Testing destructive operations safely
- Prototyping without side effects
- Training or demonstration environments

**Adjustment:**
Grant specific teammate access to real filesystem for deployment:
```json
{
  "agents": {
    "devops-agent": {
      "permissions": {
        "sandbox": false,
        "fileAccess": {
          "allowed": ["/deploy", "/config"]
        }
      }
    }
  }
}
```

**Scenario 4: Security-Critical Operations**

**Setup:**
- Team Lead has full file access (no restrictions)
- Spawns Security Engineer, Developers, and QA

**Inherited Behavior:**
- ALL teammates initially have full file access
- Security Engineer can access sensitive configs
- Developers can access sensitive files (not ideal)

**Adjustment:**
Restrict non-security teammates from sensitive files:
```json
{
  "agents": {
    "developer-agent": {
      "permissions": {
        "fileAccess": {
          "allowed": ["/src", "/tests"],
          "denied": ["/config/secrets", "/.env", "/keys"]
        }
      }
    },
    "security-agent": {
      "permissions": {
        "fileAccess": {
          "allowed": ["*"],  // Full access
          "denied": []
        }
      }
    }
  }
}
```

**Best Practice:**
- Start with restrictive Team Lead permissions
- Grant additional access to specific teammates as needed
- Easier to add permissions than revoke after spawn

### Permission Verification

**Check inherited permissions:**
```typescript
// Team Lead checks teammate permissions via Claude Code API
const teammate = await claudeCode.agents.get('developer-agent');

console.log('Permissions:', teammate.permissions);
// {
//   fileAccess: { allowed: ['/src'], denied: [] },
//   sandbox: false,
//   tools: ['spawn_teammate', 'send_message', ...]
// }
```

**Test file access:**
```typescript
// Teammate attempts file access
try {
  await fs.readFile('/docs/sensitive.md');
  console.log('Access granted');
} catch (error) {
  console.error('Access denied:', error.message);
  // Error: Permission denied: /docs/sensitive.md not in allowed paths
}
```

### Security Considerations

**Principle of Least Privilege:**
- Team Lead should start with minimal necessary permissions
- Teammates inherit these restrictions by default
- Grant additional access only when required for specific tasks

**Sensitive File Handling:**
- Never give all teammates access to secrets, API keys, or credentials
- Use explicit `denied` paths for sensitive files
- Consider separate security-focused teammate with elevated permissions

**Audit Trail:**
- All permission changes logged in Claude Code audit log
- Review teammate file access patterns periodically
- Revoke unnecessary permissions after tasks complete

**Example: Secure Team Setup**
```typescript
// Team Lead with minimal permissions
Task({
  description: "Team Lead with restricted permissions",
  prompt: "Coordinate team work, delegate implementation",
  mode: "delegate",
  permissions: {
    fileAccess: {
      allowed: ["/src"],
      denied: ["/config/secrets", "/.env", "/keys"]
    }
  }
});

// All teammates inherit these restrictions
// Only Security Engineer gets elevated access (adjusted after spawn)
```

### Troubleshooting Permission Issues

**Problem: Teammate can't access required files**

**Cause:** Inherited restrictive permissions from Team Lead

**Solution:**
```bash
# Check current permissions
claude agents get developer-agent --show-permissions

# Grant additional path access
claude agents update developer-agent --allow-path /tests

# Verify change
claude agents get developer-agent --show-permissions
```

**Problem: Teammate accessing sensitive files**

**Cause:** Team Lead had overly permissive access, teammates inherited it

**Solution:**
```bash
# Restrict teammate immediately
claude agents update developer-agent --deny-path /config/secrets

# Or edit settings.json:
{
  "agents": {
    "developer-agent": {
      "permissions": {
        "fileAccess": {
          "denied": ["/config/secrets", "/.env", "/keys"]
        }
      }
    }
  }
}
```

**Problem: Permission changes not taking effect**

**Cause:** Agent still running with old cached permissions

**Solution:**
```bash
# Restart agent to apply new permissions
claude agents restart developer-agent

# Or stop and manually respawn
claude agents stop developer-agent
# Then use spawn_teammate tool to recreate with new permissions
```

**Problem: Team Lead can't spawn teammates**

**Cause:** Team Lead lacks spawn_teammate tool permission

**Solution:**
```bash
# Grant Team Lead spawn permissions
claude agents update team-lead --allow-tool spawn_teammate

# Verify tools available
claude agents get team-lead --show-tools
```

### Best Practices Summary

1. **Start Restrictive:** Team Lead should have minimal necessary permissions
2. **Inherit by Default:** Let teammates inherit Lead's restrictions
3. **Adjust Selectively:** Grant additional access only when needed
4. **Document Changes:** Record why each permission adjustment was made
5. **Review Regularly:** Audit teammate permissions periodically
6. **Revoke When Done:** Remove temporary elevated permissions after tasks complete
7. **Separate Concerns:** Use specialized teammates (Security) for sensitive operations
8. **Test First:** Verify permission restrictions work as expected before deploying

---

## References

- **Skill Documentation:** `~/.claude/skills/ai-dev-team/SKILL.md` (Quick-start interface)
- **Team Patterns:** `~/.claude/skills/ai-dev-team/references/team-patterns.md` (MCP coordination workflows)
- **Role Guide:** `~/.claude/skills/ai-dev-team/references/role-guide.md` (Detailed persona reference)
- **Example Configs:** `~/.claude/skills/ai-dev-team/examples/*.json` (Team composition templates)
- **MCP Server Implementation:** `src/server.ts`, `src/team.ts`, `src/roles.ts` (Tool signatures and types)
- **Type Definitions:** `src/types.ts` (Complete schema reference)

---

**Last updated:** Phase 10 Plan 01 (2026-02-08)
**Maintainer:** AI Dev Agents Team
