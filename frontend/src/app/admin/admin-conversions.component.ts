import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Subject, catchError, finalize, switchMap } from 'rxjs';
import { AdminApiService, AdminFilter, ConversionMetrics, ConversionReport } from './admin-api.service';
import { AdminChartComponent } from './admin-chart.component';
import { safeCsvCell } from './admin-csv';
import { customFilter, presetFilter } from './admin-filter';

const zone = 'America/Sao_Paulo';
const periods = [['today','Hoje'],['yesterday','Ontem'],['7','Últimos 7 dias'],['15','Últimos 15 dias'],
  ['30','Últimos 30 dias'],['90','Últimos 90 dias'],['custom','Personalizado']];
const metrics: { key: Exclude<keyof ConversionMetrics, 'funnel'>; label: string; unit?: string }[] = [
  { key: 'views', label: 'Visualizações' }, { key: 'visitors', label: 'Visitantes únicos estimados' },
  { key: 'ctas', label: 'Cliques nos CTAs' }, { key: 'started', label: 'Formulários iniciados' },
  { key: 'completed', label: 'Formulários concluídos' }, { key: 'clicked', label: 'Cliques para o WhatsApp' },
  { key: 'conversionRate', label: 'Taxa de conversão', unit: '%' },
  { key: 'abandonRate', label: 'Abandono do formulário', unit: '%' },
  { key: 'avgSeconds', label: 'Tempo médio de interação', unit: ' s' },
];
const sections = [
  ['source','Origens de tráfego'],['campaign','Campanhas UTM'],['device','Dispositivos'],
  ['scroll_depth','Profundidade de navegação'],['cta_click','Ranking dos CTAs'],['schedule','Dias e horários de maior volume'],
];
const sectionLabels: Record<string, string> = {
  direct: 'Direto', referral: 'Referência externa', mobile: 'Celular', tablet: 'Tablet', desktop: 'Computador',
  hero: 'Abertura', personalizacao: 'Personalização', final: 'Chamada final',
};

@Component({
  selector: 'app-admin-conversions',
  imports: [FormsModule, DecimalPipe, AdminChartComponent],
  templateUrl: './admin-conversions.component.html',
  styles: [`
    .conversion-report { display:grid; gap:18px; }
    .conversion-report .admin-filter { margin-bottom:0; }
    .conversion-report .admin-metrics-grid { margin:0; }
    .conversion-report h2,.conversion-report h3 { margin:0 0 8px; }
    .conversion-report p { margin:6px 0; }
    .conversion-report .spark { inline-size:100%; max-inline-size:128px; block-size:8px; accent-color:#b84316; }
    .conversion-report small { color:var(--ad-muted); }
    .conversion-report .scroll-table { max-height:360px; overflow:auto; }
    .conversion-report table { width:100%; border-collapse:collapse; text-align:left; font-size:.84rem; }
    .conversion-report :is(td,th) { padding:7px 5px; overflow-wrap:anywhere; border-bottom:1px solid var(--ad-line); }
    .conversion-report tr:focus-visible { outline:2px solid #9e3219; }
    .conversion-report .admin-chart { overflow-x:auto; }
  `]
})
export class AdminConversionsComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly destroy = inject(DestroyRef);
  private readonly requests = new Subject<Parameters<AdminApiService['conversions']>[0]>();
  readonly report = signal<ConversionReport | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly periods = periods;
  readonly metrics = metrics;
  readonly sections = sections;
  readonly stages = ['Sessões visitantes','Viram o formulário','Iniciaram o formulário','Concluíram o formulário','Clicaram para o WhatsApp'];
  readonly chartSeries = computed(() => (this.report()?.series ?? []).flatMap(point => [
    { bucket: point.bucket, metric: 'visitors', value: point.visitors },
    { bucket: point.bucket, metric: 'clicks', value: point.clicks },
  ]));
  readonly breakdowns = computed(() => new Map(sections.map(([key]) =>
    [key, (this.report()?.breakdowns ?? []).filter(row => row.section === key)])));
  readonly sources = signal<string[]>([]);
  readonly campaigns = signal<string[]>([]);
  period = '30';
  from = '';
  to = '';
  source = '';
  campaign = '';
  device = '';
  filter: AdminFilter = presetFilter('last30');

  ngOnInit(): void {
    this.requests.pipe(switchMap(query => {
      this.loading.set(true);
      this.error.set('');
      this.report.set(null);
      return this.api.conversions(query).pipe(
        catchError(() => { this.error.set('Não foi possível carregar as conversões.'); return EMPTY; }),
        finalize(() => this.loading.set(false))
      );
    }), takeUntilDestroyed(this.destroy)).subscribe(data => {
      this.sources.set(data.sources);
      this.campaigns.set(data.campaigns);
      this.report.set(data);
    });
    this.load();
  }

  load(): void {
    try {
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (this.period === 'today' || this.period === 'yesterday') this.filter = presetFilter(this.period, zone);
      else {
        const start = new Date(today + 'T00:00:00Z');
        start.setUTCDate(start.getUTCDate() - Number(this.period) + 1);
        const first = this.period === 'custom' ? this.from : start.toISOString().slice(0, 10);
        this.filter = customFilter('range', first, this.period === 'custom' ? this.to : today, zone, 'previous');
      }
      if (Date.parse(this.filter.to) - Date.parse(this.filter.from) > 90 * 86400000) {
        this.error.set('Selecione um intervalo de até 90 dias.');
        return;
      }
      this.filter = { ...this.filter, granularity: 'day' };
      this.requests.next({ from: this.filter.from, to: this.filter.to, source: this.source, campaign: this.campaign, device: this.device });
    } catch {
      this.error.set('Informe um período válido, sem datas futuras.');
    }
  }

  percentage(numerator: number, denominator: number): number | null {
    return denominator ? 100 * numerator / denominator : null;
  }

  label(section: string, value: string): string {
    if (section === 'device' || section === 'source') return sectionLabels[value] ?? value;
    if (section === 'cta_click') return value === 'mobile' ? 'Barra móvel' : sectionLabels[value] ?? value;
    if (section === 'scroll_depth') return value + '%';
    if (section === 'schedule') {
      const [day, hour] = value.split(':');
      return ['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'][Number(day) - 1] + ' · ' + hour + 'h';
    }
    return value || 'Sem campanha';
  }

  exportCsv(): void {
    const report = this.report();
    if (!report || this.error()) return;
    const rows: unknown[][] = [
      ['Grupo','Indicador','Valor','Comparação ou cliques'],
      ['Filtro','Intervalo',this.filter.from,this.filter.to],
      ...metrics.map(({ key, label }) => ['Indicadores', label, report.current[key], report.previous[key]]),
      ...this.stages.map((stage, i) => ['Funil',stage,report.current.funnel[i],report.previous.funnel[i]]),
      ...report.series.map(row => ['Evolução',row.bucket,row.visitors,row.clicks]),
      ...report.breakdowns.map(row => [sections.find(([key]) => key === row.section)?.[1],this.label(row.section,row.label),row.visits,row.clicks])
    ];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(safeCsvCell).join(';')).join('\r\n')],
      { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pingochef-conversoes.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
