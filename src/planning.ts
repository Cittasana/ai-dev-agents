/**
 * Plan approval module for AI Dev Agents MCP Server
 *
 * Provides PlanApprovalManager for teammates to submit plans
 * and Team Lead to review/approve/reject with feedback.
 */

import { PlanSubmission, PlanApprovalState } from './types.js';
import { randomUUID } from 'crypto';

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
