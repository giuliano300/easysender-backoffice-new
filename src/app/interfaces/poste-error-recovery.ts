export interface PosteErrorRule {
  id: number; name: string; product?: string | null; function?: string | null; errorCode?: string | null;
  errorPattern: string; matchMode: 'exact' | 'contains'; classification: 'temporary' | 'final' | 'customer';
  recoveryAction: 'retry_same_step' | 'restart_from_step' | 'restart_workflow' | 'final_error';
  restartFunction?: string | null; restartState?: number | null; finalState: number;
  maxAttempts: number; delaySeconds: number; requiresVerification: boolean;
  allowsRiskyReplay: boolean; isActive: boolean; updatedAt: string; updatedBy: string;
}
export interface PosteErrorOccurrence {
  id: number; recipientId: number; product: string; function: string; errorCode?: string | null;
  errorMessage: string; ruleId?: number | null; status: string; occurredAt: string;
}
export interface PosteRecoveryJob {
  id: string; occurrenceId: number; ruleId: number; recipientId: number; product: string;
  failedFunction: string; recoveryAction: string; restartFunction: string; restartState: number; status: string;
  attemptNumber: number; maxAttempts: number; requiresVerification: boolean; verificationStatus: string;
  verificationNote?: string | null; createdAt: string; notBefore: string; error?: string | null;
}
export interface PosteErrorRecoveryDashboard { rules: PosteErrorRule[]; occurrences: PosteErrorOccurrence[]; jobs: PosteRecoveryJob[]; }
export type SavePosteErrorRule = Omit<PosteErrorRule, 'id' | 'updatedAt' | 'updatedBy'>;
