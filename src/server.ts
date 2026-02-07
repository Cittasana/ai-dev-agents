#!/usr/bin/env node
/**
 * AI Dev Agents MCP Server
 *
 * Coordinates Claude Code Agent Teams with:
 * - Shared memory for team state
 * - Task list coordination
 * - Inter-agent messaging
 *
 * Phase 2 will implement full functionality.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerMemoryResources } from './memory.js';

/**
 * Server initialization placeholder
 * Phase 2 will add:
 * - Resources (shared memory, task list)
 * - Tools (message sending, task claiming)
 * - Prompts (team coordination patterns)
 */
async function main() {
  const server = new Server(
    {
      name: 'ai-dev-agents-mcp',
      version: '0.1.0',
    },
    {
      capabilities: {
        resources: {},  // Memory resources registered below
        tools: {},      // Phase 2 Plan 3: messaging, task ops
        prompts: {},    // Phase 2+: coordination patterns
      },
    }
  );

  // Register memory resources
  registerMemoryResources(server);
  console.error('Memory resources registered');

  // Phase 2: Register tools and prompts here

  console.error('AI Dev Agents MCP Server starting...');

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('MCP Server ready');
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
