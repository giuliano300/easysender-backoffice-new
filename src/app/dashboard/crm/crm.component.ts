import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, EMPTY, exhaustMap, timer } from 'rxjs';
import { DashboardService } from '../../services/dashboard.service';
import { Router } from '@angular/router';
import { GetDashboardStats } from '../../interfaces/GetDashboardStats';

type DashboardPeriod = 'today' | 'week' | 'month' | 'previous-month';
type DashboardMetric = 'sends' | 'errors';

@Component({
    selector: 'app-crm',
    imports: [DatePipe, DecimalPipe],
    templateUrl: './crm.component.html',
    styleUrl: './crm.component.scss'
})
export class CrmComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly dashboardService = inject(DashboardService);
  private readonly destroyRef = inject(DestroyRef);
  private stats?: GetDashboardStats;

  updatedAt?: Date;
  loadFailed = false;
  readonly metrics = [
    { id: 'sends', title: 'Spedizioni inviate', icon: 'ri-send-plane-2-line', action: 'Apri inviate di oggi' },
    { id: 'errors', title: 'Spedizioni in errore', icon: 'ri-error-warning-line', action: 'Apri errori di oggi' }
  ] as const;
  readonly axisSteps = [1, .75, .5, .25, 0];
  readonly periods = [
    { id: 'today', label: 'Oggi', sends: 'daySend', errors: 'dayErrors' },
    { id: 'week', label: 'Ultimi 7 giorni', sends: 'weekSend', errors: 'weekErrors' },
    { id: 'month', label: 'Mese corrente', sends: 'monthSend', errors: 'monthErrors' },
    { id: 'previous-month', label: 'Mese precedente', sends: 'previousMonthSends', errors: 'previousMonthErrors' }
  ] as const;
  readonly stages = [
    { value: 'att', title: 'In attesa', icon: 'ri-time-line', state: 0, productTypes: undefined },
    { value: 'acc', title: 'Accettate online', icon: 'ri-inbox-archive-line', state: 9, productTypes: undefined },
    { value: 'val', title: 'Documenti validati', icon: 'ri-file-check-line', state: 11, productTypes: undefined },
    { value: 'ins', title: 'In attesa di presa in carico', icon: 'ri-send-plane-line', state: 1, productTypes: [1, 4, 5, 6, 8, 9] }
  ] as const;

  ngOnInit(): void {
    timer(0, 5000).pipe(
      exhaustMap(() => this.dashboardService.getDashboard().pipe(
        catchError(() => {
          this.loadFailed = true;
          return EMPTY;
        })
      )),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(stats => {
      this.stats = stats;
      this.updatedAt = new Date();
      this.loadFailed = false;
    });
  }

  get volumeCharts() {
    return this.metrics.map(metric => {
      const bars = this.periods.map(period => ({
        id: period.id, label: period.label, value: this.stats?.[period[metric.id]] ?? 0
      }));
      const max = Math.max(4, ...bars.map(bar => bar.value));
      const magnitude = 10 ** Math.floor(Math.log10(max / 4));
      const scale = Math.max(4, Math.ceil(max / (4 * magnitude)) * 4 * magnitude);
      return { ...metric, bars, scale, today: bars[0].value };
    });
  }

  get stageBars() {
    return this.stages.map(stage => ({ ...stage, count: this.stats?.[stage.value] ?? 0 }));
  }

  get stageScale(): number {
    return Math.max(1, ...this.stageBars.map(stage => stage.count));
  }

  openPeriod(period: DashboardPeriod, metric: DashboardMetric): void {
    this.goToSends(period, metric === 'errors' ? -1 : undefined);
  }

  goToSends(
    period: DashboardPeriod | undefined,
    currentState?: number,
    productTypes?: readonly number[]
  ): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(today);
    const end = new Date(today);

    if (period === 'week') start.setDate(start.getDate() - 6);
    if (period === 'month') start.setDate(1);
    if (period === 'previous-month') {
      start.setMonth(start.getMonth() - 1, 1);
      end.setDate(0);
    }

    this.router.navigate(['/sends'], {
      queryParams: {
        ...(currentState !== undefined && { currentState }),
        ...(productTypes?.length && { productTypes: productTypes.join(',') }),
        ...(currentState === -1 && period && { errorPeriod: period }),
        ...(period
          ? { startDate: this.toQueryDate(start), endDate: this.toQueryDate(end) }
          : { allDates: true })
      }
    });
  }

  private toQueryDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }



}
