import { Component, inject, signal } from '@angular/core';
import { DesignService } from '../../../../services/design.service';
import { HOME_ICON_SECTIONS, HomeIconChoice } from '../../../../constants/home-icons';
import { IconLibraryComponent } from '../../../../components/icon-library/icon-library.component';
import { MenuHomeIconComponent } from '../../../../components/menu-home-icon/menu-home-icon.component';

@Component({
  selector: 'app-home-icons-editor',
  imports: [MenuHomeIconComponent, IconLibraryComponent],
  templateUrl: './home-icons-editor.component.html',
  styleUrl: './home-icons-editor.component.css',
})
export class HomeIconsEditorComponent {
  readonly design = inject(DesignService);
  readonly sections = HOME_ICON_SECTIONS;
  readonly editing = signal<typeof HOME_ICON_SECTIONS[number] | null>(null);
  private readonly labels = new Map<string, string>();

  label(choice: HomeIconChoice): string {
    if (choice === undefined) return 'Padrão do PingoChef';
    if (choice === null) return 'Sem ícone';
    return this.labels.get(choice) ?? 'Ícone personalizado';
  }

  open(section: typeof HOME_ICON_SECTIONS[number]): void {
    this.editing.set(section);
  }

  apply(selection: { key: HomeIconChoice; label: string }): void {
    const section = this.editing();
    if (section) {
      if (selection.key) this.labels.set(selection.key, selection.label);
      this.design.setHomeIcon(section.key, selection.key);
    }
    this.editing.set(null);
  }
}
