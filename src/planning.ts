/**
 * Plan approval module for AI Dev Agents MCP Server
 *
 * Provides PlanApprovalManager for teammates to submit plans
 * and Team Lead to review/approve/reject with feedback.
 */

import { PlanSubmission, PlanApprovalState, MessageType, StructuredMessage } from './types.js';
import { randomUUID } from 'crypto';
import { messageRouter } from './messaging.js';

/**
 * PlanApprovalManager - Singleton for plan approval workflow
 * Phase 6 Wave 1: Enable teammates to work in plan mode with oversight
 */
class PlanApprovalManager {
  private static instance: PlanApprovalManager;
  private pendingPlans = new Map<string, PlanSubmission>();

  private constructor() {}

  public static getInstance(): PlanApprovalManager {
    if (!PlanApprovalManager.instance) {
      PlanApprovalManager.instance = new PlanApprovalManager();
    }
    return PlanApprovalManager.instance;
  }

  /**
   * Submit a plan for review
   * Creates a new plan submission with 'awaiting_review' state
   */
  public submitPlan(teammateId: string, planContent: string): string {
    const requestId = randomUUID();
    const submission: PlanSubmission = {
      requestId,
      teammateId,
      planContent,
      submittedAt: new Date().toISOString(),
      state: 'awaiting_review'
    };

    this.pendingPlans.set(requestId, submission);

    console.error(JSON.stringify({
      action: 'plan_submitted',
      requestId,
      teammateId,
      submittedAt: submission.submittedAt
    }));

    return requestId;
  }

  /**
   * Approve a plan submission
   * Updates state to 'approved' and records reviewer/timestamp
   */
  public approvePlan(requestId: string, reviewerId: string): void {
    const plan = this.pendingPlans.get(requestId);
    if (!plan) {
      console.error(JSON.stringify({
        action: 'approve_plan_failed',
        requestId,
        reason: 'plan_not_found'
      }));
      return;
    }

    plan.state = 'approved';
    plan.reviewedBy = reviewerId;
    plan.reviewedAt = new Date().toISOString();

    console.error(JSON.stringify({
      action: 'plan_approved',
      requestId,
      reviewedBy: reviewerId,
      reviewedAt: plan.reviewedAt
    }));
  }

  /**
   * Reject a plan submission with feedback
   * Updates state to 'rejected' and stores feedback
   */
  public rejectPlan(requestId: string, reviewerId: string, feedback: string): void {
    const plan = this.pendingPlans.get(requestId);
    if (!plan) {
      console.error(JSON.stringify({
        action: 'reject_plan_failed',
        requestId,
        reason: 'plan_not_found'
      }));
      return;
    }

    plan.state = 'rejected';
    plan.reviewedBy = reviewerId;
    plan.reviewedAt = new Date().toISOString();
    plan.feedback = feedback;

    console.error(JSON.stringify({
      action: 'plan_rejected',
      requestId,
      reviewedBy: reviewerId,
      reviewedAt: plan.reviewedAt,
      feedback
    }));
  }

  /**
   * Get all plans awaiting review
   * Filters by 'awaiting_review' state
   */
  public getPendingPlans(): PlanSubmission[] {
    return Array.from(this.pendingPlans.values())
      .filter(plan => plan.state === 'awaiting_review');
  }

  /**
   * Get a specific plan by requestId
   */
  public getPlanByRequestId(requestId: string): PlanSubmission | undefined {
    return this.pendingPlans.get(requestId);
  }
}

// Export singleton instance
export const planApprovalManager = PlanApprovalManager.getInstance();

/**
 * MCP tool definitions for plan approval workflow
 */
export function getPlanApprovalTools() {
  return [
    {
      name: 'submit_plan',
      description: 'Submit a plan for Team Lead review. Broadcasts PLAN_APPROVAL_REQUEST to team.',
      inputSchema: {
        type: 'object',
        properties: {
          teammateId: { type: 'string', description: 'ID of the teammate submitting the plan' },
          planContent: { type: 'string', description: 'The plan content to submit for review' }
        },
        required: ['teammateId', 'planContent']
      }
    },
    {
      name: 'approve_plan',
      description: 'Approve a submitted plan. Sends PLAN_APPROVAL_RESPONSE with approve: true.',
      inputSchema: {
        type: 'object',
        properties: {
          requestId: { type: 'string', description: 'Request ID of the plan to approve' },
          reviewerId: { type: 'string', description: 'ID of the reviewer approving the plan' }
        },
        required: ['requestId', 'reviewerId']
      }
    },
    {
      name: 'reject_plan',
      description: 'Reject a submitted plan with feedback. Sends PLAN_APPROVAL_RESPONSE with approve: false.',
      inputSchema: {
        type: 'object',
        properties: {
          requestId: { type: 'string', description: 'Request ID of the plan to reject' },
          reviewerId: { type: 'string', description: 'ID of the reviewer rejecting the plan' },
          feedback: { type: 'string', description: 'Feedback explaining why the plan was rejected' }
        },
        required: ['requestId', 'reviewerId', 'feedback']
      }
    },
    {
      name: 'get_pending_plans',
      description: 'Get all plans awaiting review',
      inputSchema: {
        type: 'object',
        properties: {},
        required: []
      }
    },
    {
      name: 'get_plan_status',
      description: 'Get details of a specific plan submission',
      inputSchema: {
        type: 'object',
        properties: {
          requestId: { type: 'string', description: 'Request ID of the plan to query' }
        },
        required: ['requestId']
      }
    }
  ];
}

/**
 * Call plan approval tool by name (for unified tool handler)
 */
export async function callPlanApprovalTool(name: string, args: any) {
  switch (name) {
    case 'submit_plan': {
      // Validate parameters
      if (!args.teammateId || !args.planContent) {
        throw new Error('teammateId and planContent are required');
      }

      // Submit plan and get requestId
      const requestId = planApprovalManager.submitPlan(args.teammateId, args.planContent);

      // Broadcast PLAN_APPROVAL_REQUEST to team
      const message: StructuredMessage = {
        type: MessageType.PLAN_APPROVAL_REQUEST,
        from: args.teammateId,
        content: args.planContent,
        summary: 'Plan submitted for review',
        requestId,
        timestamp: new Date()
      };

      messageRouter.routeMessage(message);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({ requestId, status: 'submitted' }, null, 2)
        }]
      };
    }

    case 'approve_plan': {
      // Validate parameters
      if (!args.requestId || !args.reviewerId) {
        throw new Error('requestId and reviewerId are required');
      }

      // Get plan to find submitter
      const plan = planApprovalManager.getPlanByRequestId(args.requestId);
      if (!plan) {
        throw new Error(`Plan not found: ${args.requestId}`);
      }

      // Approve the plan
      planApprovalManager.approvePlan(args.requestId, args.reviewerId);

      // Send PLAN_APPROVAL_RESPONSE to submitter
      const message: StructuredMessage = {
        type: MessageType.PLAN_APPROVAL_RESPONSE,
        from: args.reviewerId,
        to: plan.teammateId,
        content: 'Your plan has been approved',
        summary: 'Plan approved',
        requestId: args.requestId,
        approve: true,
        timestamp: new Date()
      };

      messageRouter.routeMessage(message);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            requestId: args.requestId,
            status: 'approved',
            reviewedBy: args.reviewerId
          }, null, 2)
        }]
      };
    }

    case 'reject_plan': {
      // Validate parameters
      if (!args.requestId || !args.reviewerId || !args.feedback) {
        throw new Error('requestId, reviewerId, and feedback are required');
      }

      // Get plan to find submitter
      const plan = planApprovalManager.getPlanByRequestId(args.requestId);
      if (!plan) {
        throw new Error(`Plan not found: ${args.requestId}`);
      }

      // Reject the plan
      planApprovalManager.rejectPlan(args.requestId, args.reviewerId, args.feedback);

      // Send PLAN_APPROVAL_RESPONSE to submitter
      const message: StructuredMessage = {
        type: MessageType.PLAN_APPROVAL_RESPONSE,
        from: args.reviewerId,
        to: plan.teammateId,
        content: args.feedback,
        summary: 'Plan rejected',
        requestId: args.requestId,
        approve: false,
        timestamp: new Date()
      };

      messageRouter.routeMessage(message);

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            requestId: args.requestId,
            status: 'rejected',
            reviewedBy: args.reviewerId,
            feedback: args.feedback
          }, null, 2)
        }]
      };
    }

    case 'get_pending_plans': {
      const pendingPlans = planApprovalManager.getPendingPlans();

      return {
        content: [{
          type: 'text',
          text: JSON.stringify({
            count: pendingPlans.length,
            plans: pendingPlans.map(p => ({
              requestId: p.requestId,
              teammateId: p.teammateId,
              submittedAt: p.submittedAt,
              planContent: p.planContent.substring(0, 100) + '...' // Preview only
            }))
          }, null, 2)
        }]
      };
    }

    case 'get_plan_status': {
      // Validate parameters
      if (!args.requestId) {
        throw new Error('requestId is required');
      }

      const plan = planApprovalManager.getPlanByRequestId(args.requestId);
      if (!plan) {
        throw new Error(`Plan not found: ${args.requestId}`);
      }

      return {
        content: [{
          type: 'text',
          text: JSON.stringify(plan, null, 2)
        }]
      };
    }

    default:
      return null; // Not a plan approval tool
  }
}
