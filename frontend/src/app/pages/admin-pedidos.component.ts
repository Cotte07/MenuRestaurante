import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MetodoPago, PagoEntrada, Pedido, formatoPrecio } from '../core/models';
import { PedidoService } from '../core/pedido.service';
import { AuthService } from '../core/auth.service';
import { Router } from '@angular/router';
import { crearPdfFactura, crearXmlFactura } from '../core/factura';

@Component({
  selector: 'app-admin-pedidos',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <header class="barra">
      <strong>Casa Mostaza · Historial de pedidos y pagos</strong>
      <nav>
        <a routerLink="/menu">Ir al menú</a>
        <a routerLink="/admin">Editar menú</a>
        <button class="btn btn-borde salir" (click)="salir()">Cerrar sesión</button>
      </nav>
    </header>
    <main>
      <h1>Pedidos más recientes primero</h1>
      <form class="filtros" (ngSubmit)="consultar()">
        <label>Filtrar por día <input type="date" name="dia" [(ngModel)]="dia"></label>
        <label>Filtrar por mesa <input type="text" name="mesa" [(ngModel)]="mesa" placeholder="Nombre o número"></label>
        <button class="btn" type="submit" [disabled]="cargando()">Consultar</button>
        <button class="btn btn-borde" type="button" (click)="limpiar()">Limpiar filtros</button>
      </form>

      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (!cargando() && !pedidos().length) { <p class="vacio">No hay pedidos para los filtros seleccionados.</p> }

      @for (pedido of pedidos(); track pedido.id) {
        <article class="pedido">
          <header class="pedido-titulo">
            <div><h2>{{ pedido.mesa }}</h2><span>{{ fecha(pedido.creado_en) }}</span></div>
            <strong>Total del pedido: {{ formatoPrecio(pedido.total) }}</strong>
          </header>
          <section class="resumen-pedido" aria-label="Resumen del pedido">
            @for (almuerzo of pedido.almuerzos; track almuerzo.id) {
              <div class="resumen-almuerzo">
                <span>{{ almuerzo.proteina.nombre }}</span>
                <strong>{{ formatoPrecio(almuerzo.total) }}</strong>
              </div>
            }
          </section>
          <button class="btn btn-borde detalles-boton" type="button"
            (click)="alternarDetalles(pedido.id)">
            {{ estaAbierto(pedido.id) ? 'Ocultar detalles' : 'Ver detalles' }}
          </button>
          @if (estaAbierto(pedido.id)) {
            <section class="detalles-pedido" aria-label="Detalles completos del pedido">
              @for (almuerzo of pedido.almuerzos; track almuerzo.id; let i = $index) {
                <section class="almuerzo">
                  <h3>Almuerzo {{ i + 1 }} · {{ almuerzo.proteina.nombre }}</h3>
                  <p><b>Proteína:</b> {{ formatoPrecio(almuerzo.proteina.precio ?? 0) }}</p>
                  <p><b>Acompañantes:</b> {{ nombres(almuerzo.acompanantes) }}</p>
                  <p><b>Sopa:</b> {{ almuerzo.sopa?.nombre ?? 'No desea sopa' }}</p>
                  <p><b>Bebida:</b> {{ almuerzo.bebida?.nombre ?? 'Sin bebida' }}
                    @if (almuerzo.bebida) { · {{ formatoPrecio(almuerzo.bebida.precio ?? 0) }} }
                  </p>
                  @if (almuerzo.adicionales.length) {
                    <ul>
                      @for (extra of almuerzo.adicionales; track extra.id) {
                        <li>{{ extra.nombre }} × {{ extra.cantidad }} · {{ formatoPrecio(extra.subtotal ?? 0) }}</li>
                      }
                    </ul>
                  }
                  @if (almuerzo.indicaciones) {
                    <p class="indicaciones"><b>Indicaciones:</b> {{ almuerzo.indicaciones }}</p>
                  }
                  <strong class="total-almuerzo">Total almuerzo: {{ formatoPrecio(almuerzo.total) }}</strong>
                </section>
              }
            </section>
          }
          @if (pedido.pago; as pago) {
            <section class="pago-registrado" aria-label="Pago registrado">
              <h3>Pago registrado</h3>
              <p><b>Fecha y hora:</b> {{ fecha(pago.fecha) }}</p>
              <p><b>Tipo de pago:</b> {{ nombreMetodo(pago.metodo) }}</p>
              @if (pago.metodo === 'efectivo') {
                <p><b>Pagó con:</b> {{ formatoPrecio(pago.valor_recibido) }}</p>
                <p><b>Vueltas:</b> {{ formatoPrecio(pago.vueltas) }}</p>
              }
              @if (facturaAbiertaId !== pedido.id) {
                <button class="btn" type="button" (click)="abrirFactura(pedido.id)">Exportar</button>
              } @else {
                <form class="form-factura" (ngSubmit)="exportarFactura(pedido)">
                  <h3>Datos del cliente (opcionales)</h3>
                  <label>Nombre del cliente
                    <input type="text" name="nombre-cliente-{{ pedido.id }}" maxlength="120"
                      [(ngModel)]="datosFactura(pedido.id).nombre">
                  </label>
                  <label>Número de identificación
                    <input type="text" name="identificacion-cliente-{{ pedido.id }}" maxlength="40"
                      [(ngModel)]="datosFactura(pedido.id).identificacion">
                  </label>
                  <div class="acciones-factura">
                    <button class="btn" type="submit">Descargar factura XML</button>
                    <button class="btn" type="button" (click)="exportarFacturaPdf(pedido)">Descargar factura PDF</button>
                    <button class="btn btn-borde" type="button" (click)="cerrarFactura()">Cancelar</button>
                  </div>
                </form>
              }
            </section>
          } @else {
            <form class="form-pago" (ngSubmit)="registrarPago(pedido)">
              <h3>Registrar pago</h3>
              <label>Tipo de pago
                <select name="metodo" [(ngModel)]="borrador(pedido).metodo" (ngModelChange)="cambiarMetodo(pedido.id, $event)">
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia bancaria</option>
                  <option value="nequi">Nequi</option>
                </select>
              </label>
              @if (borrador(pedido).metodo === 'efectivo') {
                <label>Dinero recibido
                  <input type="number" name="valor_recibido" [min]="pedido.total" step="1" required
                    [(ngModel)]="borrador(pedido).valor_recibido">
                </label>
                @if (vueltas(pedido) !== null) {
                  <p class="vueltas"><b>Vueltas:</b> {{ formatoPrecio(vueltas(pedido)) }}</p>
                }
              }
              @if (errorPago()[pedido.id]) {
                <p class="error" role="alert">{{ errorPago()[pedido.id] }}</p>
              }
              <button class="btn" type="submit" [disabled]="pagando()[pedido.id]">
                {{ pagando()[pedido.id] ? 'Guardando…' : 'Pago' }}
              </button>
            </form>
          }
        </article>
      }
    </main>
  `,
  styles: [`
    .barra { background:var(--negro); color:var(--mostaza); padding:.8rem 1rem; display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    .barra nav { display:flex; align-items:center; gap:1rem; }
    .barra a { color:#fff; font-weight:700; }
    .salir { color:var(--mostaza); border-color:var(--mostaza); }
    main { max-width:900px; margin:0 auto; padding:1rem; }
    h1 { font-family:var(--fuente-titulo); }
    .filtros { display:flex; align-items:end; flex-wrap:wrap; gap:.7rem; background:#fff; border:1px solid var(--linea); padding:1rem; border-radius:8px; }
    .filtros label { display:grid; gap:.25rem; font-weight:600; }
    .filtros input { min-width:190px; font:inherit; padding:.45rem; border:2px solid var(--negro); border-radius:6px; }
    .pedido { background:#fff; border:2px solid var(--negro); border-radius:10px; padding:1rem; margin:1rem 0; }
    .pedido-titulo { display:flex; justify-content:space-between; align-items:center; gap:1rem; border-bottom:2px solid var(--mostaza); padding-bottom:.7rem; }
    h2,h3 { margin:.2rem 0; }
    .pedido-titulo span { color:#5c5640; font-size:.9rem; }
    .resumen-pedido { display:grid; gap:.45rem; padding:.8rem 0; }
    .resumen-almuerzo { display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    .detalles-boton { margin-bottom:.25rem; }
    .detalles-pedido { border-top:1px solid var(--linea); margin-top:.7rem; }
    .almuerzo { border-bottom:1px solid var(--linea); padding:.65rem 0; }
    .almuerzo:last-child { border-bottom:0; }
    .almuerzo p { margin:.3rem 0; }
    .total-almuerzo { display:block; text-align:right; }
    .indicaciones { border-left:4px solid var(--error); padding:.4rem .6rem; background:#fff3f1; }
    .pago-registrado, .form-pago { margin-top:1rem; padding:1rem; border-radius:8px; background:#fff8df; }
    .pago-registrado h3, .form-pago h3 { margin:0 0 .7rem; }
    .pago-registrado p { margin:.35rem 0; }
    .form-pago { display:grid; justify-items:start; gap:.7rem; }
    .form-pago label { display:grid; gap:.25rem; font-weight:600; }
    .form-pago select, .form-pago input { min-width:220px; font:inherit; padding:.45rem; border:2px solid var(--negro); border-radius:6px; }
    .form-factura { display:grid; justify-items:start; gap:.7rem; margin-top:.8rem; }
    .form-factura label { display:grid; gap:.25rem; font-weight:600; }
    .form-factura input { min-width:220px; font:inherit; padding:.45rem; border:2px solid var(--negro); border-radius:6px; }
    .acciones-factura { display:flex; flex-wrap:wrap; gap:.6rem; }
    .vueltas { margin:0; color:#245b2a; }
    .error { background:#f8d7da; color:var(--error); padding:.7rem; }
    .vacio { padding:2rem; text-align:center; }
    @media (max-width:560px) { .pedido-titulo { align-items:flex-start; flex-direction:column; } }
  `],
})
export class AdminPedidosComponent implements OnInit {
  private pedidoService = inject(PedidoService);
  private auth = inject(AuthService);
  private router = inject(Router);

  pedidos = signal<Pedido[]>([]);
  cargando = signal(false);
  error = signal('');
  pagando = signal<Record<string, boolean>>({});
  errorPago = signal<Record<string, string>>({});
  detallesAbiertos = signal<Record<string, boolean>>({});
  dia = '';
  mesa = '';
  formatoPrecio = formatoPrecio;
  private borradoresPago: Record<string, PagoEntrada> = {};
  facturaAbiertaId = '';
  private datosFacturaPorPedido: Record<string, { nombre: string; identificacion: string }> = {};

  ngOnInit(): void {
    this.consultar();
  }

  consultar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.pedidoService.obtenerAdmin(this.dia, this.mesa).subscribe({
      next: pedidos => { this.pedidos.set(pedidos); this.cargando.set(false); },
      error: () => {
        this.error.set('No se pudieron cargar los pedidos. Intenta de nuevo.');
        this.cargando.set(false);
      },
    });
  }

  limpiar(): void {
    this.dia = '';
    this.mesa = '';
    this.consultar();
  }

  fecha(valor: string): string {
    return new Date(valor).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
  }

  nombres(items: { nombre: string }[]): string {
    return items.length ? items.map(item => item.nombre).join(', ') : 'Sin acompañantes';
  }

  estaAbierto(pedidoId: string): boolean {
    return this.detallesAbiertos()[pedidoId] === true;
  }

  alternarDetalles(pedidoId: string): void {
    this.detallesAbiertos.update(detalles => ({
      ...detalles,
      [pedidoId]: !detalles[pedidoId],
    }));
  }

  borrador(pedido: Pedido): PagoEntrada {
    return this.borradoresPago[pedido.id] ??= { metodo: 'efectivo', valor_recibido: null };
  }

  cambiarMetodo(pedidoId: string, metodo: MetodoPago): void {
    const borrador = this.borradoresPago[pedidoId];
    borrador.metodo = metodo;
    if (metodo !== 'efectivo') borrador.valor_recibido = null;
    this.errorPago.update(errores => ({ ...errores, [pedidoId]: '' }));
  }

  nombreMetodo(metodo: MetodoPago): string {
    return {
      efectivo: 'Efectivo',
      transferencia: 'Transferencia bancaria',
      nequi: 'Nequi',
    }[metodo];
  }

  vueltas(pedido: Pedido): number | null {
    const recibido = this.borrador(pedido).valor_recibido;
    return recibido !== null && recibido >= pedido.total ? recibido - pedido.total : null;
  }

  datosFactura(pedidoId: string): { nombre: string; identificacion: string } {
    return this.datosFacturaPorPedido[pedidoId] ??= { nombre: '', identificacion: '' };
  }

  abrirFactura(pedidoId: string): void {
    this.facturaAbiertaId = pedidoId;
  }

  cerrarFactura(): void {
    this.facturaAbiertaId = '';
  }

  exportarFactura(pedido: Pedido): void {
    if (!pedido.pago) return;
    const xml = crearXmlFactura(pedido, this.datosFactura(pedido.id));
    const url = URL.createObjectURL(new Blob([xml], { type: 'application/xml;charset=utf-8' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `factura-${pedido.id}.xml`;
    enlace.click();
    URL.revokeObjectURL(url);
    this.cerrarFactura();
  }

  async exportarFacturaPdf(pedido: Pedido): Promise<void> {
    if (!pedido.pago) return;
    const pdf = await crearPdfFactura(pedido, this.datosFactura(pedido.id));
    const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `factura-${pedido.id}.pdf`;
    enlace.click();
    URL.revokeObjectURL(url);
    this.cerrarFactura();
  }

  registrarPago(pedido: Pedido): void {
    const pago = this.borrador(pedido);
    this.errorPago.update(errores => ({ ...errores, [pedido.id]: '' }));
    this.pagando.update(estado => ({ ...estado, [pedido.id]: true }));
    this.pedidoService.registrarPago(pedido.id, pago).subscribe({
      next: pedidoActualizado => {
        this.pedidos.update(pedidos => pedidos.map(actual =>
          actual.id === pedidoActualizado.id ? pedidoActualizado : actual
        ));
        this.pagando.update(estado => ({ ...estado, [pedido.id]: false }));
      },
      error: () => {
        this.errorPago.update(errores => ({
          ...errores,
          [pedido.id]: 'No se pudo registrar el pago. Verifica el valor y vuelve a intentar.',
        }));
        this.pagando.update(estado => ({ ...estado, [pedido.id]: false }));
      },
    });
  }

  salir(): void {
    this.auth.logout();
    this.router.navigate(['/admin/login']);
  }
}
