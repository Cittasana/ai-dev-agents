/**
 * Shared memory storage for team coordination
 *
 * Provides in-memory storage for team state accessible via MCP resources.
 * Agents can read/write shared state through MCP protocol.
 */

import { MemoryEntry } from './types.js';
import { ListResourcesRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';

class MemoryStore {
  private store: Map<string, MemoryEntry> = new Map();

  set(key: string, value: any, teamId: string, agentId: string): void {
    this.store.set(key, {
      key,
      value,
      teamId,
      updatedAt: new Date().toISOString(),
      updatedBy: agentId
    });
  }

  get(key: string): MemoryEntry | undefined {
    return this.store.get(key);
  }

  list(teamId?: string): MemoryEntry[] {
    const entries = Array.from(this.store.values());
    return teamId ? entries.filter(e => e.teamId === teamId) : entries;
  }

  delete(key: string): boolean {
    return this.store.delete(key);
  }
}

export const memoryStore = new MemoryStore();

export function getMemoryResources() {
  const entries = memoryStore.list();
  return entries.map(entry => ({
    uri: `memory:///${entry.key}`,
    name: entry.key,
    mimeType: 'application/json',
    description: `Team memory: ${entry.key}`
  }));
}

export function readMemoryResource(uri: string) {
  const key = uri.replace('memory:///', '');
  const entry = memoryStore.get(key);

  if (!entry) {
    throw new Error(`Memory key not found: ${key}`);
  }

  return {
    uri,
    mimeType: 'application/json',
    text: JSON.stringify(entry, null, 2)
  };
}
