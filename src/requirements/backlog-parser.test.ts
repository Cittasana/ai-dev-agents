import { describe, it, expect } from 'vitest';
import { BacklogParser } from './backlog-parser.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('BacklogParser', () => {
  it('parses high priority items with [HIGH] marker', async () => {
    // Create temp BACKLOG.md
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-'));
    const backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `
# Product Backlog

## High Priority

- [HIGH] User authentication with email/password #auth #security
- [HIGH] Dashboard with real-time metrics #dashboard
    `);

    const parser = new BacklogParser(backlogPath);
    const requirements = await parser.listRequirements();

    expect(requirements).toHaveLength(2);
    expect(requirements[0].priority).toBe('high');
    expect(requirements[0].title).toContain('User authentication');
    expect(requirements[0].labels).toEqual(['auth', 'security']);
    expect(requirements[0].moscow).toBe('must');

    // Cleanup
    await fs.rm(tempDir, { recursive: true });
  });

  it('filters requirements by labels', async () => {
    // Create temp BACKLOG.md
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-'));
    const backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `
# Product Backlog

## Features

- Feature A #auth #security
- Feature B #dashboard #analytics
- Feature C #auth #api
    `);

    const parser = new BacklogParser(backlogPath);
    const requirements = await parser.listRequirements({ labels: ['auth'] });

    expect(requirements).toHaveLength(2);
    expect(requirements[0].labels).toContain('auth');
    expect(requirements[1].labels).toContain('auth');

    // Cleanup
    await fs.rm(tempDir, { recursive: true });
  });

  it('infers MoSCoW from priority markers', async () => {
    // Create temp BACKLOG.md
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-'));
    const backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `
# Product Backlog

## Mixed Priorities

- [MUST] Critical feature
- [SHOULD] Important feature
- [COULD] Nice-to-have feature
- Regular feature without marker
    `);

    const parser = new BacklogParser(backlogPath);
    const requirements = await parser.listRequirements();

    expect(requirements).toHaveLength(4);
    expect(requirements[0].moscow).toBe('must');
    expect(requirements[1].moscow).toBe('should');
    expect(requirements[2].moscow).toBe('could');
    expect(requirements[3].moscow).toBe('should'); // default

    // Cleanup
    await fs.rm(tempDir, { recursive: true });
  });

  it('handles empty backlog gracefully', async () => {
    // Create temp BACKLOG.md
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-'));
    const backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `
# Product Backlog

## No Items Yet
    `);

    const parser = new BacklogParser(backlogPath);
    const requirements = await parser.listRequirements();

    expect(requirements).toHaveLength(0);

    // Cleanup
    await fs.rm(tempDir, { recursive: true });
  });

  it('gets individual requirement by ID', async () => {
    // Create temp BACKLOG.md
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-'));
    const backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `
# Product Backlog

## Features

- Feature A #auth
- Feature B #dashboard
    `);

    const parser = new BacklogParser(backlogPath);
    const requirement = await parser.getRequirement('backlog-1');

    expect(requirement).not.toBeNull();
    expect(requirement?.id).toBe('backlog-1');
    expect(requirement?.title).toContain('Feature A');

    // Cleanup
    await fs.rm(tempDir, { recursive: true });
  });
});
