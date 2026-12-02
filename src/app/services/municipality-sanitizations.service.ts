import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../../main';
import {
  EvaluateMunicipalitySanitization,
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
  rollback(id: number): Observable<void> { return this.http.post<void>(`${this.url}/versions/${id}/rollback`, {}); }
}
