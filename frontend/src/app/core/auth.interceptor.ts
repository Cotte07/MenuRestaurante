import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from '../config';
import { AuthService, RolUsuario } from './auth.service';

const RUTA_ADMIN = `${API_URL}/api/admin`;
const RUTA_COCINA = `${API_URL}/api/kitchen/`;
const RUTA_PEDIDOS = `${API_URL}/api/orders`;
const RUTAS_LOGIN: Record<RolUsuario, string> = {
  admin: '/admin/login',
  cocinero: '/cocina/login',
  mesero: '/mesero/login',
};

/**
 * Agrega el token a todas las peticiones de administrador.
 * Si el servidor responde 401 (sesion vencida), cierra la sesion y lleva al login.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const rol: RolUsuario | null = req.url.startsWith(RUTA_ADMIN)
    ? 'admin'
    : req.url.startsWith(RUTA_COCINA)
      ? 'cocinero'
      : req.method === 'POST' && req.url === RUTA_PEDIDOS
        ? 'mesero'
        : null;
  const token = rol ? auth.token(rol) : null;

  const peticion = rol && token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(peticion).pipe(
    catchError(error => {
      if (rol && (error.status === 401 || error.status === 403)) {
        auth.logout(rol);
        router.navigate([RUTAS_LOGIN[rol]]);
      }
      return throwError(() => error);
    })
  );
};