import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { ChangeDetectorRef, Component, DestroyRef, EventEmitter, Output, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { API_BASE_URL } from '../../../../constants/api';
import { settingsSupportEmail, settingsSupportLink } from './settings-contact';

@Component({
  selector: 'app-settings-support',
  imports: [FormsModule, RouterLink],
  template: `
    <section class="settings-card settings-help">
      <div>
        <h3>Como podemos ajudar?</h3>
        <p>Reveja o tutorial do painel ou conte à equipe o que está acontecendo.</p>
      </div>
      <img src="/assets/mascots/pingochef_atendimento.webp" width="96" height="96" alt="" loading="lazy" />
    </section>
    <section class="settings-card">
      <h3>Tutorial do painel</h3>
      <p>Reveja o passo a passo para publicar e personalizar seu cardápio.</p>
      <button type="button" class="settings-button primary" data-tour="restart-tutorial" [disabled]="sending" (click)="tutorial.emit()">Reiniciar tutorial</button>
    </section>
    <section class="settings-card settings-guides">
      <h3>Guias rápidos</h3>
      <p>Publicação, personalização, QR Code e primeiros passos.</p>
      <a class="settings-button" routerLink="/ajuda" target="_blank" rel="noopener" aria-label="Abrir guias em nova aba">Abrir guias</a>
    </section>
    <section class="settings-card">
      <h3>Falar com suporte</h3>
      <p>{{ email }}</p>
      <div class="settings-actions">
        <a class="settings-button settings-whatsapp" href="https://wa.me/5562981051592"
          target="_blank" rel="noopener noreferrer">
          <img src="/assets/social/whatsapp.svg" width="18" height="18" alt="">
          Conversar no WhatsApp
        </a>
        <a class="settings-button" [href]="contact">Entrar em contato</a>
        <button class="settings-button" type="button" (click)="copyEmail()">Copiar endereço</button>
      </div>
      @if (copyMessage) { <p role="status">{{ copyMessage }}</p> }
    </section>
    <section class="settings-card">
      <h3>Problemas e sugestões</h3>
      <form class="settings-form" (ngSubmit)="submitFeedback()">
        <label>Tipo de mensagem
          <select name="feedbackMode" [(ngModel)]="mode" [disabled]="sending">
            <option value="suggestion">Sugerir uma ideia</option>
            <option value="issue">Reportar um problema</option>
          </select>
        </label>
        @if (mode === 'issue') {
          <label>Tipo de problema
            <select name="issueType" [(ngModel)]="issueType" required>
              <option value="" disabled>Selecione um tipo</option>
              @for (issue of issueTypes; track issue) { <option [value]="issue">{{ issue }}</option> }
            </select>
          </label>
        }
        <label>{{ mode === 'suggestion' ? 'Sua sugestão' : 'Descrição do problema' }}
          <textarea name="feedbackMessage" [(ngModel)]="drafts[mode]" rows="4" maxlength="1000" required [readOnly]="sending"
            aria-describedby="settings-feedback-help settings-feedback-length"></textarea>
        </label>
        <p id="settings-feedback-help">
          {{ mode === 'suggestion' ? 'O envio é anônimo. Evite incluir dados pessoais.' : 'O relato abre um e-mail para revisão. Evite incluir senhas ou dados de clientes.' }}
        </p>
        <div class="settings-meter-label">
          <span id="settings-feedback-length">{{ drafts[mode].length }} / 1.000</span>
          <button type="submit" class="settings-button primary" [disabled]="sending || !drafts[mode].trim() || (mode === 'issue' && !issueType)">
            {{ sending ? 'Enviando…' : mode === 'suggestion' ? 'Enviar sugestão' : 'Preparar e-mail' }}
          </button>
        </div>
        @if (mode === 'suggestion' && sent) { <p class="settings-success" role="status">Sugestão enviada. Obrigado pela ideia!</p> }
        @if (mode === 'suggestion' && suggestionError) { <p class="settings-error" role="alert">{{ suggestionError }}</p> }
      </form>
    </section>
  `,
})
export class SettingsSupportComponent {
  private readonly document = inject(DOCUMENT);
  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly email = settingsSupportEmail;
  readonly contact = settingsSupportLink('PingoChef – Atendimento');
  readonly issueTypes = ['Acesso à conta', 'Cadastro de produtos', 'Personalização', 'Imagens',
    'Publicação', 'Analytics', 'Outros'];
  @Output() tutorial = new EventEmitter<void>();
  @Output() busyChange = new EventEmitter<boolean>();
  copyMessage = '';
  mode: 'suggestion' | 'issue' = 'suggestion';
  drafts = { suggestion: '', issue: '' };
  issueType = '';
  suggestionError = '';
  sending = false;
  sent = false;

  async copyEmail() {
    try {
      await this.document.defaultView!.navigator.clipboard.writeText(this.email);
      this.copyMessage = 'Endereço copiado.';
    } catch {
      this.copyMessage = 'Cópia indisponível. Selecione o endereço de e-mail acima para copiá-lo.';
    }
    this.cdr.markForCheck();
  }

  submitFeedback() {
    const message = this.drafts[this.mode].trim();
    if (this.sending || !message || message.length > 1000) return;
    if (this.mode === 'issue') {
      if (this.issueTypes.includes(this.issueType)) {
        this.document.defaultView?.location.assign(settingsSupportLink('PingoChef – ' + this.issueType, message));
      }
      return;
    }
    this.sending = true;
    this.busyChange.emit(true);
    this.sent = false;
    this.suggestionError = '';
    this.http.post(`${API_BASE_URL}/suggestions`, { message }).pipe(
      takeUntilDestroyed(this.destroyRef), finalize(() => {
        this.sending = false;
        this.busyChange.emit(false);
        this.cdr.markForCheck();
      }),
    ).subscribe({
      next: () => { this.drafts.suggestion = ''; this.sent = true; },
      error: (error) => {
        this.suggestionError = error.status === 429 ? 'Você atingiu o limite de envios. Aguarde antes de tentar novamente.'
          : 'Não foi possível enviar a sugestão. Tente novamente.';
      },
    });
  }
}
