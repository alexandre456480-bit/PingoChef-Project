import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, debounceTime, switchMap, catchError, of, finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SITE_ORIGIN } from '../constants/site';
import { AdminApiService, AdminInvitation, InvitationPlanCode } from './admin-api.service';

@Component({
  selector: 'app-admin-invites',
  imports: [CommonModule, FormsModule],
  template: `
    <section class="admin-page-heading">
      <div><span class="admin-eyebrow">Acesso de clientes</span><h2>Convites</h2><p>Escolha quem pode criar uma conta no PingoChef.</p></div>
      <button class="admin-button" type="button" (click)="openCreate(createDialog)">Gerar convite</button>
    </section>
    <section class="admin-card admin-detail-card beta-settings">
      <div><h3>Acesso ao cadastro</h3><p>{{ beta() === null ? 'Configuração indisponível.' : beta() ? 'Novos cadastros exigem convite.' : 'O cadastro está aberto ao público.' }}</p></div>
      <button class="admin-button admin-button-outline" type="button" [disabled]="beta() === null" (click)="betaError=''; password=''; betaDialog.showModal()">{{ beta() ? 'Abrir cadastro' : 'Exigir convite' }}</button>
    </section>
    @if (stats(); as totals) {
      <dl class="invite-stats" aria-label="Resumo de convites">
        @for (metric of metrics; track metric.key) {
          <div class="admin-card"><dt>{{ metric.label }}</dt><dd>{{ totals[metric.key] }}</dd></div>
        }
      </dl>
    }
    <section class="admin-card admin-table-card">
      <div class="admin-table-controls">
        <label>Buscar<input type="search" [(ngModel)]="search" (ngModelChange)="changed()" placeholder="Nome ou e-mail"/></label>
        <label>Status<select [(ngModel)]="status" (ngModelChange)="changed()">
          <option value="">Todos</option>
          @for (state of states; track state) { <option [value]="state">{{ label(state) }}</option> }
        </select></label>
        <label>Ordem<select [(ngModel)]="sort" (ngModelChange)="changed()">
          <option value="recent">Mais recentes</option><option value="oldest">Mais antigos</option><option value="expiry">Validade</option>
        </select></label>
      </div>
      @if (error()) { <p class="admin-inline-error" role="alert">{{ error() }}</p> }
      @if (loading()) { <div class="admin-skeleton admin-table-loading" role="status" aria-label="Carregando convites"></div> }
      @else if (!rows().length) { <p class="admin-state">Nenhum convite encontrado.</p> }
      @else {
        <div class="admin-table-scroll"><table class="invite-table">
          <thead><tr><th>Código</th><th>Destinatário</th><th>Plano</th><th>Status</th><th>Criado em</th><th>Código expira em</th><th>Utilização</th><th>Ação</th></tr></thead>
          <tbody>
            @for (row of rows(); track row.id) {
              <tr>
                <th scope="row"><code>{{ row.code_hint || 'Legado' }}</code></th>
                <td data-label="Destinatário">{{ row.recipient_name || row.email || 'Sem destinatário' }}
                  @if (row.recipient_name && row.email) { <small>{{ row.email }}</small> }
                  @if (row.notes) { <small>{{ row.notes }}</small> }
                </td>
                <td data-label="Plano">{{ plans[row.plan_code || 'FREE'] }}
                  @if (row.plan_days; as days) { <small>{{ days }} {{ days === 1 ? 'dia' : 'dias' }} de acesso</small> }
                </td>
                <td data-label="Status"><span class="admin-badge invite-status" [attr.data-status]="row.status">{{ label(row.status) }}</span></td>
                <td data-label="Criado em">{{ row.created_at | date:'dd/MM/yyyy HH:mm' }}</td>
                <td data-label="Código expira em">{{ row.expires_at | date:'dd/MM/yyyy HH:mm' }}</td>
                <td data-label="Utilização">{{ row.consumed_at ? (row.consumed_at | date:'dd/MM/yyyy HH:mm') : '—' }}
                  @if (row.consumed_by) { <small>{{ row.consumed_by }}</small> }
                </td>
                <td data-label="Ação">@if (row.status === 'ISSUED') { <button type="button" class="admin-text-button" (click)="revoke(row)">Revogar</button> }</td>
              </tr>
            }
          </tbody>
        </table></div>
      }
      <div class="admin-pagination"><span>{{ total() }} convites · página {{ page }}</span><div>
        <button type="button" [disabled]="page<=1" (click)="go(page-1)">Anterior</button>
        <button type="button" [disabled]="page*25>=total()" (click)="go(page+1)">Próxima</button>
      </div></div>
    </section>

    <dialog #createDialog class="admin-card invite-dialog" aria-labelledby="invite-dialog-title" (close)="clearCode()">
      <h3 id="invite-dialog-title">Gerar convite</h3>
      @if (freshCode) {
        <div class="admin-code-once"><p>Copie agora. O código só aparece nesta tela.</p><code>{{ freshCode }}</code>
          @if (freshBenefit) { <p>{{ freshBenefit }}</p> }
          <button type="button" class="admin-button" (click)="copy(freshCode)">Copiar código</button>
          <button type="button" class="admin-button admin-button-outline" (click)="copyMessage()">Copiar mensagem para WhatsApp</button>
        </div>
      } @else {
        <form class="invite-form" (ngSubmit)="create()" #inviteForm="ngForm">
          <label>Estabelecimento ou destinatário <input [(ngModel)]="recipientName" name="recipientName" maxlength="120"/></label>
          <label>E-mail autorizado <input type="email" email [(ngModel)]="email" name="email" autocomplete="email" maxlength="254"/></label>
          <label>Observações internas <textarea [(ngModel)]="notes" name="notes" maxlength="500"></textarea></label>
          <label>Validade do código (dias)
            <input type="number" min="1" max="90" step="1" required [(ngModel)]="expiresInDays" name="days" aria-describedby="invite-validity-hint"/>
          </label>
          <small id="invite-validity-hint">Prazo para usar o código no cadastro.</small>
          <fieldset class="invite-benefit">
            <legend>Plano do convidado</legend>
            <label>Plano
              <select [(ngModel)]="planCode" name="planCode">
                @for (plan of planCodes; track plan) { <option [value]="plan">{{ plans[plan] }}</option> }
              </select>
            </label>
            @if (planCode !== 'FREE') {
              <label>Duração do plano (dias)
                <input type="number" min="1" max="365" step="1" required [(ngModel)]="planDays" name="planDays" aria-describedby="invite-plan-hint"/>
              </label>
              <small id="invite-plan-hint">A contagem começa no cadastro. Ao terminar, a conta volta ao Free.</small>
            }
          </fieldset>
          <button class="admin-button" type="submit" [disabled]="creating || inviteForm.invalid || !validDurations()">{{ creating ? 'Gerando…' : 'Gerar código' }}</button>
        </form>
      }
      @if (createError) { <p class="admin-inline-error" role="alert">{{ createError }}</p> }
      @if (copyStatus) { <p role="status">{{ copyStatus }}</p> }
      <button class="admin-text-button" type="button" [disabled]="creating" (click)="createDialog.close()">Fechar</button>
    </dialog>

    <dialog #betaDialog class="admin-card invite-dialog" aria-labelledby="beta-dialog-title" (close)="password=''">
      <h3 id="beta-dialog-title">{{ beta() ? 'Abrir o cadastro ao público' : 'Exigir convite no cadastro' }}</h3>
      <form class="invite-form" (ngSubmit)="toggleBeta(betaDialog)">
        <label>Confirme sua senha administrativa <input type="password" autocomplete="current-password" name="password" [(ngModel)]="password" required/></label>
        <button class="admin-button" type="submit" [disabled]="changing || !password">{{ changing ? 'Salvando…' : 'Confirmar' }}</button>
      </form>
      @if (betaError) { <p role="alert">{{ betaError }}</p> }
      <button class="admin-text-button" type="button" [disabled]="changing" (click)="betaDialog.close()">Cancelar</button>
    </dialog>
  `,
  styles: `
    .beta-settings { display:flex; flex-wrap:wrap; gap:.75rem; justify-content:space-between; align-items:center; margin-bottom:1rem; }
    .beta-settings p { margin-block:.35rem 0; }
    .invite-stats { display:grid; grid-template-columns:repeat(auto-fit,minmax(8rem,1fr)); gap:.65rem; }
    .invite-stats > div { padding:.85rem; }
    .invite-stats dd { margin:0; font-weight:750; font-size:1.45rem; }
    .invite-dialog { color:inherit; color-scheme:inherit; width:min(28rem,calc(100vw - 2rem)); padding:1.25rem; }
    .invite-dialog::backdrop { background:#160d17a9; }
    .invite-form { display:grid; gap:.7rem; }
    .invite-form label { display:grid; gap:.25rem; }
    .invite-form :is(input,textarea,select) { box-sizing:border-box; width:100%; font:inherit; padding:.45rem; }
    .invite-benefit { display:grid; gap:.55rem; margin:0; padding:.7rem; min-inline-size:0; border:1px solid color-mix(in srgb,currentColor 20%,transparent); border-radius:.6rem; }
    .invite-benefit legend { padding-inline:.3rem; font-weight:650; }
    .invite-table small { display:block; overflow-wrap:anywhere; }
    .invite-status[data-status='ISSUED'] { border:1px solid #46936c; }
    .invite-status[data-status='RESERVED'] { border:1px solid #a27730; }
    .invite-status[data-status='CONSUMED'] { border:1px solid #7662b8; }
    .invite-status[data-status='REVOKED'] { border:1px solid #b55666; }
    @media(max-width:42rem) {
      .invite-table { display:block; min-width:0; }
      .invite-table thead { position:absolute; width:1px; height:1px; clip-path:inset(50%); overflow:hidden; }
      .invite-table tbody { display:grid; gap:.75rem; }
      .invite-table tr { display:grid; padding:.55rem; border:1px solid color-mix(in srgb,currentColor 15%,transparent); border-radius:.6rem; }
      .invite-table :is(th,td) { display:block; padding:.35rem; }
      .invite-table td::before { content:attr(data-label) " "; font-weight:650; }
      .invite-table td:empty { display:none; }
    }
  `,
})
export class AdminInvitesComponent {
  private readonly api = inject(AdminApiService);
  private readonly destroy = inject(DestroyRef);
  private readonly requests = new Subject<void>();
  readonly rows = signal<AdminInvitation[]>([]);
  readonly total = signal(0);
  readonly stats = signal<ReturnTypeShape | null>(null);
  readonly beta = signal<boolean | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly states = ['ISSUED','RESERVED','CONSUMED','EXPIRED','REVOKED'];
  readonly plans = { FREE: 'Free', BASIC: 'Basic', MEDIUM: 'Medium', PRO: 'Pro' };
  readonly planCodes = Object.keys(this.plans) as InvitationPlanCode[];
  readonly metrics = [
    { key: 'total', label: 'Gerados' }, { key: 'issued', label: 'Disponíveis' },
    { key: 'reserved', label: 'Reservados' }, { key: 'consumed', label: 'Utilizados' },
    { key: 'expired', label: 'Expirados' }, { key: 'revoked', label: 'Revogados' },
  ] as const;
  email = ''; recipientName = ''; notes = ''; expiresInDays = 30;
  planCode: InvitationPlanCode = 'FREE'; planDays = 30;
  freshBenefit = '';
  creating = false; createError = ''; freshCode = ''; copyStatus = '';
  password = ''; changing = false; betaError = '';
  search = ''; status = ''; sort = 'recent'; page = 1;

  constructor() {
    this.api.registrationSettings().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: result => this.beta.set(result.data.privateBeta),
      error: () => this.beta.set(null),
    });
    this.requests.pipe(debounceTime(250), switchMap(() => {
      this.loading.set(true);
      this.error.set('');
      return this.api.invitations({ page: this.page, limit: 25, sort: this.sort,
        email: this.search.trim().length >= 2 ? this.search.trim() : null, status: this.status || null })
        .pipe(catchError(() => { this.error.set('Não foi possível carregar os convites.'); return of(null); }));
    }), takeUntilDestroyed(this.destroy)).subscribe(result => {
      this.loading.set(false);
      if (result) { this.rows.set(result.data); this.total.set(result.pagination?.total || 0); }
    });
    this.refresh();
  }

  private refresh() {
    this.requests.next();
    this.api.invitationStats().pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: data => this.stats.set(data), error: () => this.stats.set(null),
    });
  }
  changed() { this.go(1); }
  go(page: number) { this.page = page; this.requests.next(); }
  label(status: string) {
    return ({ ISSUED:'Disponível', RESERVED:'Reservado', CONSUMED:'Utilizado', EXPIRED:'Expirado', REVOKED:'Revogado' } as Record<string,string>)[status];
  }
  openCreate(dialog: HTMLDialogElement) {
    this.clearCode(); this.email = ''; this.recipientName = ''; this.notes = ''; this.expiresInDays = 30;
    this.planCode = 'FREE'; this.planDays = 30;
    dialog.showModal();
  }
  clearCode() { this.freshCode = ''; this.freshBenefit = ''; this.copyStatus = ''; this.createError = ''; }
  validDurations() {
    return Number.isInteger(this.expiresInDays) && this.expiresInDays >= 1 && this.expiresInDays <= 90 &&
      (this.planCode === 'FREE' || (Number.isInteger(this.planDays) && this.planDays >= 1 && this.planDays <= 365));
  }
  create() {
    if (this.creating || !this.validDurations()) return;
    this.creating = true; this.createError = '';
    this.api.createInvitation({ email: this.email.trim() || undefined, recipientName: this.recipientName.trim() || undefined,
      notes: this.notes.trim() || undefined, expiresInDays: this.expiresInDays,
      planCode: this.planCode, planDays: this.planCode === 'FREE' ? undefined : this.planDays })
      .pipe(takeUntilDestroyed(this.destroy), finalize(() => this.creating = false)).subscribe({
        next: result => {
          this.freshCode = result.code;
          this.freshBenefit = result.planDays ? ` O convite libera o plano ${this.plans[result.planCode]} por ${result.planDays} ${result.planDays === 1 ? 'dia' : 'dias'} a partir do cadastro.` : '';
          this.refresh();
        },
        error: () => this.createError = 'Não foi possível criar o convite. Confira os dados e tente novamente.',
      });
  }
  async copy(value: string) {
    try { await navigator.clipboard.writeText(value); this.copyStatus = 'Copiado.'; }
    catch { this.copyStatus = 'Não foi possível copiar automaticamente.'; }
  }
  copyMessage() { void this.copy(`Você foi convidado para o PingoChef. Acesse ${SITE_ORIGIN}/plans, inicie o cadastro pelo Free e use o código ${this.freshCode}.${this.freshBenefit}`); }
  revoke(row: AdminInvitation) {
    if (!window.confirm(`Revogar o convite ${row.code_hint || 'selecionado'}?`)) return;
    this.api.revokeInvitation(row.id).pipe(takeUntilDestroyed(this.destroy)).subscribe({
      next: () => this.refresh(), error: () => this.error.set('Não foi possível revogar este convite.'),
    });
  }
  toggleBeta(dialog: HTMLDialogElement) {
    if (this.changing || !this.password || this.beta() === null) return;
    const enabled = !this.beta();
    this.changing = true; this.betaError = '';
    this.api.reauthenticate(this.password).pipe(switchMap(() => this.api.updatePrivateBeta(enabled)),
      takeUntilDestroyed(this.destroy), finalize(() => { this.password = ''; this.changing = false; }))
      .subscribe({
        next: result => { this.beta.set(result.data.privateBeta); dialog.close(); },
        error: () => this.betaError = 'Não foi possível alterar o acesso ao cadastro. Confira sua senha e tente novamente.',
      });
  }
}

type ReturnTypeShape = Record<'total'|'issued'|'reserved'|'consumed'|'expired'|'revoked', number>;
