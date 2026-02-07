/**
 * Team management module for AI Dev Agents MCP Server
 *
 * Provides TeamRegistry singleton for tracking teams and teammates,
 * plus MCP tool wrappers for Team Lead orchestration.
 */

import { TeamConfig, TeamMember, TeamMemberStatus, SpawnTeammateParams } from './types.js';
import { roleRegistry } from './roles.js';

/**
 * Singleton registry for team and teammate state tracking
 */
class TeamRegistry {
  private static instance: TeamRegistry;
  private teams: Map<string, TeamConfig>;

  private constructor() {
    this.teams = new Map();
  }

  public static getInstance(): TeamRegistry {
    if (!TeamRegistry.instance) {
      TeamRegistry.instance = new TeamRegistry();
    }
    return TeamRegistry.instance;
  }

  /**
   * Create a new team configuration
   */
  public createTeam(teamName: string, description: string, leaderId: string): TeamConfig {
    const now = new Date().toISOString();
    const config: TeamConfig = {
      teamName,
      description,
      leaderId,
      members: [],
      createdAt: now,
      updatedAt: now
    };

    this.teams.set(teamName, config);
    console.error(JSON.stringify({ action: 'team_created', teamName, leaderId }));

    return config;
  }

  /**
   * Retrieve team configuration
   */
  public getTeam(teamName: string): TeamConfig | undefined {
    return this.teams.get(teamName);
  }

  /**
   * Add a teammate to the registry
   */
  public addTeammate(teamName: string, member: TeamMember): void {
    const team = this.teams.get(teamName);
    if (!team) {
      throw new Error(`Team not found: ${teamName}`);
    }

    team.members.push(member);
    team.updatedAt = new Date().toISOString();

    console.error(JSON.stringify({
      action: 'teammate_added',
      teamName,
      agentId: member.agentId,
      name: member.name,
      status: member.status
    }));
  }

  /**
   * Update teammate status
   */
  public updateTeammateStatus(teamName: string, agentId: string, status: TeamMemberStatus): void {
    const team = this.teams.get(teamName);
    if (!team) {
      throw new Error(`Team not found: ${teamName}`);
    }

    const member = team.members.find(m => m.agentId === agentId);
    if (!member) {
      throw new Error(`Teammate not found: ${agentId}`);
    }

    member.status = status;
    member.lastHeartbeat = new Date().toISOString();
    team.updatedAt = new Date().toISOString();

    console.error(JSON.stringify({
      action: 'status_updated',
      teamName,
      agentId,
      status
    }));
  }

  /**
   * Get all active teammates
   */
  public getActiveTeammates(teamName: string): TeamMember[] {
    const team = this.teams.get(teamName);
    if (!team) {
      return [];
    }

    return team.members.filter(m => m.status === 'active');
  }

  /**
   * List all teams
   */
  public getAllTeams(): TeamConfig[] {
    return Array.from(this.teams.values());
  }
}

// Export singleton instance
export const teamRegistry = TeamRegistry.getInstance();

/**
 * MCP tool handler for spawning a team
 * Wrapper for TeammateTool spawnTeam operation
 */
export function spawnTeamTool(teamName: string, description: string): { success: boolean; data?: TeamConfig; error?: string } {
  try {
    // In Phase 3 Plan 01, we're building the registry foundation
    // Actual TeammateTool integration will be in Phase 3 integration testing
    // For now: validate params and create registry entry

    if (!teamName || teamName.trim() === '') {
      return { success: false, error: 'Team name is required' };
    }

    if (!description || description.trim() === '') {
      return { success: false, error: 'Description is required' };
    }

    // Check if team already exists
    if (teamRegistry.getTeam(teamName)) {
      return { success: false, error: `Team already exists: ${teamName}` };
    }

    // Generate leader ID (in real integration, this would come from Claude Code session)
    const leaderId = `lead-${Date.now()}`;

    const config = teamRegistry.createTeam(teamName, description, leaderId);

    console.error(JSON.stringify({
      tool: 'spawn_team',
      result: 'success',
      teamName,
      note: 'Registry entry created. Actual TeammateTool integration pending Phase 3 integration testing.'
    }));

    return { success: true, data: config };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(JSON.stringify({ tool: 'spawn_team', result: 'error', error: errorMessage }));
    return { success: false, error: errorMessage };
  }
}

/**
 * MCP tool handler for spawning a teammate
 * Wrapper for Task tool with team_name + name parameters
 */
export function spawnTeammateTool(params: SpawnTeammateParams): { success: boolean; data?: TeamMember; error?: string } {
  try {
    // Validate parameters
    if (!params.teamName || params.teamName.trim() === '') {
      return { success: false, error: 'Team name is required' };
    }

    if (!params.name || params.name.trim() === '') {
      return { success: false, error: 'Teammate name is required' };
    }

    // Verify team exists
    const team = teamRegistry.getTeam(params.teamName);
    if (!team) {
      return { success: false, error: `Team not found: ${params.teamName}` };
    }

    // Auto-generate prompt from role if role provided and prompt is empty
    let finalPrompt = params.prompt;
    if (params.role && (!params.prompt || params.prompt.trim() === '')) {
      finalPrompt = roleRegistry.getDefaultSpawnPrompt(params.role, params.teamName);
      console.error(JSON.stringify({
        action: 'auto_prompt_generated',
        role: params.role,
        teamName: params.teamName
      }));
    }

    // Validate final prompt exists
    if (!finalPrompt || finalPrompt.trim() === '') {
      return { success: false, error: 'Spawn prompt is required (provide prompt or role)' };
    }

    // Check for duplicate teammate name
    if (team.members.find(m => m.name === params.name)) {
      return { success: false, error: `Teammate name already exists: ${params.name}` };
    }

    // In Phase 3 Plan 01, we're building the registry foundation
    // Actual Task tool integration will be in Phase 3 integration testing
    // For now: validate params and create registry entry with "spawning" status

    const member: TeamMember = {
      agentId: `agent-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      name: params.name,
      agentType: params.subagentType || 'general-purpose',
      status: 'spawning',
      spawnedAt: new Date().toISOString()
    };

    teamRegistry.addTeammate(params.teamName, member);

    console.error(JSON.stringify({
      tool: 'spawn_teammate',
      result: 'success',
      teamName: params.teamName,
      name: params.name,
      role: params.role || 'custom',
      agentType: member.agentType,
      note: 'Registry entry created with "spawning" status. Actual Task tool integration pending Phase 3 integration testing.'
    }));

    return { success: true, data: member };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error(JSON.stringify({ tool: 'spawn_teammate', result: 'error', error: errorMessage }));
    return { success: false, error: errorMessage };
  }
}

/**
 * Get team management tool definitions (for unified tool handler)
 */
export function getTeamTools() {
  return [
    {
      name: 'spawn_team',
      description: 'Create a new Agent Teams team and become the Team Lead',
      inputSchema: {
        type: 'object',
        properties: {
          teamName: { type: 'string', description: 'Unique name for the team' },
          description: { type: 'string', description: 'Description of the team\'s purpose' }
        },
        required: ['teamName', 'description']
      }
    },
    {
      name: 'spawn_teammate',
      description: 'Spawn a teammate to join the team as an independent Claude Code session',
      inputSchema: {
        type: 'object',
        properties: {
          teamName: { type: 'string', description: 'Name of the team to join' },
          name: { type: 'string', description: 'Unique name for this teammate' },
          role: {
            type: 'string',
            enum: ['pm', 'architect', 'developer', 'qa', 'security'],
            description: 'Role persona (auto-generates spawn prompt if prompt not provided)'
          },
          subagentType: {
            type: 'string',
            description: 'Type of agent (general-purpose, Explore, Plan, Bash, etc.)',
            default: 'general-purpose'
          },
          prompt: { type: 'string', description: 'Spawn instructions defining role and tasks (optional if role provided)' },
          runInBackground: { type: 'boolean', description: 'Run teammate in background', default: true }
        },
        required: ['teamName', 'name']
      }
    }
  ];
}

/**
 * Call team tool by name (for unified tool handler)
 */
export async function callTeamTool(name: string, args: any) {
  switch (name) {
    case 'spawn_team': {
      const result = spawnTeamTool(args.teamName, args.description);
      if (result.success) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify(result.data, null, 2)
          }]
        };
      } else {
        throw new Error(result.error);
      }
    }

    case 'spawn_teammate': {
      const params: SpawnTeammateParams = {
        teamName: args.teamName,
        name: args.name,
        role: args.role,
        subagentType: args.subagentType,
        prompt: args.prompt,
        runInBackground: args.runInBackground
      };
      const result = spawnTeammateTool(params);
      if (result.success) {
        return {
          content: [{
            type: 'text',
            text: JSON.stringify(result.data, null, 2)
          }]
        };
      } else {
        throw new Error(result.error);
      }
    }

    default:
      return null; // Not a team tool
  }
}
