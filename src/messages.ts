import { Message } from './types.js';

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
