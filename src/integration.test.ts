import { describe, it, expect, beforeEach } from 'vitest';
import { teamRegistry } from './team.js';
import { taskStore } from './tasks.js';
import { messageQueue } from './messages.js';
import { shutdownManager } from './lifecycle.js';
import { randomUUID } from 'crypto';

/**
 * Integration tests for AI Dev Agents MCP Server
 *
 * Tests complete end-to-end workflows across modules:
 * - Team coordination (spawn → task → complete)
 * - Inter-agent messaging
 * - File ownership conflict detection
 * - Learning system consensus validation
 * - Shutdown coordination
 */

describe('Team Coordination Integration', () => {
  let testTeamName: string;
  let leaderId: string;
  let dev1Id: string;
  let dev2Id: string;

  beforeEach(() => {
    // Clear all state before each test
    testTeamName = `test-team-${randomUUID()}`;
    leaderId = `lead-${randomUUID()}`;
    dev1Id = `dev1-${randomUUID()}`;
    dev2Id = `dev2-${randomUUID()}`;

    // Clear task store
    const allTasks = taskStore.list();
    allTasks.forEach(task => taskStore.delete(task.id));

    // Clear message queues
    messageQueue.clearInbox(leaderId);
    messageQueue.clearInbox(dev1Id);
    messageQueue.clearInbox(dev2Id);
  });

  it('Complete workflow: team creation → spawn → task → completion', () => {
    // 1. Create team via teamRegistry
    const team = teamRegistry.createTeam(testTeamName, 'Integration test team', leaderId);
    expect(team.teamName).toBe(testTeamName);
    expect(team.leaderId).toBe(leaderId);
    expect(team.members).toHaveLength(0);

    // 2. Add teammates
    teamRegistry.addTeammate(testTeamName, {
      agentId: dev1Id,
      name: 'developer-1',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });

    teamRegistry.addTeammate(testTeamName, {
      agentId: dev2Id,
      name: 'developer-2',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });

    const updatedTeam = teamRegistry.getTeam(testTeamName);
    expect(updatedTeam?.members).toHaveLength(2);

    // 3. Create task with file ownership
    const task = taskStore.create('Implement user authentication', leaderId, {
      fileOwnership: ['src/auth.ts', 'src/types/user.ts'],
      description: 'Add JWT authentication middleware'
    });

    expect(task.status).toBe('pending');
    expect(task.assignedTo).toBeUndefined();

    // 4. Claim task (verify no conflicts)
    const claimedTask = taskStore.update(task.id, {
      status: 'in_progress',
      assignedTo: 'developer-1'
    });

    expect(claimedTask?.status).toBe('in_progress');
    expect(claimedTask?.assignedTo).toBe('developer-1');

    // 5. Complete task
    const completedTask = taskStore.update(task.id, {
      status: 'completed'
    });

    expect(completedTask?.status).toBe('completed');

    // 6. Verify state transitions
    const finalTask = taskStore.get(task.id);
    expect(finalTask?.status).toBe('completed');
    expect(finalTask?.assignedTo).toBe('developer-1');
    expect(finalTask?.updatedAt).toBeDefined();
  });

  it('File conflict detection prevents parallel edits', () => {
    // Create team
    teamRegistry.createTeam(testTeamName, 'Conflict test team', leaderId);
    teamRegistry.addTeammate(testTeamName, {
      agentId: dev1Id,
      name: 'developer-1',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });
    teamRegistry.addTeammate(testTeamName, {
      agentId: dev2Id,
      name: 'developer-2',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });

    // 1. Create 2 tasks with overlapping files
    const task1 = taskStore.create('Implement auth', 'developer-1', {
      fileOwnership: ['src/auth.ts', 'src/middleware/auth.ts']
    });

    const task2 = taskStore.create('Add rate limiting', 'developer-2', {
      fileOwnership: ['src/auth.ts', 'src/middleware/ratelimit.ts']
    });

    // 2. Claim first task (succeeds)
    expect(() => {
      taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'developer-1' });
    }).not.toThrow();

    // 3. Attempt to claim second task (fails with conflict error)
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'developer-2' });
    }).toThrow(/file ownership conflicts detected/);

    // Verify task2 remains pending
    const task2Status = taskStore.get(task2.id);
    expect(task2Status?.status).toBe('pending');

    // 4. Complete first task
    taskStore.update(task1.id, { status: 'completed' });

    // 5. Claim second task (now succeeds)
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'developer-2' });
    }).not.toThrow();

    const task2Final = taskStore.get(task2.id);
    expect(task2Final?.status).toBe('in_progress');
  });

  it('Multiple tasks in parallel without conflicts', () => {
    // Create team
    teamRegistry.createTeam(testTeamName, 'Parallel work team', leaderId);

    // Create 3 tasks with different file ownership
    const task1 = taskStore.create('Frontend component', 'developer-1', {
      fileOwnership: ['src/components/Login.tsx']
    });

    const task2 = taskStore.create('Backend API', 'developer-2', {
      fileOwnership: ['src/api/auth.ts']
    });

    const task3 = taskStore.create('Database schema', 'developer-3', {
      fileOwnership: ['prisma/schema.prisma']
    });

    // All tasks can be claimed in parallel
    expect(() => {
      taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'developer-1' });
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'developer-2' });
      taskStore.update(task3.id, { status: 'in_progress', assignedTo: 'developer-3' });
    }).not.toThrow();

    // Verify all tasks are in progress
    const tasks = taskStore.list({ status: 'in_progress' });
    expect(tasks).toHaveLength(3);
  });
});

describe('Messaging Integration', () => {
  let dev1Id: string;
  let dev2Id: string;
  let qaId: string;

  beforeEach(() => {
    dev1Id = `dev1-${randomUUID()}`;
    dev2Id = `dev2-${randomUUID()}`;
    qaId = `qa-${randomUUID()}`;

    // Clear message queues
    messageQueue.clearInbox(dev1Id);
    messageQueue.clearInbox(dev2Id);
    messageQueue.clearInbox(qaId);
  });

  it('Complete message flow: send → receive → mark read', () => {
    // 1. Send message from developer to qa
    const message = messageQueue.send(
      dev1Id,
      qaId,
      'Please review the auth implementation on branch feature/auth'
    );

    expect(message.id).toBeDefined();
    expect(message.from).toBe(dev1Id);
    expect(message.to).toBe(qaId);
    expect(message.read).toBe(false);

    // 2. Get qa inbox (verify message present, unread)
    const inbox = messageQueue.getInbox(qaId);
    expect(inbox).toHaveLength(1);
    expect(inbox[0].id).toBe(message.id);
    expect(inbox[0].content).toContain('Please review');
    expect(inbox[0].read).toBe(false);

    // Check unread filter
    const unreadInbox = messageQueue.getInbox(qaId, true);
    expect(unreadInbox).toHaveLength(1);

    // 3. Mark message as read
    const marked = messageQueue.markRead(qaId, message.id);
    expect(marked).toBe(true);

    // 4. Get inbox again (verify read status)
    const inboxAfterRead = messageQueue.getInbox(qaId);
    expect(inboxAfterRead).toHaveLength(1);
    expect(inboxAfterRead[0].read).toBe(true);

    // Unread filter should return empty
    const unreadAfterRead = messageQueue.getInbox(qaId, true);
    expect(unreadAfterRead).toHaveLength(0);
  });

  it('Broadcast pattern: multiple recipients receive messages', () => {
    // Simulate broadcast by sending to multiple agents
    const broadcastContent = 'Critical: Found security vulnerability in auth module, stop all work';

    // 1. Send to all teammates
    const msg1 = messageQueue.send('security-agent', dev1Id, broadcastContent);
    const msg2 = messageQueue.send('security-agent', dev2Id, broadcastContent);
    const msg3 = messageQueue.send('security-agent', qaId, broadcastContent);

    // 2. Check each teammate's inbox
    const dev1Inbox = messageQueue.getInbox(dev1Id);
    expect(dev1Inbox).toHaveLength(1);
    expect(dev1Inbox[0].content).toContain('Critical');

    const dev2Inbox = messageQueue.getInbox(dev2Id);
    expect(dev2Inbox).toHaveLength(1);
    expect(dev2Inbox[0].content).toContain('Critical');

    const qaInbox = messageQueue.getInbox(qaId);
    expect(qaInbox).toHaveLength(1);
    expect(qaInbox[0].content).toContain('Critical');

    // 3. Verify all received message
    expect(msg1.id).toBeDefined();
    expect(msg2.id).toBeDefined();
    expect(msg3.id).toBeDefined();
  });

  it('Multi-message conversation workflow', () => {
    // Developer asks question
    const q1 = messageQueue.send(dev1Id, dev2Id, 'Should we use JWT or sessions for auth?');
    expect(q1.from).toBe(dev1Id);

    // Other developer responds
    const a1 = messageQueue.send(dev2Id, dev1Id, 'JWT is better for our API use case');
    expect(a1.from).toBe(dev2Id);

    // Follow-up question
    const q2 = messageQueue.send(dev1Id, dev2Id, 'Which JWT library should we use?');

    // Check conversation history
    const dev1Inbox = messageQueue.getInbox(dev1Id);
    expect(dev1Inbox).toHaveLength(1); // Only received answer

    const dev2Inbox = messageQueue.getInbox(dev2Id);
    expect(dev2Inbox).toHaveLength(2); // Received both questions

    // Mark all as read
    dev2Inbox.forEach(msg => messageQueue.markRead(dev2Id, msg.id));
    const unread = messageQueue.getInbox(dev2Id, true);
    expect(unread).toHaveLength(0);
  });
});

describe('Shutdown Integration', () => {
  let agentId: string;
  let teamName: string;

  beforeEach(() => {
    agentId = `agent-${randomUUID()}`;
    teamName = `team-${randomUUID()}`;

    // Create team for shutdown tests
    teamRegistry.createTeam(teamName, 'Shutdown test team', 'lead-123');
    teamRegistry.addTeammate(teamName, {
      agentId,
      name: 'test-agent',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });
  });

  it('Graceful shutdown with approval', () => {
    // 1. Create shutdown request
    const requestId = shutdownManager.requestShutdown(agentId, 'All tasks completed');
    expect(requestId).toBeDefined();

    // Verify request is pending
    const request = shutdownManager.getPendingRequest(requestId);
    expect(request?.status).toBe('pending');
    expect(request?.targetAgentId).toBe(agentId);
    expect(request?.reason).toBe('All tasks completed');

    // 2. Teammate approves
    const approval = shutdownManager.approveShutdown(requestId);
    expect(approval).toBeDefined();
    expect(approval?.status).toBe('approved');

    // 3. Verify request marked approved
    const afterApproval = shutdownManager.getPendingRequest(requestId);
    expect(afterApproval).toBeUndefined(); // Removed from pending

    // 4. Simulate cleanup - agent can now exit
    teamRegistry.updateTeammateStatus(teamName, agentId, 'idle');
    const team = teamRegistry.getTeam(teamName);
    const member = team?.members.find(m => m.agentId === agentId);
    expect(member?.status).toBe('idle');
  });

  it('Shutdown rejection with reason', () => {
    // 1. Create shutdown request
    const requestId = shutdownManager.requestShutdown(agentId, 'Idle timeout');
    expect(requestId).toBeDefined();

    // 2. Teammate rejects with reason
    const rejectionReason = 'Still working on task #5, need 15 more minutes';
    const rejection = shutdownManager.rejectShutdown(requestId, rejectionReason);

    expect(rejection).toBeDefined();
    expect(rejection?.status).toBe('rejected');
    expect(rejection?.reason).toBe(rejectionReason);

    // 3. Verify rejection captured
    const afterRejection = shutdownManager.getPendingRequest(requestId);
    expect(afterRejection).toBeUndefined(); // Removed from pending

    // 4. Verify teammate remains active
    const team = teamRegistry.getTeam(teamName);
    const member = team?.members.find(m => m.agentId === agentId);
    expect(member?.status).toBe('active');
  });

  it('Multiple shutdown requests tracked independently', () => {
    const agent1 = `agent1-${randomUUID()}`;
    const agent2 = `agent2-${randomUUID()}`;
    const agent3 = `agent3-${randomUUID()}`;

    // Create shutdown requests for different agents
    const req1 = shutdownManager.requestShutdown(agent1, 'Agent 1 done');
    const req2 = shutdownManager.requestShutdown(agent2, 'Agent 2 done');
    const req3 = shutdownManager.requestShutdown(agent3, 'Agent 3 done');

    // All should have pending requests
    expect(shutdownManager.hasPendingRequest(agent1)).toBe(true);
    expect(shutdownManager.hasPendingRequest(agent2)).toBe(true);
    expect(shutdownManager.hasPendingRequest(agent3)).toBe(true);

    // Approve agent2
    shutdownManager.approveShutdown(req2);
    expect(shutdownManager.hasPendingRequest(agent2)).toBe(false);

    // Reject agent3
    shutdownManager.rejectShutdown(req3, 'Not ready');
    expect(shutdownManager.hasPendingRequest(agent3)).toBe(false);

    // Agent1 still pending
    expect(shutdownManager.hasPendingRequest(agent1)).toBe(true);
  });
});

describe('Cross-Module Workflow Integration', () => {
  let teamName: string;
  let leaderId: string;
  let dev1Id: string;
  let qaId: string;

  beforeEach(() => {
    teamName = `team-${randomUUID()}`;
    leaderId = `lead-${randomUUID()}`;
    dev1Id = `dev1-${randomUUID()}`;
    qaId = `qa-${randomUUID()}`;

    // Clear state
    const allTasks = taskStore.list();
    allTasks.forEach(task => taskStore.delete(task.id));
    messageQueue.clearInbox(leaderId);
    messageQueue.clearInbox(dev1Id);
    messageQueue.clearInbox(qaId);

    // Setup team
    teamRegistry.createTeam(teamName, 'Full workflow team', leaderId);
    teamRegistry.addTeammate(teamName, {
      agentId: dev1Id,
      name: 'developer',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });
    teamRegistry.addTeammate(teamName, {
      agentId: qaId,
      name: 'qa-engineer',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });
  });

  it('Complete feature workflow: task → implement → message → review → complete', () => {
    // 1. Team Lead creates task
    const task = taskStore.create('Add user profile page', leaderId, {
      fileOwnership: ['src/pages/Profile.tsx', 'src/api/user.ts'],
      description: 'Display and edit user profile information'
    });

    // 2. Developer claims task
    taskStore.update(task.id, {
      status: 'in_progress',
      assignedTo: 'developer'
    });

    // 3. Developer sends message to QA requesting review
    const reviewRequest = messageQueue.send(
      dev1Id,
      qaId,
      `Ready for review: User profile page implementation on branch feature/profile. Task ID: ${task.id}`
    );

    expect(reviewRequest).toBeDefined();

    // 4. QA receives message and checks task status
    const qaInbox = messageQueue.getInbox(qaId, true);
    expect(qaInbox).toHaveLength(1);
    expect(qaInbox[0].content).toContain('Ready for review');

    const taskToReview = taskStore.get(task.id);
    expect(taskToReview?.status).toBe('in_progress');
    expect(taskToReview?.assignedTo).toBe('developer');

    // 5. QA marks message as read
    messageQueue.markRead(qaId, reviewRequest.id);

    // 6. After review, QA sends approval message
    const approval = messageQueue.send(
      qaId,
      dev1Id,
      `Approved! Tests passing, UI looks good. You can complete task ${task.id}`
    );

    // 7. Developer completes task
    taskStore.update(task.id, { status: 'completed' });

    const completedTask = taskStore.get(task.id);
    expect(completedTask?.status).toBe('completed');

    // 8. Verify entire workflow state
    const devInbox = messageQueue.getInbox(dev1Id);
    expect(devInbox).toHaveLength(1); // Received approval
    expect(devInbox[0].content).toContain('Approved');

    const finalTask = taskStore.get(task.id);
    expect(finalTask?.status).toBe('completed');
  });

  it('Conflict resolution workflow with messaging', () => {
    // 1. Create two tasks with overlapping files
    const task1 = taskStore.create('Refactor auth module', leaderId, {
      fileOwnership: ['src/auth.ts']
    });

    const task2 = taskStore.create('Add 2FA support', leaderId, {
      fileOwnership: ['src/auth.ts', 'src/2fa.ts']
    });

    // 2. Developer claims first task
    taskStore.update(task1.id, {
      status: 'in_progress',
      assignedTo: 'developer'
    });

    // 3. QA tries to claim second task, detects conflict
    const conflicts = taskStore.detectConflicts(task2.id);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].taskId).toBe(task1.id);

    // 4. QA sends message about conflict
    const conflictMsg = messageQueue.send(
      qaId,
      dev1Id,
      `Cannot start task ${task2.id} - conflicts with your task ${task1.id} on file src/auth.ts. Please notify when done.`
    );

    expect(conflictMsg).toBeDefined();

    // 5. Developer receives message and completes first task
    const devInbox = messageQueue.getInbox(dev1Id);
    expect(devInbox).toHaveLength(1);
    expect(devInbox[0].content).toContain('conflicts with your task');

    taskStore.update(task1.id, { status: 'completed' });

    // 6. Developer notifies QA
    messageQueue.send(dev1Id, qaId, `Task ${task1.id} completed, src/auth.ts is free now`);

    // 7. QA can now claim task
    expect(() => {
      taskStore.update(task2.id, {
        status: 'in_progress',
        assignedTo: 'qa-engineer'
      });
    }).not.toThrow();

    const task2Final = taskStore.get(task2.id);
    expect(task2Final?.status).toBe('in_progress');
  });

  it('Shutdown coordination with task cleanup', () => {
    // 1. Create and claim task
    const task = taskStore.create('Update documentation', leaderId, {
      fileOwnership: ['README.md']
    });

    taskStore.update(task.id, {
      status: 'in_progress',
      assignedTo: 'developer'
    });

    // 2. Developer requests shutdown while task in progress
    const shutdownReqId = shutdownManager.requestShutdown(dev1Id, 'End of work day');
    expect(shutdownReqId).toBeDefined();

    // 3. Lead checks for active tasks before approving
    const activeTasks = taskStore.list({ status: 'in_progress', assignedTo: 'developer' });
    expect(activeTasks).toHaveLength(1);

    // 4. Lead sends message requesting task completion
    messageQueue.send(
      leaderId,
      dev1Id,
      `You have 1 active task (${task.id}). Please complete or hand off before shutdown.`
    );

    // 5. Developer completes task
    taskStore.update(task.id, { status: 'completed' });

    // 6. Developer notifies lead
    messageQueue.send(dev1Id, leaderId, `Task ${task.id} completed, ready to shutdown`);

    // 7. Lead approves shutdown
    const approval = shutdownManager.approveShutdown(shutdownReqId);
    expect(approval?.status).toBe('approved');

    // 8. Verify clean state
    const remainingTasks = taskStore.list({ status: 'in_progress', assignedTo: 'developer' });
    expect(remainingTasks).toHaveLength(0);
  });
});
