import type { Requirement } from './sources.js';

/**
 * Stakeholder persona for requirement evaluation
 */
export interface StakeholderPersona {
  name: string;
  role: 'end-user' | 'admin' | 'business-stakeholder' | 'developer';
  goals: string[];
  painPoints: string[];
  priorities: string[];
  technicalSavvy: 'low' | 'medium' | 'high';
}

/**
 * Default stakeholder personas
 */
export const defaultPersonas: StakeholderPersona[] = [
  {
    name: 'Sarah - End User',
    role: 'end-user',
    goals: ['Complete tasks quickly', 'Minimal learning curve', 'Reliable experience'],
    painPoints: ['Confusing UI', 'Slow performance', 'Lost work'],
    priorities: ['Usability', 'Speed', 'Stability'],
    technicalSavvy: 'low'
  },
  {
    name: 'Alex - Admin',
    role: 'admin',
    goals: ['Manage users efficiently', 'Monitor system health', 'Control access'],
    painPoints: ['Manual user provisioning', 'No visibility into usage', 'Security concerns'],
    priorities: ['Automation', 'Visibility', 'Security'],
    technicalSavvy: 'high'
  },
  {
    name: 'Jordan - Business Stakeholder',
    role: 'business-stakeholder',
    goals: ['Increase user engagement', 'Reduce churn', 'Drive revenue'],
    painPoints: ['No data on user behavior', 'Can\'t measure ROI', 'Slow feature delivery'],
    priorities: ['Analytics', 'Measurable impact', 'Time to market'],
    technicalSavvy: 'medium'
  }
];

/**
 * Evaluate requirement from stakeholder perspective
 */
export function evaluateFromStakeholderPerspective(
  requirement: Requirement,
  persona: StakeholderPersona
): { score: number; rationale: string } {
  let score = 0;
  const reasons: string[] = [];

  // Check if requirement addresses persona's goals
  const addressesGoal = persona.goals.some(goal =>
    requirement.title.toLowerCase().includes(goal.toLowerCase()) ||
    requirement.description.toLowerCase().includes(goal.toLowerCase())
  );

  if (addressesGoal) {
    score += 2;
    reasons.push(`Addresses ${persona.name}'s goal`);
  }

  // Check if requirement solves persona's pain points
  const solvesPainPoint = persona.painPoints.some(pain =>
    requirement.description.toLowerCase().includes(pain.toLowerCase())
  );

  if (solvesPainPoint) {
    score += 3;  // Pain point resolution is high value
    reasons.push(`Solves ${persona.name}'s pain point`);
  }

  // Check alignment with priorities
  const alignsWithPriority = persona.priorities.some(priority =>
    requirement.labels.some(label => label.toLowerCase().includes(priority.toLowerCase()))
  );

  if (alignsWithPriority) {
    score += 1;
    reasons.push(`Aligns with ${persona.name}'s priorities`);
  }

  // Adjust for technical savvy (complex features may confuse low-savvy users)
  if (persona.technicalSavvy === 'low' && requirement.metadata?.complexity === 'high') {
    score -= 1;
    reasons.push(`May be too complex for ${persona.name}`);
  }

  return {
    score,
    rationale: reasons.length > 0 ? reasons.join('; ') : 'No strong alignment'
  };
}

/**
 * Aggregate stakeholder feedback into RICE Impact component
 */
export function aggregateStakeholderFeedback(
  requirement: Requirement,
  personas: StakeholderPersona[] = defaultPersonas
): { impact: number; details: string } {
  const evaluations = personas.map(persona =>
    evaluateFromStakeholderPerspective(requirement, persona)
  );

  // Average score becomes Impact component of RICE
  const avgScore = evaluations.reduce((sum, e) => sum + e.score, 0) / evaluations.length;

  // Build details string
  const details = evaluations
    .map((e, i) => `${personas[i].name}: ${e.score}/6 - ${e.rationale}`)
    .join('\n');

  // Map 0-6 score to RICE impact (1=low, 2=medium, 3=high)
  let impact: number;
  if (avgScore >= 4) {
    impact = 3;  // High impact
  } else if (avgScore >= 2) {
    impact = 2;  // Medium impact
  } else {
    impact = 1;  // Low impact
  }

  return { impact, details };
}
