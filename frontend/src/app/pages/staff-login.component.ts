import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService, RolUsuario } from '../core/auth.service';

type RolPersonal = Exclude<RolUsuario, 'admin'>;

@Component({
  selector: 'app-staff-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="pantalla">
      <form class="tarjeta" (ngSubmit)="entrar()">
        <h1>Casa Mostaza</h1>
        <p>Acceso para {{ titulo }}</p>

        <label for="usuario">Usuario</label>
        <input id="usuario" name="usuario" type="text" autocomplete="username" [(ngModel)]="usuario" required>

        <label for="clave">Contraseña</label>
        <input id="clave" name="clave" type="password" autocomplete="current-password" [(ngModel)]="clave" required>

        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

        <button class="btn btn-oscuro" type="submit" [disabled]="enviando()">
          {{ enviando() ? 'Ingresando...' : 'Entrar' }}
        </button>
        <a routerLink="/menu">Volver al menú</a>
      </form>
    </div>
  `,
  styles: [`
    .pantalla { min-height:100vh; background:var(--negro); display:grid; place-items:center; padding:1.25rem; }
    .tarjeta { background:var(--mostaza); width:100%; max-width:380px; padding:1.8rem; border-radius:12px; }
    h1 { font-family:var(--fuente-titulo); margin:0; }
    p { margin:.3rem 0 1.2rem; }
    label { display:block; font-weight:700; margin:.8rem 0 .3rem; }
    .error { color:var(--negro); background:#fff; border-left:5px solid var(--error); padding:.5rem .7rem; margin:1rem 0 0; }
    button { width:100%; margin:1.3rem 0 1rem; }
    a { display:block; text-align:center; color:var(--negro); }
  `],
})
export class StaffLoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);
  private rol = inject(ActivatedRoute).snapshot.data['role'] as RolPersonal;

  usuario = '';
  clave = '';
  error = signal('');
  enviando = signal(false);

  get titulo(): string {
    return this.rol === 'cocinero' ? 'cocina' : 'meseros';
  }

  entrar(): void {
    this.error.set('');
    this.enviando.set(true);
    this.auth.loginPersonal(this.rol, this.usuario, this.clave).subscribe({
      next: () => this.router.navigate([this.rol === 'cocinero' ? '/cocina' : '/mesero']),
      error: e => {
        this.enviando.set(false);
        this.error.set(e.status === 401
          ? 'Usuario o contraseña incorrectos'
          : 'No se pudo conectar con el servidor');
      },
    });
  }
}
