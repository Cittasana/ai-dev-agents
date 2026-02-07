import { KnowledgeCategory, LearningEntity, LearningRelation, PersistedLearningEntry, LoadOptions } from './types.js';
import fs from 'fs';
import path from 'path';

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
}

export const learningHelper = new LearningHelper();
