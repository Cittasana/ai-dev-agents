/**
 * Hooks management module for AI Dev Agents MCP Server
 *
 * Provides quality gate enforcement when teammates complete work or go idle.
 * Hooks check for passing tests, code review status, and other quality standards.
 */

import { HookType, HookResult, HookContext, QualityCheckType } from './types.js';
import { exec } from 'child_process';
import { promisify } from 'util';
import { access, constants } from 'fs/promises';
import { reviewRegistry } from './review.js';

const execAsync = promisify(exec);

/**
 * Hooks manager singleton for quality gate enforcement
 */
class HooksManager {
  private static instance: HooksManager;

  private constructor() {}

  public static getInstance(): HooksManager {
    if (!HooksManager.instance) {
      HooksManager.instance = new HooksManager();
    }
    return HooksManager.instance;
  }

  /**
   * Execute hook with quality checks
   */
  public async executeHook(hookType: HookType, context: HookContext): Promise<HookResult> {
    console.error(JSON.stringify({
      action: 'executing_hook',
      hookType,
      context
    }));

    // Route to appropriate handler
    switch (hookType) {
      case 'TEAMMATE_IDLE':
        return this.handleTeammateIdle(context);
      case 'TASK_COMPLETED':
        return this.handleTaskCompleted(context);
      default:
        return {
          allowed: false,
          reason: `Unknown hook type: ${hookType}`
        };
    }
  }

  /**
   * Handle TeammateIdle hook with quality enforcement
   */
  public async handleTeammateIdle(context: HookContext): Promise<HookResult> {
    console.log(`Quality gate checks for ${context.teammateName}...`);

    try {
      // Run quality checks for TeammateIdle
      const checks = await Promise.all([
        this.checkGitStatus(),
        this.checkTests(),
        this.checkMergeConflicts(),
        this.checkTypeScript()
      ]);

      // Log individual check results
      const checkNames = ['Git Status', 'Tests', 'Merge Conflicts', 'TypeScript'];
      checks.forEach((result, index) => {
        if (result.allowed) {
          console.log(`✓ ${checkNames[index]} passed`);
        } else {
          console.log(`✗ ${checkNames[index]} failed: ${result.reason}`);
        }
      });

      // Aggregate results
      const failures = checks.filter(r => !r.allowed);

      if (failures.length > 0) {
        const reasons = failures.map(f => f.reason).filter(Boolean).join('; ');
        console.log(`Quality gate: BLOCKED - ${reasons}`);
        return {
          allowed: false,
          reason: reasons
        };
      }

      console.log('Quality gate: PASSED');
      return { allowed: true };
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error during quality checks';
      console.log(`Quality gate: BLOCKED - ${errorMessage}`);
      return {
        allowed: false,
        reason: errorMessage
      };
    }
  }

  /**
   * Handle TaskCompleted hook with enhanced quality enforcement
   */
  public async handleTaskCompleted(context: HookContext): Promise<HookResult> {
    console.log(`Task completion quality gate checks for ${context.teammateName} (task: ${context.taskName || 'unknown'})...`);

    try {
      // Run all TeammateIdle checks PLUS task-specific checks
      const checks = await Promise.all([
        this.checkGitStatus(),
        this.checkTests(),
        this.checkMergeConflicts(),
        this.checkTypeScript(),
        this.checkCodeReview(context),
        this.checkTaskVerification(context),
        this.checkCommitFormat(context)
      ]);

      // Log individual check results
      const checkNames = ['Git Status', 'Tests', 'Merge Conflicts', 'TypeScript', 'Code Review', 'Task Verification', 'Commit Format'];
      checks.forEach((result, index) => {
        if (result.allowed) {
          console.log(`✓ ${checkNames[index]} passed`);
        } else {
          console.log(`✗ ${checkNames[index]} failed: ${result.reason}`);
        }
      });

      // Aggregate results
      const failures = checks.filter(r => !r.allowed);

      if (failures.length > 0) {
        const reasons = failures.map(f => f.reason).filter(Boolean).join('; ');
        console.log(`Task completion quality gate: BLOCKED - ${reasons}`);
        return {
          allowed: false,
          reason: reasons
        };
      }

      console.log('Task completion quality gate: PASSED');
      return { allowed: true };
    } catch (error: any) {
      const errorMessage = error.message || 'Unknown error during quality checks';
      console.log(`Task completion quality gate: BLOCKED - ${errorMessage}`);
      return {
        allowed: false,
        reason: errorMessage
      };
    }
  }

  /**
   * Check code review requirements
   */
  private async checkCodeReview(context: HookContext): Promise<HookResult> {
    try {
      // Check if task requires review
      const requiresReview = context.taskMetadata?.verification?.requiresReview;

      if (!requiresReview) {
        console.error(JSON.stringify({
          check: 'code_review',
          result: 'skipped',
          reason: 'Task does not require code review'
        }));
        return { allowed: true };
      }

      // Get task ID
      const taskId = context.taskId;
      if (!taskId) {
        console.error(JSON.stringify({
          check: 'code_review',
          result: 'error',
          reason: 'Task ID missing from context'
        }));
        return {
          allowed: false,
          reason: 'Task ID required for code review check'
        };
      }

      // Get review status from ReviewRegistry
      const reviewStatus = reviewRegistry.getTaskReviewStatus(taskId);

      // Check minimum approvals
      const minimumApprovals = context.taskMetadata?.verification?.minimumApprovals || 1;
      const actualApprovals = reviewStatus.reviewers.length;

      // Check if review requirements met
      if (!reviewStatus.approved || actualApprovals < minimumApprovals) {
        console.error(JSON.stringify({
          check: 'code_review',
          result: 'failed',
          taskId,
          actualApprovals,
          minimumApprovals,
          reviewers: reviewStatus.reviewers
        }));

        return {
          allowed: false,
          reason: `Code review required: ${actualApprovals}/${minimumApprovals} approvals`
        };
      }

      console.error(JSON.stringify({
        check: 'code_review',
        result: 'passed',
        taskId,
        actualApprovals,
        minimumApprovals,
        reviewers: reviewStatus.reviewers
      }));

      return { allowed: true };
    } catch (error: any) {
      console.error(JSON.stringify({
        check: 'code_review',
        result: 'error',
        error: error.message
      }));

      return {
        allowed: false,
        reason: `Code review check failed: ${error.message}`
      };
    }
  }

  /**
   * Check task-specific verification command
   */
  private async checkTaskVerification(context: HookContext): Promise<HookResult> {
    try {
      const verificationCommand = context.taskMetadata?.verification?.command;

      if (!verificationCommand) {
        console.error(JSON.stringify({
          check: 'task_verification',
          result: 'skipped',
          reason: 'No verification command specified'
        }));
        return { allowed: true };
      }

      // Execute verification command with timeout
      const { stdout, stderr } = await execAsync(verificationCommand, { timeout: 30000 });

      console.error(JSON.stringify({
        check: 'task_verification',
        result: 'passed',
        command: verificationCommand
      }));

      return { allowed: true };
    } catch (error: any) {
      // Check if timeout
      if (error.killed && error.signal === 'SIGTERM') {
        return {
          allowed: false,
          reason: 'Task verification timed out after 30 seconds'
        };
      }

      const message = error.stderr || error.stdout || error.message || 'Verification command failed';
      console.error(JSON.stringify({
        check: 'task_verification',
        result: 'failed',
        error: message
      }));

      return {
        allowed: false,
        reason: `Task verification failed: ${message.slice(0, 200)}`
      };
    }
  }

  /**
   * Check commit message format
   */
  private async checkCommitFormat(context: HookContext): Promise<HookResult> {
    try {
      // Check if git is initialized
      if (!await this.fileExists('.git')) {
        console.error(JSON.stringify({
          check: 'commit_format',
          result: 'skipped',
          reason: 'Git not initialized'
        }));
        return { allowed: true };
      }

      // Get last commit message
      const { stdout } = await execAsync('git log -1 --pretty=format:"%s"', { timeout: 5000 });

      // If no commits yet, allow
      if (!stdout.trim()) {
        console.error(JSON.stringify({
          check: 'commit_format',
          result: 'skipped',
          reason: 'No commits yet'
        }));
        return { allowed: true };
      }

      // Check conventional commit format: type(scope): description
      const commitPattern = /^(feat|fix|docs|test|refactor|chore|style|perf)(\(.+?\))?: .+/;
      const isValid = commitPattern.test(stdout.trim());

      if (!isValid) {
        console.error(JSON.stringify({
          check: 'commit_format',
          result: 'failed',
          commit_message: stdout.trim()
        }));

        return {
          allowed: false,
          reason: 'Commit message must follow format: type(scope): description. Valid types: feat, fix, docs, test, refactor, chore, style, perf'
        };
      }

      console.error(JSON.stringify({
        check: 'commit_format',
        result: 'passed',
        commit_message: stdout.trim()
      }));

      return { allowed: true };
    } catch (error: any) {
      console.error(JSON.stringify({
        check: 'commit_format',
        result: 'error',
        error: error.message
      }));

      return {
        allowed: false,
        reason: `Commit format check failed: ${error.message}`
      };
    }
  }

  /**
   * Run all applicable quality checks
   */
  private async runQualityChecks(context: HookContext): Promise<HookResult[]> {
    const checks: Promise<HookResult>[] = [
      this.checkGitStatus(),
      this.checkMergeConflicts(),
      this.checkTests(),
      this.checkTypeScript(),
      this.checkLint()
    ];

    const results = await Promise.all(checks);
    return results;
  }

  /**
   * Check if tests pass
   */
  private async checkTests(): Promise<HookResult> {
    try {
      // Detect project type and test command
      let testCommand: string | null = null;

      // Check for Node.js project
      if (await this.fileExists('package.json')) {
        // Check if test script exists
        try {
          const { stdout } = await execAsync('npm run test --dry-run', { timeout: 5000 });
          if (!stdout.includes('Missing script')) {
            testCommand = 'npm test';
          }
        } catch {
          // No test script configured, skip
        }
      }

      // Check for Python project
      if (!testCommand && await this.fileExists('requirements.txt')) {
        testCommand = 'pytest';
      }

      // Check for Go project
      if (!testCommand && await this.fileExists('go.mod')) {
        testCommand = 'go test ./...';
      }

      // Check for Rust project
      if (!testCommand && await this.fileExists('Cargo.toml')) {
        testCommand = 'cargo test';
      }

      // If no test framework detected, skip (don't block)
      if (!testCommand) {
        console.error(JSON.stringify({
          check: 'tests',
          result: 'skipped',
          reason: 'No test framework detected'
        }));
        return { allowed: true };
      }

      // Run tests with timeout
      const { stdout, stderr } = await execAsync(testCommand, { timeout: 30000 });

      console.error(JSON.stringify({
        check: 'tests',
        result: 'passed',
        command: testCommand
      }));

      return { allowed: true };
    } catch (error: any) {
      // Check if timeout
      if (error.killed && error.signal === 'SIGTERM') {
        return {
          allowed: false,
          reason: 'Tests timed out after 30 seconds'
        };
      }

      const message = error.stderr || error.stdout || error.message || 'Test execution failed';
      console.error(JSON.stringify({
        check: 'tests',
        result: 'failed',
        error: message
      }));

      return {
        allowed: false,
        reason: `Tests failed: ${message.slice(0, 200)}`
      };
    }
  }

  /**
   * Check git status for uncommitted changes
   */
  private async checkGitStatus(): Promise<HookResult> {
    try {
      // Check if git is initialized
      if (!await this.fileExists('.git')) {
        console.error(JSON.stringify({
          check: 'git_status',
          result: 'skipped',
          reason: 'Git not initialized'
        }));
        return { allowed: true };
      }

      const { stdout } = await execAsync('git status --porcelain', { timeout: 5000 });

      if (stdout.trim() !== '') {
        console.error(JSON.stringify({
          check: 'git_status',
          result: 'failed',
          uncommitted_changes: stdout.trim()
        }));

        return {
          allowed: false,
          reason: 'Uncommitted changes detected'
        };
      }

      console.error(JSON.stringify({
        check: 'git_status',
        result: 'passed'
      }));

      return { allowed: true };
    } catch (error: any) {
      console.error(JSON.stringify({
        check: 'git_status',
        result: 'error',
        error: error.message
      }));

      return {
        allowed: false,
        reason: `Git status check failed: ${error.message}`
      };
    }
  }

  /**
   * Check for merge conflicts
   */
  private async checkMergeConflicts(): Promise<HookResult> {
    try {
      // Check if git is initialized
      if (!await this.fileExists('.git')) {
        console.error(JSON.stringify({
          check: 'merge_conflicts',
          result: 'skipped',
          reason: 'Git not initialized'
        }));
        return { allowed: true };
      }

      const { stdout, stderr } = await execAsync('git diff --check', { timeout: 5000 });

      // git diff --check outputs nothing if no conflicts
      if (stdout.trim() !== '' || stderr.trim() !== '') {
        console.error(JSON.stringify({
          check: 'merge_conflicts',
          result: 'failed',
          conflicts: stdout || stderr
        }));

        return {
          allowed: false,
          reason: 'Merge conflicts detected'
        };
      }

      console.error(JSON.stringify({
        check: 'merge_conflicts',
        result: 'passed'
      }));

      return { allowed: true };
    } catch (error: any) {
      // git diff --check exits with non-zero if conflicts found
      if (error.stdout || error.stderr) {
        return {
          allowed: false,
          reason: 'Merge conflicts detected'
        };
      }

      console.error(JSON.stringify({
        check: 'merge_conflicts',
        result: 'error',
        error: error.message
      }));

      return {
        allowed: false,
        reason: `Merge conflict check failed: ${error.message}`
      };
    }
  }

  /**
   * Check TypeScript type checking
   */
  private async checkTypeScript(): Promise<HookResult> {
    try {
      // Check if TypeScript is configured
      if (!await this.fileExists('tsconfig.json')) {
        console.error(JSON.stringify({
          check: 'typescript',
          result: 'skipped',
          reason: 'No tsconfig.json found'
        }));
        return { allowed: true };
      }

      const { stdout, stderr } = await execAsync('tsc --noEmit', { timeout: 30000 });

      console.error(JSON.stringify({
        check: 'typescript',
        result: 'passed'
      }));

      return { allowed: true };
    } catch (error: any) {
      const message = error.stderr || error.stdout || error.message || 'Type checking failed';
      console.error(JSON.stringify({
        check: 'typescript',
        result: 'failed',
        error: message
      }));

      return {
        allowed: false,
        reason: `TypeScript type checking failed: ${message.slice(0, 200)}`
      };
    }
  }

  /**
   * Check linting
   */
  private async checkLint(): Promise<HookResult> {
    try {
      // Check for ESLint
      if (await this.fileExists('.eslintrc.json') || await this.fileExists('.eslintrc.js')) {
        const { stdout, stderr } = await execAsync('eslint .', { timeout: 30000 });

        console.error(JSON.stringify({
          check: 'lint',
          result: 'passed',
          linter: 'eslint'
        }));

        return { allowed: true };
      }

      // Check for Prettier
      if (await this.fileExists('.prettierrc') || await this.fileExists('.prettierrc.json')) {
        const { stdout, stderr } = await execAsync('prettier --check .', { timeout: 30000 });

        console.error(JSON.stringify({
          check: 'lint',
          result: 'passed',
          linter: 'prettier'
        }));

        return { allowed: true };
      }

      // No linter configured, skip
      console.error(JSON.stringify({
        check: 'lint',
        result: 'skipped',
        reason: 'No linter configured'
      }));

      return { allowed: true };
    } catch (error: any) {
      const message = error.stderr || error.stdout || error.message || 'Linting failed';
      console.error(JSON.stringify({
        check: 'lint',
        result: 'failed',
        error: message
      }));

      return {
        allowed: false,
        reason: `Linting failed: ${message.slice(0, 200)}`
      };
    }
  }

  /**
   * Check if a file exists
   */
  private async fileExists(path: string): Promise<boolean> {
    try {
      await access(path, constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }
}

// Export singleton instance
export const hooksManager = HooksManager.getInstance();

/**
 * MCP tool handler for checking quality gates (TeammateIdle)
 */
export async function handleCheckQualityGate(args: { teammate_id: string; teammate_name: string }): Promise<HookResult> {
  try {
    const manager = HooksManager.getInstance();

    const context: HookContext = {
      teammateId: args.teammate_id,
      teammateName: args.teammate_name
    };

    const result = await manager.handleTeammateIdle(context);

    return result;
  } catch (error: any) {
    return {
      allowed: false,
      reason: `Quality gate check failed: ${error.message || 'Unknown error'}`
    };
  }
}

/**
 * MCP tool handler for checking task completion quality gates
 */
export async function handleCheckTaskQualityGate(args: {
  teammate_id: string;
  teammate_name: string;
  task_id: string;
  task_name: string;
  task_metadata?: any;
}): Promise<HookResult> {
  try {
    const manager = HooksManager.getInstance();

    const context: HookContext = {
      teammateId: args.teammate_id,
      teammateName: args.teammate_name,
      taskId: args.task_id,
      taskName: args.task_name,
      taskMetadata: args.task_metadata
    };

    const result = await manager.handleTaskCompleted(context);

    return result;
  } catch (error: any) {
    return {
      allowed: false,
      reason: `Task quality gate check failed: ${error.message || 'Unknown error'}`
    };
  }
}

/**
 * Get hooks management tool definitions (for unified tool handler)
 */
export function getHooksTools() {
  return [
    {
      name: 'check_quality_gate',
      description: 'Check if teammate passes quality gates for idle state (tests, git status, merge conflicts, type checking). Lighter checks for general work state.',
      inputSchema: {
        type: 'object',
        properties: {
          teammate_id: { type: 'string', description: 'ID of the teammate to check' },
          teammate_name: { type: 'string', description: 'Name of the teammate' }
        },
        required: ['teammate_id', 'teammate_name']
      }
    },
    {
      name: 'check_task_quality_gate',
      description: 'Check if task passes quality gates before completion (includes teammate checks PLUS code review, commit format, task-specific verification). Stricter checks for task completion.',
      inputSchema: {
        type: 'object',
        properties: {
          teammate_id: { type: 'string', description: 'ID of teammate completing task' },
          teammate_name: { type: 'string', description: 'Name of teammate' },
          task_id: { type: 'string', description: 'ID of task being completed' },
          task_name: { type: 'string', description: 'Name of task' },
          task_metadata: {
            type: 'object',
            description: 'Optional task metadata with verification requirements',
            properties: {
              verification: {
                type: 'object',
                properties: {
                  command: { type: 'string', description: 'Verification command to run' },
                  requiresReview: { type: 'boolean', description: 'Whether task requires code review' },
                  minimumApprovals: { type: 'number', description: 'Minimum approvals needed (default 1)' }
                }
              }
            }
          }
        },
        required: ['teammate_id', 'teammate_name', 'task_id', 'task_name']
      }
    }
  ];
}

/**
 * Call hooks tool by name (for unified tool handler)
 */
export async function callHooksTool(name: string, args: any) {
  switch (name) {
    case 'check_quality_gate': {
      const result = await handleCheckQualityGate(args);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            allowed: result.allowed,
            reason: result.reason || 'All quality checks passed'
          }, null, 2)
        }]
      };
    }

    case 'check_task_quality_gate': {
      const result = await handleCheckTaskQualityGate(args);
      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            allowed: result.allowed,
            reason: result.reason || 'All task quality checks passed'
          }, null, 2)
        }]
      };
    }

    default:
      return null; // Not a hooks tool
  }
}
