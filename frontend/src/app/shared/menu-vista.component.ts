import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { ItemMenu, formatoPrecio, urlImagen } from '../core/models';

/**
 * Presentacion del menu del dia.
 * Es un componente "tonto": solo dibuja la lista que recibe.
 * Se reutiliza en la interfaz del cliente y en la vista previa del administrador,
 * asi ambos muestran exactamente lo mismo.
 */
@Component({
  selector: 'app-menu-vista',
  standalone: true,
  imports: [NgTemplateOutlet],
  template: `
    <header class="portada">
      <h1>Casa Mostaza</h1>
      <p class="fecha">Menú del día, {{ hoy }}</p>
    </header>

    <main class="contenido">
      @if (items().length === 0) {
        <p class="vacio">Hoy todavía no hay menú publicado.</p>
      }

      @if (proteinas().length) {
        <section class="categoria categoria-proteinas">
          <div class="titulo-categoria">
            <span>Elige tu proteína</span>
            <h2>Proteínas del día</h2>
          </div>
          <ul class="platos-grid">
            @for (p of proteinas(); track p.id) {
              <li class="tarjeta-plato" [class.sin-foto]="!p.imagen">
                @if (p.imagen) {
                  <img [src]="urlImagen(p.imagen)" [alt]="p.nombre" class="foto-plato">
                } @else {
                  <div class="plato-sin-foto" aria-hidden="true">Casa Mostaza</div>
                }
                <div class="sombra-plato"></div>
                <div class="info-plato">
                  @if (p.gramos) { <span class="gramos">{{ p.gramos }} g</span> }
                  <h3>{{ p.nombre }}</h3>
                  <strong class="precio">{{ formatoPrecio(p.precio) }}</strong>
                </div>
              </li>
            }
          </ul>
        </section>
      }

      <ng-template #lista let-elementos let-titulo="titulo">
        <ul class="lista-categorias">
          @for (e of elementos; track e.id) {
            <li class="item-categoria">
              @if (e.imagen) {
                <img [src]="urlImagen(e.imagen)" [alt]="e.nombre" class="foto-categoria">
              } @else {
                <span class="inicial-categoria" aria-hidden="true">{{ e.nombre.charAt(0) }}</span>
              }
              <div class="detalle-categoria">
                <span class="tipo-categoria">{{ titulo }}</span>
                <h3>{{ e.nombre }}</h3>
              </div>
              @if (e.precio !== null) { <strong class="precio-categoria">{{ formatoPrecio(e.precio) }}</strong> }
            </li>
          }
        </ul>
      </ng-template>

      @if (acompanantes().length) {
        <section class="categoria">
          <div class="titulo-categoria"><span>Completa tu plato</span><h2>Acompañantes</h2></div>
          <ul class="platos-grid tarjetas-secundarias">
            @for (e of acompanantes(); track e.id) {
              <li class="tarjeta-plato tarjeta-secundaria" [class.sin-foto]="!e.imagen">
                @if (e.imagen) {
                  <img [src]="urlImagen(e.imagen)" [alt]="e.nombre" class="foto-plato">
                } @else {
                  <div class="plato-sin-foto" aria-hidden="true">Casa Mostaza</div>
                }
                <div class="sombra-plato"></div>
                <div class="info-plato">
                  <span class="tipo-tarjeta">Acompañante</span>
                  <h3>{{ e.nombre }}</h3>
                </div>
              </li>
            }
          </ul>
        </section>
      }
      @if (jugos().length) {
        <section class="categoria">
          <div class="titulo-categoria"><span>Refrescante</span><h2>Jugos</h2></div>
          <ul class="platos-grid tarjetas-secundarias">
            @for (e of jugos(); track e.id) {
              <li class="tarjeta-plato tarjeta-secundaria" [class.sin-foto]="!e.imagen">
                @if (e.imagen) {
                  <img [src]="urlImagen(e.imagen)" [alt]="e.nombre" class="foto-plato">
                } @else {
                  <div class="plato-sin-foto" aria-hidden="true">Casa Mostaza</div>
                }
                <div class="sombra-plato"></div>
                <div class="info-plato">
                  <span class="tipo-tarjeta">Jugo</span>
                  <h3>{{ e.nombre }}</h3>
                </div>
              </li>
            }
          </ul>
        </section>
      }
      @if (sopas().length) {
        <section class="categoria">
          <div class="titulo-categoria"><span>Para comenzar</span><h2>Sopas</h2></div>
          <ul class="platos-grid tarjetas-secundarias">
            @for (e of sopas(); track e.id) {
              <li class="tarjeta-plato tarjeta-secundaria" [class.sin-foto]="!e.imagen">
                @if (e.imagen) {
                  <img [src]="urlImagen(e.imagen)" [alt]="e.nombre" class="foto-plato">
                } @else {
                  <div class="plato-sin-foto" aria-hidden="true">Casa Mostaza</div>
                }
                <div class="sombra-plato"></div>
                <div class="info-plato">
                  <span class="tipo-tarjeta">Sopa</span>
                  <h3>{{ e.nombre }}</h3>
                </div>
              </li>
            }
          </ul>
        </section>
      }
      @if (otrasBebidas().length) {
        <section class="categoria">
          <div class="titulo-categoria"><span>Elige tu bebida</span><h2>Otras bebidas</h2></div>
          <ul class="bebidas-grid">
            @for (e of otrasBebidas(); track e.id) {
              <li class="bebida-tarjeta">
                @if (e.imagen) {
                  <img [src]="urlImagen(e.imagen)" [alt]="e.nombre" class="bebida-foto">
                } @else {
                  <div class="bebida-sin-foto" aria-hidden="true">Casa Mostaza</div>
                }
                <div class="bebida-info">
                  <span>Bebida</span>
                  <h3>{{ e.nombre }}</h3>
                  @if (e.precio !== null) { <strong>{{ formatoPrecio(e.precio) }}</strong> }
                </div>
              </li>
            }
          </ul>
        </section>
      }
      @if (adicionales().length) {
        <section class="categoria">
          <div class="titulo-categoria"><span>Agrega más sabor</span><h2>Porciones adicionales</h2></div>
          <ng-container *ngTemplateOutlet="lista; context: { $implicit: adicionales(), titulo: 'Adicional' }" />
        </section>
      }
    </main>
  `,
  styles: [`
    :host { display: block; }

    .portada { background: linear-gradient(rgba(0,0,0,.72),rgba(0,0,0,.72)), var(--negro); color: var(--mostaza); padding: 3rem 1.25rem 2.2rem; text-align: center; border-bottom: 8px solid var(--mostaza); }
    .portada h1 { margin: 0; font-family: var(--fuente-titulo); font-size: clamp(2.8rem, 12vw, 5rem); line-height: 1; letter-spacing: .02em; }
    .fecha { margin: 0.8rem 0 0; color: #fff; text-transform: capitalize; font-size: 1.05rem; }

    .contenido { max-width: 980px; margin: 0 auto; padding: 1.8rem 1.25rem 3rem; }
    .vacio { text-align: center; padding: 2rem 0; }

    .categoria { margin-bottom: 2.4rem; }
    .titulo-categoria { margin-bottom: 1rem; }
    .titulo-categoria span { display:block; color: var(--mostaza-oscuro); font-weight:800; text-transform:uppercase; letter-spacing:.12em; font-size:.78rem; }
    .titulo-categoria h2 { font-family:var(--fuente-titulo); font-size:clamp(1.8rem,6vw,2.5rem); margin:.15rem 0 0; }

    .platos-grid, .lista-categorias { list-style:none; margin:0; padding:0; }
    .platos-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; }
    .tarjeta-plato { position:relative; min-height:260px; overflow:hidden; border-radius:14px; border:3px solid var(--negro); background:var(--negro); box-shadow:0 8px 20px rgba(31,29,23,.16); }
    .foto-plato { width:100%; height:100%; min-height:260px; object-fit:cover; transition:transform .35s ease; }
    .tarjeta-plato:hover .foto-plato { transform:scale(1.035); }
    .tarjeta-secundaria { min-height:220px; }
    .tarjeta-secundaria .foto-plato, .tarjeta-secundaria .plato-sin-foto { min-height:220px; }
    .tipo-tarjeta { display:inline-block; background:var(--mostaza); color:var(--negro); border-radius:999px; padding:.15rem .55rem; font-size:.72rem; font-weight:800; text-transform:uppercase; letter-spacing:.06em; }
    .plato-sin-foto { min-height:260px; display:grid; place-items:center; background:linear-gradient(135deg,var(--negro),var(--carbon)); color:var(--mostaza); font-family:var(--fuente-titulo); }
    .sombra-plato { position:absolute; inset:35% 0 0; background:linear-gradient(transparent,rgba(0,0,0,.92)); }
    .info-plato { position:absolute; left:0; right:0; bottom:0; padding:1rem; color:#fff; }
    .gramos { display:inline-block; background:var(--mostaza); color:var(--negro); border-radius:999px; padding:.15rem .55rem; font-size:.78rem; font-weight:800; }
    .info-plato h3 { margin:.35rem 0 .55rem; font-family:var(--fuente-titulo); font-size:clamp(1.25rem,5vw,1.65rem); line-height:1.1; }
    .precio { display:inline-block; background:var(--mostaza); color:var(--negro); font-size:1.05rem; padding:.35rem .7rem; border-radius:6px; }

    .lista-categorias { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:.75rem; }
    .item-categoria { display:flex; align-items:center; gap:.75rem; min-height:86px; padding:.65rem; background:#fff; border:2px solid var(--negro); border-radius:10px; }
    .foto-categoria { width:72px; height:72px; object-fit:cover; border-radius:8px; border:2px solid var(--negro); flex-shrink:0; }
    .inicial-categoria { width:72px; height:72px; display:grid; place-items:center; flex-shrink:0; border-radius:8px; border:2px solid var(--negro); background:var(--mostaza); font-family:var(--fuente-titulo); font-size:2rem; }
    .detalle-categoria { min-width:0; }
    .tipo-categoria { color:var(--mostaza-oscuro); font-size:.72rem; text-transform:uppercase; font-weight:800; letter-spacing:.08em; }
    .detalle-categoria h3 { margin:.12rem 0 0; font-size:1rem; line-height:1.15; }
    .precio-categoria { margin-left:auto; color:var(--negro); white-space:nowrap; }

    .bebidas-grid { list-style:none; margin:0; padding:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:1rem; }
    .bebida-tarjeta { overflow:hidden; background:#fff; border:3px solid var(--negro); border-radius:14px; box-shadow:0 8px 20px rgba(31,29,23,.16); }
    .bebida-foto { width:100%; height:230px; object-fit:cover; border-bottom:3px solid var(--negro); transition:transform .35s ease; }
    .bebida-tarjeta:hover .bebida-foto { transform:scale(1.025); }
    .bebida-sin-foto { height:230px; display:grid; place-items:center; border-bottom:3px solid var(--negro); background:linear-gradient(135deg,var(--negro),var(--carbon)); color:var(--mostaza); font-family:var(--fuente-titulo); }
    .bebida-info { display:grid; gap:.2rem; padding:.85rem 1rem; }
    .bebida-info span { color:var(--mostaza-oscuro); font-size:.72rem; text-transform:uppercase; font-weight:800; letter-spacing:.08em; }
    .bebida-info h3 { margin:0; font-family:var(--fuente-titulo); font-size:1.15rem; }
    .bebida-info strong { margin-top:.25rem; color:var(--negro); background:var(--mostaza); justify-self:start; border-radius:6px; padding:.25rem .55rem; }

    @media (max-width:640px) {
      .contenido { padding-left:.85rem; padding-right:.85rem; }
      .platos-grid { grid-template-columns:1fr; }
      .tarjeta-plato { min-height:230px; }
      .foto-plato, .plato-sin-foto { min-height:230px; }
      .lista-categorias { grid-template-columns:1fr; }
      .item-categoria { min-height:78px; }
      .foto-categoria, .inicial-categoria { width:62px; height:62px; }
      .bebidas-grid { grid-template-columns:1fr; }
      .bebida-foto, .bebida-sin-foto { height:260px; }
    }
  `],
})
export class MenuVistaComponent {
  /** Elementos del menu a mostrar (ya filtrados por disponibilidad). */
  items = input<ItemMenu[]>([]);

  proteinas = computed(() => this.items().filter(i => i.categoria === 'proteina'));
  acompanantes = computed(() => this.items().filter(i => i.categoria === 'acompanante'));
  jugos = computed(() => this.items().filter(i => i.categoria === 'jugo'));
  sopas = computed(() => this.items().filter(i => i.categoria === 'sopa'));
  otrasBebidas = computed(() => this.items().filter(i => i.categoria === 'bebida'));
  adicionales = computed(() => this.items().filter(i => i.categoria === 'adicional'));

  hoy = new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

  // Se exponen las funciones para poder usarlas en la plantilla
  formatoPrecio = formatoPrecio;
  urlImagen = urlImagen;
}