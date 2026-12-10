import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../../main';
import { PosteErrorOccurrence, PosteErrorRecoveryDashboard, PosteErrorRule, PosteRecoveryJob, SavePosteErrorRule } from '../interfaces/poste-error-recovery';

@Injectable({ providedIn: 'root' })
export class PosteErrorRecoveryService {
  private readonly base = API_URL + 'poste-error-recovery';
  constructor(private readonly http: HttpClient) {}
  dashboard(): Observable<PosteErrorRecoveryDashboard> { return this.http.get<PosteErrorRecoveryDashboard>(`${this.base}/dashboard`); }
  createRule(rule: SavePosteErrorRule): Observable<PosteErrorRule> { return this.http.post<PosteErrorRule>(`${this.base}/rules`, rule); }
  updateRule(id: number, rule: SavePosteErrorRule): Observable<PosteErrorRule> { return this.http.put<PosteErrorRule>(`${this.base}/rules/${id}`, rule); }
  deleteRule(id: number): Observable<void> { return this.http.delete<void>(`${this.base}/rules/${id}`); }
  applyRule(occurrenceId: number, ruleId: number): Observable<PosteRecoveryJob | null> { return this.http.post<PosteRecoveryJob | null>(`${this.base}/occurrences/${occurrenceId}/apply-rule/${ruleId}`, {}); }
  applyRuleToExisting(ruleId: number): Observable<{ matched: number; applied: number }> {
    return this.http.post<{ matched: number; applied: number }>(`${this.base}/rules/${ruleId}/apply-existing`, {});
  }
  verify(jobId: string, outcome: string, note: string): Observable<PosteRecoveryJob> { return this.http.post<PosteRecoveryJob>(`${this.base}/jobs/${jobId}/verification`, { outcome, note }); }
  markCustomerError(occurrenceId: number, updateRule = true, note = ''): Observable<PosteErrorOccurrence> {
    return this.http.post<PosteErrorOccurrence>(`${this.base}/occurrences/${occurrenceId}/customer-error`, { updateRule, note });
  }
}
