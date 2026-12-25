import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../config';
import { ItemEntrada, ItemMenu } from './models';

/** Comunicacion con la API del menu. */
@Injectable({ providedIn: 'root' })
export class MenuService {
  private http = inject(HttpClient);

  /** Cliente: solo elementos disponibles. */
  obtenerMenuCliente(): Observable<ItemMenu[]> {
    return this.http.get<ItemMenu[]>(`${API_URL}/api/menu`);
  }

  /** Administrador: todos los elementos, incluidos los agotados. */
  obtenerMenuAdmin(): Observable<ItemMenu[]> {
    return this.http.get<ItemMenu[]>(`${API_URL}/api/admin/menu`);
  }

  crear(item: ItemEntrada): Observable<ItemMenu> {
    return this.http.post<ItemMenu>(`${API_URL}/api/admin/menu`, item);
  }

  actualizar(id: string, item: ItemEntrada): Observable<ItemMenu> {
    return this.http.put<ItemMenu>(`${API_URL}/api/admin/menu/${id}`, item);
  }

  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${API_URL}/api/admin/menu/${id}`);
  }

  subirImagen(id: string, archivo: File): Observable<ItemMenu> {
    const datos = new FormData();
    datos.append('archivo', archivo);
    return this.http.post<ItemMenu>(`${API_URL}/api/admin/menu/${id}/imagen`, datos);
  }

  quitarImagen(id: string): Observable<ItemMenu> {
    return this.http.delete<ItemMenu>(`${API_URL}/api/admin/menu/${id}/imagen`);
  }
}