import { execSync } from 'child_process';
import type { Requirement, RequirementsSource, RequirementFilters } from './sources.js';

/**
 * GitHub Issues fetcher using gh CLI
 */
export class GitHubIssuesSource implements RequirementsSource {
  name = 'github';

  async listRequirements(filters?: RequirementFilters): Promise<Requirement[]> {
    // Construct gh CLI command
    let cmd = 'gh issue list --json number,title,body,labels,state,createdAt';

    if (filters?.labels?.length) {
      filters.labels.forEach(label => {
        cmd += ` --label "${label}"`;
      });
    }

    if (filters?.state) {
      cmd += ` --state ${filters.state}`;
    } else {
      cmd += ' --state open';  // Default to open issues
    }

    try {
      // Execute gh CLI and parse JSON
      const output = execSync(cmd, { encoding: 'utf-8' });
      const issues = JSON.parse(output);

      return issues.map((issue: any) => ({
        id: `gh-${issue.number}`,
        source: 'github' as const,
        title: issue.title,
        description: issue.body || '',
        labels: issue.labels.map((l: any) => l.name),
        priority: this.inferPriorityFromLabels(issue.labels),
        metadata: {
          number: issue.number,
          state: issue.state,
          createdAt: issue.createdAt,
          url: `https://github.com/${this.getRepoOwner()}/${this.getRepoName()}/issues/${issue.number}`
        }
      }));
    } catch (error) {
      console.error('Failed to fetch GitHub Issues:', error);
      return [];
    }
  }

  async getRequirement(id: string): Promise<Requirement | null> {
    const all = await this.listRequirements();
    return all.find(r => r.id === id) || null;
  }

  private inferPriorityFromLabels(labels: any[]): 'high' | 'medium' | 'low' {
    const names = labels.map(l => l.name.toLowerCase());
    if (names.some(n => n.includes('critical') || n.includes('urgent') || n.includes('p1') || n.includes('priority: high'))) {
      return 'high';
    }
    if (names.some(n => n.includes('important') || n.includes('p2') || n.includes('priority: medium'))) {
      return 'medium';
    }
    return 'low';
  }

  private getRepoOwner(): string {
    try {
      const remote = execSync('git remote get-url origin', { encoding: 'utf-8' }).trim();
      const match = remote.match(/github\.com[:/](.+?)\/(.+?)(\.git)?$/);
      return match ? match[1] : 'unknown';
    } catch {
      return 'unknown';
    }
  }

  private getRepoName(): string {
    try {
      const remote = execSync('git remote get-url origin', { encoding: 'utf-8' }).trim();
      const match = remote.match(/github\.com[:/](.+?)\/(.+?)(\.git)?$/);
      return match ? match[2].replace('.git', '') : 'unknown';
    } catch {
      return 'unknown';
    }
  }
}
