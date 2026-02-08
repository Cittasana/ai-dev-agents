import type { Requirement } from './sources.js';

/**
 * RICE scoring: (Reach × Impact × Confidence) ÷ Effort
 */
export function calculateRICEScore(req: Requirement): number {
  const reach = req.reach || 10;          // Default: affects 10 users/month
  const impact = req.impact || 1;         // Default: 1=low, 2=medium, 3=high
  const confidence = req.confidence || 0.8; // Default: 80% confidence
  const effort = req.effort || 1;         // Default: 1 person-day

  return (reach * impact * confidence) / effort;
}

/**
 * Prioritize requirements using RICE scoring and MoSCoW categorization
 */
export function prioritizeRequirements(requirements: Requirement[]): Requirement[] {
  // Calculate RICE scores
  const scored = requirements.map(req => ({
    ...req,
    riceScore: calculateRICEScore(req)
  }));

  // Sort by RICE score descending
  scored.sort((a, b) => (b.riceScore || 0) - (a.riceScore || 0));

  // Apply MoSCoW categories based on RICE scores
  const topQuartile = Math.ceil(scored.length * 0.25);
  const midQuartile = Math.ceil(scored.length * 0.50);

  scored.forEach((req, idx) => {
    if (idx < topQuartile) {
      req.moscow = 'must';
    } else if (idx < midQuartile) {
      req.moscow = 'should';
    } else {
      req.moscow = 'could';
    }
  });

  return scored;
}

/**
 * Update requirement with RICE metadata from frontmatter or metadata
 */
export function enrichRequirementWithRICE(req: Requirement): Requirement {
  // Check if metadata contains RICE values
  if (req.metadata) {
    req.reach = req.metadata.reach || req.reach;
    req.impact = req.metadata.impact || req.impact;
    req.confidence = req.metadata.confidence || req.confidence;
    req.effort = req.metadata.effort || req.effort;
  }

  return req;
}
