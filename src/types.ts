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
 * Role persona definition (Phase 4)
 */
export interface RolePersona {
  role: AgentRole;
  displayName: string;
  traits: string[];              // Core personality traits
  communicationStyle: string;    // How they communicate with team
  focusAreas: string[];          // What they prioritize
  avoidances: string[];          // What they're cautious about
}

/**
 * Context for building spawn prompts (Phase 4)
 */
export interface SpawnPromptContext {
  teamName: string;
  teamDescription: string;
  specificTask?: string;         // Optional initial task
  projectContext?: string;       // Optional CLAUDE.md-style context
}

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
 * Team member status types (Phase 3)
 */
export type TeamMemberStatus = 'spawning' | 'active' | 'idle' | 'inactive';

/**
 * Team status types (Phase 3)
 */
export type TeamStatus = 'active' | 'shutting_down' | 'inactive';

/**
 * Team member metadata (Phase 3-4)
 */
export interface TeamMember {
  agentId: string;
  name: string;
  agentType: string;
  status: TeamMemberStatus;
  spawnedAt: string;
  lastHeartbeat?: string;
}

/**
 * Team configuration (Phase 3)
 */
export interface TeamConfig {
  teamName: string;
  description: string;
  leaderId: string;
  members: TeamMember[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Parameters for spawning a teammate (Phase 3-4)
 */
export interface SpawnTeammateParams {
  teamName: string;
  name: string;
  role?: AgentRole;              // Optional role for auto-prompt generation
  subagentType?: string;
  prompt: string;
  runInBackground?: boolean;
}

/**
 * File conflict information
 */
export interface FileConflict {
  taskId: string;
  taskTitle: string;
  conflictingFiles: string[];
}

/**
 * Task metadata for extensible properties
 */
export interface TaskMetadata {
  priority?: 'low' | 'medium' | 'high';
  tags?: string[];
  dependencies?: string[];
  description?: string;
  fileOwnership?: string[];  // Files this task modifies
  conflicts?: string[];      // Task IDs with overlapping file ownership (computed field)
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

/**
 * Message types for structured Agent Teams coordination (Phase 3)
 */
export enum MessageType {
  MESSAGE = "message",                        // Direct message
  BROADCAST = "broadcast",                    // Team-wide message
  SHUTDOWN_REQUEST = "shutdown_request",
  SHUTDOWN_RESPONSE = "shutdown_response",
  PLAN_APPROVAL_REQUEST = "plan_approval_request",
  PLAN_APPROVAL_RESPONSE = "plan_approval_response",
  IDLE_NOTIFICATION = "idle_notification",
  TASK_COMPLETED = "task_completed",
  VALIDATION_REQUEST = "validation_request",
  VALIDATION_RESPONSE = "validation_response",
  CODE_REVIEW_REQUEST = "code_review_request",
  CODE_REVIEW_RESPONSE = "code_review_response"
}

/**
 * Structured message for Agent Teams coordination (Phase 3)
 */
export interface StructuredMessage {
  type: MessageType;
  from: string;              // Agent name/ID
  to?: string;               // Recipient (for direct messages)
  content: string;           // Message text
  summary: string;           // 5-10 word preview
  requestId?: string;        // For request/response pairing
  approve?: boolean;         // For approval responses
  timestamp: Date;
}

/**
 * Learning system types (Phase 5)
 */
export type KnowledgeCategory = 'pattern' | 'error' | 'context' | 'communication';

export interface LearningEntity {
  name: string;
  category: KnowledgeCategory;
  description: string;
  metadata?: Record<string, any>;
}

export interface LearningRelation {
  from: string;  // Entity name
  to: string;    // Entity name
  relationType: string;  // Active voice: "depends_on", "fixes", "extends"
}

/**
 * Persisted learning entry (JSONL format)
 */
export interface PersistedLearningEntry {
  version: string;
  name: string;
  description: string;
  validated_by: string[];
  validated_at: string;
  metadata?: Record<string, any>;
}

/**
 * Load options for filtering
 */
export interface LoadOptions {
  categories?: KnowledgeCategory[];  // Which categories to load
  limit?: number;                     // Max entries per category (default: all)
  since?: string;                     // ISO timestamp - only load entries after this
}

/**
 * Validation states (Phase 5 - Wave 3)
 */
export type ValidationState = 'proposed' | 'validating' | 'validated' | 'rejected' | 'persisted';

/**
 * Proposal for team validation (Phase 5 - Wave 3)
 */
export interface LearningProposal {
  id: string;                        // Unique proposal ID
  category: KnowledgeCategory;
  entity: LearningEntity;
  state: ValidationState;
  proposedBy: string;                // Teammate name
  proposedAt: string;                // ISO timestamp
  validators: string[];              // Teammates who validated
  rejectors: string[];               // Teammates who rejected
  rejectionReasons: string[];        // Why rejected
  requiredValidators: number;        // Threshold (default: 2)
  metadata?: Record<string, any>;
}

/**
 * Validation result (Phase 5 - Wave 3)
 */
export interface ValidationResult {
  approved: boolean;
  newState: ValidationState;
  message: string;
}

/**
 * Plan approval states (Phase 6 - Wave 1)
 */
export type PlanApprovalState = 'awaiting_review' | 'approved' | 'rejected';

/**
 * Plan submission for teammate review (Phase 6 - Wave 1)
 */
export interface PlanSubmission {
  requestId: string;
  teammateId: string;
  planContent: string;
  submittedAt: string;
  state: PlanApprovalState;
  reviewedBy?: string;
  reviewedAt?: string;
  feedback?: string;
}

/**
 * Hook types (Phase 7 - Wave 1)
 */
export type HookType = 'TEAMMATE_IDLE' | 'TASK_COMPLETED';

/**
 * Hook execution result (Phase 7 - Wave 1)
 */
export interface HookResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Task verification metadata (Phase 7 - Wave 2)
 */
export interface TaskVerification {
  command?: string;           // Optional verification command
  requiresReview?: boolean;   // Whether task requires code review
  minimumApprovals?: number;  // Minimum approvals needed (default 1)
}

/**
 * Review status for code review tracking (Phase 7 - Wave 2)
 */
export interface ReviewStatus {
  reviewers: string[];        // Teammate IDs who reviewed
  approved: boolean;          // Whether review passed
  comments?: string[];        // Optional review comments
}

/**
 * Hook execution context (Phase 7 - Wave 1)
 */
export interface HookContext {
  teammateId: string;
  teammateName: string;
  taskId?: string;
  taskName?: string;
  taskMetadata?: {
    verification?: TaskVerification;
  };
}

/**
 * Quality check types (Phase 7 - Wave 1 & Wave 2)
 */
export type QualityCheckType = 'TESTS' | 'GIT_STATUS' | 'TYPE_CHECK' | 'LINT' | 'MERGE_CONFLICTS' | 'CODE_REVIEW' | 'TASK_VERIFICATION' | 'COMMIT_FORMAT';

/**
 * Branch status types (Phase 8 - Plan 01)
 */
export type BranchStatus = 'active' | 'merged' | 'abandoned';

/**
 * Branch tracking metadata (Phase 8 - Plan 01)
 */
export interface BranchInfo {
  branchName: string;
  ownerId: string;           // Teammate name
  ownerAgentId: string;
  baseBranch: string;
  createdAt: string;
  updatedAt: string;
  status: BranchStatus;
  prNumber?: number;         // Optional for Phase 08-03 integration
}

/**
 * Review request status types (Phase 8 - Plan 02)
 */
export type ReviewRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

/**
 * Review request for peer code review (Phase 8 - Plan 02)
 */
export interface ReviewRequest {
  requestId: string;
  taskId: string;
  requesterId: string;       // Teammate name
  reviewerId: string;        // Teammate name
  branchName: string;
  status: ReviewRequestStatus;
  requestedAt: string;
  reviewedAt?: string;
  comments?: string[];
  approved: boolean;
}

/**
 * PR status types (Phase 8 - Plan 03)
 */
export type PRStatus = 'open' | 'merged' | 'closed' | 'draft';

/**
 * Pull request tracking metadata (Phase 8 - Plan 03)
 */
export interface PullRequest {
  prNumber: number;
  branchName: string;
  title: string;
  description: string;
  authorId: string;          // Teammate name
  baseBranch: string;
  status: PRStatus;
  url: string;
  createdAt: string;
  updatedAt: string;
  reviewRequestIds: string[]; // Links to Phase 08-02 ReviewRequest IDs
}

// More types will be added in subsequent phases
