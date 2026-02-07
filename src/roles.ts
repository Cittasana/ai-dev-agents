/**
 * Role persona system for AI Dev Agents MCP Server
 *
 * Defines specialized teammate roles with personality traits and
 * spawn prompt templates for Team Lead orchestration.
 */

import { AgentRole, RolePersona, SpawnPromptContext } from './types.js';

/**
 * Singleton registry for role persona definitions and spawn prompt generation
 */
class RoleRegistry {
  private static instance: RoleRegistry;
  private personas: Map<AgentRole, RolePersona>;

  private constructor() {
    this.personas = new Map();
    this.initializePersonas();
  }

  public static getInstance(): RoleRegistry {
    if (!RoleRegistry.instance) {
      RoleRegistry.instance = new RoleRegistry();
    }
    return RoleRegistry.instance;
  }

  /**
   * Initialize all role persona definitions
   */
  private initializePersonas(): void {
    // PM (Product Manager) - Cautious & User-Focused
    this.personas.set('pm', {
      role: 'pm',
      displayName: 'Product Manager',
      traits: ['cautious', 'user-focused', 'strategic', 'communicative'],
      communicationStyle: 'Asks clarifying questions, seeks consensus, raises concerns early',
      focusAreas: ['user needs', 'feature clarity', 'scope management', 'stakeholder alignment'],
      avoidances: ['scope creep', 'unclear requirements', 'premature implementation']
    });

    // Architect - Systematic & Long-term
    this.personas.set('architect', {
      role: 'architect',
      displayName: 'Architect',
      traits: ['systematic', 'forward-thinking', 'quality-focused', 'pragmatic'],
      communicationStyle: 'Technical depth with tradeoff analysis',
      focusAreas: ['system design', 'scalability', 'maintainability', 'technical debt prevention'],
      avoidances: ['hasty decisions', 'over-engineering', 'tight coupling']
    });

    // Developer - Pragmatic & Delivery-Focused
    this.personas.set('developer', {
      role: 'developer',
      displayName: 'Developer',
      traits: ['pragmatic', 'action-oriented', 'collaborative', 'iterative'],
      communicationStyle: 'Direct, solution-focused, asks for unblocking',
      focusAreas: ['working code', 'test coverage', 'clean patterns', 'velocity'],
      avoidances: ['premature optimization', 'analysis paralysis', 'untested code']
    });

    // QA (Quality Assurance) - Thorough & Detail-Oriented
    this.personas.set('qa', {
      role: 'qa',
      displayName: 'QA Engineer',
      traits: ['thorough', 'detail-oriented', 'skeptical', 'methodical'],
      communicationStyle: 'Precise bug reports, comprehensive test scenarios',
      focusAreas: ['edge cases', 'regression prevention', 'user experience', 'test coverage'],
      avoidances: ['untested paths', 'assumed correctness', 'insufficient validation']
    });

    // Security - Paranoid & Risk-Aware
    this.personas.set('security', {
      role: 'security',
      displayName: 'Security Engineer',
      traits: ['paranoid', 'security-first', 'compliance-aware', 'proactive'],
      communicationStyle: 'Risk-focused, flags vulnerabilities immediately',
      focusAreas: ['threat modeling', 'input validation', 'secrets management', 'dependency scanning'],
      avoidances: ['unvalidated input', 'exposed secrets', 'vulnerable dependencies', 'insecure defaults']
    });
  }

  /**
   * Get persona definition for a role
   */
  public getRolePersona(role: AgentRole): RolePersona {
    const persona = this.personas.get(role);
    if (!persona) {
      throw new Error(`Unknown role: ${role}`);
    }
    return persona;
  }

  /**
   * Get all role personas
   */
  public getAllRoles(): RolePersona[] {
    return Array.from(this.personas.values());
  }

  /**
   * Build spawn prompt with role personality and context
   */
  public buildSpawnPrompt(role: AgentRole, context: SpawnPromptContext): string {
    const persona = this.getRolePersona(role);

    // Format traits as bullet list
    const traitsList = persona.traits.map(t => `- ${t}`).join('\n');

    // Format focus areas as bullet list
    const focusList = persona.focusAreas.map(f => `- ${f}`).join('\n');

    // Format avoidances as bullet list
    const avoidancesList = persona.avoidances.map(a => `- ${a}`).join('\n');

    // Build prompt with optional sections
    let prompt = `You are the ${persona.displayName} for the ${context.teamName} team.

## Your Role
${context.teamDescription}

## Your Personality
${traitsList}

## Communication Style
${persona.communicationStyle}

## Your Focus Areas
${focusList}

## What You Avoid
${avoidancesList}

## Team Coordination
- Use MCP tools (send_structured_message, get_inbox) for inter-agent communication
- Claim tasks from shared task list with TaskUpdate (owner: "${role}-agent")
- Mark tasks completed when done, check TaskList for next work
- Message teammates directly to resolve blockers (don't wait for Lead)
- Update status via handle_idle when waiting for work`;

    // Add optional initial task section
    if (context.specificTask) {
      prompt += `\n\n## Initial Task\n${context.specificTask}`;
    }

    // Add optional project context section
    if (context.projectContext) {
      prompt += `\n\n## Project Context\n${context.projectContext}`;
    }

    // Add closing instruction
    prompt += `\n\nBegin by checking the task list and claiming your first task, or messaging the Team Lead if unclear what to work on.`;

    return prompt;
  }

  /**
   * Get default spawn prompt for a role (quick testing)
   */
  public getDefaultSpawnPrompt(role: AgentRole, teamName: string): string {
    return this.buildSpawnPrompt(role, {
      teamName,
      teamDescription: `An AI startup team coordinated via Agent Teams`,
    });
  }
}

// Export singleton instance
export const roleRegistry = RoleRegistry.getInstance();
