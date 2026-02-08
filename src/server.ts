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
import { ListResourcesRequestSchema, ReadResourceRequestSchema, ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { getMemoryResources, readMemoryResource } from './memory.js';
import { getTaskResources, readTaskResource } from './tasks.js';
import { getMessageTools, callMessageTool } from './messages.js';
import { getTeamTools, callTeamTool } from './team.js';
import { getLifecycleTools, callLifecycleTool } from './lifecycle.js';
import { getMessagingTools, callMessagingTool } from './messaging.js';
import { getLearningTools, callLearningTool } from './learning.js';
import { getPlanApprovalTools, callPlanApprovalTool } from './planning.js';
import { getHooksTools, callHooksTool } from './hooks.js';
import { getBranchTools, callBranchTool } from './branches.js';
import { getReviewTools, callReviewTool } from './review.js';
import { getPRTools, callPRTool } from './pr.js';
import { getRequirementsTools, callRequirementsTool } from './tools/requirements.js';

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
        resources: {},
        tools: {},
        prompts: {},
      },
    }
  );

  // Register unified resource handlers for memory and tasks
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    const memoryResources = getMemoryResources();
    const taskResources = getTaskResources();
    return {
      resources: [...memoryResources, ...taskResources]
    };
  });

  server.setRequestHandler(ReadResourceRequestSchema, async (request: any) => {
    const uri = request.params.uri;

    if (uri.startsWith('memory:///')) {
      return {
        contents: [readMemoryResource(uri)]
      };
    } else if (uri.startsWith('tasks:///')) {
      return {
        contents: [readTaskResource(uri)]
      };
    } else {
      throw new Error(`Unknown resource URI: ${uri}`);
    }
  });

  console.error('Memory and task resources registered');

  // Register unified tool handlers for messages, teams, lifecycle, messaging, learning, plan approval, hooks, branches, review, PRs, and requirements
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    const messageTools = getMessageTools();
    const teamTools = getTeamTools();
    const lifecycleTools = getLifecycleTools();
    const messagingTools = getMessagingTools();
    const learningTools = getLearningTools();
    const planApprovalTools = getPlanApprovalTools();
    const hooksTools = getHooksTools();
    const branchTools = getBranchTools();
    const reviewTools = getReviewTools();
    const prTools = getPRTools();
    const requirementsTools = getRequirementsTools();
    return {
      tools: [...messageTools, ...teamTools, ...lifecycleTools, ...messagingTools, ...learningTools, ...planApprovalTools, ...hooksTools, ...branchTools, ...reviewTools, ...prTools, ...requirementsTools]
    };
  });

  server.setRequestHandler(CallToolRequestSchema, async (request: any) => {
    const { name, arguments: args } = request.params;

    // Try message tools first
    const messageResult = await callMessageTool(name, args);
    if (messageResult) {
      return messageResult;
    }

    // Try team tools
    const teamResult = await callTeamTool(name, args);
    if (teamResult) {
      return teamResult;
    }

    // Try lifecycle tools
    const lifecycleResult = await callLifecycleTool(name, args);
    if (lifecycleResult) {
      return lifecycleResult;
    }

    // Try messaging tools (structured messages)
    const messagingResult = await callMessagingTool(name, args);
    if (messagingResult) {
      return messagingResult;
    }

    // Try learning tools (consensus validation)
    const learningToolNames = ['propose_learning_pattern', 'validate_learning_pattern', 'reject_learning_pattern', 'get_learning_proposals'];
    if (learningToolNames.includes(name)) {
      return await callLearningTool(request);
    }

    // Try plan approval tools
    const planApprovalResult = await callPlanApprovalTool(name, args);
    if (planApprovalResult) {
      return planApprovalResult;
    }

    // Try hooks tools
    const hooksResult = await callHooksTool(name, args);
    if (hooksResult) {
      return hooksResult;
    }

    // Try branch tools
    const branchResult = await callBranchTool(name, args);
    if (branchResult) {
      return branchResult;
    }

    // Try review tools
    const reviewResult = await callReviewTool(name, args);
    if (reviewResult) {
      return reviewResult;
    }

    // Try PR tools
    const prResult = await callPRTool(name, args);
    if (prResult) {
      return prResult;
    }

    // Try requirements tools
    const requirementsResult = await callRequirementsTool(name, args);
    if (requirementsResult) {
      return requirementsResult;
    }

    // Unknown tool
    throw new Error(`Unknown tool: ${name}`);
  });

  console.error('Message, team, lifecycle, messaging, learning, plan approval, hooks, branch, review, PR, and requirements tools registered');

  console.error('AI Dev Agents MCP Server starting...');

  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('MCP Server ready (memory resources, task resources, message tools, team tools, lifecycle tools, messaging tools, learning tools, plan approval tools, hooks tools, branch tools, review tools, PR tools, requirements tools)');
}

// Export shared helpers for teammate access
export { learningHelper } from './learning.js';

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
