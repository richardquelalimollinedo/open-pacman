# AGENTS.md

## Proyecto
- Pac-Man MVP en Vanilla JS; el repo es un ejercicio de spec-driven development (ver `README.md`). No hay `package.json`, bundler, dependencias, build ni tests automatizados.
- Se ejecuta abriendo `src/index.html` en el navegador. La única verificación es manual: botón Start, jugar y revisar la consola.

## Flujo de trabajo
- Las skills están en `.agents/skills/spec` y `.agents/skills/spec-impl` (fijadas en `skills-lock.json`). Ambas tienen `disable-model-invocation: true`: las invoca el usuario con `/spec` y `/spec-impl`; el agente no debe dispararlas por su cuenta.
- Para features nuevas, pedir primero `/spec`: esa skill no escribe código y guarda `specs/NN-slug.md` en estado Draft. `/spec-impl` solo trabaja con specs en estado Aprobado, crea/usa la rama `spec-NN-slug` y pausa después de cada paso del plan.
- `specs/.spec-config.yml` (lo crea el primer `/spec` si no existe) controla `AutoCreateBranch` (true por defecto) y `AutoCommitSteps` (false por defecto, sin commits automáticos). Nunca hacer push desde este flujo.

## Cableado del juego
- Entrypoint: `src/index.html`. Los `<script>` clásicos deben seguir este orden: `maze.js` → `game.js` → `render.js` → `main.js`. No hay módulos: todo se comparte por globals de `window` (`MAZE`, `TUNNEL_ROW`, `PACMAN_START`, `GHOST_STARTS`, `createGame`, `update`, `DIRS`, `draw`).
- `maze.js` define el tablero 28×31 como 31 strings de 28 chars: `#` muro (1), `.` dot (2), espacio vacío (0), `-` puerta del pen (3). `MAZE` es pristino: `createGame()` lo copia a `game.grid`, y el render debe leer `game.grid` para que los dots comidos desaparezcan.
- La puerta (3) bloquea a Pac-Man pero no a los fantasmas; el túnel es la fila 14 (wrap horizontal). Velocidades en fracciones de celda por frame (Pac-Man 0.125, fantasmas 0.1): giros y consumo de dots solo se aplican al estar alineado con una celda.
- `main.js` tiene el loop de `requestAnimationFrame`, el teclado y el overlay DOM. Estados: `start` / `playing` / `won` / `lost`. `showOverlay()` reemplaza el `innerHTML` del overlay, así que cualquier referencia guardada a `#action-btn` queda obsoleta: hay que reenlazar el botón.
- Canvas fijo de 560×620 = 28×31 tiles con `TILE = 20` en `render.js`; cambiar el tamaño del laberinto exige ajustar el canvas. Los textos de la UI están en español.
