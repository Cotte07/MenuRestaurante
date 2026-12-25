import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_URL } from '../config';
import { PagoEntrada, Pedido, PedidoEntrada } from './models';

@Injectable({ providedIn: 'root' })
export class PedidoService {
  private http = inject(HttpClient);

  crear(pedido: PedidoEntrada): Observable<Pedido> {
    return this.http.post<Pedido>(`${API_URL}/api/orders`, pedido);
  }

  obtenerCocina(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(`${API_URL}/api/kitchen/orders`);
  }

  cambiarAlmuerzoListo(pedidoId: string, almuerzoId: string): Observable<{ listo: boolean }> {
    return this.http.post<{ listo: boolean }>(
      `${API_URL}/api/kitchen/orders/${pedidoId}/lunches/${almuerzoId}/ready`,
      {}
    );
  }

  obtenerAdmin(dia: string, mesa: string): Observable<Pedido[]> {
    let params = new HttpParams();
    if (dia) params = params.set('dia', dia);
    if (mesa.trim()) params = params.set('mesa', mesa.trim());
    return this.http.get<Pedido[]>(`${API_URL}/api/admin/orders`, { params });
  }

  registrarPago(pedidoId: string, pago: PagoEntrada): Observable<Pedido> {
    return this.http.post<Pedido>(`${API_URL}/api/admin/orders/${pedidoId}/payment`, pago);
  }
}
