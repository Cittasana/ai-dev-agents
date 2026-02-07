/**
 * Task list storage for team coordination
 *
 * Provides in-memory task storage with CRUD operations and filtering.
 * Tasks are exposed via MCP resources for agent coordination.
 */

import { Task, TaskMetadata } from './types.js';
import { ListResourcesRequestSchema, ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js';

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

  update(id: string, updates: Partial<Task>): Task | undefined {
    const task = this.tasks.get(id);
    if (!task) return undefined;

    const updated = { ...task, ...updates, updatedAt: new Date().toISOString() };
    this.tasks.set(id, updated);
    return updated;
  }

  delete(id: string): boolean {
    return this.tasks.delete(id);
  }
}

export const taskStore = new TaskStore();

export function registerTaskResources(server: any) {
  // List all tasks (with optional filtering via query params)
  server.setRequestHandler(ListResourcesRequestSchema, async () => {
    const tasks = taskStore.list();
    return {
      resources: tasks.map(task => ({
        uri: `tasks:///${task.id}`,
        name: `Task: ${task.title}`,
        mimeType: 'application/json',
        description: `Status: ${task.status}, Assigned: ${task.assignedTo || 'unassigned'}`
      }))
    };
  });

  // Read specific task
  server.setRequestHandler(ReadResourceRequestSchema, async (request: any) => {
    const taskId = request.params.uri.replace('tasks:///', '');
    const task = taskStore.get(taskId);

    if (!task) {
      throw new Error(`Task not found: ${taskId}`);
    }

    return {
      contents: [{
        uri: request.params.uri,
        mimeType: 'application/json',
        text: JSON.stringify(task, null, 2)
      }]
    };
  });
}
