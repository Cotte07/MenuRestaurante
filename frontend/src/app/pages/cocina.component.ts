import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Pedido, formatoPrecio } from '../core/models';
import { PedidoService } from '../core/pedido.service';
import { AuthService } from '../core/auth.service';

@Component({
  selector: 'app-cocina',
  standalone: true,
  imports: [RouterLink],
  template: `
    <header class="barra">
      <strong>Casa Mostaza · Cocina</strong>
      <nav>
        <a routerLink="/mesero/login">Mesero</a><a routerLink="/menu">Menú</a>
        <button class="btn btn-borde salir" (click)="salir()">Cerrar sesión</button>
      </nav>
    </header>
    <main>
      <div class="encabezado">
        <div><h1>Pedidos recibidos</h1><p>Más recientes primero · Actualización automática</p></div>
        <button class="btn btn-borde" (click)="habilitarAvisos()">
          {{ avisosActivos() ? 'Avisos activados' : 'Activar avisos' }}
        </button>
      </div>
      @if (nuevoPedido(); as pedido) {
        <div class="notificacion" role="status">
          Nuevo pedido - {{ pedido.almuerzos.length }} almuerzo(s)
        </div>
      }
      @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      @if (!pedidos().length && !cargando()) { <p class="vacio">Todavía no hay pedidos registrados.</p> }

      @for (pedido of pedidos(); track pedido.id) {
        <article class="pedido">
          <header class="pedido-titulo">
            <div><h2>Mesa {{ pedido.mesa }}</h2><span>{{ fecha(pedido.creado_en) }}</span></div>
            <strong>{{ pedido.almuerzos.length }} almuerzo(s)</strong>
          </header>
          @for (almuerzo of pedido.almuerzos; track almuerzo.id; let i = $index) {
            <section class="almuerzo" [class.almuerzo-listo]="almuerzo.listo">
              <div class="almuerzo-titulo">
                <h3>Almuerzo {{ i + 1 }}: {{ almuerzo.proteina.nombre }}</h3>
                <button class="btn" type="button"
                  [class.btn-listo]="almuerzo.listo"
                  [disabled]="almuerzosCambiando()[almuerzo.id]"
                  (click)="cambiarListo(pedido, almuerzo)">
                  {{ almuerzosCambiando()[almuerzo.id] ? 'Guardando...' : (almuerzo.listo ? 'Listo ✓' : 'Listo') }}
                </button>
              </div>
              <p><b>Acompañantes:</b> {{ nombres(almuerzo.acompanantes) }}</p>
              <p><b>Sopa:</b> {{ almuerzo.sopa?.nombre ?? 'No desea sopa' }}</p>
              <p><b>Bebida:</b> {{ almuerzo.bebida?.nombre ?? 'Sin bebida' }}</p>
              @if (almuerzo.adicionales.length) {
                <p><b>Adicionales:</b> {{ adicionales(almuerzo.adicionales) }}</p>
              }
              @if (almuerzo.indicaciones) {
                <p class="indicaciones"><b>Indicaciones:</b> {{ almuerzo.indicaciones }}</p>
              }
            </section>
          }
        </article>
      }
    </main>
  `,
  styles: [`
    .barra { background:var(--negro); color:var(--mostaza); padding:.8rem 1rem; display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    .barra nav { display:flex; gap:1rem; }
    .barra a { color:#fff; font-weight:700; }
    .salir { color:var(--mostaza); border-color:var(--mostaza); }
    main { max-width:900px; margin:0 auto; padding:1rem; }
    .encabezado,.pedido-titulo { display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    h1 { font-family:var(--fuente-titulo); margin-bottom:0; }
    .encabezado p { margin-top:.3rem; }
    .pedido { background:#fff; border:2px solid var(--negro); border-radius:10px; padding:1rem; margin:1rem 0; }
    .pedido-titulo { border-bottom:2px solid var(--mostaza); padding-bottom:.7rem; }
    h2,h3 { margin:.2rem 0; }
    .pedido-titulo span { color:#5c5640; font-size:.9rem; }
    .almuerzo { border-bottom:1px solid var(--linea); padding:.6rem 0; }
    .almuerzo:last-child { border-bottom:0; }
    .almuerzo-titulo { display:flex; justify-content:space-between; align-items:center; gap:.8rem; }
    .almuerzo-listo { background:#e8f4e8; border-left:5px solid #245b2a; border-radius:6px; padding:.6rem; }
    .almuerzo-listo h3 { text-decoration:line-through; color:#245b2a; }
    .almuerzo-titulo .btn { min-width:110px; }
    .btn-listo { background:#245b2a; color:#fff; }
    .almuerzo p { margin:.25rem 0; }
    .indicaciones { border-left:4px solid var(--error); padding:.4rem .6rem; background:#fff3f1; }
    .notificacion { position:sticky; top:0; padding:.8rem; background:var(--mostaza); border:2px solid var(--negro); border-radius:8px; font-weight:700; z-index:2; }
    .error { background:#f8d7da; color:var(--error); padding:.7rem; }
    .vacio { padding:2rem; text-align:center; }
    @media (max-width:560px) { .encabezado { align-items:flex-start; flex-direction:column; } }
  `],
})
export class CocinaComponent implements OnInit, OnDestroy {
  private pedidoService = inject(PedidoService);
  private auth = inject(AuthService);
  private router = inject(Router);
  pedidos = signal<Pedido[]>([]);
  nuevoPedido = signal<Pedido | null>(null);
  error = signal('');
  cargando = signal(true);
  notificacionesActivas = signal(false);
  avisosActivos = signal(false);
  almuerzosCambiando = signal<Record<string, boolean>>({});
  private vistos = new Set<string>();
  private primeraCarga = true;
  private temporizador: number | undefined;
  private contextoAudio: AudioContext | null = null;
  formatoPrecio = formatoPrecio;

  ngOnInit(): void {
    this.actualizar();
    this.temporizador = window.setInterval(() => this.actualizar(), 10000);
  }

  ngOnDestroy(): void {
    if (this.temporizador !== undefined) window.clearInterval(this.temporizador);
  }

  async habilitarAvisos(): Promise<void> {
    this.inicializarSonido();
    if (typeof Notification !== 'undefined') {
      const permiso = await Notification.requestPermission();
      this.notificacionesActivas.set(permiso === 'granted');
    }
    this.avisosActivos.set(true);
  }

  private inicializarSonido(): void {
    if (!this.contextoAudio) {
      this.contextoAudio = new AudioContext();
    }
    if (this.contextoAudio.state === 'suspended') {
      void this.contextoAudio.resume();
    }
  }

  private reproducirTimbre(): void {
    if (!this.contextoAudio) return;
    const contexto = this.contextoAudio;
    const inicio = contexto.currentTime;

    for (let repeticion = 0; repeticion < 3; repeticion++) {
      const desplazamiento = repeticion * 0.46;

      for (const frecuencia of [830.61, 1046.5, 1318.51]) {
        const oscilador = contexto.createOscillator();
        const ganancia = contexto.createGain();

        oscilador.type = 'triangle';
        oscilador.frequency.setValueAtTime(frecuencia, inicio + desplazamiento);
        oscilador.detune.setValueAtTime(repeticion % 2 === 0 ? 3 : -3, inicio + desplazamiento);

        ganancia.gain.setValueAtTime(0.0001, inicio + desplazamiento);
        ganancia.gain.exponentialRampToValueAtTime(0.38, inicio + desplazamiento + 0.012);
        ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + desplazamiento + 0.36);

        oscilador.connect(ganancia);
        ganancia.connect(contexto.destination);
        oscilador.start(inicio + desplazamiento);
        oscilador.stop(inicio + desplazamiento + 0.38);
      }
    }
  }

  fecha(valor: string): string {
    return new Date(valor).toLocaleString('es-CO', { dateStyle: 'short', timeStyle: 'short' });
  }

  nombres(items: { nombre: string }[]): string {
    return items.length ? items.map(item => item.nombre).join(', ') : 'Sin acompañantes';
  }

  adicionales(items: { nombre: string; cantidad?: number }[]): string {
    return items.map(item => `${item.nombre} × ${item.cantidad ?? 1}`).join(', ');
  }

  cambiarListo(pedido: Pedido, almuerzo: Pedido['almuerzos'][number]): void {
    this.almuerzosCambiando.update(estado => ({ ...estado, [almuerzo.id]: true }));
    this.pedidoService.cambiarAlmuerzoListo(pedido.id, almuerzo.id).subscribe({
      next: resultado => {
        this.pedidos.update(pedidos => pedidos.map(actual => {
          if (actual.id !== pedido.id) return actual;
          return {
            ...actual,
            almuerzos: actual.almuerzos.map(item =>
              item.id === almuerzo.id ? { ...item, listo: resultado.listo } : item
            ),
          };
        }));
        this.almuerzosCambiando.update(estado => ({ ...estado, [almuerzo.id]: false }));
      },
      error: () => {
        this.error.set('No se pudo actualizar el estado del almuerzo.');
        this.almuerzosCambiando.update(estado => ({ ...estado, [almuerzo.id]: false }));
      },
    });
  }

  salir(): void {
    this.auth.logout('cocinero');
    this.router.navigate(['/cocina/login']);
  }

  private actualizar(): void {
    this.pedidoService.obtenerCocina().subscribe({
      next: pedidos => {
        const nuevos = pedidos.filter(pedido => !this.vistos.has(pedido.id));
        if (this.primeraCarga) {
          this.primeraCarga = false;
        } else if (nuevos.length) {
          this.nuevoPedido.set(nuevos[nuevos.length - 1]);
          if (this.avisosActivos()) this.reproducirTimbre();
          if (this.notificacionesActivas() && typeof Notification !== 'undefined') {
            for (const pedido of nuevos) {
              new Notification(`Nuevo pedido - ${pedido.almuerzos.length} almuerzo(s)`, {
                body: `Pedido recibido para ${pedido.mesa}.`,
              });
            }
          }
        }
        for (const pedido of pedidos) this.vistos.add(pedido.id);
        this.pedidos.set(pedidos);
        this.error.set('');
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudieron actualizar los pedidos. Revisa la conexión.');
        this.cargando.set(false);
      },
    });
  }
}
