/**
 * Task list storage for team coordination
 *
 * Provides in-memory task storage with CRUD operations and filtering.
 * Tasks are exposed via MCP resources for agent coordination.
 */

import { Task, TaskMetadata, FileConflict } from './types.js';

class TaskStore {
  private tasks: Map<string, Task> = new Map();
  private taskCounter = 0;

  create(title: string, createdBy: string, metadata?: TaskMetadata): Task {
    const id = `task-${++this.taskCounter}`;
    const task: Task = {
      id,
      title,
      status: 'pending',
      createdBy,
      createdAt: new Date().toISOString(),
      metadata
    };
    this.tasks.set(id, task);
    return task;
  }

  get(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  list(filter?: { status?: string; assignedTo?: string }): Task[] {
    let tasks = Array.from(this.tasks.values());
    if (filter?.status) {
      tasks = tasks.filter(t => t.status === filter.status);
    }
    if (filter?.assignedTo) {
      tasks = tasks.filter(t => t.assignedTo === filter.assignedTo);
    }
    return tasks;
  }

  detectConflicts(taskId: string): FileConflict[] {
    const task = this.get(taskId);
    if (!task?.metadata?.fileOwnership) return [];

    const conflicts: FileConflict[] = [];
    const myFiles = task.metadata.fileOwnership;

    // Check all other in-progress tasks
    const activeTasks = this.list({ status: 'in_progress' });
    for (const other of activeTasks) {
      if (other.id === taskId) continue;
      const otherFiles = other.metadata?.fileOwnership || [];
      const overlap = myFiles.filter(f => otherFiles.includes(f));
      if (overlap.length > 0) {
        conflicts.push({
          taskId: other.id,
          taskTitle: other.title,
          conflictingFiles: overlap
        });
      }
    }
    return conflicts;
  }

  update(id: string, updates: Partial<Task>): Task | undefined {
    const task = this.tasks.get(id);
    if (!task) return undefined;

    // If status changing to 'in_progress', check for file conflicts
    if (updates.status === 'in_progress' && task.status !== 'in_progress') {
      const conflicts = this.detectConflicts(id);
      if (conflicts.length > 0) {
        const conflictDetails = conflicts.map(c =>
          `Task "${c.taskTitle}" (${c.taskId}) is already editing: ${c.conflictingFiles.join(', ')}`
        ).join('\n');
        throw new Error(`Cannot claim task - file ownership conflicts detected:\n${conflictDetails}`);
      }
    }

    const updated = { ...task, ...updates, updatedAt: new Date().toISOString() };
    this.tasks.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.tasks.delete(id);
  }
}

export const taskStore = new TaskStore();

export function getTaskResources() {
  const tasks = taskStore.list();
  return tasks.map(task => ({
    uri: `tasks:///${task.id}`,
    name: `Task: ${task.title}`,
    mimeType: 'application/json',
    description: `Status: ${task.status}, Assigned: ${task.assignedTo || 'unassigned'}`
  }));
}

export function readTaskResource(uri: string) {
  const taskId = uri.replace('tasks:///', '');
  const task = taskStore.get(taskId);

  if (!task) {
    throw new Error(`Task not found: ${taskId}`);
  }

  return {
    uri,
    mimeType: 'application/json',
    text: JSON.stringify(task, null, 2)
  };
}
