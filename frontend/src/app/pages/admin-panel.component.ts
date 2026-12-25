import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';
import { MenuService } from '../core/menu.service';
import { Categoria, ItemMenu, urlImagen } from '../core/models';
import { MenuVistaComponent } from '../shared/menu-vista.component';

const CATEGORIAS: { id: Categoria; titulo: string }[] = [
  { id: 'proteina', titulo: 'Proteínas del día' },
  { id: 'acompanante', titulo: 'Acompañantes' },
  { id: 'jugo', titulo: 'Jugo' },
  { id: 'sopa', titulo: 'Sopa' },
  { id: 'bebida', titulo: 'Otras bebidas' },
  { id: 'adicional', titulo: 'Porciones adicionales' },
];

interface NuevoItem { nombre: string; precio: number | null; gramos: number | null; }

/**
 * Panel del administrador (ruta /admin, protegida por login).
 *  - Pestana "Editar": agregar, actualizar, eliminar, marcar agotado y subir imagen.
 *  - Pestana "Vista previa": muestra el menu tal como lo ve el cliente.
 */
@Component({
  selector: 'app-admin-panel',
  standalone: true,
  imports: [FormsModule, MenuVistaComponent, RouterLink],
  template: `
    <header class="barra">
      <strong>Casa Mostaza, administración</strong>
      <nav>
        <a routerLink="/menu">Ir al menú</a>
        <a class="enlace-pedidos" routerLink="/admin/pedidos">Consultar pedidos</a>
        <button class="btn btn-borde salir" (click)="salir()">Cerrar sesión</button>
      </nav>
    </header>

    <nav class="pestanas">
      <button [class.activa]="vista() === 'editar'" (click)="vista.set('editar')">Editar menú</button>
      <button [class.activa]="vista() === 'previa'" (click)="vista.set('previa')">Vista previa</button>
    </nav>

    @if (mensaje(); as m) {
      <p class="aviso" [class.aviso-error]="m.tipo === 'error'" role="status">{{ m.texto }}</p>
    }

    @if (vista() === 'previa') {
      <!-- Solo se muestran los elementos guardados y disponibles, igual que al cliente -->
      <div class="previa"><app-menu-vista [items]="previa()" /></div>
    } @else {
      <main class="editor">
        @if (cargando()) { <p>Cargando...</p> }

        @for (cat of categorias; track cat.id) {
          <section class="categoria">
            <h2>
              <button
                class="titulo-categoria"
                type="button"
                [attr.aria-expanded]="seccionesAbiertas()[cat.id]"
                [attr.aria-controls]="'contenido-' + cat.id"
                (click)="alternarCategoria(cat.id)">
                {{ cat.titulo }}
                <span aria-hidden="true">{{ seccionesAbiertas()[cat.id] ? '-' : '+' }}</span>
              </button>
            </h2>

            <div [id]="'contenido-' + cat.id" [hidden]="!seccionesAbiertas()[cat.id]">
              @for (it of porCategoria(cat.id); track it.id) {
                <article class="fila" [class.agotado]="!it.disponible">
                  <div class="imagen">
                    @if (it.imagen) {
                      <img [src]="urlImagen(it.imagen)" [alt]="it.nombre">
                    } @else {
                      <span class="sin-imagen">Sin imagen</span>
                    }
                    <label class="enlace">
                      {{ it.imagen ? 'Cambiar' : 'Agregar imagen' }}
                      <input type="file" accept="image/jpeg,image/png,image/webp" hidden (change)="subirImagen(it, $event)">
                    </label>
                    @if (it.imagen) { <button class="enlace" (click)="quitarImagen(it)">Quitar</button> }
                  </div>
                  <div class="campos">
                    <label>Nombre <input type="text" [(ngModel)]="it.nombre"></label>
                    @if (tienePrecio(it.categoria)) {
                      <div class="dos">
                        <label>Precio ($) <input type="number" min="0" step="500" [(ngModel)]="it.precio"></label>
                        @if (it.categoria === 'proteina') {
                          <label>Gramos (opcional) <input type="number" min="0" [(ngModel)]="it.gramos"></label>
                        }
                      </div>
                    }
                    <label class="check">
                      <input type="checkbox" [(ngModel)]="it.disponible">
                      Disponible (desmarcar si se agotó)
                    </label>
                  </div>

                  <div class="acciones">
                    <button class="btn" (click)="guardar(it)">Guardar</button>
                    <button class="btn btn-peligro" (click)="eliminar(it)">Eliminar</button>
                  </div>
                </article>
              }

              <!-- Formulario para agregar un elemento nuevo a esta categoria -->
              <div class="nuevo">
                <input type="text" placeholder="Nuevo elemento" [(ngModel)]="nuevos[cat.id].nombre">
                @if (tienePrecio(cat.id)) {
                  <input type="number" min="0" placeholder="Precio" [(ngModel)]="nuevos[cat.id].precio">
                  @if (cat.id === 'proteina') {
                    <input type="number" min="0" placeholder="Gramos" [(ngModel)]="nuevos[cat.id].gramos">
                  }
                }
                <button class="btn btn-oscuro" (click)="agregar(cat.id)">Agregar</button>
              </div>
            </div>
          </section>
        }
      </main>
    }
  `,
  styles: [`
    .barra { background: var(--negro); color: var(--mostaza); display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: 0.8rem 1.25rem; }
    .barra nav { display:flex; align-items:center; flex-wrap:wrap; gap:1rem; }
    .barra nav > a { color:#fff; font-weight:700; }
    .enlace-pedidos { color: #fff; font-weight: 700; }
    .salir { color: var(--mostaza); border-color: var(--mostaza); }
    .pestanas { position: sticky; top: 0; z-index: 10; display: flex; background: var(--mostaza); border-bottom: 3px solid var(--negro); }
    .pestanas button { flex: 1; font: inherit; font-weight: 700; padding: 0.8rem; border: 0; background: transparent; cursor: pointer; }
    .pestanas button.activa { background: var(--negro); color: var(--mostaza); }

    .aviso { margin: 0; padding: 0.7rem 1.25rem; background: var(--mostaza); font-weight: 600; }
    .aviso-error { background: var(--error); color: #fff; }

    .previa { max-width: 480px; margin: 1.25rem auto; border: 3px solid var(--negro); border-radius: 12px; overflow: hidden; background: var(--fondo); }

    .editor { max-width: 860px; margin: 0 auto; padding: 1.25rem; }
    h2 { font-family: var(--fuente-titulo); margin: 1.5rem 0 0.8rem; padding-bottom: 0.3rem; border-bottom: 4px solid var(--mostaza); }
    .titulo-categoria { width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }

    .fila { display: grid; grid-template-columns: 110px 1fr; gap: 1rem; background: #fff; border: 2px solid var(--negro); border-radius: 10px; padding: 0.9rem; margin-bottom: 0.8rem; }
    .fila.agotado { background: #ece7d2; border-style: dashed; }
    .acciones { grid-column: 1 / -1; display: flex; gap: 0.6rem; }

    .imagen { display: flex; flex-direction: column; gap: 0.3rem; align-items: flex-start; }
    .imagen img, .sin-imagen { width: 100px; height: 100px; border-radius: 8px; border: 2px solid var(--negro); object-fit: cover; }
    .sin-imagen { display: grid; place-items: center; font-size: 0.8rem; background: var(--fondo); text-align: center; }
    .enlace { font: inherit; font-size: 0.85rem; text-decoration: underline; background: none; border: 0; padding: 0; cursor: pointer; color: var(--carbon); }

    .campos { display: grid; gap: 0.6rem; }
    .campos label { font-size: 0.9rem; font-weight: 600; display: grid; gap: 0.25rem; }
    .dos { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
    .check { display: flex !important; align-items: center; gap: 0.5rem; font-weight: 400 !important; }
    .check input { width: 1.2rem; height: 1.2rem; }

    .nuevo { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 0.4rem; }
    .nuevo input { flex: 1 1 140px; width: auto; }

    @media (max-width: 520px) { .fila { grid-template-columns: 1fr; } }
  `],
})
export class AdminPanelComponent implements OnInit {
  private menu = inject(MenuService);
  private auth = inject(AuthService);
  private router = inject(Router);

  categorias = CATEGORIAS;
  urlImagen = urlImagen;

  /** Copia fiel de lo guardado en el servidor (alimenta la vista previa). */
  private guardados = signal<ItemMenu[]>([]);
  /** Copia editable: los campos del formulario modifican estos objetos. */
  private editables = signal<ItemMenu[]>([]);

  previa = computed(() => this.guardados().filter(i => i.disponible));

  vista = signal<'editar' | 'previa'>('editar');
  seccionesAbiertas = signal<Record<Categoria, boolean>>({
    proteina: false,
    acompanante: false,
    jugo: false,
    sopa: false,
    bebida: false,
    adicional: false,
  });
  cargando = signal(true);
  mensaje = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  nuevos: Record<Categoria, NuevoItem> = {
    proteina: { nombre: '', precio: null, gramos: null },
    acompanante: { nombre: '', precio: null, gramos: null },
    jugo: { nombre: '', precio: null, gramos: null },
    sopa: { nombre: '', precio: null, gramos: null },
    bebida: { nombre: '', precio: null, gramos: null },
    adicional: { nombre: '', precio: null, gramos: null },
  };

  ngOnInit(): void {
    this.menu.obtenerMenuAdmin().subscribe({
      next: lista => {
        this.guardados.set(lista);
        this.editables.set(lista.map(i => ({ ...i })));
        this.cargando.set(false);
      },
      error: () => { this.cargando.set(false); this.avisar('error', 'No se pudo cargar el menú'); },
    });
  }

  porCategoria(cat: Categoria): ItemMenu[] {
    return this.editables().filter(i => i.categoria === cat);
  }

  tienePrecio(cat: Categoria): boolean {
    return cat === 'proteina' || cat === 'jugo' || cat === 'bebida' || cat === 'adicional';
  }

  alternarCategoria(cat: Categoria): void {
    this.seccionesAbiertas.update(secciones => ({ ...secciones, [cat]: !secciones[cat] }));
  }

  /** Actualiza nombre, precio, gramos y disponibilidad de un elemento. */
  guardar(it: ItemMenu): void {
    const { nombre, categoria, precio, gramos, disponible } = it;
    this.menu.actualizar(it.id, { nombre, categoria, precio, gramos, disponible }).subscribe({
      next: res => {
        Object.assign(it, res);
        this.guardados.update(l => l.map(x => (x.id === res.id ? { ...res } : x)));
        this.avisar('ok', 'Cambios guardados');
      },
      error: e => this.avisar('error', this.textoError(e)),
    });
  }

  agregar(cat: Categoria): void {
    const n = this.nuevos[cat];
    if (!n.nombre.trim()) { this.avisar('error', 'Escribe el nombre del elemento'); return; }
    this.menu.crear({
      nombre: n.nombre, categoria: cat, disponible: true,
      precio: this.tienePrecio(cat) ? n.precio : null,
      gramos: cat === 'proteina' ? n.gramos : null,
    }).subscribe({
      next: res => {
        this.guardados.update(l => [...l, { ...res }]);
        this.editables.update(l => [...l, res]);
        this.nuevos[cat] = { nombre: '', precio: null, gramos: null };
        this.avisar('ok', 'Elemento agregado');
      },
      error: e => this.avisar('error', this.textoError(e)),
    });
  }

  eliminar(it: ItemMenu): void {
    if (!confirm(`¿Eliminar "${it.nombre}" del menú?`)) return;
    this.menu.eliminar(it.id).subscribe({
      next: () => {
        this.guardados.update(l => l.filter(x => x.id !== it.id));
        this.editables.update(l => l.filter(x => x.id !== it.id));
        this.avisar('ok', 'Elemento eliminado');
      },
      error: e => this.avisar('error', this.textoError(e)),
    });
  }

  /** La imagen es opcional: se sube de inmediato al elegir el archivo. */
  subirImagen(it: ItemMenu, evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const archivo = campo.files?.[0];
    if (!archivo) return;
    this.menu.subirImagen(it.id, archivo).subscribe({
      next: res => { this.actualizarImagen(it, res.imagen); this.avisar('ok', 'Imagen guardada'); },
      error: e => this.avisar('error', this.textoError(e)),
    });
    campo.value = '';
  }

  quitarImagen(it: ItemMenu): void {
    this.menu.quitarImagen(it.id).subscribe({
      next: () => { this.actualizarImagen(it, null); this.avisar('ok', 'Imagen eliminada'); },
      error: e => this.avisar('error', this.textoError(e)),
    });
  }

  salir(): void {
    this.auth.logout();
    this.router.navigate(['/admin/login']);
  }

  /** Cambia solo la imagen, sin tocar otros cambios que el administrador aun no ha guardado. */
  private actualizarImagen(it: ItemMenu, imagen: string | null): void {
    it.imagen = imagen;
    this.guardados.update(l => l.map(x => (x.id === it.id ? { ...x, imagen } : x)));
  }

  private avisar(tipo: 'ok' | 'error', texto: string): void {
    this.mensaje.set({ tipo, texto });
    setTimeout(() => this.mensaje.set(null), 4000);
  }

  private textoError(e: any): string {
    const detalle = e?.error?.detail;
    return typeof detalle === 'string' ? detalle : 'No se pudo completar la acción. Intenta de nuevo.';
  }
}