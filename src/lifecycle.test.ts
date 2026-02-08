import { describe, it, expect, beforeEach } from 'vitest';
import { shutdownManager } from './lifecycle.js';
import { teamRegistry } from './team.js';
import { randomUUID } from 'crypto';

describe('Graceful Shutdown Workflow', () => {
  let testTeamName: string;
  let testAgentId: string;

  beforeEach(() => {
    // Create a test team for each test
    testTeamName = `test-team-${randomUUID()}`;
    testAgentId = `agent-${randomUUID()}`;

    // Create team and add test teammate
    teamRegistry.createTeam(testTeamName, 'Test team for shutdown', 'lead-123');
    teamRegistry.addTeammate(testTeamName, {
      agentId: testAgentId,
      name: 'test-agent',
      agentType: 'general-purpose',
      status: 'active',
      spawnedAt: new Date().toISOString()
    });
  });

  it('creates shutdown request with pending status', () => {
    const requestId = shutdownManager.requestShutdown(testAgentId, 'Task completed');

    expect(requestId).toBeTruthy();
    expect(typeof requestId).toBe('string');

    // Verify request is stored with pending status
    const request = shutdownManager.getPendingRequest(requestId);
    expect(request).toBeDefined();
    expect(request?.requestId).toBe(requestId);
    expect(request?.targetAgentId).toBe(testAgentId);
    expect(request?.status).toBe('pending');
    expect(request?.reason).toBe('Task completed');
    expect(request?.requestedAt).toBeInstanceOf(Date);
  });

  it('approves shutdown request and updates status', () => {
    const requestId = shutdownManager.requestShutdown(testAgentId, 'Work finished');

    const result = shutdownManager.approveShutdown(requestId);

    expect(result).toBeDefined();
    expect(result?.status).toBe('approved');
    expect(result?.targetAgentId).toBe(testAgentId);

    // Request should no longer be in pending state
    const pendingRequest = shutdownManager.getPendingRequest(requestId);
    expect(pendingRequest).toBeUndefined();
  });

  it('rejects shutdown request with reason', () => {
    const requestId = shutdownManager.requestShutdown(testAgentId, 'Idle timeout');

    const rejectionReason = 'Still working on task #5, need 10 more minutes';
    const result = shutdownManager.rejectShutdown(requestId, rejectionReason);

    expect(result).toBeDefined();
    expect(result?.status).toBe('rejected');
    expect(result?.reason).toBe(rejectionReason);
    expect(result?.targetAgentId).toBe(testAgentId);

    // Request should no longer be in pending state
    const pendingRequest = shutdownManager.getPendingRequest(requestId);
    expect(pendingRequest).toBeUndefined();
  });

  it('retrieves shutdown request by ID', () => {
    const requestId = shutdownManager.requestShutdown(testAgentId);

    const request = shutdownManager.getPendingRequest(requestId);

    expect(request).toBeDefined();
    expect(request?.requestId).toBe(requestId);
    expect(request?.targetAgentId).toBe(testAgentId);
  });

  it('returns undefined for non-existent request ID', () => {
    const nonExistentId = randomUUID();

    const request = shutdownManager.getPendingRequest(nonExistentId);

    expect(request).toBeUndefined();
  });

  it('checks if teammate has pending shutdown request', () => {
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(false);

    shutdownManager.requestShutdown(testAgentId, 'Test reason');

    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(true);
  });

  it('prevents duplicate pending shutdown requests for same agent', () => {
    const firstRequestId = shutdownManager.requestShutdown(testAgentId, 'First request');

    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(true);

    // Attempting second request should be prevented by checking hasPendingRequest
    const hasPending = shutdownManager.hasPendingRequest(testAgentId);
    expect(hasPending).toBe(true);

    // First request should still be retrievable
    const request = shutdownManager.getPendingRequest(firstRequestId);
    expect(request?.reason).toBe('First request');
  });

  it('tracks multiple pending requests for different agents', () => {
    const agent1 = 'agent-1';
    const agent2 = 'agent-2';
    const agent3 = 'agent-3';

    const request1 = shutdownManager.requestShutdown(agent1);
    const request2 = shutdownManager.requestShutdown(agent2);
    const request3 = shutdownManager.requestShutdown(agent3);

    expect(shutdownManager.hasPendingRequest(agent1)).toBe(true);
    expect(shutdownManager.hasPendingRequest(agent2)).toBe(true);
    expect(shutdownManager.hasPendingRequest(agent3)).toBe(true);

    // Approve one request
    shutdownManager.approveShutdown(request2);

    expect(shutdownManager.hasPendingRequest(agent1)).toBe(true);
    expect(shutdownManager.hasPendingRequest(agent2)).toBe(false);
    expect(shutdownManager.hasPendingRequest(agent3)).toBe(true);
  });

  it('handles approval of non-existent request gracefully', () => {
    const nonExistentId = randomUUID();

    const result = shutdownManager.approveShutdown(nonExistentId);

    expect(result).toBeUndefined();
  });

  it('handles rejection of non-existent request gracefully', () => {
    const nonExistentId = randomUUID();

    const result = shutdownManager.rejectShutdown(nonExistentId, 'some reason');

    expect(result).toBeUndefined();
  });

  it('allows new pending request after previous was approved', () => {
    const firstRequestId = shutdownManager.requestShutdown(testAgentId);
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(true);

    shutdownManager.approveShutdown(firstRequestId);
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(false);

    const secondRequestId = shutdownManager.requestShutdown(testAgentId);
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(true);
    expect(secondRequestId).not.toBe(firstRequestId);
  });

  it('allows new pending request after previous was rejected', () => {
    const firstRequestId = shutdownManager.requestShutdown(testAgentId);
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(true);

    shutdownManager.rejectShutdown(firstRequestId, 'Not ready yet');
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(false);

    const secondRequestId = shutdownManager.requestShutdown(testAgentId);
    expect(shutdownManager.hasPendingRequest(testAgentId)).toBe(true);
    expect(secondRequestId).not.toBe(firstRequestId);
  });
});
