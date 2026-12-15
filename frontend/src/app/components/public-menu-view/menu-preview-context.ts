import { InjectionToken } from '@angular/core';
import type { AuthService } from '../../services/auth.service';
import type { DesignService } from '../../services/design.service';
import type { MenuService } from '../../services/menu.service';

export const MENU_PREVIEW_CONTEXT = new InjectionToken<{
  readonly auth: AuthService;
  readonly design: DesignService;
  readonly menu: MenuService;
}>('MENU_PREVIEW_CONTEXT');
