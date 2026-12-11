export interface ReceiptManagementItem {
  id: number;
  source: 'new' | 'old';
  sourceLabel: string;
  site: string;
  fileName: string;
  codeIndex0?: string | null;
  remotePath: string;
  sizeBytes: number;
  remoteModifiedAtUtc: string;
  status: string;
  matchedEntityId?: number | null;
  lastCheckedAtUtc: string;
  importedAtUtc?: string | null;
  attempts: number;
  message?: string | null;
  ocrStatus?: string | null;
  ocrMethod?: string | null;
  ocrText?: string | null;
  ocrProcessedAtUtc?: string | null;
  ocrError?: string | null;
  ocrSender?: string | null;
  ocrRecipient?: string | null;
  ocrDocumentDate?: string | null;
  ocrReferenceCode?: string | null;
  ocrOutcomeReason?: string | null;
  ocrConfidence?: number | null;
  isReviewed: boolean;
  operatorNotes?: string | null;
  reviewedBy?: string | null;
  reviewedAtUtc?: string | null;
}

export interface ReceiptReview {
  ocrSender?: string | null;
  ocrRecipient?: string | null;
  ocrDocumentDate?: string | null;
  ocrReferenceCode?: string | null;
  ocrOutcomeReason?: string | null;
  ocrConfidence?: number | null;
  isReviewed: boolean;
  operatorNotes?: string | null;
}

export interface ReceiptManagementSource {
  key: 'new' | 'old';
  label: string;
  site: string;
  available: boolean;
  error?: string | null;
  totalCount: number;
  counts: Record<string, number>;
}

export interface ReceiptManagementPage {
  generatedAt: string;
  data: ReceiptManagementItem[];
  totalCount: number;
  pageIndex: number;
  pageSize: number;
  sources: ReceiptManagementSource[];
  totals: Record<string, number>;
}

export interface ReceiptManagementFilter {
  source?: string;
  status?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  pageIndex: number;
  pageSize: number;
}
