// Decision context accompanies a rule; it never substitutes for observed behavior.
export interface DecisionStory {
  rule: string;
  reason: string;
  record?: {
    trigger: string;
    alternatives: string;
    evidence: string;
    cost: string;
    outcome: string;
    revisit: string;
    owner?: string;
    reviewDate?: string;
  };
}
