/**
 * Abstract interface for requirement sources
 */
export interface RequirementsSource {
  name: string;
  listRequirements(filters?: RequirementFilters): Promise<Requirement[]>;
  getRequirement(id: string): Promise<Requirement | null>;
}

/**
 * Unified requirement format across all sources
 */
export interface Requirement {
  id: string;
  source: 'backlog' | 'github';
  title: string;
  description: string;
  labels: string[];
  priority?: 'high' | 'medium' | 'low';

  // RICE scoring fields (Phase 11-02 will populate)
  reach?: number;           // How many users affected per time period
  impact?: number;          // 1-3 scale (1=low, 2=medium, 3=high)
  confidence?: number;      // 0-1 (100%=1.0, 80%=0.8, 50%=0.5)
  effort?: number;          // Person-days estimate
  riceScore?: number;       // Calculated: reach × impact × confidence ÷ effort

  // MoSCoW categorization (Phase 11-02 will assign)
  moscow?: 'must' | 'should' | 'could' | 'wont';

  metadata?: Record<string, any>;
}

/**
 * Filters for querying requirements
 */
export interface RequirementFilters {
  labels?: string[];
  priority?: 'high' | 'medium' | 'low';
  state?: 'open' | 'closed' | 'all';  // For GitHub Issues
}
