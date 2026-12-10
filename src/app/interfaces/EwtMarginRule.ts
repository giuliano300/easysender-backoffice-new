export interface EwtMarginRule {
  id?: number;
  productCode: string;
  calculationType: 'percentage' | 'fixed';
  value: number;
  netOfVat: boolean;
  isActive: boolean;
  configured: boolean;
  updatedAt?: string;
}
