import { Component, inject } from '@angular/core';
import { LucideDynamicIcon, LucideMonitor, LucideMoon, LucideSun } from '@lucide/angular';
import { PanelAppearance, PanelAppearanceService } from '../../../../services/panel-appearance.service';

@Component({
  selector: 'app-settings-preferences',
  imports: [LucideDynamicIcon],
  template: `
    <fieldset class="settings-card settings-fieldset">
      <legend class="settings-sr-only">Aparência do painel</legend>
      <h3>Aparência do painel</h3>
      <p>Personalize este navegador. O cardápio público usa o design escolhido no editor.</p>
      <div class="settings-appearance">
        @for (item of choices; track item.id) {
          <label>
            <input class="settings-sr-only" type="radio" name="panel-appearance" [checked]="appearance.preference() === item.id"
              (change)="appearance.set(item.id)" />
            <span class="settings-appearance-option">
              <span class="settings-theme-preview" [attr.data-choice]="item.id" aria-hidden="true">
                <i></i><i></i><i></i>
              </span>
              <span><svg [lucideIcon]="item.icon" [size]="17" aria-hidden="true"></svg> {{ item.label }}</span>
            </span>
          </label>
        }
      </div>
      <p>Automático acompanha o tema do seu dispositivo.</p>
    </fieldset>
  `,
})
export class SettingsPreferencesComponent {
  readonly appearance = inject(PanelAppearanceService);
  readonly choices = [
    { id: 'light' as PanelAppearance, label: 'Claro', icon: LucideSun },
    { id: 'dark' as PanelAppearance, label: 'Escuro', icon: LucideMoon },
    { id: 'auto' as PanelAppearance, label: 'Automático', icon: LucideMonitor },
  ];
}
