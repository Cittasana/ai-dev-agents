import { Message } from './types.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { taskStore } from './tasks.js';

class MessageQueue {
  private messages: Map<string, Message[]> = new Map(); // agentId -> messages
  private messageCounter = 0;

  send(from: string, to: string, content: string): Message {
    const id = `msg-${++this.messageCounter}`;
    const message: Message = {
      id,
      from,
      to,
      content,
      timestamp: new Date().toISOString(),
      read: false
    };

    // Add to recipient's inbox
    const inbox = this.messages.get(to) || [];
    inbox.push(message);
    this.messages.set(to, inbox);

    return message;
  }

  getInbox(agentId: string, unreadOnly = false): Message[] {
    const inbox = this.messages.get(agentId) || [];
    return unreadOnly ? inbox.filter(m => !m.read) : inbox;
  }

  markRead(agentId: string, messageId: string): boolean {
    const inbox = this.messages.get(agentId);
    if (!inbox) return false;

    const message = inbox.find(m => m.id === messageId);
    if (!message) return false;

    message.read = true;
    return true;
  }

  clearInbox(agentId: string): number {
    const inbox = this.messages.get(agentId) || [];
    const count = inbox.length;
    this.messages.delete(agentId);
    return count;
  }
}

export const messageQueue = new MessageQueue();

/**
 * Get message tool definitions (for unified tool handler)
 */
export function getMessageTools() {
  return [
    {
      name: 'send_message',
      description: 'Send a message to another agent',
      inputSchema: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Sender agent ID' },
          to: { type: 'string', description: 'Recipient agent ID' },
          content: { type: 'string', description: 'Message content' }
        },
        required: ['from', 'to', 'content']
      }
    },
    {
      name: 'get_inbox',
      description: 'Get messages for an agent',
      inputSchema: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID' },
          unreadOnly: { type: 'boolean', description: 'Show only unread messages', default: false }
        },
        required: ['agentId']
      }
    },
    {
      name: 'mark_read',
      description: 'Mark a message as read',
      inputSchema: {
        type: 'object',
        properties: {
          agentId: { type: 'string', description: 'Agent ID' },
          messageId: { type: 'string', description: 'Message ID' }
        },
        required: ['agentId', 'messageId']
      }
    },
    {
      name: 'check_file_conflicts',
      description: 'Check if a task has file ownership conflicts with in-progress tasks',
      inputSchema: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Task ID to check' }
        },
        required: ['taskId']
      }
    }
  ];
}

/**
 * Call message tool by name (for unified tool handler)
 */
export async function callMessageTool(name: string, args: any) {
  switch (name) {
    case 'send_message': {
      const message = messageQueue.send(args.from, args.to, args.content);
      return {
        content: [{
          type: 'text',
          text: `Message sent: ${message.id}`
        }]
      };
    }

    case 'get_inbox': {
      const messages = messageQueue.getInbox(args.agentId, args.unreadOnly);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(messages, null, 2)
        }]
      };
    }

    case 'mark_read': {
      const success = messageQueue.markRead(args.agentId, args.messageId);
      return {
        content: [{
          type: 'text',
          text: success ? 'Message marked as read' : 'Message not found'
        }]
      };
    }

    case 'check_file_conflicts': {
      const conflicts = taskStore.detectConflicts(args.taskId);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify(conflicts, null, 2)
        }]
      };
    }

    default:
      return null; // Not a message tool
  }
}
