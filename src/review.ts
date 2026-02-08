/**
 * Peer review module for AI Dev Agents MCP Server
 *
 * Provides ReviewRegistry singleton for tracking code review requests/responses
 * and integrating with Phase 7 quality gate hooks.
 */

import { ReviewRequest, ReviewRequestStatus, ReviewStatus } from './types.js';
import crypto from 'crypto';

/**
 * ReviewRegistry singleton for managing peer code review workflow
 */
class ReviewRegistry {
  private static instance: ReviewRegistry;
  private reviews: Map<string, ReviewRequest>; // key = requestId

  private constructor() {
    this.reviews = new Map();
  }

  public static getInstance(): ReviewRegistry {
    if (!ReviewRegistry.instance) {
      ReviewRegistry.instance = new ReviewRegistry();
    }
    return ReviewRegistry.instance;
  }

  /**
   * Create a new review request
   */
  public createReviewRequest(
    taskId: string,
    requesterId: string,
    reviewerId: string,
    branchName: string
  ): ReviewRequest {
    const requestId = crypto.randomUUID();
    const reviewRequest: ReviewRequest = {
      requestId,
      taskId,
      requesterId,
      reviewerId,
      branchName,
      status: 'pending',
      requestedAt: new Date().toISOString(),
      approved: false
    };

    this.reviews.set(requestId, reviewRequest);

    console.error(JSON.stringify({
      action: 'review_request_created',
      requestId,
      taskId,
      requesterId,
      reviewerId,
      branchName
    }));

    return reviewRequest;
  }

  /**
   * Get a review request by ID
   */
  public getReviewRequest(requestId: string): ReviewRequest | undefined {
    return this.reviews.get(requestId);
  }

  /**
   * List review requests with optional filters
   */
  public listReviewRequests(
    reviewerId?: string,
    status?: ReviewRequestStatus
  ): ReviewRequest[] {
    let results = Array.from(this.reviews.values());

    if (reviewerId) {
      results = results.filter(r => r.reviewerId === reviewerId);
    }

    if (status) {
      results = results.filter(r => r.status === status);
    }

    return results;
  }

  /**
   * Submit a review decision
   */
  public submitReview(
    requestId: string,
    approved: boolean,
    comments?: string[]
  ): ReviewRequest {
    const review = this.reviews.get(requestId);
    if (!review) {
      throw new Error(`Review request not found: ${requestId}`);
    }

    review.status = approved ? 'approved' : 'rejected';
    review.approved = approved;
    review.reviewedAt = new Date().toISOString();
    review.comments = comments;

    this.reviews.set(requestId, review);

    console.error(JSON.stringify({
      action: 'review_submitted',
      requestId,
      approved,
      reviewerId: review.reviewerId,
      taskId: review.taskId
    }));

    return review;
  }

  /**
   * Get aggregated review status for a task
   * Used by Phase 7 quality gate hooks
   */
  public getTaskReviewStatus(taskId: string): ReviewStatus {
    const taskReviews = Array.from(this.reviews.values()).filter(
      r => r.taskId === taskId
    );

    // No reviews = not reviewed
    if (taskReviews.length === 0) {
      return {
        reviewers: [],
        approved: false,
        comments: []
      };
    }

    // Aggregate all approved reviews
    const approvedReviews = taskReviews.filter(r => r.status === 'approved');
    const reviewers = approvedReviews.map(r => r.reviewerId);
    const allComments = taskReviews
      .filter(r => r.comments)
      .flatMap(r => r.comments!);

    // Task is approved if at least one review is approved
    const approved = approvedReviews.length > 0;

    return {
      reviewers,
      approved,
      comments: allComments.length > 0 ? allComments : undefined
    };
  }
}

// Export singleton instance
export const reviewRegistry = ReviewRegistry.getInstance();

/**
 * MCP tool definitions for review workflow
 */
export function getReviewTools() {
  return [
    {
      name: 'request_review',
      description: 'Create a code review request and send message to reviewer. Returns requestId for tracking.',
      inputSchema: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Task ID to review' },
          requesterId: { type: 'string', description: 'Teammate name requesting review' },
          reviewerId: { type: 'string', description: 'Teammate name to review' },
          branchName: { type: 'string', description: 'Branch name with code to review' },
          context: { type: 'string', description: 'Optional context for the review' }
        },
        required: ['taskId', 'requesterId', 'reviewerId', 'branchName']
      }
    },
    {
      name: 'submit_review',
      description: 'Submit a review decision (approve or reject) for a review request.',
      inputSchema: {
        type: 'object',
        properties: {
          requestId: { type: 'string', description: 'Review request ID' },
          reviewerId: { type: 'string', description: 'Teammate name submitting review' },
          approved: { type: 'boolean', description: 'Whether to approve the review' },
          comments: {
            type: 'array',
            items: { type: 'string' },
            description: 'Optional review comments'
          }
        },
        required: ['requestId', 'reviewerId', 'approved']
      }
    },
    {
      name: 'list_review_requests',
      description: 'List review requests with optional filters.',
      inputSchema: {
        type: 'object',
        properties: {
          reviewerId: { type: 'string', description: 'Filter by reviewer name' },
          status: {
            type: 'string',
            enum: ['pending', 'approved', 'rejected', 'cancelled'],
            description: 'Filter by status'
          }
        }
      }
    },
    {
      name: 'get_task_review_status',
      description: 'Get aggregated review status for a task (used by quality gates).',
      inputSchema: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: 'Task ID to check' }
        },
        required: ['taskId']
      }
    }
  ];
}

/**
 * Call review tool by name (for unified tool handler)
 */
export async function callReviewTool(name: string, args: any) {
  switch (name) {
    case 'request_review':
      return handleRequestReview(args);
    case 'submit_review':
      return handleSubmitReview(args);
    case 'list_review_requests':
      return handleListReviewRequests(args);
    case 'get_task_review_status':
      return handleGetTaskReviewStatus(args);
    default:
      return null; // Not a review tool
  }
}

/**
 * Handle request_review tool
 */
async function handleRequestReview(args: {
  taskId: string;
  requesterId: string;
  reviewerId: string;
  branchName: string;
  context?: string;
}) {
  try {
    // Import messageQueue dynamically to avoid circular dependencies
    const { messageQueue } = await import('./messages.js');
    const { MessageType } = await import('./types.js');

    // Create review request
    const reviewRequest = reviewRegistry.createReviewRequest(
      args.taskId,
      args.requesterId,
      args.reviewerId,
      args.branchName
    );

    // Send CODE_REVIEW_REQUEST message to reviewer
    const messageContent = `
Code Review Request

**Task ID:** ${args.taskId}
**Branch:** ${args.branchName}
**Requester:** ${args.requesterId}
**Request ID:** ${reviewRequest.requestId}

${args.context || 'Please review the code changes on this branch.'}

Use \`submit_review\` with requestId: ${reviewRequest.requestId} to approve or reject.
    `.trim();

    messageQueue.send(args.requesterId, args.reviewerId, messageContent);

    console.error(JSON.stringify({
      tool: 'request_review',
      result: 'success',
      requestId: reviewRequest.requestId,
      reviewerId: args.reviewerId
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          requestId: reviewRequest.requestId,
          status: 'pending',
          reviewerId: args.reviewerId,
          message: 'Review request created and sent to reviewer'
        }, null, 2)
      }]
    };
  } catch (error: any) {
    console.error(JSON.stringify({
      tool: 'request_review',
      result: 'error',
      error: error.message
    }));

    throw new Error(`Failed to request review: ${error.message}`);
  }
}

/**
 * Handle submit_review tool
 */
async function handleSubmitReview(args: {
  requestId: string;
  reviewerId: string;
  approved: boolean;
  comments?: string[];
}) {
  try {
    // Import messageQueue dynamically to avoid circular dependencies
    const { messageQueue } = await import('./messages.js');

    // Validate request exists
    const existingRequest = reviewRegistry.getReviewRequest(args.requestId);
    if (!existingRequest) {
      throw new Error(`Review request not found: ${args.requestId}`);
    }

    // Validate reviewerId matches
    if (existingRequest.reviewerId !== args.reviewerId) {
      throw new Error(`Reviewer mismatch: expected ${existingRequest.reviewerId}, got ${args.reviewerId}`);
    }

    // Submit review
    const updatedRequest = reviewRegistry.submitReview(
      args.requestId,
      args.approved,
      args.comments
    );

    // Send CODE_REVIEW_RESPONSE message to original requester
    const messageContent = `
Code Review Response

**Task ID:** ${updatedRequest.taskId}
**Branch:** ${updatedRequest.branchName}
**Reviewer:** ${args.reviewerId}
**Decision:** ${args.approved ? '✓ APPROVED' : '✗ REJECTED'}
**Request ID:** ${args.requestId}

${args.comments && args.comments.length > 0 ? 'Comments:\n' + args.comments.map(c => `- ${c}`).join('\n') : 'No comments provided.'}
    `.trim();

    messageQueue.send(args.reviewerId, updatedRequest.requesterId, messageContent);

    console.error(JSON.stringify({
      tool: 'submit_review',
      result: 'success',
      requestId: args.requestId,
      approved: args.approved
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          requestId: updatedRequest.requestId,
          status: updatedRequest.status,
          approved: updatedRequest.approved,
          reviewedAt: updatedRequest.reviewedAt,
          message: 'Review submitted and response sent to requester'
        }, null, 2)
      }]
    };
  } catch (error: any) {
    console.error(JSON.stringify({
      tool: 'submit_review',
      result: 'error',
      error: error.message
    }));

    throw new Error(`Failed to submit review: ${error.message}`);
  }
}

/**
 * Handle list_review_requests tool
 */
async function handleListReviewRequests(args: {
  reviewerId?: string;
  status?: ReviewRequestStatus;
}) {
  try {
    const requests = reviewRegistry.listReviewRequests(args.reviewerId, args.status);

    console.error(JSON.stringify({
      tool: 'list_review_requests',
      result: 'success',
      count: requests.length
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify({
          requests,
          count: requests.length
        }, null, 2)
      }]
    };
  } catch (error: any) {
    console.error(JSON.stringify({
      tool: 'list_review_requests',
      result: 'error',
      error: error.message
    }));

    throw new Error(`Failed to list review requests: ${error.message}`);
  }
}

/**
 * Handle get_task_review_status tool
 */
async function handleGetTaskReviewStatus(args: {
  taskId: string;
}) {
  try {
    const reviewStatus = reviewRegistry.getTaskReviewStatus(args.taskId);

    console.error(JSON.stringify({
      tool: 'get_task_review_status',
      result: 'success',
      taskId: args.taskId,
      approved: reviewStatus.approved,
      reviewerCount: reviewStatus.reviewers.length
    }));

    return {
      content: [{
        type: 'text',
        text: JSON.stringify(reviewStatus, null, 2)
      }]
    };
  } catch (error: any) {
    console.error(JSON.stringify({
      tool: 'get_task_review_status',
      result: 'error',
      error: error.message
    }));

    throw new Error(`Failed to get task review status: ${error.message}`);
  }
}
