import { KnowledgeCategory, LearningEntity, LearningRelation } from './types.js';

/**
 * LearningHelper provides convenient access to MCP Memory
 * for storing and retrieving team knowledge.
 *
 * NOTE: Actual MCP Memory calls happen via MCP client in teammates.
 * These helpers structure the data - teammates call MCP Memory tools directly.
 */
export class LearningHelper {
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
}

export const learningHelper = new LearningHelper();
