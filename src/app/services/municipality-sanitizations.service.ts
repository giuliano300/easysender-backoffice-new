import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../../main';
import {
  EvaluateMunicipalitySanitization,
  ApplyMunicipalitySanitizationCsvItem,
  ApplyMunicipalitySanitizationCsvResult,
  MunicipalitySanitizationCsvPreview,
  MunicipalityReviewStatus,
  MunicipalitySanitizationReviewPage,
  MunicipalitySanitizationEvaluation,
  MunicipalitySanitizationRule,
  MunicipalitySanitizationStatus
} from '../interfaces/municipality-sanitizations';

@Injectable({ providedIn: 'root' })
export class MunicipalitySanitizationsService {
  private readonly url = API_URL + 'MunicipalitySanitizations';
  constructor(private readonly http: HttpClient) {}
  get(): Observable<MunicipalitySanitizationStatus> { return this.http.get<MunicipalitySanitizationStatus>(this.url); }
  evaluate(value: EvaluateMunicipalitySanitization): Observable<MunicipalitySanitizationEvaluation> {
    return this.http.post<MunicipalitySanitizationEvaluation>(`${this.url}/evaluate`, value);
  }
  apply(value: EvaluateMunicipalitySanitization): Observable<MunicipalitySanitizationRule> {
    return this.http.post<MunicipalitySanitizationRule>(`${this.url}/apply`, value);
  }
  previewCsv(): Observable<MunicipalitySanitizationCsvPreview> {
    return this.http.post<MunicipalitySanitizationCsvPreview>(`${this.url}/csv/preview`, {});
  }
  applyCsv(fileName: string, items: ApplyMunicipalitySanitizationCsvItem[]): Observable<ApplyMunicipalitySanitizationCsvResult> {
    return this.http.post<ApplyMunicipalitySanitizationCsvResult>(`${this.url}/csv/apply`, { fileName, items });
  }
  getReviews(status: MunicipalityReviewStatus, page: number, pageSize = 20): Observable<MunicipalitySanitizationReviewPage> {
    return this.http.get<MunicipalitySanitizationReviewPage>(`${this.url}/reviews`, { params: { status, page, pageSize } });
  }
  evaluateReview(id: number, status: 'correct' | 'incorrect', note?: string | null): Observable<void> {
    return this.http.post<void>(`${this.url}/reviews/${id}/evaluate`, { status, note });
  }
  rollback(id: number): Observable<void> { return this.http.post<void>(`${this.url}/versions/${id}/rollback`, {}); }
}
