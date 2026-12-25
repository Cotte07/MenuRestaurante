import { Routes } from '@angular/router';
import { authGuard } from './core/auth.guard';
import { AdminPanelComponent } from './pages/admin-panel.component';
import { LoginComponent } from './pages/login.component';
import { MenuClienteComponent } from './pages/menu-cliente.component';
import { MeseroComponent } from './pages/mesero.component';
import { CocinaComponent } from './pages/cocina.component';
import { AdminPedidosComponent } from './pages/admin-pedidos.component';
import { StaffLoginComponent } from './pages/staff-login.component';

export const routes: Routes = [
  { path: '', redirectTo: 'menu', pathMatch: 'full' },
  { path: 'menu', component: MenuClienteComponent },                 // Interfaz del cliente
  { path: 'mesero/login', component: StaffLoginComponent, data: { role: 'mesero' } },
  { path: 'cocina/login', component: StaffLoginComponent, data: { role: 'cocinero' } },
  { path: 'mesero', component: MeseroComponent, canActivate: [authGuard], data: { role: 'mesero' } },
  { path: 'cocina', component: CocinaComponent, canActivate: [authGuard], data: { role: 'cocinero' } },
  { path: 'admin/login', component: LoginComponent },                // Login del administrador
  { path: 'admin/pedidos', component: AdminPedidosComponent, canActivate: [authGuard] },
  { path: 'admin', component: AdminPanelComponent, canActivate: [authGuard] }, // Panel protegido
  { path: '**', redirectTo: 'menu' },
];