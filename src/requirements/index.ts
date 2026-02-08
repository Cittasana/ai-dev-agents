export type {
  RequirementsSource,
  Requirement,
  RequirementFilters
} from './sources.js';

export { BacklogParser } from './backlog-parser.js';
export { GitHubIssuesSource } from './github-issues.js';

// Add prioritizer exports
export {
  calculateRICEScore,
  prioritizeRequirements,
  enrichRequirementWithRICE
} from './prioritizer.js';

// Add stakeholder exports
export type { StakeholderPersona } from './stakeholder.js';
export {
  defaultPersonas,
  evaluateFromStakeholderPerspective,
  aggregateStakeholderFeedback
} from './stakeholder.js';
