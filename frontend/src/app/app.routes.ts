import { Router, Routes } from '@angular/router';
import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';
import { authGuard } from './guards/auth.guard';
import { adminGuard } from './admin/admin.guard';

export const routes: Routes = [
  { path: '', redirectTo: () => inject(DOCUMENT).location.hostname === 'admin.pingochef.com'
    ? 'admin/login' : 'inicio', pathMatch: 'full' },
  { path: 'inicio', title: 'PingoChef | Cardápio digital para restaurantes', loadComponent: () => import('./pages/landing/landing.component').then(m => m.LandingComponent) },
  { path: 'formulario', title: 'Experimente o PingoChef por 15 dias', loadComponent: () => import('./pages/conversion/conversion.component').then(m => m.ConversionComponent) },
  { path: 'login', loadComponent: () => import('./pages/login/login.component').then(m => m.LoginComponent) },
  { path: 'ajuda', title: 'Guias de ajuda | PingoChef', loadComponent: () => import('./pages/help/help.component').then(m => m.HelpComponent) },
  { path: 'ajuda/:artigo', loadComponent: () => import('./pages/help/help.component').then(m => m.HelpComponent) },
  { path: 'plans', loadComponent: () => import('./pages/plans/plans.component').then(m=>m.PlansComponent) },
  { path: 'terms', loadComponent:()=>import('./pages/plans/legal-information.component').then(m=>m.LegalInformationComponent) },
  { path: 'privacy', loadComponent:()=>import('./pages/plans/legal-information.component').then(m=>m.LegalInformationComponent),data:{privacy:true} },
  { path: 'register', loadComponent:()=>import('./pages/register/selected-register.component').then(m=>m.SelectedRegisterComponent) },
  { path: 'confirm-email', redirectTo: 'login', pathMatch: 'full' },
  { path: 'verify-email', redirectTo: 'login', pathMatch: 'full' },
  { path: 'forgot-password', loadComponent: () => import('./pages/login/account-access.component').then(m => m.AccountAccessComponent), data: { mode: 'forgot' } },
  { path: 'reset-password', loadComponent: () => import('./pages/login/account-access.component').then(m => m.AccountAccessComponent), data: { mode: 'reset' } },
  { path: 'complete-registration', loadComponent: () => import('./pages/login/account-access.component').then(m => m.AccountAccessComponent), data: { mode: 'complete' } },
  { path: 'dashboard', loadComponent:()=>import('./pages/dashboard/dashboard.component').then(m=>m.DashboardComponent), canActivate: [authGuard] },
  { path: 'primeiros-passos', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'admin', redirectTo: 'admin/overview', pathMatch: 'full' },
  { path: 'admin/login', loadComponent: () => import('./admin/admin-login.component').then(m => m.AdminLoginComponent) },
  { path: 'admin/clients/:id', canActivate: [adminGuard], loadComponent: () => import('./admin/admin-workspace.component').then(m => m.AdminWorkspaceComponent), data: { section: 'clients' } },
  { path: 'admin/:section', canActivate: [adminGuard], loadComponent: () => import('./admin/admin-workspace.component').then(m => m.AdminWorkspaceComponent) },
  { path: 'm/:slug/privacidade', title: 'Privacidade no cardápio | PingoChef', loadComponent: () => import('./pages/public-menu/visitor-privacy.component').then(m => m.VisitorPrivacyComponent) },
  { path: 'm/:slug', loadComponent:()=>import('./pages/public-menu/public-menu.component').then(m=>m.PublicMenuComponent) },
  { path: 'q/:identifier', loadComponent:()=>import('./pages/public-menu/qr-entry.component').then(m=>m.QrEntryComponent) },
  { path: 'c/:slug', pathMatch: 'full', redirectTo: ({ params, queryParams, fragment }) =>
    inject(Router).createUrlTree(['/m', params['slug']], { queryParams, fragment: fragment ?? undefined }) },
  { path: '**', redirectTo: 'login' }
];
