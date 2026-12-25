import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API_URL } from '../config';

export type RolUsuario = 'admin' | 'cocinero' | 'mesero';

const CLAVES_TOKEN: Record<RolUsuario, string> = {
  admin: 'casa_mostaza_token',
  cocinero: 'casa_mostaza_cocinero_token',
  mesero: 'casa_mostaza_mesero_token',
};

/** Inicio y cierre de sesión de los distintos roles. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  /** Envia usuario y contrasena; si son validos guarda el token de la sesion. */
  login(usuario: string, clave: string): Observable<{ token: string }> {
    return this.http
      .post<{ token: string }>(`${API_URL}/api/login`, { usuario, clave })
      .pipe(tap(r => sessionStorage.setItem(CLAVES_TOKEN.admin, r.token)));
  }

  loginPersonal(rol: Exclude<RolUsuario, 'admin'>, usuario: string, clave: string): Observable<{ token: string; rol: string }> {
    return this.http
      .post<{ token: string; rol: string }>(`${API_URL}/api/staff/login`, { rol, usuario, clave })
      .pipe(tap(r => sessionStorage.setItem(CLAVES_TOKEN[rol], r.token)));
  }

  logout(rol: RolUsuario = 'admin'): void {
    sessionStorage.removeItem(CLAVES_TOKEN[rol]);
  }

  token(rol: RolUsuario = 'admin'): string | null {
    return sessionStorage.getItem(CLAVES_TOKEN[rol]);
  }

  estaAutenticado(rol: RolUsuario = 'admin'): boolean {
    return this.token(rol) !== null;
  }
}