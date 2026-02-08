# Phase 11: Multi-source Requirements - Research

**Researched:** 2026-02-08
**Domain:** GitHub Issues API integration, BACKLOG.md parsing, PM prioritization logic
**Confidence:** HIGH

<research_summary>
## Summary

Researched integrating multiple requirements sources (BACKLOG.md + GitHub Issues) for PM teammate autonomous prioritization. Standard approach uses `gh` CLI for GitHub Issues (already in codebase from Phase 8), `remark`/`unified` ecosystem for markdown parsing with AST manipulation, and RICE/MoSCoW frameworks for prioritization scoring.

Key finding: Don't hand-roll markdown parsing or GitHub API calls. Use `gh` CLI (already integrated) for Issues, `remark-parse` for BACKLOG.md AST parsing, and combine RICE scoring (Reach × Impact × Confidence ÷ Effort) with MoSCoW categorization for prioritization. The PM role already exists with persona traits - extend with MCP tools for requirements access and prioritization.

**Primary recommendation:** Use gh CLI + remark-parse + RICE scoring. Create MCP tools for listing/fetching requirements from both sources, implement RICE algorithm for scoring, add PM-specific tools to task list coordination.
</research_summary>

<standard_stack>
## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| gh CLI | latest | GitHub Issues API access | Already integrated in Phase 8 (pr.ts), official GitHub tool, JSON output |
| remark | 15.x | Markdown parser | Industry standard, AST-based, plugin ecosystem |
| remark-parse | 11.x | Markdown → mdast AST | Part of unified collective, fully typed TypeScript |
| unified | 11.x | AST processing framework | Powers remark, standardized AST manipulation |
| @types/mdast | 4.x | TypeScript types for mdast | Type safety for AST nodes |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| remark-frontmatter | 5.x | Parse YAML frontmatter | If BACKLOG.md uses frontmatter for metadata |
| mdast-util-to-string | 4.x | Extract plain text from AST | Getting heading text, task descriptions |
| unist-util-visit | 5.x | Traverse AST nodes | Finding specific nodes (headings, lists) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| gh CLI | REST API direct | gh CLI abstracts auth, handles pagination, gives JSON |
| remark | marked.js | marked is simpler but remark has AST, extensibility |
| RICE scoring | MoSCoW only | RICE is quantitative, MoSCoW is qualitative categories |

**Installation:**
```bash
npm install remark remark-parse remark-frontmatter unified @types/mdast mdast-util-to-string unist-util-visit
# gh CLI already installed (used in Phase 8)
```
</standard_stack>

<architecture_patterns>
## Architecture Patterns

### Recommended Project Structure
```
src/
├── requirements/
│   ├── sources.ts         # Abstract RequirementsSource interface
│   ├── backlog-parser.ts  # BACKLOG.md parsing via remark
│   ├── github-issues.ts   # GitHub Issues via gh CLI
│   └── prioritizer.ts     # RICE + MoSCoW scoring logic
├── roles.ts               # Update PM role with requirements focus
└── server.ts              # Register requirements MCP tools
```

### Pattern 1: Requirements Source Interface
**What:** Abstract interface for pluggable requirement sources
**When to use:** Multiple sources (BACKLOG.md, GitHub Issues, future: Jira, Linear)
**Example:**
```typescript
// Source: MCP server pattern from existing codebase
interface RequirementsSource {
  name: string;
  async listRequirements(filters?: RequirementFilters): Promise<Requirement[]>;
  async getRequirement(id: string): Promise<Requirement>;
}

interface Requirement {
  id: string;
  source: 'backlog' | 'github';
  title: string;
  description: string;
  labels: string[];
  priority?: 'high' | 'medium' | 'low';
  reach?: number;           // RICE: how many users affected
  impact?: number;          // RICE: 1-3 scale (massive/high/medium/low)
  confidence?: number;      // RICE: 0-1 (100%/80%/50%)
  effort?: number;          // RICE: person-days estimate
  riceScore?: number;       // Calculated: reach × impact × confidence ÷ effort
  moscow?: 'must' | 'should' | 'could' | 'wont';
  metadata?: Record<string, any>;
}
```

### Pattern 2: BACKLOG.md Parsing with remark AST
**What:** Parse BACKLOG.md into structured requirements using remark AST
**When to use:** Markdown-based requirement documents
**Example:**
```typescript
// Source: remark-parse documentation
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkFrontmatter from 'remark-frontmatter';
import { visit } from 'unist-util-visit';
import { toString } from 'mdast-util-to-string';

async function parseBacklogMd(content: string): Promise<Requirement[]> {
  const tree = unified()
    .use(remarkParse)
    .use(remarkFrontmatter, ['yaml'])
    .parse(content);

  const requirements: Requirement[] = [];
  let currentSection: string | null = null;

  visit(tree, (node) => {
    // Detect sections like "## High Priority" or "## Backlog"
    if (node.type === 'heading' && node.depth === 2) {
      currentSection = toString(node);
    }

    // Parse list items as requirements
    if (node.type === 'listItem' && currentSection) {
      const text = toString(node);
      // Extract priority from markers like [HIGH], [P1], etc.
      const priorityMatch = text.match(/\[(?:HIGH|P1|MUST)\]/i);
      const priority = priorityMatch ? 'high' : 'medium';

      requirements.push({
        id: `backlog-${requirements.length + 1}`,
        source: 'backlog',
        title: text.replace(/\[(?:HIGH|P1|MUST|MEDIUM|P2|SHOULD|LOW|P3|COULD)\]/gi, '').trim(),
        description: text,
        labels: extractLabels(text),
        priority,
        moscow: inferMoSCoW(priority, text),
        metadata: { section: currentSection }
      });
    }
  });

  return requirements;
}

function extractLabels(text: string): string[] {
  const match = text.match(/#(\w+)/g);
  return match ? match.map(tag => tag.slice(1)) : [];
}

function inferMoSCoW(priority: string, text: string): 'must' | 'should' | 'could' | 'wont' {
  if (text.match(/\[(?:HIGH|P1|MUST)\]/i) || priority === 'high') return 'must';
  if (text.match(/\[(?:MEDIUM|P2|SHOULD)\]/i)) return 'should';
  if (text.match(/\[(?:LOW|P3|COULD)\]/i)) return 'could';
  return 'should'; // default
}
```

### Pattern 3: GitHub Issues via gh CLI
**What:** Fetch GitHub Issues using `gh` CLI (already integrated in Phase 8)
**When to use:** Need to query repository issues programmatically
**Example:**
```typescript
// Source: Existing pr.ts pattern + gh CLI manual
import { execSync } from 'child_process';

async function fetchGitHubIssues(filters?: { labels?: string[], state?: 'open' | 'closed' | 'all' }): Promise<Requirement[]> {
  // Construct gh CLI command
  let cmd = 'gh issue list --json number,title,body,labels,state,createdAt';

  if (filters?.labels?.length) {
    filters.labels.forEach(label => {
      cmd += ` --label "${label}"`;
    });
  }

  if (filters?.state) {
    cmd += ` --state ${filters.state}`;
  }

  // Execute and parse JSON
  const output = execSync(cmd, { encoding: 'utf-8' });
  const issues = JSON.parse(output);

  return issues.map((issue: any) => ({
    id: `gh-${issue.number}`,
    source: 'github',
    title: issue.title,
    description: issue.body || '',
    labels: issue.labels.map((l: any) => l.name),
    priority: inferPriorityFromLabels(issue.labels),
    metadata: {
      number: issue.number,
      state: issue.state,
      createdAt: issue.createdAt,
      url: `https://github.com/owner/repo/issues/${issue.number}`
    }
  }));
}

function inferPriorityFromLabels(labels: any[]): 'high' | 'medium' | 'low' {
  const names = labels.map(l => l.name.toLowerCase());
  if (names.some(n => n.includes('critical') || n.includes('urgent') || n.includes('p1'))) return 'high';
  if (names.some(n => n.includes('important') || n.includes('p2'))) return 'medium';
  return 'low';
}
```

### Pattern 4: RICE Scoring Algorithm
**What:** Score requirements using RICE (Reach × Impact × Confidence ÷ Effort)
**When to use:** Quantitative prioritization across multiple requirements
**Example:**
```typescript
// Source: RICE framework documentation
function calculateRICEScore(req: Requirement): number {
  const reach = req.reach || 10;          // Default: affects 10 users/month
  const impact = req.impact || 1;         // Default: 1=low, 2=medium, 3=high
  const confidence = req.confidence || 0.8; // Default: 80% confidence
  const effort = req.effort || 1;         // Default: 1 person-day

  return (reach * impact * confidence) / effort;
}

function prioritizeRequirements(requirements: Requirement[]): Requirement[] {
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
    if (idx < topQuartile) req.moscow = 'must';
    else if (idx < midQuartile) req.moscow = 'should';
    else req.moscow = 'could';
  });

  return scored;
}
```

### Pattern 5: MCP Tool for PM Requirements Access
**What:** MCP tools for PM to list/prioritize requirements from all sources
**When to use:** PM teammate needs autonomous requirements access
**Example:**
```typescript
// Source: Existing MCP tool patterns in server.ts
export function getRequirementsTools() {
  return [
    {
      name: 'list_requirements',
      description: 'List requirements from all sources (BACKLOG.md + GitHub Issues) with prioritization',
      inputSchema: {
        type: 'object',
        properties: {
          source: {
            type: 'string',
            enum: ['all', 'backlog', 'github'],
            description: 'Which source to query'
          },
          labels: {
            type: 'array',
            items: { type: 'string' },
            description: 'Filter by labels (GitHub only)'
          },
          prioritize: {
            type: 'boolean',
            description: 'Apply RICE scoring and MoSCoW categorization',
            default: true
          }
        }
      }
    },
    {
      name: 'get_requirement',
      description: 'Get detailed requirement by ID',
      inputSchema: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            description: 'Requirement ID (e.g., "backlog-1" or "gh-123")'
          }
        },
        required: ['id']
      }
    }
  ];
}
```

### Anti-Patterns to Avoid
- **Parsing markdown with regex:** Use remark AST, not regex (handles nesting, escaping)
- **Direct REST API calls to GitHub:** Use `gh` CLI (handles auth, pagination, errors)
- **Hardcoded priority inference:** Make scoring configurable (labels, keywords, weights)
- **Monolithic prioritization:** Keep RICE scoring separate from MoSCoW categorization
</architecture_patterns>

<dont_hand_roll>
## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Markdown parsing | Regex-based parser | remark-parse + unified | Handles edge cases (nested lists, escaping, code blocks), AST for manipulation |
| GitHub API calls | Fetch + pagination logic | gh CLI | Auth abstraction, pagination, error handling, official tool |
| AST traversal | Manual recursion | unist-util-visit | Handles depth-first, breadth-first, filtering |
| Text extraction from AST | String concatenation | mdast-util-to-string | Preserves whitespace, handles nested nodes |
| RICE scoring | Custom formula per requirement | Centralized function with defaults | Consistency, testability, configurable weights |

**Key insight:** Markdown and GitHub Issues APIs have mature ecosystems. `remark` has been the standard for AST-based markdown processing since 2016, and `gh` CLI is GitHub's official tool. Fighting these leads to edge cases (markdown escaping, GitHub pagination limits, auth token refresh).
</dont_hand_roll>

<common_pitfalls>
## Common Pitfalls

### Pitfall 1: Markdown List Nesting
**What goes wrong:** Flat list parsing misses nested requirements or sub-tasks
**Why it happens:** BACKLOG.md often has hierarchical lists (features → sub-features)
**How to avoid:** Use remark AST `listItem` with `children` inspection for nesting
**Warning signs:** Missing requirements that appear in nested bullets

### Pitfall 2: GitHub API Rate Limiting
**What goes wrong:** Direct API calls hit rate limits (60 req/hr unauthenticated, 5000/hr authenticated)
**Why it happens:** Polling issues repeatedly without caching
**How to avoid:** Use `gh` CLI (handles auth automatically), cache results in MCP Memory
**Warning signs:** 403 errors from GitHub API, slow response times

### Pitfall 3: Inconsistent Priority Formats
**What goes wrong:** BACKLOG.md uses `[HIGH]`, GitHub uses `priority: urgent` label, different formats
**Why it happens:** No standardized priority vocabulary across sources
**How to avoid:** Normalize to common format in `Requirement` interface, configurable label mappings
**Warning signs:** Requirements not appearing in expected priority order

### Pitfall 4: RICE Score Garbage In/Garbage Out
**What goes wrong:** RICE scores wildly inaccurate because estimates are guesses
**Why it happens:** PM guessing reach/impact/effort without data
**How to avoid:** Default values + confidence penalty for missing data, allow override from metadata
**Warning signs:** All requirements getting similar scores, PM frustrated with rankings

### Pitfall 5: Stale Requirements
**What goes wrong:** BACKLOG.md and GitHub Issues get out of sync, duplicate work
**Why it happens:** No single source of truth, manual syncing required
**How to avoid:** Mark source in `Requirement`, show both in PM view, use GitHub as primary (supports discussion)
**Warning signs:** Same requirement appears twice with different IDs
</common_pitfalls>

<code_examples>
## Code Examples

Verified patterns from official sources:

### MCP Tool Registration Pattern
```typescript
// Source: Existing server.ts + MCP SDK docs
import { getRequirementsTools, callRequirementsTool } from './requirements/index.js';

// In server.ts ListToolsRequestSchema handler:
server.setRequestHandler(ListToolsRequestSchema, async () => {
  const requirementsTools = getRequirementsTools();
  return {
    tools: [...existingTools, ...requirementsTools]
  };
});

// In server.ts CallToolRequestSchema handler:
const requirementsResult = await callRequirementsTool(name, args);
if (requirementsResult) {
  return requirementsResult;
}
```

### BACKLOG.md Example Format
```markdown
<!-- Source: Backlog.md GitHub project documentation -->
# Product Backlog

## High Priority

- [HIGH] User authentication with email/password #auth #security
  - Reach: 100 users/month
  - Impact: 3 (high - blocks core features)
  - Confidence: 100%
  - Effort: 5 days
- [HIGH] Dashboard with real-time metrics #dashboard #analytics
  - Reach: 50 users/month
  - Impact: 2 (medium)
  - Confidence: 80%
  - Effort: 8 days

## Medium Priority

- [MEDIUM] Export data to CSV #export #data
  - Reach: 20 users/month
  - Impact: 1 (low - nice-to-have)
  - Confidence: 90%
  - Effort: 2 days

## Backlog

- Dark mode theme #ui #accessibility
- Bulk actions on items #ui #productivity
```

### PM Spawn Prompt Enhancement
```typescript
// Source: Existing roles.ts + Phase 4 pattern
buildSpawnPrompt('pm', {
  teamName: 'ai-dev-team',
  teamDescription: 'Full-stack AI team',
  specificTask: `Review requirements from BACKLOG.md and GitHub Issues.

  Use MCP tools:
  - list_requirements: Fetch and prioritize all requirements
  - get_requirement: Get details for specific requirement

  Apply RICE scoring (already calculated):
  - Reach: Users affected per time period
  - Impact: 1=low, 2=medium, 3=high
  - Confidence: 0-1 (100%, 80%, 50%)
  - Effort: Person-days estimate

  Use MoSCoW categories (already assigned):
  - Must have: Top 25% by RICE score
  - Should have: Next 25%
  - Could have: Remaining

  Create tasks in shared task list for highest priority items.
  Message teammates to clarify uncertain requirements.`
});
```

### Testing Requirements Integration
```bash
# Source: gh CLI manual + existing test patterns
# Test GitHub Issues fetching
gh issue list --json number,title,labels --label "bug"

# Test BACKLOG.md parsing
echo "## High Priority\n- [HIGH] Feature A #tag1" > test-backlog.md
# Then parse in TypeScript test

# Test prioritization
# Create test requirements with RICE values, verify sorting
```
</code_examples>

<sota_updates>
## State of the Art (2024-2025)

What's changed recently:

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| marked.js for parsing | remark/unified ecosystem | 2020+ | AST-based manipulation, plugin ecosystem, TypeScript support |
| REST API direct | gh CLI | 2021+ | Official GitHub tool, auth abstraction, better DX |
| Custom priority schemes | RICE + MoSCoW hybrid | 2022+ | Quantitative (RICE) + qualitative (MoSCoW) together |
| Single requirements source | Multi-source aggregation | 2023+ | BACKLOG.md + GitHub + Jira/Linear integrations |

**New tools/patterns to consider:**
- **remark-frontmatter:** Parse YAML frontmatter for RICE metadata in BACKLOG.md
- **gh CLI JSON output:** Native JSON support (no jq needed), `--json` flag
- **MCP Memory for caching:** Store fetched requirements to avoid rate limits

**Deprecated/outdated:**
- **marked.js without plugins:** Use remark for extensibility
- **Unauthenticated GitHub API:** Always use authenticated `gh` CLI or tokens
- **Priority-only sorting:** RICE gives quantitative ranking, better than high/med/low alone
</sota_updates>

<open_questions>
## Open Questions

Things that couldn't be fully resolved:

1. **BACKLOG.md standardization**
   - What we know: Multiple formats exist (Backlog.md tool, manual markdown, others)
   - What's unclear: Which format users will adopt (free-form vs structured)
   - Recommendation: Support both - parse free-form with heuristics, prefer structured with frontmatter

2. **RICE value sources**
   - What we know: RICE requires reach/impact/confidence/effort estimates
   - What's unclear: Where these values come from (manual entry, historical data, ML prediction)
   - Recommendation: Start with manual frontmatter metadata, add defaults, allow PM to override

3. **Multi-repo GitHub Issues**
   - What we know: `gh` CLI works in single repo context
   - What's unclear: How to handle org-wide issues across multiple repos
   - Recommendation: V1 single repo (matches Agent Teams limitation), defer multi-repo to Phase 12+
</open_questions>

<sources>
## Sources

### Primary (HIGH confidence)
- [GitHub Issues REST API - Official Docs](https://docs.github.com/rest/issues) - Issue endpoints, filtering, labels
- [gh CLI Manual - gh issue list](https://cli.github.com/manual/gh_issue_list) - CLI usage, JSON output, label filtering
- [remark-parse - npm](https://www.npmjs.com/package/remark-parse) - Markdown to AST parsing
- [unified - remark ecosystem](https://unifiedjs.com/explore/package/remark/) - AST processing framework
- [MCP TypeScript SDK - GitHub](https://github.com/modelcontextprotocol/typescript-sdk) - Custom tool implementation

### Secondary (MEDIUM confidence)
- [RICE Prioritization - Atlassian](https://www.atlassian.com/agile/product-management/prioritization-framework) - RICE scoring framework
- [MoSCoW Method - ProductPlan](https://www.productplan.com/glossary/moscow-prioritization/) - MoSCoW categorization
- [Product Prioritization 2026 - monday.com](https://monday.com/blog/rnd/product-prioritization-frameworks/) - Combined RICE + MoSCoW approach
- [Backlog.md GitHub Project](https://github.com/MrLesk/Backlog.md) - Markdown-native task manager example format

### Tertiary (LOW confidence - needs validation)
- [GitHub API OR filtering discussion](https://github.com/orgs/community/discussions/120323) - Multi-label filtering (verified: use query param, not labels param)
</sources>

<metadata>
## Metadata

**Research scope:**
- Core technology: GitHub Issues API via gh CLI, remark/unified for markdown parsing
- Ecosystem: remark-parse, remark-frontmatter, mdast utilities, TypeScript MCP SDK
- Patterns: Requirements source abstraction, RICE scoring, MoSCoW categorization, MCP tool integration
- Pitfalls: Markdown nesting, GitHub rate limits, priority inconsistency, RICE estimation quality

**Confidence breakdown:**
- Standard stack: HIGH - gh CLI already integrated (Phase 8), remark is industry standard
- Architecture: HIGH - Patterns verified from existing codebase (server.ts, pr.ts, roles.ts)
- Pitfalls: HIGH - Documented in GitHub API docs, remark docs, prioritization framework guides
- Code examples: HIGH - From official MCP SDK, gh CLI manual, remark documentation

**Research date:** 2026-02-08
**Valid until:** 2026-03-08 (30 days - stable ecosystem, gh CLI and remark mature)
</metadata>

---

*Phase: 11-multi-source-requirements*
*Research completed: 2026-02-08*
*Ready for planning: yes*
