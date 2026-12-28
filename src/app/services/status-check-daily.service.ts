import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../../main';
import { StatusCheckDaily, StatusCheckRunDetails, StatusCheckRunFilter, StatusRecognitionIssues } from '../interfaces/status-check-daily';

export interface AgolCommunication { id: number; recipientId: number; objectType: string; trackingCode: string; status: string; latestCode?: string; latestMessage?: string; latestOutcomeAt?: string; shipmentDate: string; shipmentCode?: string; recipientName: string; userName: string; }

export interface StaleLiveCheckTarget {
  id: number;
  product: string;
  code?: string | null;
  requestId?: string | null;
  recipientName?: string | null;
  shipmentDate?: string;
  city?: string | null;
  province?: string | null;
  previousStatus?: string | null;
  previousStatusCode?: string | null;
  lastStatusAt?: string;
  maximumDays?: number;
  elapsedDays?: number;
}

export interface StaleLiveCheckTargets {
  targets: StaleLiveCheckTarget[];
  unsupported: number;
  outsideWindow: number;
}

@Injectable({ providedIn: 'root' })
export class StatusCheckDailyService {
  private readonly apiUrl = API_URL + 'StatusCheckDaily';
  constructor(private readonly http: HttpClient) {}
  get(date: string, pageIndex: number, pageSize: number, runFilter?: StatusCheckRunFilter): Observable<StatusCheckDaily> {
    const params: Record<string, string | number | boolean> = { date, pageIndex, pageSize, includeStaleCount: false };
    if (runFilter) params['runFilter'] = runFilter;
    return this.http.get<StatusCheckDaily>(this.apiUrl, { params });
  }
  getDetails(id: number): Observable<StatusCheckRunDetails> { return this.http.get<StatusCheckRunDetails>(`${this.apiUrl}/${id}/details`); }
  getAgolCommunications(pageIndex: number, pageSize: number): Observable<{ data: AgolCommunication[]; totalCount: number }> { return this.http.get<{ data: AgolCommunication[]; totalCount: number }>(`${this.apiUrl}/agol-communications`, { params: { pageIndex, pageSize } }); }
  getAgolDeposited(pageIndex: number, pageSize: number): Observable<{ data: AgolCommunication[]; totalCount: number }> { return this.http.get<{ data: AgolCommunication[]; totalCount: number }>(`${this.apiUrl}/agol-communications`, { params: { pageIndex, pageSize, inGiacenza: true } }); }
  getStale(pageIndex: number, pageSize: number, manualOnly: boolean): Observable<StatusRecognitionIssues> {
    return this.http.get<StatusRecognitionIssues>(`${this.apiUrl}/stale`, { params: { pageIndex, pageSize, manualOnly } });
  }
  getStaleLiveCheckTargets(manualOnly: boolean): Observable<StaleLiveCheckTargets> {
    return this.http.get<StaleLiveCheckTargets>(`${this.apiUrl}/stale/live-check-targets`, { params: { manualOnly } });
  }
  exportStale(manualOnly: boolean): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/stale/export`, { params: { manualOnly }, responseType: 'blob' });
  }
  retry(id: number): Observable<{ message: string; queuedRecipients: number; excludedRecipients: number; }> {
    return this.http.post<{ message: string; queuedRecipients: number; excludedRecipients: number; }>(`${this.apiUrl}/${id}/retry`, {});
  }
  retryShipment(id: number, recipientId: number): Observable<{ message: string; recipientId: number; }> {
    return this.http.post<{ message: string; recipientId: number; }>(`${this.apiUrl}/${id}/retry/${recipientId}`, {});
  }
}
