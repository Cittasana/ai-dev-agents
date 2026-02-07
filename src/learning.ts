import { KnowledgeCategory, LearningEntity, LearningRelation, PersistedLearningEntry, LoadOptions, ValidationState, LearningProposal, ValidationResult } from './types.js';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';

const execAsync = promisify(exec);

/**
 * LearningHelper provides convenient access to MCP Memory
 * for storing and retrieving team knowledge.
 *
 * NOTE: Actual MCP Memory calls happen via MCP client in teammates.
 * These helpers structure the data - teammates call MCP Memory tools directly.
 */
export class LearningHelper {
  private static LEARNING_DIR = '.learning';
  /**
   * Format entity creation parameters for MCP Memory create-entity tool
   */
  static formatEntityCreation(entity: LearningEntity): {
    name: string;
    entityType: string;
    observations: string[];
  } {
    return {
      name: entity.name,
      entityType: entity.category,
      observations: [entity.description]
    };
  }

  /**
   * Format relation creation parameters for MCP Memory create-relation tool
   */
  static formatRelationCreation(relation: LearningRelation): {
    from: string;
    to: string;
    relationType: string;
  } {
    return {
      from: relation.from,
      to: relation.to,
      relationType: relation.relationType
    };
  }

  /**
   * Parse MCP Memory entity response into LearningEntity
   */
  static parseEntity(mcpEntity: any): LearningEntity {
    return {
      name: mcpEntity.name,
      category: mcpEntity.entityType as KnowledgeCategory,
      description: mcpEntity.observations?.[0] || '',
      metadata: mcpEntity.metadata
    };
  }

  /**
   * Load persisted learning entries from Git storage.
   * Returns structured data ready to be created in MCP Memory.
   *
   * Teammates should call this on session start, then create entities
   * in MCP Memory using the MCP Memory tools (create-entity).
   *
   * @param options Filter which entries to load
   * @returns Map of category to learning entries
   */
  static loadFromGit(options: LoadOptions = {}): Map<KnowledgeCategory, PersistedLearningEntry[]> {
    const categories = options.categories || ['pattern', 'error', 'context', 'communication'];
    const result = new Map<KnowledgeCategory, PersistedLearningEntry[]>();

    for (const category of categories) {
      const filePath = path.join(this.LEARNING_DIR, `${category}s.jsonl`);

      if (!fs.existsSync(filePath)) {
        result.set(category, []);
        continue;
      }

      const content = fs.readFileSync(filePath, 'utf-8');
      const lines = content.split('\n').filter(line => line.trim());

      let entries: PersistedLearningEntry[] = lines.map(line => JSON.parse(line));

      // Apply filters
      if (options.since) {
        entries = entries.filter(e => e.validated_at > options.since!);
      }
      if (options.limit) {
        entries = entries.slice(-options.limit); // Most recent N
      }

      result.set(category, entries);
    }

    return result;
  }

  /**
   * Get total count of entries per category (for stats/reporting)
   */
  static getCounts(): Record<KnowledgeCategory, number> {
    const categories: KnowledgeCategory[] = ['pattern', 'error', 'context', 'communication'];
    const counts: Record<string, number> = {};

    for (const category of categories) {
      const filePath = path.join(this.LEARNING_DIR, `${category}s.jsonl`);
      if (!fs.existsSync(filePath)) {
        counts[category] = 0;
        continue;
      }

      const content = fs.readFileSync(filePath, 'utf-8');
      counts[category] = content.split('\n').filter(line => line.trim()).length;
    }

    return counts as Record<KnowledgeCategory, number>;
  }

  /**
   * Save validated learning entry to Git storage.
   * Appends entry to appropriate JSONL file and commits.
   *
   * Called after consensus validation (Plan 05-03) completes.
   *
   * @param category Knowledge category
   * @param entry Validated entry to persist
   * @throws Error if write or commit fails
   */
  static async saveToGit(
    category: KnowledgeCategory,
    entry: Omit<PersistedLearningEntry, 'version'>
  ): Promise<void> {
    // Ensure .learning/ directory exists
    if (!fs.existsSync(this.LEARNING_DIR)) {
      fs.mkdirSync(this.LEARNING_DIR, { recursive: true });
    }

    const filePath = path.join(this.LEARNING_DIR, `${category}s.jsonl`);

    // Add version field
    const fullEntry: PersistedLearningEntry = {
      version: '1.0.0',
      ...entry
    };

    // Atomic write: write to temp file, then rename
    const tempPath = `${filePath}.tmp`;
    const line = JSON.stringify(fullEntry) + '\n';

    try {
      // Read existing content if file exists
      let existingContent = '';
      if (fs.existsSync(filePath)) {
        existingContent = fs.readFileSync(filePath, 'utf-8');
      }

      // Write to temp file (existing content + new line)
      fs.writeFileSync(tempPath, existingContent + line, 'utf-8');

      // Atomic rename
      fs.renameSync(tempPath, filePath);

      // Commit to Git
      await this.commitToGit(filePath, category, entry.name);
    } catch (error) {
      // Cleanup temp file on error
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath);
      }
      throw new Error(`Failed to save learning entry: ${error}`);
    }
  }

  /**
   * Commit learning file to Git with descriptive message
   */
  private static async commitToGit(
    filePath: string,
    category: string,
    entryName: string
  ): Promise<void> {
    try {
      await execAsync(`git add ${filePath}`);
      await execAsync(
        `git commit -m "learn(${category}): add validated pattern - ${entryName}"`
      );
    } catch (error) {
      // Non-fatal: log but don't throw (file is saved even if commit fails)
      console.error(`Warning: Git commit failed for ${filePath}:`, error);
    }
  }

  /**
   * Bulk save operation for multiple entries (used during session shutdown)
   */
  static async saveMultipleToGit(
    entries: Array<{ category: KnowledgeCategory; entry: Omit<PersistedLearningEntry, 'version'> }>
  ): Promise<void> {
    for (const { category, entry } of entries) {
      await this.saveToGit(category, entry);
    }
  }
}

export const learningHelper = new LearningHelper();

/**
 * ValidationManager - Consensus validation workflow for learning patterns
 * Phase 5 Wave 3: Prevent single-agent bias by requiring team validation
 */
export class ValidationManager {
  private static proposals = new Map<string, LearningProposal>();
  private static readonly DEFAULT_THRESHOLD = 2;

  /**
   * Create a new learning proposal for team validation
   */
  static proposePattern(
    category: KnowledgeCategory,
    entity: LearningEntity,
    proposer: string,
    requiredValidators: number = this.DEFAULT_THRESHOLD
  ): LearningProposal {
    const proposal: LearningProposal = {
      id: `proposal-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      category,
      entity,
      state: 'proposed',
      proposedBy: proposer,
      proposedAt: new Date().toISOString(),
      validators: [],
      rejectors: [],
      rejectionReasons: [],
      requiredValidators
    };

    this.proposals.set(proposal.id, proposal);
    return proposal;
  }

  /**
   * Validate a proposal (teammate approves)
   */
  static validateProposal(
    proposalId: string,
    validator: string
  ): ValidationResult {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      return {
        approved: false,
        newState: 'proposed',
        message: `Proposal ${proposalId} not found`
      };
    }

    // Cannot validate own proposal
    if (validator === proposal.proposedBy) {
      return {
        approved: false,
        newState: proposal.state,
        message: 'Cannot validate your own proposal'
      };
    }

    // Already validated by this teammate
    if (proposal.validators.includes(validator)) {
      return {
        approved: false,
        newState: proposal.state,
        message: 'You already validated this proposal'
      };
    }

    // Cannot validate if already rejected
    if (proposal.state === 'rejected') {
      return {
        approved: false,
        newState: 'rejected',
        message: 'Proposal was rejected'
      };
    }

    // Add validator
    proposal.validators.push(validator);
    proposal.state = 'validating';

    // Check if threshold met
    if (proposal.validators.length >= proposal.requiredValidators) {
      proposal.state = 'validated';
      return {
        approved: true,
        newState: 'validated',
        message: `Validation threshold met (${proposal.validators.length}/${proposal.requiredValidators})`
      };
    }

    return {
      approved: true,
      newState: 'validating',
      message: `Validated (${proposal.validators.length}/${proposal.requiredValidators})`
    };
  }

  /**
   * Reject a proposal (teammate disagrees)
   */
  static rejectProposal(
    proposalId: string,
    rejector: string,
    reason: string
  ): ValidationResult {
    const proposal = this.proposals.get(proposalId);
    if (!proposal) {
      return {
        approved: false,
        newState: 'proposed',
        message: `Proposal ${proposalId} not found`
      };
    }

    if (proposal.state === 'persisted') {
      return {
        approved: false,
        newState: 'persisted',
        message: 'Cannot reject - already persisted to Git'
      };
    }

    proposal.rejectors.push(rejector);
    proposal.rejectionReasons.push(reason);
    proposal.state = 'rejected';

    return {
      approved: true,
      newState: 'rejected',
      message: `Proposal rejected: ${reason}`
    };
  }

  /**
   * Mark proposal as persisted to Git
   */
  static markPersisted(proposalId: string): void {
    const proposal = this.proposals.get(proposalId);
    if (proposal) {
      proposal.state = 'persisted';
    }
  }

  /**
   * Get proposal by ID
   */
  static getProposal(proposalId: string): LearningProposal | undefined {
    return this.proposals.get(proposalId);
  }

  /**
   * Get all proposals (for reporting/debugging)
   */
  static getAllProposals(): LearningProposal[] {
    return Array.from(this.proposals.values());
  }

  /**
   * Get proposals by state
   */
  static getProposalsByState(state: ValidationState): LearningProposal[] {
    return Array.from(this.proposals.values()).filter(p => p.state === state);
  }
}
