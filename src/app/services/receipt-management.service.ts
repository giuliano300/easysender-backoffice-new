import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../main';
import { ReceiptManagementFilter, ReceiptManagementPage, ReceiptReview } from '../interfaces/receipt-management';

@Injectable({ providedIn: 'root' })
export class ReceiptManagementService {
  private readonly apiUrl = API_URL + 'ReceiptManagement';

  constructor(private readonly http: HttpClient) {}

  get(filter: ReceiptManagementFilter): Observable<ReceiptManagementPage> {
    let params = new HttpParams()
      .set('pageIndex', filter.pageIndex)
      .set('pageSize', filter.pageSize);
    if (filter.source) params = params.set('source', filter.source);
    if (filter.status) params = params.set('status', filter.status);
    if (filter.search?.trim()) params = params.set('search', filter.search.trim());
    if (filter.dateFrom) params = params.set('dateFrom', filter.dateFrom);
    if (filter.dateTo) params = params.set('dateTo', filter.dateTo);
    return this.http.get<ReceiptManagementPage>(this.apiUrl, { params });
  }

  retry(source: string, id: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${source}/${id}/retry`, {});
  }

  ignore(source: string, id: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${source}/${id}/ignore`, {});
  }

  requestOcr(source: string, id: number): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${source}/${id}/ocr`, {});
  }

  review(source: string, id: number, value: ReceiptReview): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${source}/${id}/review`, value);
  }
}
