import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { callRequirementsTool } from './requirements.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('Requirements MCP Tools', () => {
  let tempDir: string;
  let backlogPath: string;
  let originalCwd: string;

  beforeAll(async () => {
    // Save original cwd
    originalCwd = process.cwd();

    // Create temp BACKLOG.md for testing
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-req-'));
    backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `# Product Backlog

## High Priority

- [HIGH] User authentication with email/password #auth #security
  - Reach: 100
  - Impact: 3
  - Confidence: 1.0
  - Effort: 5

## Medium Priority

- [MEDIUM] Export data to CSV #export
  - Reach: 20
  - Impact: 1
  - Confidence: 0.9
  - Effort: 2
    `);

    // Change to temp dir so BacklogParser finds BACKLOG.md
    process.chdir(tempDir);
  });

  afterAll(async () => {
    // Restore original cwd
    process.chdir(originalCwd);

    // Clean up temp directory
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('list_requirements returns prioritized requirements', async () => {
    const result = await callRequirementsTool('list_requirements', {
      source: 'backlog',
      prioritize: true
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.total).toBe(2);
    expect(data.requirements[0].riceScore).toBeGreaterThan(0);
    expect(data.requirements[0].moscow).toBeDefined();
  });

  it('get_requirement returns requirement details', async () => {
    const result = await callRequirementsTool('get_requirement', {
      id: 'backlog-1'
    });

    const requirement = JSON.parse(result.content[0].text);
    expect(requirement.id).toBe('backlog-1');
    expect(requirement.title).toContain('User authentication');
  });

  it('evaluate_stakeholder_impact scores requirement', async () => {
    const result = await callRequirementsTool('evaluate_stakeholder_impact', {
      requirementId: 'backlog-1',
      personas: ['end-user', 'admin']
    });

    expect(result.content[0].text).toContain('Stakeholder evaluation');
    expect(result.content[0].text).toContain('RICE Impact');
  });

  it('submit_pm_decision checks confidence thresholds', async () => {
    const result = await callRequirementsTool('submit_pm_decision', {
      decision: 'Prioritize auth feature as Must Have',
      type: 'operational',
      confidence: 0.9,
      rationale: 'Clear requirements, high RICE score, aligns with user needs'
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.requiresApproval).toBe(false);  // confidence > 0.8
    expect(data.action).toContain('autonomously');
  });

  it('submit_pm_decision requires approval for low confidence', async () => {
    const result = await callRequirementsTool('submit_pm_decision', {
      decision: 'Defer feature X to next milestone',
      type: 'operational',
      confidence: 0.7,
      rationale: 'Unclear scope, needs user input'
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.requiresApproval).toBe(true);  // confidence <= 0.8
    expect(data.action).toContain('submit_plan_approval');
  });

  it('submit_pm_decision requires approval for scope decisions', async () => {
    const result = await callRequirementsTool('submit_pm_decision', {
      decision: 'Reduce feature scope to MVP',
      type: 'scope',
      confidence: 0.95,
      rationale: 'Focus on core user flow first'
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.requiresApproval).toBe(true);  // type === 'scope'
  });

  it('request_requirement_clarification formats CIRCLES questions', async () => {
    const result = await callRequirementsTool('request_requirement_clarification', {
      requirementId: 'backlog-2',
      questions: [
        { question: 'What file formats should export support?', category: 'what', priority: 'critical' },
        { question: 'Who needs this export feature?', category: 'who', priority: 'important', targetRole: 'architect' }
      ]
    });

    expect(result.content[0].text).toContain('[WHAT]');
    expect(result.content[0].text).toContain('[WHO]');
    expect(result.content[0].text).toContain('ask architect');
  });

  it('list_requirements applies stakeholder scoring', async () => {
    const result = await callRequirementsTool('list_requirements', {
      source: 'backlog',
      prioritize: true,
      includeStakeholderScores: true
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.total).toBe(2);
    expect(data.requirements[0].riceScore).toBeGreaterThan(0);

    // Check that RICE scoring was applied
    const authReq = data.requirements.find((r: any) => r.title.includes('authentication'));
    expect(authReq).toBeDefined();
    expect(authReq.riceScore).toBeGreaterThan(0);
  });

  it('list_requirements can skip prioritization', async () => {
    const result = await callRequirementsTool('list_requirements', {
      source: 'backlog',
      prioritize: false,
      includeStakeholderScores: false
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.total).toBe(2);
    // Without prioritization, moscow category should not be assigned
    // But riceScore might still exist from enrichment
  });

  it('get_requirement returns error for non-existent requirement', async () => {
    const result = await callRequirementsTool('get_requirement', {
      id: 'backlog-999'
    });

    expect(result.isError).toBe(true);
    expect(result.content[0].text).toContain('not found');
  });
});
