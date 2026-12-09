import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../../main';
import { Star7Job } from '../interfaces/star7-utility';

@Injectable({ providedIn: 'root' })
export class Star7UtilityService {
  private readonly url = `${API_URL}Utility/Star7`;
  constructor(private readonly http: HttpClient) {}

  start(startDate: string, endDate: string, batchSize: number): Observable<Star7Job> {
    return this.http.post<Star7Job>(`${this.url}/jobs`, { startDate, endDate, batchSize });
  }

  get(id: string): Observable<Star7Job> {
    return this.http.get<Star7Job>(`${this.url}/jobs/${encodeURIComponent(id)}`);
  }

  cancel(id: string): Observable<void> {
    return this.http.post<void>(`${this.url}/jobs/${encodeURIComponent(id)}/cancel`, {});
  }

  download(id: string): Observable<Blob> {
    return this.http.get(`${this.url}/jobs/${encodeURIComponent(id)}/download`, { responseType: 'blob' });
  }
}
