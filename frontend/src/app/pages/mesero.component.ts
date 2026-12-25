import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { ItemMenu, Pedido, PedidoEntrada, formatoPrecio } from '../core/models';
import { MenuService } from '../core/menu.service';
import { PedidoService } from '../core/pedido.service';
import { AuthService } from '../core/auth.service';

interface AlmuerzoBorrador {
  id: number;
  proteinaId: string;
  acompanantesIds: string[];
  sopaId: string;
  bebidaId: string;
  adicionales: Record<string, number>;
  indicaciones: string;
}

@Component({
  selector: 'app-mesero',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <header class="barra">
      <strong>Casa Mostaza · Nuevo pedido</strong>
      <nav>
        <a routerLink="/menu">Menú</a><a routerLink="/cocina/login">Cocina</a>
        <button class="btn btn-borde salir" (click)="salir()">Cerrar sesión</button>
      </nav>
    </header>
    <main>
      <h1>Registrar pedido</h1>
      @if (estado() === 'cargando') { <p>Cargando menú...</p> }
      @if (error()) { <p class="aviso error" role="alert">{{ error() }}</p> }
      @if (confirmacion(); as pedido) {
        <p class="aviso" role="status">
          Pedido registrado para mesa {{ pedido.mesa }} · {{ pedido.almuerzos.length }} almuerzo(s).
          Total {{ formatoPrecio(pedido.total) }}.
        </p>
      }

      @if (estado() === 'listo') {
        <form (ngSubmit)="registrar()">
          <label class="mesa">Mesa o nombre
            <input name="mesa" type="text" [(ngModel)]="mesa" maxlength="40" placeholder="Ej. Mesa 4" required>
          </label>

          @for (almuerzo of almuerzos(); track almuerzo.id; let indice = $index) {
            <section class="almuerzo">
              <div class="titulo">
                <h2>Almuerzo {{ indice + 1 }}</h2>
                @if (almuerzos().length > 1) {
                  <button type="button" class="enlace" (click)="quitarAlmuerzo(almuerzo.id)">Quitar</button>
                }
              </div>

              <label>Proteína
                <select [name]="'proteina-' + almuerzo.id" [(ngModel)]="almuerzo.proteinaId" required>
                  <option value="">Selecciona una proteína</option>
                  @for (item of proteinas(); track item.id) {
                    <option [value]="item.id">{{ item.nombre }} · {{ formatoPrecio(item.precio) }}</option>
                  }
                </select>
              </label>

              <fieldset>
                <legend>Acompañantes</legend>
                @for (item of acompanantes(); track item.id) {
                  <label class="opcion">
                    <input type="checkbox" [checked]="almuerzo.acompanantesIds.includes(item.id)"
                      (change)="alternarAcompanante(almuerzo, item.id, $event)">
                    {{ item.nombre }}
                  </label>
                }
                @if (!acompanantes().length) { <small>No hay acompañantes disponibles.</small> }
              </fieldset>

              <div class="dos">
                <label>Sopa
                  <select [name]="'sopa-' + almuerzo.id" [(ngModel)]="almuerzo.sopaId">
                    <option value="">Sin sopa</option>
                    @for (item of sopas(); track item.id) { <option [value]="item.id">{{ item.nombre }}</option> }
                  </select>
                </label>
                <label>Bebida
                  <select [name]="'bebida-' + almuerzo.id" [(ngModel)]="almuerzo.bebidaId">
                    <option value="">Sin bebida</option>
                    @for (item of bebidas(); track item.id) {
                      <option [value]="item.id">{{ item.nombre }}{{ item.precio ? ' · ' + formatoPrecio(item.precio) : '' }}</option>
                    }
                  </select>
                </label>
              </div>

              @if (adicionales().length) {
                <fieldset>
                  <legend>Porciones adicionales</legend>
                  @for (item of adicionales(); track item.id) {
                    <div class="extra">
                      <label class="opcion">
                        <input type="checkbox" [checked]="(almuerzo.adicionales[item.id] ?? 0) > 0"
                          (change)="alternarAdicional(almuerzo, item.id, $event)">
                        {{ item.nombre }} · {{ formatoPrecio(item.precio) }}
                      </label>
                      @if ((almuerzo.adicionales[item.id] ?? 0) > 0) {
                        <input class="cantidad" type="number" min="1" max="20"
                          [name]="'extra-' + almuerzo.id + '-' + item.id"
                          [(ngModel)]="almuerzo.adicionales[item.id]" aria-label="Cantidad" required>
                      }
                    </div>
                  }
                </fieldset>
              }

              <label>Indicaciones para cocina
                <textarea [name]="'indicaciones-' + almuerzo.id" [(ngModel)]="almuerzo.indicaciones"
                  maxlength="500" rows="3" placeholder="Ej. Sin ensalada, cambiar arroz por más tajadas, carne bien asada"></textarea>
              </label>
            </section>
          }

          <div class="acciones">
            <button type="button" class="btn btn-borde" (click)="agregarAlmuerzo()">+ Agregar otro almuerzo</button>
            <button class="btn btn-oscuro" type="submit" [disabled]="enviando() || !proteinas().length">
              {{ enviando() ? 'Registrando...' : 'Registrar pedido' }}
            </button>
          </div>
        </form>
      }
    </main>
  `,
  styles: [`
    .barra { background: var(--negro); color: var(--mostaza); padding: .8rem 1rem; display:flex; justify-content:space-between; align-items:center; gap:1rem; }
    .barra nav { display:flex; gap:1rem; }
    .barra a { color:#fff; font-weight:700; }
    .salir { color:var(--mostaza); border-color:var(--mostaza); }
    main { max-width:760px; margin:0 auto; padding:1rem; }
    h1 { font-family:var(--fuente-titulo); }
    .mesa { display:grid; gap:.3rem; max-width:360px; margin-bottom:1rem; font-weight:700; }
    .almuerzo { border:2px solid var(--negro); border-radius:10px; padding:1rem; margin:1rem 0; background:#fff; display:grid; gap:1rem; }
    .titulo { display:flex; justify-content:space-between; align-items:center; }
    h2 { margin:0; font-family:var(--fuente-titulo); }
    label { display:grid; gap:.3rem; font-weight:600; }
    select, textarea { width:100%; font:inherit; padding:.55rem; border:2px solid var(--negro); border-radius:6px; background:#fff; }
    fieldset { border:1px solid var(--linea); border-radius:6px; display:grid; gap:.45rem; }
    legend { font-weight:700; }
    .opcion { display:flex; align-items:center; gap:.5rem; font-weight:400; }
    input[type=checkbox] { width:1.15rem; height:1.15rem; }
    .dos { display:grid; grid-template-columns:1fr 1fr; gap:.8rem; }
    .extra { display:flex; align-items:center; justify-content:space-between; gap:.5rem; }
    .cantidad { width:5rem !important; }
    .acciones { display:flex; justify-content:space-between; flex-wrap:wrap; gap:.8rem; margin:1rem 0 2rem; }
    .enlace { border:0; background:none; color:var(--error); text-decoration:underline; font:inherit; cursor:pointer; }
    .aviso { padding:.8rem; background:var(--mostaza); border-radius:6px; }
    .error { background:#f8d7da; color:var(--error); }
    @media (max-width:520px) { .dos { grid-template-columns:1fr; } }
  `],
})
export class MeseroComponent implements OnInit {
  private menuService = inject(MenuService);
  private pedidoService = inject(PedidoService);
  private auth = inject(AuthService);
  private router = inject(Router);

  items = signal<ItemMenu[]>([]);
  almuerzos = signal<AlmuerzoBorrador[]>([]);
  estado = signal<'cargando' | 'listo'>('cargando');
  enviando = signal(false);
  error = signal('');
  confirmacion = signal<Pedido | null>(null);
  mesa = '';
  formatoPrecio = formatoPrecio;
  private siguienteId = 1;

  proteinas = () => this.items().filter(item => item.categoria === 'proteina');
  acompanantes = () => this.items().filter(item => item.categoria === 'acompanante');
  sopas = () => this.items().filter(item => item.categoria === 'sopa');
  bebidas = () => this.items().filter(item => item.categoria === 'jugo' || item.categoria === 'bebida');
  adicionales = () => this.items().filter(item => item.categoria === 'adicional');

  ngOnInit(): void {
    this.menuService.obtenerMenuCliente().subscribe({
      next: items => {
        this.items.set(items);
        this.almuerzos.set([this.nuevoAlmuerzo()]);
        this.estado.set('listo');
      },
      error: () => { this.error.set('No se pudo cargar el menú. Revisa la conexión e intenta de nuevo.'); },
    });
  }

  agregarAlmuerzo(): void {
    this.almuerzos.update(lista => [...lista, this.nuevoAlmuerzo()]);
  }

  quitarAlmuerzo(id: number): void {
    this.almuerzos.update(lista => lista.filter(item => item.id !== id));
  }

  salir(): void {
    this.auth.logout('mesero');
    this.router.navigate(['/mesero/login']);
  }

  alternarAcompanante(almuerzo: AlmuerzoBorrador, id: string, evento: Event): void {
    const seleccionado = (evento.target as HTMLInputElement).checked;
    almuerzo.acompanantesIds = seleccionado
      ? [...almuerzo.acompanantesIds, id]
      : almuerzo.acompanantesIds.filter(itemId => itemId !== id);
  }

  alternarAdicional(almuerzo: AlmuerzoBorrador, id: string, evento: Event): void {
    almuerzo.adicionales[id] = (evento.target as HTMLInputElement).checked ? 1 : 0;
  }

  registrar(): void {
    if (!this.mesa.trim() || !this.almuerzos().length) {
      this.error.set('Indica la mesa y agrega al menos un almuerzo.');
      return;
    }
    if (this.almuerzos().some(item => !item.proteinaId)) {
      this.error.set('Selecciona una proteína para cada almuerzo.');
      return;
    }
    this.error.set('');
    this.confirmacion.set(null);
    this.enviando.set(true);
    const pedido: PedidoEntrada = {
      mesa: this.mesa.trim(),
      almuerzos: this.almuerzos().map(item => ({
        proteina_id: item.proteinaId,
        acompanantes_ids: item.acompanantesIds,
        sopa_id: item.sopaId || null,
        bebida_id: item.bebidaId || null,
        adicionales: Object.entries(item.adicionales)
          .filter(([, cantidad]) => cantidad > 0)
          .map(([item_id, cantidad]) => ({ item_id, cantidad })),
        indicaciones: item.indicaciones.trim(),
      })),
    };
    this.pedidoService.crear(pedido).subscribe({
      next: creado => {
        this.confirmacion.set(creado);
        this.almuerzos.set([this.nuevoAlmuerzo()]);
        this.enviando.set(false);
      },
      error: error => {
        this.error.set(error?.error?.detail ?? 'No se pudo registrar el pedido. Intenta de nuevo.');
        this.enviando.set(false);
      },
    });
  }

  private nuevoAlmuerzo(): AlmuerzoBorrador {
    return {
      id: this.siguienteId++,
      proteinaId: '',
      acompanantesIds: [],
      sopaId: '',
      bebidaId: '',
      adicionales: {},
      indicaciones: '',
    };
  }
}
