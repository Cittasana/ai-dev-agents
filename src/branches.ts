/**
 * Branch management module for AI Dev Agents MCP Server
 *
 * Provides BranchRegistry singleton for tracking feature branches,
 * plus MCP tools for branch creation and switching.
 */

import { BranchInfo, BranchStatus } from './types.js';
import { execSync } from 'child_process';

/**
 * Singleton registry for branch state tracking
 */
class BranchRegistry {
  private static instance: BranchRegistry;
  private branches: Map<string, BranchInfo>;

  private constructor() {
    this.branches = new Map();
  }

  public static getInstance(): BranchRegistry {
    if (!BranchRegistry.instance) {
      BranchRegistry.instance = new BranchRegistry();
    }
    return BranchRegistry.instance;
  }

  /**
   * Create and register a new branch
   */
  public createBranch(branchName: string, ownerId: string, ownerAgentId: string, baseBranch: string): BranchInfo {
    const now = new Date().toISOString();
    const branchInfo: BranchInfo = {
      branchName,
      ownerId,
      ownerAgentId,
      baseBranch,
      createdAt: now,
      updatedAt: now,
      status: 'active'
    };

    this.branches.set(branchName, branchInfo);
    console.error(JSON.stringify({ action: 'branch_created', branchName, ownerId, baseBranch }));

    return branchInfo;
  }

  /**
   * Get branch info by name
   */
  public getBranch(branchName: string): BranchInfo | undefined {
    return this.branches.get(branchName);
  }

  /**
   * List all branches, optionally filtered by owner
   */
  public listBranches(ownerId?: string): BranchInfo[] {
    const allBranches = Array.from(this.branches.values());

    if (ownerId) {
      return allBranches.filter(b => b.ownerId === ownerId);
    }

    return allBranches;
  }

  /**
   * Update branch status
   */
  public updateBranchStatus(branchName: string, status: BranchStatus): void {
    const branch = this.branches.get(branchName);
    if (!branch) {
      throw new Error(`Branch not found: ${branchName}`);
    }

    branch.status = status;
    branch.updatedAt = new Date().toISOString();

    console.error(JSON.stringify({
      action: 'branch_status_updated',
      branchName,
      status
    }));
  }

  /**
   * Set PR number for a branch (Phase 08-03 integration)
   */
  public setBranchPR(branchName: string, prNumber: number): void {
    const branch = this.branches.get(branchName);
    if (!branch) {
      throw new Error(`Branch not found: ${branchName}`);
    }

    branch.prNumber = prNumber;
    branch.updatedAt = new Date().toISOString();

    console.error(JSON.stringify({
      action: 'branch_pr_set',
      branchName,
      prNumber
    }));
  }
}

// Export singleton instance
export const branchRegistry = BranchRegistry.getInstance();

/**
 * Get branch management tool definitions
 */
export function getBranchTools() {
  return [
    {
      name: 'create_branch',
      description: 'Create a feature branch for isolated development work',
      inputSchema: {
        type: 'object',
        properties: {
          teammateName: {
            type: 'string',
            description: 'Name of the teammate who owns this branch'
          },
          branchName: {
            type: 'string',
            description: 'Name for the new branch (e.g., feature/add-auth)'
          },
          baseBranch: {
            type: 'string',
            description: 'Base branch to branch from (default: main)',
            default: 'main'
          }
        },
        required: ['teammateName', 'branchName']
      }
    },
    {
      name: 'switch_branch',
      description: 'Switch to an existing branch',
      inputSchema: {
        type: 'object',
        properties: {
          branchName: {
            type: 'string',
            description: 'Name of the branch to switch to'
          }
        },
        required: ['branchName']
      }
    },
    {
      name: 'list_branches',
      description: 'List all tracked branches with optional owner filter',
      inputSchema: {
        type: 'object',
        properties: {
          ownerId: {
            type: 'string',
            description: 'Optional filter by teammate name'
          }
        }
      }
    }
  ];
}

/**
 * Call branch tool by name (unified handler pattern)
 */
export async function callBranchTool(name: string, args: any) {
  switch (name) {
    case 'create_branch': {
      try {
        const { teammateName, branchName, baseBranch = 'main' } = args;

        // Validate branch doesn't already exist in registry
        if (branchRegistry.getBranch(branchName)) {
          throw new Error(`Branch already exists in registry: ${branchName}`);
        }

        // Check if branch exists in git
        try {
          execSync(`git rev-parse --verify ${branchName}`, { stdio: 'ignore' });
          throw new Error(`Branch already exists in git: ${branchName}`);
        } catch (err: any) {
          // Branch doesn't exist in git - this is expected
          if (!err.message.includes('already exists')) {
            // Continue - branch doesn't exist
          } else {
            throw err;
          }
        }

        // Create the branch via git
        execSync(`git checkout -b ${branchName} ${baseBranch}`, { stdio: 'pipe' });
        console.error(JSON.stringify({
          tool: 'create_branch',
          action: 'git_checkout',
          branchName,
          baseBranch
        }));

        // Generate agentId (in real integration, this would come from context)
        const ownerAgentId = `agent-${Date.now()}`;

        // Register in BranchRegistry
        const branchInfo = branchRegistry.createBranch(branchName, teammateName, ownerAgentId, baseBranch);

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              branch: branchInfo,
              message: `Branch ${branchName} created and checked out from ${baseBranch}`
            }, null, 2)
          }]
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(JSON.stringify({ tool: 'create_branch', result: 'error', error: errorMessage }));
        throw new Error(`Failed to create branch: ${errorMessage}`);
      }
    }

    case 'switch_branch': {
      try {
        const { branchName } = args;

        // Validate branch exists in registry
        const branchInfo = branchRegistry.getBranch(branchName);
        if (!branchInfo) {
          throw new Error(`Branch not found in registry: ${branchName}`);
        }

        // Switch to the branch via git
        execSync(`git checkout ${branchName}`, { stdio: 'pipe' });
        console.error(JSON.stringify({
          tool: 'switch_branch',
          action: 'git_checkout',
          branchName
        }));

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              branch: branchInfo,
              message: `Switched to branch ${branchName}`
            }, null, 2)
          }]
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(JSON.stringify({ tool: 'switch_branch', result: 'error', error: errorMessage }));
        throw new Error(`Failed to switch branch: ${errorMessage}`);
      }
    }

    case 'list_branches': {
      try {
        const { ownerId } = args || {};

        const branches = branchRegistry.listBranches(ownerId);

        console.error(JSON.stringify({
          tool: 'list_branches',
          count: branches.length,
          ownerId: ownerId || 'all'
        }));

        return {
          content: [{
            type: 'text',
            text: JSON.stringify({
              success: true,
              branches,
              count: branches.length
            }, null, 2)
          }]
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        console.error(JSON.stringify({ tool: 'list_branches', result: 'error', error: errorMessage }));
        throw new Error(`Failed to list branches: ${errorMessage}`);
      }
    }

    default:
      return null; // Not a branch tool
  }
}
