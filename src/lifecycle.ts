/**
 * Lifecycle management module for AI Dev Agents MCP Server
 *
 * Provides heartbeat monitoring for crash detection and shutdown flow
 * for graceful teammate termination with approval/rejection.
 */

import { teamRegistry } from './team.js';
import { TeamMember } from './types.js';
import { randomUUID } from 'crypto';

/**
 * Heartbeat monitoring for detecting crashed teammates
 */
class HeartbeatMonitor {
  private static instance: HeartbeatMonitor;
  private intervals: Map<string, NodeJS.Timeout>;
  private readonly HEARTBEAT_TIMEOUT_MS = 300000; // 5 minutes

  private constructor() {
    this.intervals = new Map();
  }

  public static getInstance(): HeartbeatMonitor {
    if (!HeartbeatMonitor.instance) {
      HeartbeatMonitor.instance = new HeartbeatMonitor();
    }
    return HeartbeatMonitor.instance;
  }

  /**
   * Start periodic heartbeat monitoring for a team
   * Default interval: 60 seconds (1 minute)
   */
  public startMonitoring(teamName: string, intervalMs: number = 60000): void {
    // Clear existing interval if any
    this.stopMonitoring(teamName);

    const interval = setInterval(() => {
      this.checkHeartbeats(teamName);
    }, intervalMs);

    this.intervals.set(teamName, interval);

    console.error(JSON.stringify({
      action: 'heartbeat_monitoring_started',
      teamName,
      intervalMs,
      timeoutMs: this.HEARTBEAT_TIMEOUT_MS
    }));
  }

  /**
   * Update heartbeat for a teammate (called when they send message/complete task)
   */
  public updateHeartbeat(teamName: string, agentId: string): void {
    try {
      teamRegistry.updateTeammateStatus(teamName, agentId, 'active');
      console.error(JSON.stringify({
        action: 'heartbeat_updated',
        teamName,
        agentId
      }));
    } catch (error) {
      console.error(JSON.stringify({
        action: 'heartbeat_update_failed',
        teamName,
        agentId,
        error: error instanceof Error ? error.message : 'Unknown error'
      }));
    }
  }

  /**
   * Check heartbeats for all teammates in a team
   * Mark inactive if >5 minutes since last heartbeat
   */
  public checkHeartbeats(teamName: string): void {
    const team = teamRegistry.getTeam(teamName);
    if (!team) {
      console.error(JSON.stringify({
        action: 'heartbeat_check_skipped',
        teamName,
        reason: 'team_not_found'
      }));
      return;
    }

    const now = Date.now();

    team.members.forEach((member: TeamMember) => {
      // Skip if already inactive
      if (member.status === 'inactive') {
        return;
      }

      // Check if heartbeat timeout exceeded
      const lastHeartbeat = member.lastHeartbeat || member.spawnedAt;
      const lastHeartbeatTime = new Date(lastHeartbeat).getTime();
      const timeSinceHeartbeat = now - lastHeartbeatTime;

      if (timeSinceHeartbeat > this.HEARTBEAT_TIMEOUT_MS) {
        console.error(JSON.stringify({
          action: 'teammate_timeout',
          teamName,
          agentId: member.agentId,
          name: member.name,
          timeSinceHeartbeat,
          message: `Teammate ${member.name} (${member.agentId}) marked inactive due to heartbeat timeout`
        }));

        try {
          teamRegistry.updateTeammateStatus(teamName, member.agentId, 'inactive');
        } catch (error) {
          console.error(JSON.stringify({
            action: 'status_update_failed',
            teamName,
            agentId: member.agentId,
            error: error instanceof Error ? error.message : 'Unknown error'
          }));
        }
      }
    });
  }

  /**
   * Stop heartbeat monitoring for a team
   */
  public stopMonitoring(teamName: string): void {
    const interval = this.intervals.get(teamName);
    if (interval) {
      clearInterval(interval);
      this.intervals.delete(teamName);
      console.error(JSON.stringify({
        action: 'heartbeat_monitoring_stopped',
        teamName
      }));
    }
  }
}

/**
 * Shutdown request tracking
 */
interface ShutdownRequest {
  requestId: string;
  targetAgentId: string;
  requestedAt: Date;
  status: 'pending' | 'approved' | 'rejected';
  reason?: string;
}

/**
 * Shutdown management for graceful teammate termination
 */
class ShutdownManager {
  private static instance: ShutdownManager;
  private requests: Map<string, ShutdownRequest>;

  private constructor() {
    this.requests = new Map();
  }

  public static getInstance(): ShutdownManager {
    if (!ShutdownManager.instance) {
      ShutdownManager.instance = new ShutdownManager();
    }
    return ShutdownManager.instance;
  }

  /**
   * Create a shutdown request for a teammate
   * Returns the request ID
   */
  public requestShutdown(targetAgentId: string, reason?: string): string {
    const requestId = randomUUID();
    const request: ShutdownRequest = {
      requestId,
      targetAgentId,
      requestedAt: new Date(),
      status: 'pending',
      reason
    };

    this.requests.set(requestId, request);

    console.error(JSON.stringify({
      action: 'shutdown_requested',
      requestId,
      targetAgentId,
      reason
    }));

    return requestId;
  }

  /**
   * Approve a shutdown request
   */
  public approveShutdown(requestId: string): ShutdownRequest | undefined {
    const request = this.requests.get(requestId);
    if (!request) {
      return undefined;
    }

    request.status = 'approved';

    console.error(JSON.stringify({
      action: 'shutdown_approved',
      requestId,
      targetAgentId: request.targetAgentId
    }));

    return request;
  }

  /**
   * Reject a shutdown request with reason
   */
  public rejectShutdown(requestId: string, reason: string): ShutdownRequest | undefined {
    const request = this.requests.get(requestId);
    if (!request) {
      return undefined;
    }

    request.status = 'rejected';
    request.reason = reason;

    console.error(JSON.stringify({
      action: 'shutdown_rejected',
      requestId,
      targetAgentId: request.targetAgentId,
      reason
    }));

    return request;
  }

  /**
   * Get a pending shutdown request by ID
   */
  public getPendingRequest(requestId: string): ShutdownRequest | undefined {
    const request = this.requests.get(requestId);
    return request?.status === 'pending' ? request : undefined;
  }

  /**
   * Check if a teammate has a pending shutdown request
   */
  public hasPendingRequest(targetAgentId: string): boolean {
    for (const request of this.requests.values()) {
      if (request.targetAgentId === targetAgentId && request.status === 'pending') {
        return true;
      }
    }
    return false;
  }
}

// Export singleton instances
export const heartbeatMonitor = HeartbeatMonitor.getInstance();
export const shutdownManager = ShutdownManager.getInstance();

/**
 * MCP tool handler for requesting teammate shutdown
 */
export function requestShutdownTool(targetAgentId: string, reason?: string): { success: boolean; requestId?: string; error?: string } {
  try {
    if (!targetAgentId || targetAgentId.trim() === '') {
      return { success: false, error: 'Target agent ID is required' };
    }

    // Check if teammate already has pending shutdown
    if (shutdownManager.hasPendingRequest(targetAgentId)) {
      return { success: false, error: `Teammate ${targetAgentId} already has a pending shutdown request` };
    }

    const requestId = shutdownManager.requestShutdown(targetAgentId, reason);

    console.error(JSON.stringify({
      tool: 'request_teammate_shutdown',
      result: 'success',
      requestId,
      targetAgentId,
      note: 'Shutdown request created. Actual TeammateTool integration pending Phase 3 integration testing.'
    }));

    return { success: true, requestId };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(JSON.stringify({ tool: 'request_teammate_shutdown', result: 'error', error: errorMessage }));
    return { success: false, error: errorMessage };
  }
}

/**
 * MCP tool handler for cleaning up team resources
 * Verifies all teammates are inactive before cleanup
 */
export function cleanupTeamTool(teamName: string): { success: boolean; message?: string; error?: string } {
  try {
    if (!teamName || teamName.trim() === '') {
      return { success: false, error: 'Team name is required' };
    }

    const team = teamRegistry.getTeam(teamName);
    if (!team) {
      return { success: false, error: `Team not found: ${teamName}` };
    }

    // Verify all teammates are inactive
    const activeMembers = team.members.filter(m => m.status !== 'inactive');
    if (activeMembers.length > 0) {
      const activeNames = activeMembers.map(m => m.name).join(', ');
      return {
        success: false,
        error: `Cannot cleanup: ${activeMembers.length} teammates still active: ${activeNames}`
      };
    }

    // Stop heartbeat monitoring
    heartbeatMonitor.stopMonitoring(teamName);

    console.error(JSON.stringify({
      tool: 'cleanup_team',
      result: 'success',
      teamName,
      note: 'Heartbeat monitoring stopped. Full cleanup integration pending Phase 3 integration testing.'
    }));

    return {
      success: true,
      message: `Team ${teamName} cleanup complete. All teammates inactive.`
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(JSON.stringify({ tool: 'cleanup_team', result: 'error', error: errorMessage }));
    return { success: false, error: errorMessage };
  }
}

/**
 * Get lifecycle management tool definitions (for unified tool handler)
 */
export function getLifecycleTools() {
  return [
    {
      name: 'request_teammate_shutdown',
      description: 'Request a teammate to gracefully shut down. Teammate can approve or reject.',
      inputSchema: {
        type: 'object',
        properties: {
          targetAgentId: { type: 'string', description: 'Agent ID of the teammate to shut down' },
          reason: { type: 'string', description: 'Optional reason for shutdown request' }
        },
        required: ['targetAgentId']
      }
    },
    {
      name: 'get_team_status',
      description: 'Get current team status including all teammates and their states',
      inputSchema: {
        type: 'object',
        properties: {
          teamName: { type: 'string', description: 'Name of the team' }
        },
        required: ['teamName']
      }
    },
    {
      name: 'cleanup_team',
      description: 'Clean up team resources after all teammates are inactive. Only call from Team Lead.',
      inputSchema: {
        type: 'object',
        properties: {
          teamName: { type: 'string', description: 'Name of the team to clean up' }
        },
        required: ['teamName']
      }
    }
  ];
}

/**
 * Call lifecycle tool by name (for unified tool handler)
 */
export async function callLifecycleTool(name: string, args: any) {
  switch (name) {
    case 'request_teammate_shutdown': {
      const result = requestShutdownTool(args.targetAgentId, args.reason);
      if (result.success) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({ requestId: result.requestId }, null, 2)
          }]
        };
      } else {
        throw new Error(result.error);
      }
    }

    case 'get_team_status': {
      const team = teamRegistry.getTeam(args.teamName);
      if (!team) {
        throw new Error(`Team not found: ${args.teamName}`);
      }

      const status = {
        teamName: team.teamName,
        description: team.description,
        leaderId: team.leaderId,
        createdAt: team.createdAt,
        updatedAt: team.updatedAt,
        members: team.members.map(m => ({
          agentId: m.agentId,
          name: m.name,
          agentType: m.agentType,
          status: m.status,
          spawnedAt: m.spawnedAt,
          lastHeartbeat: m.lastHeartbeat
        }))
      };

      return {
        content: [{
          type: 'text',
          text: JSON.stringify(status, null, 2)
        }]
      };
    }

    case 'cleanup_team': {
      const result = cleanupTeamTool(args.teamName);
      if (result.success) {
        return {
          content: [{
            type: 'text',
            text: result.message || 'Team cleanup successful'
          }]
        };
      } else {
        throw new Error(result.error);
      }
    }

    default:
      return null; // Not a lifecycle tool
  }
}
