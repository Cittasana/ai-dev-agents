import { describe, it, expect, beforeEach } from 'vitest';
import { taskStore } from './tasks.js';
import { callMessageTool } from './messages.js';

describe('File Ownership Conflict Detection (Phase 12-01)', () => {
  beforeEach(() => {
    // Clear task store before each test
    const allTasks = taskStore.list();
    allTasks.forEach(task => taskStore.delete(task.id));
  });

  it('No conflicts when different files', () => {
    // Task 1 owns file A
    const task1 = taskStore.create('Implement auth', 'dev1', {
      fileOwnership: ['src/auth.ts']
    });
    taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'dev1' });

    // Task 2 owns file B - should not conflict
    const task2 = taskStore.create('Implement dashboard', 'dev2', {
      fileOwnership: ['src/dashboard.ts']
    });

    // No error should be thrown
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });
    }).not.toThrow();
  });

  it('Conflict detected when same file', () => {
    // Task 1 owns file A
    const task1 = taskStore.create('Implement auth', 'dev1', {
      fileOwnership: ['src/auth.ts', 'src/types.ts']
    });
    taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'dev1' });

    // Task 2 tries to own same file
    const task2 = taskStore.create('Update auth', 'dev2', {
      fileOwnership: ['src/auth.ts']
    });

    // Should throw conflict error
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });
    }).toThrow(/file ownership conflicts detected/);
  });

  it('Multiple conflicts detected', () => {
    // Task 1 owns files A, B
    const task1 = taskStore.create('Feature 1', 'dev1', {
      fileOwnership: ['src/auth.ts', 'src/user.ts']
    });
    taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'dev1' });

    // Task 2 owns files C, D
    const task2 = taskStore.create('Feature 2', 'dev2', {
      fileOwnership: ['src/dashboard.ts', 'src/types.ts']
    });
    taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });

    // Task 3 tries to own files that conflict with both Task 1 and Task 2
    const task3 = taskStore.create('Feature 3', 'dev3', {
      fileOwnership: ['src/auth.ts', 'src/types.ts']
    });

    // Should detect conflicts with both tasks
    const conflicts = taskStore.detectConflicts(task3.id);
    expect(conflicts.length).toBe(2);

    const conflictTaskIds = conflicts.map(c => c.taskId);
    expect(conflictTaskIds).toContain(task1.id);
    expect(conflictTaskIds).toContain(task2.id);

    // Check conflicting files are correct
    const task1Conflict = conflicts.find(c => c.taskId === task1.id);
    expect(task1Conflict?.conflictingFiles).toEqual(['src/auth.ts']);

    const task2Conflict = conflicts.find(c => c.taskId === task2.id);
    expect(task2Conflict?.conflictingFiles).toEqual(['src/types.ts']);
  });

  it('Conflict cleared when task completed', () => {
    // Task 1 owns file A
    const task1 = taskStore.create('Implement auth', 'dev1', {
      fileOwnership: ['src/auth.ts']
    });
    taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'dev1' });

    // Task 2 cannot claim same file
    const task2 = taskStore.create('Update auth', 'dev2', {
      fileOwnership: ['src/auth.ts']
    });
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });
    }).toThrow();

    // Complete Task 1
    taskStore.update(task1.id, { status: 'completed' });

    // Now Task 2 can claim the file
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });
    }).not.toThrow();
  });

  it('MCP tool returns correct conflict data', async () => {
    // Task 1 owns file A
    const task1 = taskStore.create('Implement auth', 'dev1', {
      fileOwnership: ['src/auth.ts', 'src/types.ts']
    });
    taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'dev1' });

    // Task 2 will conflict
    const task2 = taskStore.create('Update auth', 'dev2', {
      fileOwnership: ['src/auth.ts', 'src/user.ts']
    });

    // Call MCP tool
    const result = await callMessageTool('check_file_conflicts', {
      taskId: task2.id
    });

    expect(result).toBeDefined();
    const conflicts = JSON.parse(result!.content[0].text);

    expect(conflicts.length).toBe(1);
    expect(conflicts[0].taskId).toBe(task1.id);
    expect(conflicts[0].taskTitle).toBe('Implement auth');
    expect(conflicts[0].conflictingFiles).toEqual(['src/auth.ts']);
  });

  it('No conflicts for tasks without file ownership', () => {
    // Task 1 with file ownership
    const task1 = taskStore.create('Implement auth', 'dev1', {
      fileOwnership: ['src/auth.ts']
    });
    taskStore.update(task1.id, { status: 'in_progress', assignedTo: 'dev1' });

    // Task 2 without file ownership - should not conflict
    const task2 = taskStore.create('Review code', 'dev2');

    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });
    }).not.toThrow();

    const conflicts = taskStore.detectConflicts(task2.id);
    expect(conflicts.length).toBe(0);
  });

  it('Conflict only affects in_progress tasks', () => {
    // Task 1 is pending (not in_progress)
    const task1 = taskStore.create('Implement auth', 'dev1', {
      fileOwnership: ['src/auth.ts']
    });
    // Don't set to in_progress

    // Task 2 tries to claim same file
    const task2 = taskStore.create('Update auth', 'dev2', {
      fileOwnership: ['src/auth.ts']
    });

    // Should not conflict because task1 is not in_progress
    expect(() => {
      taskStore.update(task2.id, { status: 'in_progress', assignedTo: 'dev2' });
    }).not.toThrow();
  });
});
