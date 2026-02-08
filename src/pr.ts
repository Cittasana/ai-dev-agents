/**
 * Pull Request management module for AI Dev Agents MCP Server
 *
 * Provides PRRegistry singleton for tracking GitHub pull requests,
 * plus MCP tools for PR creation and status tracking via gh CLI.
 */

import { PullRequest, PRStatus } from './types.js';
import { execSync } from 'child_process';

/**
 * Singleton registry for PR state tracking
 */
class PRRegistry {
  private static instance: PRRegistry;
  private prs: Map<number, PullRequest>; // key = prNumber

  private constructor() {
    this.prs = new Map();
  }

  public static getInstance(): PRRegistry {
    if (!PRRegistry.instance) {
      PRRegistry.instance = new PRRegistry();
    }
    return PRRegistry.instance;
  }

  /**
   * Create and register a new PR
   */
  public createPR(
    prNumber: number,
    branchName: string,
    title: string,
    description: string,
    authorId: string,
    baseBranch: string,
    url: string,
    status: PRStatus = 'open'
  ): PullRequest {
    const now = new Date().toISOString();
    const pr: PullRequest = {
      prNumber,
      branchName,
      title,
      description,
      authorId,
      baseBranch,
      status,
      url,
      createdAt: now,
      updatedAt: now,
      reviewRequestIds: []
    };

    this.prs.set(prNumber, pr);
    console.error(JSON.stringify({
      action: 'pr_created',
      prNumber,
      branchName,
      authorId,
      baseBranch,
      url
    }));

    return pr;
  }

  /**
   * Get PR by number
   */
  public getPR(prNumber: number): PullRequest | undefined {
    return this.prs.get(prNumber);
  }

  /**
   * List all PRs, optionally filtered by author and/or status
   */
  public listPRs(authorId?: string, status?: PRStatus): PullRequest[] {
    let results = Array.from(this.prs.values());

    if (authorId) {
      results = results.filter(pr => pr.authorId === authorId);
    }

    if (status) {
      results = results.filter(pr => pr.status === status);
    }

    return results;
  }

  /**
   * Update PR status
   */
  public updatePRStatus(prNumber: number, status: PRStatus): PullRequest {
    const pr = this.prs.get(prNumber);
    if (!pr) {
      throw new Error(`PR not found: ${prNumber}`);
    }

    pr.status = status;
    pr.updatedAt = new Date().toISOString();

    console.error(JSON.stringify({
      action: 'pr_status_updated',
      prNumber,
      status
    }));

    return pr;
  }

  /**
   * Add review request ID to PR
   */
  public addReviewRequest(prNumber: number, reviewRequestId: string): void {
    const pr = this.prs.get(prNumber);
    if (!pr) {
      throw new Error(`PR not found: ${prNumber}`);
    }

    if (!pr.reviewRequestIds.includes(reviewRequestId)) {
      pr.reviewRequestIds.push(reviewRequestId);
      pr.updatedAt = new Date().toISOString();

      console.error(JSON.stringify({
        action: 'pr_review_request_added',
        prNumber,
        reviewRequestId
      }));
    }
  }

  /**
   * Get PR by branch name
   */
  public getPRByBranch(branchName: string): PullRequest | undefined {
    return Array.from(this.prs.values()).find(pr => pr.branchName === branchName);
  }
}

// Export singleton instance
export const prRegistry = PRRegistry.getInstance();

/**
 * Get PR management tool definitions
 */
export function getPRTools() {
  return [
    {
      name: 'create_pr',
      description: 'Create a GitHub pull request via gh CLI and track it in PRRegistry',
      inputSchema: {
        type: 'object',
        properties: {
          branchName: {
            type: 'string',
            description: 'Branch name to create PR from'
          },
          title: {
            type: 'string',
            description: 'PR title'
          },
          description: {
            type: 'string',
            description: 'PR description/body'
          },
          authorId: {
            type: 'string',
            description: 'Teammate name creating the PR'
          },
          baseBranch: {
            type: 'string',
            description: 'Base branch to merge into (default: main)',
            default: 'main'
          },
          draft: {
            type: 'boolean',
            description: 'Create as draft PR (default: false)',
            default: false
          }
        },
        required: ['branchName', 'title', 'description', 'authorId']
      }
    },
    {
      name: 'get_pr_status',
      description: 'Get PR status from GitHub and update local registry',
      inputSchema: {
        type: 'object',
        properties: {
          prNumber: {
            type: 'number',
            description: 'PR number to check'
          }
        },
        required: ['prNumber']
      }
    },
    {
      name: 'merge_pr',
      description: 'Merge a PR via gh CLI',
      inputSchema: {
        type: 'object',
        properties: {
          prNumber: {
            type: 'number',
            description: 'PR number to merge'
          },
          mergeMethod: {
            type: 'string',
            enum: ['merge', 'squash', 'rebase'],
            description: 'Merge method (default: merge)',
            default: 'merge'
          }
        },
        required: ['prNumber']
      }
    },
    {
      name: 'list_prs',
      description: 'List PRs with optional filters',
      inputSchema: {
        type: 'object',
        properties: {
          authorId: {
            type: 'string',
            description: 'Filter by author (teammate name)'
          },
          status: {
            type: 'string',
            enum: ['open', 'merged', 'closed', 'draft'],
            description: 'Filter by status'
          }
        }
      }
    }
  ];
}

/**
 * Call PR tool by name (unified handler pattern)
 */
export async function callPRTool(name: string, args: any) {
  switch (name) {
    case 'create_pr':
      return handleCreatePR(args);
    case 'get_pr_status':
      return handleGetPRStatus(args);
    case 'merge_pr':
      return handleMergePR(args);
    case 'list_prs':
      return handleListPRs(args);
    default:
      return null; // Not a PR tool
  }
}

/**
 * Handle create_pr tool
 */
async function handleCreatePR(args: {
  branchName: string;
  title: string;
  description: string;
  authorId: string;
  baseBranch?: string;
  draft?: boolean;
}) {
  try {
    const { branchName, title, description, authorId, baseBranch = 'main', draft = false } = args;

    // Validate branch exists in git
    try {
      execSync(`git rev-parse --verify ${branchName}`, { stdio: 'pipe' });
    } catch (err) {
      throw new Error(`Branch does not exist: ${branchName}`);
    }

    // Check if PR already exists for this branch
    const existingPR = prRegistry.getPRByBranch(branchName);
    if (existingPR) {
      throw new Error(`PR already exists for branch ${branchName}: #${existingPR.prNumber}`);
    }

    // Sanitize title and description for shell command (escape double quotes)
    const sanitizedTitle = title.replace(/"/g, '\\"');
    const sanitizedDescription = description.replace(/"/g, '\\"');

    // Construct gh command
    const draftFlag = draft ? '--draft' : '';
    const ghCommand = `gh pr create --base "${baseBranch}" --head "${branchName}" --title "${sanitizedTitle}" --body "${sanitizedDescription}" ${draftFlag}`.trim();

    console.error(JSON.stringify({
      tool: 'create_pr',
      action: 'gh_pr_create',
      branchName,
      baseBranch
    }));

    // Execute gh command
    const output = execSync(ghCommand, { encoding: 'utf-8', stdio: 'pipe' });

    // Parse output to extract PR URL (gh pr create returns URL on last line)
    const url = output.trim().split('\n').pop() || '';

    // Extract PR number from URL (e.g., https://github.com/owner/repo/pull/123)
    const prNumberMatch = url.match(/\/pull\/(\d+)$/);
    if (!prNumberMatch) {
      throw new Error(`Failed to extract PR number from gh output: ${output}`);
    }
    const prNumber = parseInt(prNumberMatch[1], 10);

    // Register PR in registry
    const prStatus: PRStatus = draft ? 'draft' : 'open';
    const pr = prRegistry.createPR(
      prNumber,
      branchName,
      title,
      description,
      authorId,
      baseBranch,
      url,
      prStatus
    );

    // Update branch registry with PR number (if branch registry is available)
    try {
      const { branchRegistry } = await import('./branches.js');
      branchRegistry.setBranchPR(branchName, prNumber);
    } catch (err) {
      // Branch registry may not have this branch - non-fatal
      console.error(JSON.stringify({
        action: 'branch_pr_link_warning',
        message: 'Could not link PR to branch in registry',
        branchName,
        prNumber
      }));
    }

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          pr: {
            prNumber: pr.prNumber,
            url: pr.url,
            status: pr.status,
            branchName: pr.branchName,
            title: pr.title,
            baseBranch: pr.baseBranch
          },
          message: `PR #${prNumber} created successfully`
        }, null, 2)
      }]
    };
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error';
    console.error(JSON.stringify({
      tool: 'create_pr',
      result: 'error',
      error: errorMessage
    }));

    // Provide helpful error messages for common gh CLI issues
    if (errorMessage.includes('gh: command not found')) {
      throw new Error('GitHub CLI (gh) is not installed or not in PATH');
    } else if (errorMessage.includes('not logged in')) {
      throw new Error('Not authenticated with GitHub CLI. Run: gh auth login');
    } else if (errorMessage.includes('Could not resolve to a Repository')) {
      throw new Error('Not in a GitHub repository or remote not configured');
    }

    throw new Error(`Failed to create PR: ${errorMessage}`);
  }
}

/**
 * Handle get_pr_status tool
 */
async function handleGetPRStatus(args: {
  prNumber: number;
}) {
  try {
    const { prNumber } = args;

    // Get PR status from GitHub via gh CLI
    const ghCommand = `gh pr view ${prNumber} --json state,url,title`;
    console.error(JSON.stringify({
      tool: 'get_pr_status',
      action: 'gh_pr_view',
      prNumber
    }));

    const output = execSync(ghCommand, { encoding: 'utf-8', stdio: 'pipe' });
    const ghData = JSON.parse(output);

    // Map GitHub state to our PRStatus type
    let status: PRStatus;
    switch (ghData.state) {
      case 'OPEN':
        status = 'open';
        break;
      case 'MERGED':
        status = 'merged';
        break;
      case 'CLOSED':
        status = 'closed';
        break;
      case 'DRAFT':
        status = 'draft';
        break;
      default:
        status = 'open'; // fallback
    }

    // Update PRRegistry if PR exists
    let pr = prRegistry.getPR(prNumber);
    if (pr) {
      pr = prRegistry.updatePRStatus(prNumber, status);
    } else {
      // PR not in registry - return GitHub data without registering
      console.error(JSON.stringify({
        tool: 'get_pr_status',
        warning: 'PR not in local registry',
        prNumber
      }));

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            success: true,
            prNumber,
            status,
            url: ghData.url,
            title: ghData.title,
            warning: 'PR not found in local registry (may have been created externally)'
          }, null, 2)
        }]
      };
    }

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          pr: {
            prNumber: pr.prNumber,
            status: pr.status,
            url: pr.url,
            title: pr.title,
            branchName: pr.branchName,
            baseBranch: pr.baseBranch,
            updatedAt: pr.updatedAt
          }
        }, null, 2)
      }]
    };
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error';
    console.error(JSON.stringify({
      tool: 'get_pr_status',
      result: 'error',
      error: errorMessage
    }));

    throw new Error(`Failed to get PR status: ${errorMessage}`);
  }
}

/**
 * Handle merge_pr tool
 */
async function handleMergePR(args: {
  prNumber: number;
  mergeMethod?: string;
}) {
  try {
    const { prNumber, mergeMethod = 'merge' } = args;

    // Map merge method to gh CLI flag
    let mergeFlag: string;
    switch (mergeMethod) {
      case 'squash':
        mergeFlag = '--squash';
        break;
      case 'rebase':
        mergeFlag = '--rebase';
        break;
      case 'merge':
      default:
        mergeFlag = '--merge';
    }

    // Execute gh pr merge command
    const ghCommand = `gh pr merge ${prNumber} ${mergeFlag}`;
    console.error(JSON.stringify({
      tool: 'merge_pr',
      action: 'gh_pr_merge',
      prNumber,
      mergeMethod
    }));

    execSync(ghCommand, { encoding: 'utf-8', stdio: 'pipe' });

    // Update status in registry
    const pr = prRegistry.getPR(prNumber);
    if (pr) {
      prRegistry.updatePRStatus(prNumber, 'merged');
    }

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          prNumber,
          status: 'merged',
          mergeMethod,
          message: `PR #${prNumber} merged successfully using ${mergeMethod}`
        }, null, 2)
      }]
    };
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error';
    console.error(JSON.stringify({
      tool: 'merge_pr',
      result: 'error',
      error: errorMessage
    }));

    throw new Error(`Failed to merge PR: ${errorMessage}`);
  }
}

/**
 * Handle list_prs tool
 */
async function handleListPRs(args: {
  authorId?: string;
  status?: PRStatus;
}) {
  try {
    const { authorId, status } = args || {};

    const prs = prRegistry.listPRs(authorId, status);

    console.error(JSON.stringify({
      tool: 'list_prs',
      result: 'success',
      count: prs.length,
      authorId: authorId || 'all',
      status: status || 'all'
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          success: true,
          prs: prs.map(pr => ({
            prNumber: pr.prNumber,
            branchName: pr.branchName,
            title: pr.title,
            authorId: pr.authorId,
            status: pr.status,
            url: pr.url,
            createdAt: pr.createdAt
          })),
          count: prs.length
        }, null, 2)
      }]
    };
  } catch (error: any) {
    const errorMessage = error.message || 'Unknown error';
    console.error(JSON.stringify({
      tool: 'list_prs',
      result: 'error',
      error: errorMessage
    }));

    throw new Error(`Failed to list PRs: ${errorMessage}`);
  }
}
