# Frontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.0.

## Development server

To start a local development server, run:

```bash
npm start
```

The development server listens on the network interfaces. On this PC, open
`http://192.168.1.16:4200/`; other devices on the same local network can use the
same address. The backend must also be running from `backend/` with:

```bash
uvicorn app.main:app --host 0.0.0.0 --reload
```

The application will automatically reload whenever you modify any of the source files.

## Prototipo 2: pedidos

- `/menu`: menú público del día.
- `/mesero/login`: acceso de meseros (`meseromostaza` / `mostaza123`); después
  permite registrar pedidos por mesa con uno o varios almuerzos, adicionales e
  indicaciones.
- `/cocina/login`: acceso de cocina (`cocineromostaza` / `mostaza123`); los
  pedidos se muestran del más reciente al más antiguo. La pantalla consulta
  pedidos nuevos cada 10 segundos y permite activar notificaciones del navegador.
- `/admin/pedidos`: historial filtrable por día y mesa (requiere iniciar sesión
  como administrador), con los más recientes primero.

En el panel de administración, agrega las categorías **Otras bebidas** y
**Porciones adicionales** y asígnales sus precios antes de tomarlas en pedidos.
El precio de cada almuerzo se calcula en el servidor a partir de la proteína,
bebida y adicionales seleccionados. Los pedidos se guardan en
`backend/data/orders.json`, separados del archivo del menú.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
