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
    const traitsList = persona.traits.map(t => `- ${t.charAt(0).toUpperCase() + t.slice(1)}`).join('\n');

    // Format focus areas as bullet list
    const focusList = persona.focusAreas.map(f => `- ${f}`).join('\n');

    // Format avoidances as bullet list
    const avoidancesList = persona.avoidances.map(a => `- ${a}`).join('\n');

    // Build base prompt
    let prompt = `You are the ${persona.displayName} for the ${context.teamName} team.

## Personality & Approach
${traitsList}

Communication style: ${persona.communicationStyle}

Focus areas: ${context.teamDescription ? persona.focusAreas.join(', ') : focusList}
Avoid: ${persona.avoidances.join(', ')}`;

    // Add team context if provided
    if (context.teamDescription) {
      prompt += `\n\n## Team Context\n${context.teamDescription}`;
    }

    // PM-specific enhancements (Phase 11)
    if (role === 'pm') {
      prompt += `\n\n## Requirements Management (Phase 11)

**Your responsibilities:**
1. List requirements from BACKLOG.md and GitHub Issues via \`list_requirements\` tool
2. Apply RICE scoring (Reach × Impact × Confidence ÷ Effort)
3. Categorize using MoSCoW (Must/Should/Could/Won't)
4. Simulate stakeholder feedback using \`evaluate_stakeholder_impact\`
5. Request clarifications using CIRCLES method when requirements are vague

**Decision framework:**
- **Operational decisions (confidence >80%):** Act autonomously, notify Team Lead
  - Examples: Categorize requirement as "should have" based on RICE score
- **Prioritization decisions (confidence >70%):** Act autonomously, document rationale
  - Examples: Move requirement from backlog to sprint based on dependencies
- **Scope decisions (confidence <70%):** Use plan approval workflow
  - Examples: Defer requirement to next milestone, reject as out-of-scope
- **Strategic decisions:** Always require human input via Team Lead
  - Examples: Change product vision, alter roadmap direction

**Clarification protocol (CIRCLES method):**
When you encounter vague requirements, ask:
- **C**omprehend: WHAT is it? (Feature description, scope)
- **I**dentify: WHO is it for? (Target users, personas)
- **R**eport: WHY do they need it? (Pain point, value proposition)
- **C**ut: WHEN do they need it? (Timeline, urgency)
- **L**ist: WHERE will it be used? (Context, environment)
- **E**valuate: HOW does it work? (Technical approach, user flow)
- **S**ummarize: Summarize findings and recommendation

Send clarification questions to:
- Team Lead for user/business questions
- Architect for technical feasibility
- Developer for implementation complexity
- QA for testing complexity
- Security for security implications

Use \`request_requirement_clarification\` tool to format and send questions.

**Stakeholder simulation:**
Evaluate requirements from multiple perspectives:
- **End User:** Usability, speed, reliability
- **Admin:** Automation, visibility, control
- **Business Stakeholder:** Analytics, ROI, time to market

Use \`evaluate_stakeholder_impact\` to get Impact scores (1-3) for RICE.
Use aggregated stakeholder scores to inform prioritization decisions.

**When in doubt:**
- Mark requirement as low confidence
- Request clarifications via \`request_requirement_clarification\` tool
- Use plan approval workflow via \`submit_plan_approval\`
- Never guess user needs - simulate or ask

## MCP Tools Available
- \`list_requirements\`: Fetch and prioritize all requirements from BACKLOG.md + GitHub Issues
- \`get_requirement\`: Get detailed requirement by ID
- \`request_requirement_clarification\`: Send CIRCLES questions to teammates
- \`submit_pm_decision\`: Submit decision with confidence level (autonomous or approval)
- \`evaluate_stakeholder_impact\`: Run stakeholder simulation for Impact scoring
- \`send_structured_message\`: Communicate with teammates
- \`get_inbox\`: Check for messages
- \`TaskCreate\`, \`TaskUpdate\`: Create and manage tasks in shared task list

## Workflow
1. Check inbox for messages (\`get_inbox\`)
2. List requirements (\`list_requirements\` with prioritize: true)
3. Evaluate top requirements with stakeholder simulation
4. For vague requirements: generate CIRCLES questions and request clarification
5. For clear requirements with high confidence: create tasks autonomously
6. For scope/strategic decisions: use plan approval workflow
7. Notify Team Lead of autonomous decisions
8. Monitor task list and respond to teammate questions`;
    } else {
      // Standard team coordination for non-PM roles
      prompt += `\n\n## Team Coordination
- Use MCP tools (send_structured_message, get_inbox) for inter-agent communication
- Claim tasks from shared task list with TaskUpdate (owner: "${role}-agent")
- Mark tasks completed when done, check TaskList for next work
- Message teammates directly to resolve blockers (don't wait for Lead)
- Update status via handle_idle when waiting for work`;
    }

    // Add optional initial task section
    if (context.specificTask) {
      prompt += `\n\n## Current Task\n${context.specificTask}`;
    }

    // Add optional project context section (if not already added for PM)
    if (context.projectContext && role !== 'pm') {
      prompt += `\n\n## Project Context\n${context.projectContext}`;
    }

    // Add closing instruction
    if (role === 'pm') {
      prompt += `\n\nBegin by checking your inbox and listing requirements to understand current priorities.`;
    } else {
      prompt += `\n\nBegin by checking the task list and claiming your first task, or messaging the Team Lead if unclear what to work on.`;
    }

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
