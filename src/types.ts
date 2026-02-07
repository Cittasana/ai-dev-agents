/**
 * Type definitions for AI Dev Agents MCP Server
 *
 * These types will be expanded in Phase 2+ as we implement:
 * - Shared memory structures
 * - Task list operations
 * - Inter-agent messaging
 */

/**
 * Agent role types (Phase 4)
 */
export type AgentRole = 'pm' | 'architect' | 'developer' | 'qa' | 'security';

/**
 * Team state structure (Phase 2-3)
 */
export interface TeamState {
  teamId: string;
  leadId: string;
  members: TeamMember[];
  createdAt: string;
}

/**
 * Team member metadata (Phase 3-4)
 */
export interface TeamMember {
  agentId: string;
  role: AgentRole;
  status: 'active' | 'idle' | 'shutdown';
  spawnedAt: string;
}

/**
 * Task coordination types (Phase 2)
 */
export interface Task {
  id: string;
  title: string;
  status: 'pending' | 'in_progress' | 'completed';
  assignedTo?: string;
  createdAt: string;
}

// More types will be added in subsequent phases
