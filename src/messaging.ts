/**
 * Message routing module for AI Dev Agents MCP Server
 *
 * Provides MessageRouter for structured Agent Teams coordination
 * with type-based routing for SendMessage tool integration.
 */

import { MessageType, StructuredMessage } from './types.js';
import { messageQueue } from './messages.js';
import { teamRegistry } from './team.js';
import { shutdownManager } from './lifecycle.js';
import { ValidationManager } from './learning.js';
import { planApprovalManager } from './planning.js';

/**
 * MessageRouter extends Phase 2 MessageQueue functionality
 * with structured message routing for Agent Teams coordination
 */
class MessageRouter {
  private static instance: MessageRouter;
  private messageCounter = 0;

  private constructor() {}

  public static getInstance(): MessageRouter {
    if (!MessageRouter.instance) {
      MessageRouter.instance = new MessageRouter();
    }
    return MessageRouter.instance;
  }

  /**
   * Route message based on type
   */
  public routeMessage(message: StructuredMessage): void {
    switch (message.type) {
      case MessageType.MESSAGE:
        this.routeDirectMessage(message);
        break;

      case MessageType.BROADCAST:
        this.routeBroadcast(message);
        break;

      case MessageType.SHUTDOWN_REQUEST:
        this.routeShutdownRequest(message);
        break;

      case MessageType.SHUTDOWN_RESPONSE:
        this.routeShutdownResponse(message);
        break;

      case MessageType.PLAN_APPROVAL_RESPONSE:
        this.routePlanApprovalResponse(message);
        break;

      case MessageType.IDLE_NOTIFICATION:
        this.routeIdleNotification(message);
        break;

      case MessageType.TASK_COMPLETED:
        this.routeTaskCompleted(message);
        break;

      default:
        console.error(JSON.stringify({
          action: 'routing_failed',
          reason: 'unknown_message_type',
          type: message.type
        }));
    }
  }

  /**
   * Route direct message to recipient
   */
  private routeDirectMessage(message: StructuredMessage): void {
    if (!message.to) {
      console.error(JSON.stringify({
        action: 'routing_failed',
        type: 'MESSAGE',
        reason: 'recipient_missing'
      }));
      return;
    }

    // Use Phase 2 message queue for delivery
    messageQueue.send(message.from, message.to, this.formatMessageForDelivery(message));

    console.error(JSON.stringify({
      action: 'message_routed',
      type: 'MESSAGE',
      from: message.from,
      to: message.to,
      summary: message.summary
    }));
  }

  /**
   * Route broadcast to all team members
   * Logs warning about cost
   */
  private routeBroadcast(message: StructuredMessage): void {
    console.error(JSON.stringify({
      action: 'broadcast_warning',
      message: 'BROADCAST is expensive - each message sent to every teammate. Use sparingly!',
      from: message.from
    }));

    // Get all teams and deliver to all members
    const teams = teamRegistry.getAllTeams();
    let recipientCount = 0;

    teams.forEach(team => {
      team.members.forEach(member => {
        if (member.agentId !== message.from) {
          messageQueue.send(message.from, member.agentId, this.formatMessageForDelivery(message));
          recipientCount++;
        }
      });
    });

    console.error(JSON.stringify({
      action: 'broadcast_routed',
      from: message.from,
      recipients: recipientCount,
      summary: message.summary
    }));
  }

  /**
   * Route shutdown request to recipient and store in ShutdownManager
   */
  private routeShutdownRequest(message: StructuredMessage): void {
    if (!message.to) {
      console.error(JSON.stringify({
        action: 'routing_failed',
        type: 'SHUTDOWN_REQUEST',
        reason: 'recipient_missing'
      }));
      return;
    }

    // Deliver to recipient
    messageQueue.send(message.from, message.to, this.formatMessageForDelivery(message));

    console.error(JSON.stringify({
      action: 'shutdown_request_routed',
      from: message.from,
      to: message.to,
      requestId: message.requestId
    }));
  }

  /**
   * Route shutdown response to requester and update ShutdownManager
   */
  private routeShutdownResponse(message: StructuredMessage): void {
    if (!message.requestId) {
      console.error(JSON.stringify({
        action: 'routing_failed',
        type: 'SHUTDOWN_RESPONSE',
        reason: 'requestId_missing'
      }));
      return;
    }

    // Update shutdown manager
    if (message.approve) {
      shutdownManager.approveShutdown(message.requestId);
    } else {
      shutdownManager.rejectShutdown(message.requestId, message.content || 'Rejected');
    }

    // Deliver response to requester (extract from requestId or use 'to' field)
    if (message.to) {
      messageQueue.send(message.from, message.to, this.formatMessageForDelivery(message));
    }

    console.error(JSON.stringify({
      action: 'shutdown_response_routed',
      from: message.from,
      requestId: message.requestId,
      approved: message.approve
    }));
  }

  /**
   * Route plan approval response to recipient
   * Queries PlanApprovalManager to find original submitter if needed
   */
  private routePlanApprovalResponse(message: StructuredMessage): void {
    if (!message.requestId) {
      console.error(JSON.stringify({
        action: 'routing_failed',
        type: 'PLAN_APPROVAL_RESPONSE',
        reason: 'requestId_missing'
      }));
      return;
    }

    // Get plan submission to find original submitter
    const plan = planApprovalManager.getPlanByRequestId(message.requestId);
    if (!plan) {
      console.error(JSON.stringify({
        action: 'routing_failed',
        type: 'PLAN_APPROVAL_RESPONSE',
        reason: 'plan_not_found',
        requestId: message.requestId
      }));
      return;
    }

    // Deliver response to original submitter
    const recipient = message.to || plan.teammateId;
    messageQueue.send(message.from, recipient, this.formatMessageForDelivery(message));

    console.error(JSON.stringify({
      action: 'plan_approval_response_routed',
      from: message.from,
      to: recipient,
      requestId: message.requestId,
      approved: message.approve
    }));
  }

  /**
   * Route idle notification to team lead and update status
   */
  private routeIdleNotification(message: StructuredMessage): void {
    // Update teammate status to idle
    const teams = teamRegistry.getAllTeams();
    let updated = false;

    for (const team of teams) {
      const member = team.members.find(m => m.agentId === message.from);
      if (member) {
        teamRegistry.updateTeammateStatus(team.teamName, message.from, 'idle');
        // Deliver to team lead
        messageQueue.send(message.from, team.leaderId, this.formatMessageForDelivery(message));
        updated = true;

        console.error(JSON.stringify({
          action: 'idle_notification_routed',
          from: message.from,
          teamName: team.teamName,
          leaderId: team.leaderId
        }));
        break;
      }
    }

    if (!updated) {
      console.error(JSON.stringify({
        action: 'idle_notification_failed',
        from: message.from,
        reason: 'teammate_not_found'
      }));
    }
  }

  /**
   * Route task completion notification to team lead
   */
  private routeTaskCompleted(message: StructuredMessage): void {
    // Find team and deliver to lead
    const teams = teamRegistry.getAllTeams();

    for (const team of teams) {
      const member = team.members.find(m => m.agentId === message.from);
      if (member) {
        messageQueue.send(message.from, team.leaderId, this.formatMessageForDelivery(message));

        console.error(JSON.stringify({
          action: 'task_completed_routed',
          from: message.from,
          teamName: team.teamName,
          leaderId: team.leaderId,
          summary: message.summary
        }));
        return;
      }
    }

    console.error(JSON.stringify({
      action: 'task_completed_failed',
      from: message.from,
      reason: 'teammate_not_found'
    }));
  }

  /**
   * Broadcast validation request to all teammates
   * Used when a teammate proposes a learning pattern
   */
  public async broadcastValidationRequest(
    proposalId: string,
    proposer: string,
    category: string,
    patternName: string,
    description: string
  ): Promise<void> {
    const message = `
🧠 New Learning Pattern Proposed

**Proposer:** ${proposer}
**Category:** ${category}
**Pattern:** ${patternName}

${description}

To validate: \`validate_learning_pattern\` with proposalId: ${proposalId}
To reject: \`reject_learning_pattern\` with reason

Requires 2 validations to persist to Git.
    `.trim();

    console.log(`[MessageRouter] Broadcasting validation request: ${proposalId}`);
    console.warn('[MessageRouter] COST WARNING: Broadcasting to all teammates');

    // Get all teams and find active teammates
    const teams = teamRegistry.getAllTeams();
    let recipientCount = 0;

    for (const team of teams) {
      const recipients = team.members
        .filter(m => m.name !== proposer && m.status === 'active')
        .map(m => m.name);

      // Send to each teammate
      for (const recipient of recipients) {
        await messageQueue.send(proposer, recipient, message);
        recipientCount++;
      }
    }

    console.log(`[MessageRouter] Validation request broadcast to ${recipientCount} teammates`);
  }

  /**
   * Send validation result notification to proposer
   */
  public async notifyValidationResult(
    proposalId: string,
    proposer: string,
    result: { state: string; validators: string[]; message: string }
  ): Promise<void> {
    const message = `
✓ Validation Update: ${proposalId}

**State:** ${result.state}
**Validators:** ${result.validators.join(', ')}
**Status:** ${result.message}

${result.state === 'persisted' ? '🎉 Pattern persisted to Git!' : ''}
    `.trim();

    await messageQueue.send('system', proposer, message);
  }

  /**
   * Format structured message for delivery as text
   */
  public formatMessageForDelivery(message: StructuredMessage): string {
    const parts = [
      `[${message.type}]`,
      `From: ${message.from}`,
      message.to ? `To: ${message.to}` : null,
      `Summary: ${message.summary}`,
      `Content: ${message.content}`,
      message.requestId ? `RequestID: ${message.requestId}` : null,
      message.approve !== undefined ? `Approved: ${message.approve}` : null
    ].filter(Boolean);

    return parts.join('\n');
  }

  /**
   * Handle incoming structured message
   */
  public handleIncomingMessage(message: StructuredMessage): void {
    console.error(JSON.stringify({
      action: 'message_received',
      type: message.type,
      from: message.from,
      to: message.to || 'broadcast',
      summary: message.summary
    }));

    this.routeMessage(message);
  }
}

// Export singleton instance
export const messageRouter = MessageRouter.getInstance();

/**
 * MCP tool handler for sending structured messages
 */
export function sendMessageTool(params: {
  type: MessageType;
  recipient?: string;
  content: string;
  summary: string;
  requestId?: string;
  approve?: boolean;
  from: string;
}): { success: boolean; message?: StructuredMessage; error?: string } {
  try {
    // Validate required fields
    if (!params.from || params.from.trim() === '') {
      return { success: false, error: 'Sender (from) is required' };
    }

    if (!params.content || params.content.trim() === '') {
      return { success: false, error: 'Message content is required' };
    }

    if (!params.summary || params.summary.trim() === '') {
      return { success: false, error: 'Message summary is required' };
    }

    // Validate recipient for direct messages
    if (params.type === MessageType.MESSAGE && (!params.recipient || params.recipient.trim() === '')) {
      return { success: false, error: 'Recipient is required for direct messages' };
    }

    // Create structured message
    const message: StructuredMessage = {
      type: params.type,
      from: params.from,
      to: params.recipient,
      content: params.content,
      summary: params.summary,
      requestId: params.requestId,
      approve: params.approve,
      timestamp: new Date()
    };

    // Route message
    messageRouter.routeMessage(message);

    console.error(JSON.stringify({
      tool: 'send_message',
      result: 'success',
      type: params.type,
      from: params.from,
      to: params.recipient || 'broadcast'
    }));

    return { success: true, message };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(JSON.stringify({ tool: 'send_message', result: 'error', error: errorMessage }));
    return { success: false, error: errorMessage };
  }
}

/**
 * MCP tool handler for broadcasting messages
 */
export function sendBroadcastTool(params: {
  content: string;
  summary: string;
  from: string;
}): { success: boolean; message?: StructuredMessage; error?: string } {
  // Log warning about broadcast cost
  console.error(JSON.stringify({
    tool: 'send_broadcast',
    warning: 'BROADCAST sends to ALL teammates - use sparingly!',
    from: params.from
  }));

  return sendMessageTool({
    type: MessageType.BROADCAST,
    content: params.content,
    summary: params.summary,
    from: params.from
  });
}

/**
 * Handle idle notification for a teammate
 */
export function handleIdleNotification(agentId: string): { success: boolean; error?: string } {
  try {
    if (!agentId || agentId.trim() === '') {
      return { success: false, error: 'Agent ID is required' };
    }

    // Create idle notification message
    const message: StructuredMessage = {
      type: MessageType.IDLE_NOTIFICATION,
      from: agentId,
      content: 'Agent has gone idle',
      summary: 'Idle notification',
      timestamp: new Date()
    };

    messageRouter.routeMessage(message);

    console.error(JSON.stringify({
      tool: 'handle_idle',
      result: 'success',
      agentId
    }));

    return { success: true };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(JSON.stringify({ tool: 'handle_idle', result: 'error', error: errorMessage }));
    return { success: false, error: errorMessage };
  }
}

/**
 * Get message routing tool definitions (for unified tool handler)
 */
export function getMessagingTools() {
  return [
    {
      name: 'send_structured_message',
      description: 'Send a structured message to a teammate or broadcast to all',
      inputSchema: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['message', 'broadcast', 'shutdown_request', 'shutdown_response', 'plan_approval_response', 'idle_notification', 'task_completed'],
            description: 'Message type'
          },
          from: { type: 'string', description: 'Sender agent ID' },
          recipient: { type: 'string', description: 'Recipient agent ID (required for direct messages)' },
          content: { type: 'string', description: 'Message content' },
          summary: { type: 'string', description: '5-10 word preview summary' },
          requestId: { type: 'string', description: 'Request ID for responses' },
          approve: { type: 'boolean', description: 'Approval status for responses' }
        },
        required: ['type', 'from', 'content', 'summary']
      }
    },
    {
      name: 'handle_idle',
      description: 'Internal tool for processing teammate idle notifications',
      inputSchema: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID' },
          teamName: { type: 'string', description: 'Team name' }
        },
        required: ['agentId', 'teamName']
      }
    }
  ];
}

/**
 * Call message routing tool by name (for unified tool handler)
 */
export async function callMessagingTool(name: string, args: any) {
  switch (name) {
    case 'send_structured_message': {
      const result = sendMessageTool({
        type: args.type as MessageType,
        from: args.from,
        recipient: args.recipient,
        content: args.content,
        summary: args.summary,
        requestId: args.requestId,
        approve: args.approve
      });

      if (result.success) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'sent',
              type: result.message?.type,
              from: result.message?.from,
              to: result.message?.to,
              summary: result.message?.summary
            }, null, 2)
          }]
        };
      } else {
        throw new Error(result.error);
      }
    }

    case 'handle_idle': {
      const result = handleIdleNotification(args.agentId);
      if (result.success) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              status: 'idle',
              agentId: args.agentId,
              teamName: args.teamName
            }, null, 2)
          }]
        };
      } else {
        throw new Error(result.error);
      }
    }

    default:
      return null; // Not a messaging tool
  }
}
