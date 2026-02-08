import type { Tool } from '@modelcontextprotocol/sdk/types.js';
import { BacklogParser } from '../requirements/backlog-parser.js';
import { GitHubIssuesSource } from '../requirements/github-issues.js';
import { prioritizeRequirements, enrichRequirementWithRICE } from '../requirements/prioritizer.js';
import { aggregateStakeholderFeedback, defaultPersonas } from '../requirements/stakeholder.js';
import type { Requirement } from '../requirements/sources.js';

export function getRequirementsTools(): Tool[] {
  return [
    {
      name: 'list_requirements',
      description: 'List requirements from all sources (BACKLOG.md + GitHub Issues) with RICE scoring and stakeholder evaluation',
      inputSchema: {
        type: 'object',
        properties: {
          source: {
            type: 'string',
            enum: ['all', 'backlog', 'github'],
            description: 'Which source to query (default: all)',
            default: 'all'
          },
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'Filter by labels (optional)'
          },
          prioritize: {
            type: 'boolean',
            description: 'Apply RICE scoring and MoSCoW categorization (default: true)',
            default: true
          },
          includeStakeholderScores: {
            type: 'boolean',
            description: 'Evaluate requirements from stakeholder perspectives (default: true)',
            default: true
          }
        }
      }
    },
    {
      name: 'get_requirement',
      description: 'Get detailed requirement by ID (e.g., "backlog-1" or "gh-123")',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Requirement ID'
          }
        },
        required: ['id']
      }
    },
    {
      name: 'request_requirement_clarification',
      description: 'Request clarification on vague requirements using CIRCLES method (Comprehend/Identify/Report/Cut/List/Evaluate/Summarize)',
      inputSchema: {
        type: 'object',
        properties: {
          requirementId: {
            type: 'string',
            description: 'ID of requirement needing clarification'
          },
          questions: {
            type: 'array',
            description: 'Clarification questions following CIRCLES framework',
            items: {
              type: 'object',
              properties: {
                question: { type: 'string' },
                category: {
                  type: 'string',
                  enum: ['what', 'who', 'why', 'when', 'where', 'how'],
                  description: 'CIRCLES category'
                },
                priority: {
                  type: 'string',
                  enum: ['critical', 'important', 'nice-to-have'],
                  description: 'Urgency of clarification'
                },
                targetRole: {
                  type: 'string',
                  enum: ['team-lead', 'architect', 'developer', 'qa', 'security'],
                  description: 'Who should answer this question (optional)'
                }
              },
              required: ['question', 'category', 'priority']
            }
          }
        },
        required: ['requirementId', 'questions']
      }
    },
    {
      name: 'submit_pm_decision',
      description: 'Submit prioritization decision with confidence level for autonomous execution or human approval',
      inputSchema: {
        type: 'object',
        properties: {
          decision: {
            type: 'string',
            description: 'The decision being proposed'
          },
          type: {
            type: 'string',
            enum: ['operational', 'prioritization', 'scope', 'strategic'],
            description: 'Decision type determines approval requirements'
          },
          confidence: {
            type: 'number',
            minimum: 0,
            maximum: 1,
            description: 'Confidence level (0-1). Operational >0.8 = autonomous, Prioritization >0.7 = autonomous with notification'
          },
          rationale: {
            type: 'string',
            description: 'Why this decision makes sense'
          },
          alternatives: {
            type: 'array',
            description: 'Alternative approaches considered (optional)',
            items: {
              type: 'object',
              properties: {
                option: { type: 'string' },
                risk: { type: 'string' }
              }
            }
          },
          riceImpact: {
            type: 'object',
            description: 'How this decision affects RICE scores (optional)',
            properties: {
              affectedRequirements: {
                type: 'array',
                items: { type: 'string' }
              },
              scoreChanges: { type: 'object' }
            }
          }
        },
        required: ['decision', 'type', 'confidence', 'rationale']
      }
    },
    {
      name: 'evaluate_stakeholder_impact',
      description: 'Simulate stakeholder feedback on requirement from multiple personas (End User, Admin, Business Stakeholder)',
      inputSchema: {
        type: 'object',
        properties: {
          requirementId: {
            type: 'string',
            description: 'ID of requirement to evaluate'
          },
          personas: {
            type: 'array',
            items: {
              type: 'string',
              enum: ['end-user', 'admin', 'business-stakeholder', 'developer']
            },
            description: 'Which personas to evaluate from (default: all)',
            default: ['end-user', 'admin', 'business-stakeholder']
          }
        },
        required: ['requirementId']
      }
    }
  ];
}

export async function callRequirementsTool(name: string, args: any): Promise<any> {
  switch (name) {
    case 'list_requirements': {
      const { source = 'all', labels, prioritize = true, includeStakeholderScores = true } = args;

      let requirements: Requirement[] = [];

      // Fetch from sources
      if (source === 'all' || source === 'backlog') {
        const backlog = new BacklogParser();
        const backlogReqs = await backlog.listRequirements({ labels });
        requirements.push(...backlogReqs);
      }

      if (source === 'all' || source === 'github') {
        const github = new GitHubIssuesSource();
        const githubReqs = await github.listRequirements({ labels, state: 'open' });
        requirements.push(...githubReqs);
      }

      // Enrich with RICE metadata
      requirements = requirements.map(enrichRequirementWithRICE);

      // Apply stakeholder simulation for Impact
      if (includeStakeholderScores) {
        requirements = requirements.map(req => {
          const { impact, details } = aggregateStakeholderFeedback(req);
          return {
            ...req,
            impact,
            metadata: {
              ...req.metadata,
              stakeholderEvaluation: details
            }
          };
        });
      }

      // Prioritize with RICE scoring
      if (prioritize) {
        requirements = prioritizeRequirements(requirements);
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              total: requirements.length,
              requirements: requirements.map(r => ({
                id: r.id,
                source: r.source,
                title: r.title,
                priority: r.priority,
                riceScore: r.riceScore,
                moscow: r.moscow,
                labels: r.labels
              }))
            }, null, 2)
          }
        ]
      };
    }

    case 'get_requirement': {
      const { id } = args;

      const backlog = new BacklogParser();
      const github = new GitHubIssuesSource();

      let requirement = await backlog.getRequirement(id);
      if (!requirement) {
        requirement = await github.getRequirement(id);
      }

      if (!requirement) {
        return {
          content: [{ type: 'text', text: `Requirement ${id} not found` }],
          isError: true
        };
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(requirement, null, 2)
          }
        ]
      };
    }

    case 'request_requirement_clarification': {
      const { requirementId, questions } = args;

      // Store clarification request (for now, just return confirmation)
      // In production, this would send messages to Team Lead or specific roles
      return {
        content: [
          {
            type: 'text',
            text: `Clarification request for ${requirementId}:\n\n${questions.map((q: any, i: number) =>
              `${i + 1}. [${q.category.toUpperCase()}] ${q.question} (${q.priority}${q.targetRole ? `, ask ${q.targetRole}` : ''})`
            ).join('\n')}\n\nNext: Send these questions to Team Lead via send_structured_message`
          }
        ]
      };
    }

    case 'submit_pm_decision': {
      const { decision, type, confidence, rationale, alternatives, riceImpact } = args;

      // Determine if decision requires approval
      const requiresApproval =
        (type === 'operational' && confidence <= 0.8) ||
        (type === 'prioritization' && confidence <= 0.7) ||
        type === 'scope' ||
        type === 'strategic';

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              decision,
              type,
              confidence,
              rationale,
              requiresApproval,
              action: requiresApproval
                ? 'Use submit_plan_approval to request Team Lead approval'
                : 'Decision can proceed autonomously. Document in task or send notification to Team Lead.',
              alternatives,
              riceImpact
            }, null, 2)
          }
        ]
      };
    }

    case 'evaluate_stakeholder_impact': {
      const { requirementId, personas: personaRoles = ['end-user', 'admin', 'business-stakeholder'] } = args;

      // Get requirement
      const backlog = new BacklogParser();
      const github = new GitHubIssuesSource();
      let requirement = await backlog.getRequirement(requirementId);
      if (!requirement) {
        requirement = await github.getRequirement(requirementId);
      }

      if (!requirement) {
        return {
          content: [{ type: 'text', text: `Requirement ${requirementId} not found` }],
          isError: true
        };
      }

      // Filter personas by role
      const selectedPersonas = defaultPersonas.filter(p => personaRoles.includes(p.role));

      const { impact, details } = aggregateStakeholderFeedback(requirement, selectedPersonas);

      return {
        content: [
          {
            type: 'text',
            text: `Stakeholder evaluation for "${requirement.title}":\n\n${details}\n\nAggregated RICE Impact: ${impact} (${impact === 3 ? 'High' : impact === 2 ? 'Medium' : 'Low'})`
          }
        ]
      };
    }

    default:
      return null;
  }
}
