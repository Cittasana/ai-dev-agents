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

    const results = await this.runQualityChecks(context);

    // Aggregate results - if ANY check fails, overall result is failed
    const failures = results.filter(r => !r.allowed);

    if (failures.length > 0) {
      const reasons = failures.map(f => f.reason).filter(Boolean).join('; ');
      return {
        allowed: false,
        reason: reasons
      };
    }

    return { allowed: true };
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
 * MCP tool handler for checking quality gates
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
 * Get hooks management tool definitions (for unified tool handler)
 */
export function getHooksTools() {
  return [
    {
      name: 'check_quality_gate',
      description: 'Check if teammate passes quality gates (tests, git status, type checking). Used before allowing teammate to go idle or complete work.',
      inputSchema: {
        type: 'object',
        properties: {
          teammate_id: { type: 'string', description: 'ID of the teammate to check' },
          teammate_name: { type: 'string', description: 'Name of the teammate' }
        },
        required: ['teammate_id', 'teammate_name']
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

    default:
      return null; // Not a hooks tool
  }
}
