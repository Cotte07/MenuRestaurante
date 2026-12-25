import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth.service';

/** Login del administrador (ruta /admin/login): usuario y contrasena. */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="pantalla">
      <form class="tarjeta" (ngSubmit)="entrar()">
        <h1>Casa Mostaza</h1>
        <p>Acceso para administradores</p>

        <label for="usuario">Usuario</label>
        <input id="usuario" name="usuario" type="text" autocomplete="username" [(ngModel)]="usuario" required>

        <label for="clave">Contraseña</label>
        <input id="clave" name="clave" type="password" autocomplete="current-password" [(ngModel)]="clave" required>

        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }

        <button class="btn btn-oscuro" type="submit" [disabled]="enviando()">Entrar</button>
        <a routerLink="/menu">Ir al menú</a>
      </form>
    </div>
  `,
  styles: [`
    .pantalla { min-height: 100vh; background: var(--negro); display: grid; place-items: center; padding: 1.25rem; }
    .tarjeta { background: var(--mostaza); width: 100%; max-width: 380px; padding: 1.8rem; border-radius: 12px; }
    h1 { font-family: var(--fuente-titulo); margin: 0; }
    p { margin: 0.3rem 0 1.2rem; }
    label { display: block; font-weight: 700; margin: 0.8rem 0 0.3rem; }
    .error { color: var(--negro); background: #fff; border-left: 5px solid var(--error); padding: 0.5rem 0.7rem; margin: 1rem 0 0; }
    button { width: 100%; margin-top: 1.3rem; }
    a { display:block; text-align:center; color:var(--negro); margin-top:1rem; font-weight:700; }
  `],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  usuario = '';
  clave = '';
  error = signal('');
  enviando = signal(false);

  entrar(): void {
    this.error.set('');
    this.enviando.set(true);
    this.auth.login(this.usuario, this.clave).subscribe({
      next: () => this.router.navigate(['/admin']),
      error: e => {
        this.enviando.set(false);
        this.error.set(e.status === 401
          ? 'Usuario o contraseña incorrectos'
          : 'No se pudo conectar con el servidor');
      },
    });
  }
}