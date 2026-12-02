export interface EvaluateMunicipalitySanitization {
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  province: string;
  sourceZipCode: string;
  zipCode: string;
  context?: string | null;
}

export interface MunicipalitySanitizationEvaluation {
  isEligible: boolean;
  requiresConfirmation: boolean;
  isAlreadyRegistered: boolean;
  message: string;
  officialMunicipality?: string | null;
  expectedMunicipality?: string | null;
}

export interface MunicipalitySanitizationRule {
  id: number;
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  province: string;
  zipCode: string;
  isActive: boolean;
  updatedAt: string;
  updatedBy?: string | null;
}

export interface MunicipalitySanitizationVersion {
  id: number;
  ruleId: number;
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  previousSanitizedMunicipality?: string | null;
  province: string;
  zipCode: string;
  status: string;
  context?: string | null;
  createdAt: string;
  createdBy?: string | null;
  rolledBackAt?: string | null;
  rolledBackBy?: string | null;
}

export interface MunicipalitySanitizationStatus {
  activeRules: MunicipalitySanitizationRule[];
  recentVersions: MunicipalitySanitizationVersion[];
}

export interface MunicipalitySanitizationCsvCandidate {
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  province: string;
  sourceZipCode: string;
  occurrences: number;
}

export interface MunicipalitySanitizationCsvPreview {
  fileName: string;
  totalRows: number;
  alreadyRegisteredCount: number;
  candidates: MunicipalitySanitizationCsvCandidate[];
}

export interface ApplyMunicipalitySanitizationCsvResult {
  insertedCount: number;
  alreadyRegisteredCount: number;
  errors: string[];
}

export interface ApplyMunicipalitySanitizationCsvItem {
  sourceMunicipality: string;
  sanitizedMunicipality: string;
  sourceZipCode: string;
  province: string;
  isManual: boolean;
}

export type MunicipalityReviewStatus = 'pending' | 'correct' | 'incorrect' | 'all';

export interface MunicipalitySanitizationReview {
  id: number;
  ruleId: number;
  recipientId: number;
  operationId: number;
  shipmentCode?: string | null;
  recipientName?: string | null;
  originalMunicipality: string;
  sanitizedMunicipality: string;
  province: string;
  zipCode: string;
  applicationContext: string;
  appliedAt: string;
  reviewStatus: string;
  reviewedAt?: string | null;
  reviewedBy?: string | null;
  reviewNote?: string | null;
}

export interface MunicipalitySanitizationReviewPage {
  pendingCount: number;
  correctCount: number;
  incorrectCount: number;
  totalCount: number;
  page: number;
  pageSize: number;
  items: MunicipalitySanitizationReview[];
}
