import { DatePipe } from '@angular/common';
import { Component, EventEmitter, Output, computed, inject } from '@angular/core';
import { LucideChartNoAxesCombined, LucideCrown, LucideDynamicIcon, LucideLayoutTemplate, LucideList,
  LucidePackage, LucideQrCode, LucideTag } from '@lucide/angular';
import { AuthService } from '../../../../services/auth.service';
import { settingsSupportLink } from './settings-contact';

interface PlanSnapshot {
  plan?: { code: string; name: string } | null;
  subscription?: {
    status: string;
    assignmentSource?: string;
    startedAt?: string;
    currentPeriodStart?: string;
    currentPeriodEnd?: string;
    invitationPlanEndsAt?: string | null;
  } | null;
  accountActive?: boolean;
  entitlements?: Record<string, boolean | number>;
  usage?: Partial<Record<'products' | 'categories', number>>;
}

const subscriptionStatus: Record<string, string> = {
  active: 'Ativa', trialing: 'Em teste', past_due: 'Pendente', grace: 'Em carência',
  suspended: 'Suspensa', canceled: 'Cancelada', expired: 'Expirada', incomplete: 'Incompleta',
};
const resources = [
  { key: 'products', limit: 'MAX_PRODUCTS', label: 'Produtos', icon: LucidePackage },
  { key: 'categories', limit: 'MAX_CATEGORIES', label: 'Categorias', icon: LucideList },
] as const;

@Component({
  selector: 'app-settings-plan',
  imports: [DatePipe, LucideDynamicIcon],
  template: `
    @let current = snapshot();
    <section class="settings-card settings-plan-hero" [attr.data-plan]="current?.plan?.code">
      <div class="settings-identity">
        <span class="settings-icon"><svg [lucideIcon]="planIcon" [size]="24" aria-hidden="true"></svg></span>
        <div><h3>{{ current?.plan?.name || 'Plano indisponível' }}</h3><p>Plano atribuído à sua empresa</p></div>
      </div>
      <dl class="settings-facts">
        <div><dt>Assinatura</dt><dd>{{ status(current?.subscription?.status) }}</dd></div>
        <div><dt>Conta</dt><dd>{{ current?.accountActive === true ? 'Ativa' : current?.accountActive === false ? 'Inativa' : 'Indisponível' }}</dd></div>
        @if (current?.subscription?.assignmentSource === 'ADMIN_GRANT') {
          <div><dt>Origem</dt><dd>Concessão administrativa</dd></div>
        }
        @if (current?.subscription?.currentPeriodStart; as start) {
          <div><dt>Início da vigência</dt><dd>{{ start | date:'dd/MM/yyyy' }}</dd></div>
        } @else {
          @if (current?.subscription?.startedAt; as start) {
            <div><dt>Assinatura iniciada em</dt><dd>{{ start | date:'dd/MM/yyyy' }}</dd></div>
          }
        }
        @if (current?.subscription?.currentPeriodEnd; as end) {
          <div><dt>Fim da vigência</dt><dd>{{ end | date:'dd/MM/yyyy' }}</dd></div>
        }
        @if (current?.subscription?.invitationPlanEndsAt; as end) {
          <div><dt>Acesso pelo convite até</dt><dd>{{ end | date:'dd/MM/yyyy HH:mm' }}</dd></div>
        }
      </dl>
      <div class="settings-actions">
        <button type="button" class="settings-button primary" (click)="compare.emit()">Comparar planos</button>
        <a [href]="planChange">Solicitar mudança de plano</a>
      </div>
    </section>
    <section class="settings-card">
      <h3>Utilização do plano</h3>
      <div class="settings-usage">
        @for (row of usage(); track row.key) {
          <div class="settings-meter" [attr.data-state]="row.state">
            <div class="settings-meter-label">
              <span><svg [lucideIcon]="row.icon" [size]="17" aria-hidden="true"></svg>{{ row.label }}</span>
              @if (row.limit !== null && row.used !== null) { <strong>{{ row.used }} / {{ row.limit }}</strong> }
            </div>
            @if (row.percent !== null) {
              <progress [value]="row.percent" max="100" [attr.aria-label]="'Capacidade usada de ' + row.label"
                [attr.aria-valuetext]="row.used + ' de ' + row.limit"></progress>
            }
            <p>{{ row.note }}</p>
          </div>
        }
      </div>
    </section>
    <section class="settings-card">
      <h3>Recursos disponíveis</h3>
      <ul class="settings-benefits">
        @for (benefit of benefits(); track benefit.label) {
          <li>
            <svg [lucideIcon]="benefit.icon" [size]="19" aria-hidden="true"></svg>
            <div><strong>{{ benefit.label }}</strong><p>{{ benefit.detail }}</p></div>
          </li>
        }
      </ul>
    </section>
  `,
})
export class SettingsPlanComponent {
  private readonly auth = inject(AuthService);
  @Output() compare = new EventEmitter<void>();
  readonly planIcon = LucideCrown;
  readonly planChange = settingsSupportLink('PingoChef – Mudança de plano');
  readonly snapshot = computed<PlanSnapshot | null>(() => this.auth.account());
  readonly usage = computed(() => resources.map(resource => {
    const current = this.snapshot();
    const limit = count(current?.entitlements?.[resource.limit]);
    const used = count(current?.usage?.[resource.key]);
    if (limit === 0) return { ...resource, limit, used, percent: null, state: 'excluded', note: 'Não incluído no plano' };
    if (limit === null || used === null) return { ...resource, limit, used, percent: null, state: 'unknown', note: 'Capacidade temporariamente indisponível' };
    const remaining = Math.max(0, limit - used);
    const percent = Math.min(100, used / limit * 100);
    const state = remaining === 0 ? 'full' : percent >= 80 ? 'near' : 'normal';
    const note = state === 'full' ? 'Limite atingido · 0 disponíveis' : state === 'near'
      ? `Próximo do limite · ${remaining} disponíveis` : `${remaining} disponíveis`;
    return { ...resource, limit, used, percent, state, note };
  }));
  readonly benefits = computed(() => {
    const e = this.snapshot()?.entitlements ?? {};
    const availability = (key: string) => e[key] === true ? 'Incluído' : e[key] === false ? 'Não incluído' : 'Indisponível';
    return [
      { label: 'Analytics', icon: LucideChartNoAxesCombined,
        detail: e['ANALYTICS_EXPORT'] === true ? 'Completo · exportação de estatísticas'
          : e['ANALYTICS_ADVANCED'] === true ? 'Avançado' : e['ANALYTICS_BASIC'] === true ? 'Básico' : availability('ANALYTICS_BASIC') },
      { label: 'QR Code', icon: LucideQrCode,
        detail: e['QR_GENERATOR'] === true && e['QR_CUSTOMIZATION'] === true ? 'Incluído · personalizável' : availability('QR_GENERATOR') },
      { label: 'Temas para publicação', icon: LucideLayoutTemplate, detail: e['THEMATIC_TEMPLATES'] === true ? 'Todos os temas' : 'Vitrine Viva e Vidro Líquido' },
      { label: 'Remoção da marca PingoChef', icon: LucideTag, detail: availability('REMOVE_PINGOCHEF_BRANDING') },
    ];
  });

  status(value?: string) { return (value && subscriptionStatus[value]) || 'Indisponível'; }
}

function count(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
