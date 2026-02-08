import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkFrontmatter from 'remark-frontmatter';
import { visit } from 'unist-util-visit';
import { toString } from 'mdast-util-to-string';
import type { Requirement, RequirementsSource, RequirementFilters } from './sources.js';
import * as fs from 'fs/promises';
import * as path from 'path';

/**
 * BACKLOG.md parser using remark AST
 */
export class BacklogParser implements RequirementsSource {
  name = 'backlog';
  private backlogPath: string;

  constructor(backlogPath: string = './BACKLOG.md') {
    this.backlogPath = backlogPath;
  }

  async listRequirements(filters?: RequirementFilters): Promise<Requirement[]> {
    // Read BACKLOG.md
    const content = await fs.readFile(this.backlogPath, 'utf-8');

    // Parse with remark
    const tree = unified()
      .use(remarkParse)
      .use(remarkFrontmatter, ['yaml'])
      .parse(content);

    const requirements: Requirement[] = [];
    let currentSection: string | null = null;

    // Traverse AST
    visit(tree, (node: any) => {
      // Detect sections like "## High Priority" or "## Backlog"
      if (node.type === 'heading' && node.depth === 2) {
        currentSection = toString(node);
      }

      // Parse list items as requirements
      if (node.type === 'listItem' && currentSection) {
        const text = toString(node);

        // Extract priority from markers like [HIGH], [P1], [MUST]
        const priorityMatch = text.match(/\[(?:HIGH|P1|MUST)\]/i);
        const priority = priorityMatch ? 'high' :
                        text.match(/\[(?:MEDIUM|P2|SHOULD)\]/i) ? 'medium' : 'low';

        // Extract labels from hashtags
        const labels = this.extractLabels(text);

        // Clean title (remove priority markers and labels)
        const title = text
          .replace(/\[(?:HIGH|P1|MUST|MEDIUM|P2|SHOULD|LOW|P3|COULD)\]/gi, '')
          .replace(/#\w+/g, '')
          .trim();

        requirements.push({
          id: `backlog-${requirements.length + 1}`,
          source: 'backlog',
          title,
          description: text,
          labels,
          priority,
          moscow: this.inferMoSCoW(priority, text),
          metadata: { section: currentSection }
        });
      }
    });

    // Apply filters
    return this.applyFilters(requirements, filters);
  }

  async getRequirement(id: string): Promise<Requirement | null> {
    const all = await this.listRequirements();
    return all.find(r => r.id === id) || null;
  }

  private extractLabels(text: string): string[] {
    const match = text.match(/#(\w+)/g);
    return match ? match.map(tag => tag.slice(1)) : [];
  }

  private inferMoSCoW(priority: string, text: string): 'must' | 'should' | 'could' | 'wont' {
    if (text.match(/\[(?:HIGH|P1|MUST)\]/i) || priority === 'high') return 'must';
    if (text.match(/\[(?:MEDIUM|P2|SHOULD)\]/i)) return 'should';
    if (text.match(/\[(?:LOW|P3|COULD)\]/i)) return 'could';
    return 'should'; // default
  }

  private applyFilters(requirements: Requirement[], filters?: RequirementFilters): Requirement[] {
    if (!filters) return requirements;

    let filtered = requirements;

    if (filters.labels?.length) {
      filtered = filtered.filter(r =>
        filters.labels!.some(label => r.labels.includes(label))
      );
    }

    if (filters.priority) {
      filtered = filtered.filter(r => r.priority === filters.priority);
    }

    return filtered;
  }
}
