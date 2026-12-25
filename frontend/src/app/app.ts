import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Componente raiz: solo muestra la pagina que corresponda a la ruta. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {}