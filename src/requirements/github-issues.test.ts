import { describe, it, expect, vi } from 'vitest';
import { GitHubIssuesSource } from './github-issues.js';
import { execSync } from 'child_process';

vi.mock('child_process');

describe('GitHubIssuesSource', () => {
  it('fetches issues via gh CLI', async () => {
    // Mock gh CLI output
    const mockOutput = JSON.stringify([
      {
        number: 123,
        title: 'Add user authentication',
        body: 'Implement JWT auth',
        labels: [{ name: 'priority: high' }, { name: 'auth' }],
        state: 'open',
        createdAt: '2026-02-08T10:00:00Z'
      }
    ]);

    vi.mocked(execSync).mockReturnValue(mockOutput);

    const source = new GitHubIssuesSource();
    const requirements = await source.listRequirements();

    expect(requirements).toHaveLength(1);
    expect(requirements[0].id).toBe('gh-123');
    expect(requirements[0].priority).toBe('high');
    expect(requirements[0].labels).toContain('auth');
  });

  it('infers priority from labels correctly', async () => {
    // Mock multiple issues with different priority labels
    const mockOutput = JSON.stringify([
      {
        number: 1,
        title: 'Critical bug',
        body: 'Fix ASAP',
        labels: [{ name: 'critical' }],
        state: 'open',
        createdAt: '2026-02-08T10:00:00Z'
      },
      {
        number: 2,
        title: 'Important feature',
        body: 'Should add',
        labels: [{ name: 'important' }],
        state: 'open',
        createdAt: '2026-02-08T10:00:00Z'
      },
      {
        number: 3,
        title: 'Minor enhancement',
        body: 'Nice to have',
        labels: [{ name: 'enhancement' }],
        state: 'open',
        createdAt: '2026-02-08T10:00:00Z'
      }
    ]);

    vi.mocked(execSync).mockReturnValue(mockOutput);

    const source = new GitHubIssuesSource();
    const requirements = await source.listRequirements();

    expect(requirements).toHaveLength(3);
    expect(requirements[0].priority).toBe('high');   // critical
    expect(requirements[1].priority).toBe('medium'); // important
    expect(requirements[2].priority).toBe('low');    // enhancement
  });

  it('handles gh CLI errors gracefully', async () => {
    vi.mocked(execSync).mockImplementation(() => {
      throw new Error('gh CLI not authenticated');
    });

    const source = new GitHubIssuesSource();
    const requirements = await source.listRequirements();

    expect(requirements).toEqual([]);
  });

  it('filters by labels', async () => {
    const mockOutput = JSON.stringify([
      {
        number: 1,
        title: 'Bug fix',
        body: 'Fix bug',
        labels: [{ name: 'bug' }],
        state: 'open',
        createdAt: '2026-02-08T10:00:00Z'
      }
    ]);

    vi.mocked(execSync).mockReturnValue(mockOutput);

    const source = new GitHubIssuesSource();
    await source.listRequirements({ labels: ['bug'] });

    // Verify gh CLI was called with label filter
    expect(vi.mocked(execSync)).toHaveBeenCalledWith(
      expect.stringContaining('--label "bug"'),
      expect.any(Object)
    );
  });

  it('filters by state', async () => {
    const mockOutput = JSON.stringify([]);

    vi.mocked(execSync).mockReturnValue(mockOutput);

    const source = new GitHubIssuesSource();
    await source.listRequirements({ state: 'closed' });

    // Verify gh CLI was called with state filter
    expect(vi.mocked(execSync)).toHaveBeenCalledWith(
      expect.stringContaining('--state closed'),
      expect.any(Object)
    );
  });

  it('gets individual requirement by ID', async () => {
    const mockOutput = JSON.stringify([
      {
        number: 123,
        title: 'Add feature',
        body: 'Feature description',
        labels: [],
        state: 'open',
        createdAt: '2026-02-08T10:00:00Z'
      }
    ]);

    vi.mocked(execSync).mockReturnValue(mockOutput);

    const source = new GitHubIssuesSource();
    const requirement = await source.getRequirement('gh-123');

    expect(requirement).not.toBeNull();
    expect(requirement?.id).toBe('gh-123');
    expect(requirement?.title).toBe('Add feature');
  });

  it('includes GitHub metadata', async () => {
    const mockOutput = JSON.stringify([
      {
        number: 456,
        title: 'Feature request',
        body: 'Add this feature',
        labels: [],
        state: 'open',
        createdAt: '2026-02-08T12:00:00Z'
      }
    ]);

    // Mock git remote for URL construction
    vi.mocked(execSync)
      .mockReturnValueOnce(mockOutput)
      .mockReturnValueOnce('https://github.com/owner/repo.git')
      .mockReturnValueOnce('https://github.com/owner/repo.git');

    const source = new GitHubIssuesSource();
    const requirements = await source.listRequirements();

    expect(requirements[0].metadata).toMatchObject({
      number: 456,
      state: 'open',
      createdAt: '2026-02-08T12:00:00Z'
    });
  });
});
