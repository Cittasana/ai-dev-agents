import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { roleRegistry } from './roles.js';
import { callRequirementsTool } from './tools/requirements.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

describe('PM Requirements Workflow (Phase 11)', () => {
  let tempDir: string;
  let originalCwd: string;

  beforeAll(async () => {
    // Save original cwd
    originalCwd = process.cwd();

    // Create temp BACKLOG.md
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'test-pm-'));
    const backlogPath = path.join(tempDir, 'BACKLOG.md');

    await fs.writeFile(backlogPath, `# Product Backlog

## High Priority

- [HIGH] User authentication #auth
  - Reach: 100
  - Impact: 3
  - Confidence: 1.0
  - Effort: 5

- Add dashboard #analytics
  - Reach: 50
  - Impact: 2
  - Confidence: 0.8
  - Effort: 8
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

  it('PM spawn prompt includes Phase 11 requirements guidance', () => {
    const prompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // Verify requirements management section
    expect(prompt).toContain('Requirements Management (Phase 11)');
    expect(prompt).toContain('list_requirements');
    expect(prompt).toContain('RICE scoring');
    expect(prompt).toContain('CIRCLES method');
    expect(prompt).toContain('Decision framework');
    expect(prompt).toContain('Stakeholder simulation');
  });

  it('PM spawn prompt includes decision framework thresholds', () => {
    const prompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // Check confidence thresholds
    expect(prompt).toContain('confidence >80%');
    expect(prompt).toContain('confidence >70%');
    expect(prompt).toContain('confidence <70%');

    // Check decision types
    expect(prompt).toContain('Operational decisions');
    expect(prompt).toContain('Prioritization decisions');
    expect(prompt).toContain('Scope decisions');
    expect(prompt).toContain('Strategic decisions');
  });

  it('PM spawn prompt includes CIRCLES clarification steps', () => {
    const prompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // Check all CIRCLES steps
    expect(prompt).toContain('Comprehend: WHAT is it?');
    expect(prompt).toContain('Identify: WHO is it for?');
    expect(prompt).toContain('Report: WHY do they need it?');
    expect(prompt).toContain('Cut: WHEN do they need it?');
    expect(prompt).toContain('List: WHERE will it be used?');
    expect(prompt).toContain('Evaluate: HOW does it work?');
    expect(prompt).toContain('Summarize');
  });

  it('PM spawn prompt includes stakeholder personas', () => {
    const prompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // Check stakeholder personas
    expect(prompt).toContain('End User');
    expect(prompt).toContain('Admin');
    expect(prompt).toContain('Business Stakeholder');

    // Check stakeholder priorities
    expect(prompt).toContain('Usability, speed, reliability');
    expect(prompt).toContain('Automation, visibility, control');
    expect(prompt).toContain('Analytics, ROI, time to market');
  });

  it('PM spawn prompt includes MCP tools list', () => {
    const prompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // Check all PM MCP tools
    expect(prompt).toContain('list_requirements');
    expect(prompt).toContain('get_requirement');
    expect(prompt).toContain('request_requirement_clarification');
    expect(prompt).toContain('submit_pm_decision');
    expect(prompt).toContain('evaluate_stakeholder_impact');
  });

  it('PM spawn prompt includes workflow steps', () => {
    const prompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // Check workflow steps
    expect(prompt).toContain('Check inbox for messages');
    expect(prompt).toContain('List requirements');
    expect(prompt).toContain('Evaluate top requirements');
    expect(prompt).toContain('For vague requirements: generate CIRCLES questions');
    expect(prompt).toContain('For clear requirements with high confidence: create tasks');
    expect(prompt).toContain('For scope/strategic decisions: use plan approval workflow');
  });

  it('PM can list and prioritize requirements', async () => {
    const result = await callRequirementsTool('list_requirements', {
      source: 'backlog',
      prioritize: true,
      includeStakeholderScores: true
    });

    const data = JSON.parse(result.content[0].text);
    expect(data.total).toBe(2);

    // First requirement should have highest RICE score
    expect(data.requirements[0].id).toBe('backlog-1');
    expect(data.requirements[0].riceScore).toBeGreaterThan(data.requirements[1].riceScore);
    expect(data.requirements[0].moscow).toBe('must');
  });

  it('PM can evaluate stakeholder impact', async () => {
    const result = await callRequirementsTool('evaluate_stakeholder_impact', {
      requirementId: 'backlog-1',
      personas: ['end-user', 'admin', 'business-stakeholder']
    });

    expect(result.content[0].text).toContain('Stakeholder evaluation');
    expect(result.content[0].text).toContain('Sarah - End User');
    expect(result.content[0].text).toContain('Aggregated RICE Impact');
  });

  it('PM can request clarification with CIRCLES questions', async () => {
    const result = await callRequirementsTool('request_requirement_clarification', {
      requirementId: 'backlog-2',
      questions: [
        { question: 'What metrics should the dashboard show?', category: 'what', priority: 'critical' },
        { question: 'Who uses the dashboard?', category: 'who', priority: 'important', targetRole: 'architect' }
      ]
    });

    expect(result.content[0].text).toContain('[WHAT]');
    expect(result.content[0].text).toContain('[WHO]');
    expect(result.content[0].text).toContain('ask architect');
  });

  it('PM decision framework checks confidence thresholds', async () => {
    // High confidence operational decision
    const operational = await callRequirementsTool('submit_pm_decision', {
      decision: 'Categorize as Must Have',
      type: 'operational',
      confidence: 0.9,
      rationale: 'Clear RICE score, stakeholder alignment'
    });
    const opData = JSON.parse(operational.content[0].text);
    expect(opData.requiresApproval).toBe(false);

    // Low confidence scope decision
    const scope = await callRequirementsTool('submit_pm_decision', {
      decision: 'Defer to next milestone',
      type: 'scope',
      confidence: 0.5,
      rationale: 'Unclear scope'
    });
    const scopeData = JSON.parse(scope.content[0].text);
    expect(scopeData.requiresApproval).toBe(true);
    expect(scopeData.action).toContain('submit_plan_approval');
  });

  it('PM spawn prompt differs from other roles', () => {
    const pmPrompt = roleRegistry.buildSpawnPrompt('pm', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    const devPrompt = roleRegistry.buildSpawnPrompt('developer', {
      teamName: 'test-team',
      teamDescription: 'Test AI team'
    });

    // PM has Phase 11 enhancements
    expect(pmPrompt).toContain('Requirements Management (Phase 11)');
    expect(devPrompt).not.toContain('Requirements Management (Phase 11)');

    // PM has specific closing instruction
    expect(pmPrompt).toContain('Begin by checking your inbox and listing requirements');
    expect(devPrompt).toContain('Begin by checking the task list');
  });

  it('Non-PM roles maintain standard coordination prompts', () => {
    const roles: Array<'architect' | 'developer' | 'qa' | 'security'> = ['architect', 'developer', 'qa', 'security'];

    roles.forEach(role => {
      const prompt = roleRegistry.buildSpawnPrompt(role, {
        teamName: 'test-team',
        teamDescription: 'Test AI team'
      });

      // Should have standard team coordination
      expect(prompt).toContain('Team Coordination');
      expect(prompt).toContain('send_structured_message');

      // Should NOT have PM-specific content
      expect(prompt).not.toContain('Requirements Management (Phase 11)');
      expect(prompt).not.toContain('CIRCLES method');
      expect(prompt).not.toContain('evaluate_stakeholder_impact');
    });
  });
});
