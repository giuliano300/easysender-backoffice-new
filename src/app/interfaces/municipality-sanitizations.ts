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
