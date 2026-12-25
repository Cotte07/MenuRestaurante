import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService, RolUsuario } from './auth.service';

const RUTAS_LOGIN: Record<RolUsuario, string> = {
  admin: '/admin/login',
  cocinero: '/cocina/login',
  mesero: '/mesero/login',
};

/** Protege los paneles de cada rol y lleva a su pantalla de acceso. */
export const authGuard: CanActivateFn = route => {
  const auth = inject(AuthService);
  const rol = (route.data['role'] as RolUsuario | undefined) ?? 'admin';
  return auth.estaAutenticado(rol) ? true : inject(Router).createUrlTree([RUTAS_LOGIN[rol]]);
};