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
 * Task metadata for extensible properties
 */
export interface TaskMetadata {
  priority?: 'low' | 'medium' | 'high';
  tags?: string[];
  dependencies?: string[];
  description?: string;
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
  createdBy: string;
  updatedAt?: string;
  metadata?: TaskMetadata;
}

/**
 * Memory entry for shared team state (Phase 2)
 */
export interface MemoryEntry {
  key: string;
  value: any;
  teamId: string;
  updatedAt: string;
  updatedBy: string;
}

/**
 * Message for inter-agent communication (Phase 2)
 */
export interface Message {
  id: string;
  from: string;
  to: string;
  content: string;
  timestamp: string;
  read: boolean;
}

// More types will be added in subsequent phases
