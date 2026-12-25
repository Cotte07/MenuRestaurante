import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ItemMenu } from '../core/models';
import { MenuService } from '../core/menu.service';
import { MenuVistaComponent } from '../shared/menu-vista.component';

/** Interfaz del cliente (ruta /menu): solo muestra el menu del dia. */
@Component({
  selector: 'app-menu-cliente',
  standalone: true,
  imports: [MenuVistaComponent, RouterLink],
  template: `
    @switch (estado()) {
      @case ('cargando') { <p class="aviso">Cargando menú...</p> }
      @case ('error') {
        <div class="aviso">
          <p>No pudimos cargar el menú. Revisa tu conexión e intenta de nuevo.</p>
          <button class="btn" (click)="cargar()">Reintentar</button>
        </div>
      }
      @case ('listo') { <app-menu-vista [items]="items()" /> }
    }
    <footer class="pie">
      <a routerLink="/mesero">Meseros</a>
      <a routerLink="/cocina">Cocina</a>
      <a routerLink="/admin">Administración</a>
    </footer>
  `,
  styles: [`
    .aviso { text-align: center; padding: 4rem 1.25rem; }
    .pie { display:flex; justify-content:center; flex-wrap:wrap; gap:1.2rem; text-align: center; padding: 1rem; font-size: 0.85rem; }
    .pie a { color: var(--carbon); }
  `],
})
export class MenuClienteComponent implements OnInit {
  private menu = inject(MenuService);

  items = signal<ItemMenu[]>([]);
  estado = signal<'cargando' | 'listo' | 'error'>('cargando');

  ngOnInit(): void {
    this.cargar();
  }

  cargar(): void {
    this.estado.set('cargando');
    this.menu.obtenerMenuCliente().subscribe({
      next: lista => { this.items.set(lista); this.estado.set('listo'); },
      error: () => this.estado.set('error'),
    });
  }
}