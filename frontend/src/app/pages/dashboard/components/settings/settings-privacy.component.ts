import { Component, EventEmitter, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MenuTransferComponent } from './menu-transfer.component';
import { settingsSupportLink } from './settings-contact';

@Component({
  selector: 'app-settings-privacy',
  imports: [MenuTransferComponent, RouterLink],
  template: `
    <app-menu-transfer (busyChange)="setTransferLocked($event)"></app-menu-transfer>
    <section class="settings-card" [attr.inert]="transferLocked ? '' : null">
      <h3>Seus dados pessoais</h3>
      <p>Os links abrem seu aplicativo de e-mail para você revisar e enviar a solicitação ao suporte.</p>
      <ul class="settings-link-list">
        @for (request of requests; track request.label) {
          <li><a [href]="request.link">{{ request.label }}</a></li>
        }
        <li><button class="settings-button" type="button" (click)="manage.emit()">Solicitar exclusão da conta</button></li>
      </ul>
    </section>
    <section class="settings-card" [attr.inert]="transferLocked ? '' : null">
      <h3>Informações legais</h3>
      <div class="settings-actions">
        <a routerLink="/terms">Termos de uso</a>
        <a routerLink="/privacy">Política de privacidade</a>
        <a [href]="privacyContact">Contato de privacidade</a>
      </div>
    </section>
  `,
})
export class SettingsPrivacyComponent {
  @Output() busyChange = new EventEmitter<boolean>();
  @Output() manage = new EventEmitter<void>();
  transferLocked = false;
  readonly privacyContact = settingsSupportLink('PingoChef – Atendimento de privacidade');
  readonly requests = [
    { label: 'Solicitar cópia dos meus dados', link: settingsSupportLink('PingoChef – Cópia de dados pessoais') },
    { label: 'Pedir correção de dados pessoais', link: settingsSupportLink('PingoChef – Correção de dados pessoais') },
    { label: 'Tirar dúvidas sobre o tratamento dos meus dados', link: settingsSupportLink('PingoChef – Tratamento de dados pessoais') },
  ];

  setTransferLocked(value: boolean) {
    this.transferLocked = value;
    this.busyChange.emit(value);
  }
}
