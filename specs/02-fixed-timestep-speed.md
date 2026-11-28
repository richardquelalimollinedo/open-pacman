# SPEC 02 — Velocidad independiente de la tasa de refresco

> **Estado:** Aprobado
> **Depende de:** SPEC 01 — Cuatro fantasmas con comportamientos propios
> **Fecha:** 2026-11-28
> **Objetivo:** Hacer que Pac-Man y los cuatro fantasmas se desplacen a la misma velocidad real en cualquier monitor, sin cambiar sus constantes ni añadir pausa inicial.

## Alcance

**In:**

- Paso fijo de 60 actualizaciones por segundo en `src/js/main.js`, con un acumulador basado en el `timestamp` de `requestAnimationFrame`.
- Tope de 5 pasos por frame renderizado para absorber delays sin teletransportes.
- `draw(ctx, game, frame)` sigue ejecutándose una vez por frame; `frame++` se mantiene por frame renderizado.
- `PACMAN_SPEED = 0.125` y `GHOST_SPEED = 0.1` intactos en `src/js/game.js`, con giros y consumo de dots solo en celdas alineadas.
- Reinicio del acumulador al crear una partida nueva desde `startGame()`.

**Fuera de alcance (para specs futuras):**

- Bajar las constantes de velocidad (`0.0625` / `0.05` u otros valores).
- Pausa inicial, cuenta atrás o esperar a la primera tecla: los actores arrancan al pulsar Start.
- Cambios en las reglas de los fantasmas, colisiones, vidas, dots ni laberinto.
- Cambios en `src/js/maze.js`, `src/js/render.js`, `src/index.html` ni en los textos de la UI.

## Modelo de datos

No se introducen estructuras nuevas. Se reutiliza el `game` de `createGame()` y se añaden solo variables locales en `src/js/main.js`:

```js
const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 5;
let lastTime = null;
let accumulator = 0;
```

El estado de los actores y sus velocidades siguen siendo los de `createGame()`: `{ x, y, dir, speed }` para Pac-Man, `{ x, y, dir, speed, kind }` para cada fantasma.

## Plan de implementación

1. Declarar `STEP_MS`, `MAX_STEPS_PER_FRAME`, `lastTime` y `accumulator` junto a `let frame = 0;` en `src/js/main.js`. Comprobación: abrir `src/index.html`, pulsar Start y jugar sin errores en consola; el comportamiento es idéntico al actual.
2. Cambiar `loop()` para recibir `timestamp`: calcular `elapsed` (0 si `lastTime === null`), asignar `lastTime = timestamp`, y cuando `game.state === 'playing'` sumar `Math.min(elapsed, STEP_MS * MAX_STEPS_PER_FRAME)` al acumulador y ejecutar `update(game)` en un `while (accumulator >= STEP_MS)` restando `STEP_MS` cada vez. Salir del bucle si el estado deja de ser `playing`. Comprobación: a 60 Hz se ejecuta un update por frame; a 120 Hz, uno cada dos frames.
3. Poner `accumulator = 0` cuando no se esté jugando y en `startGame()` justo después de `createGame()`. Comprobación: ganar o perder, pulsar Reiniciar y ver a los actores volver a `PACMAN_START` y `GHOST_STARTS` sin un primer salto largo.

## Criterios de aceptación

- [ ] Abrir `src/index.html` y pulsar Start no produce errores en consola.
- [ ] A 60 Hz, Pac-Man tarda ≈133 ms por celda (8 pasos) y los fantasmas ≈167 ms (10 pasos).
- [ ] A 120 Hz y a 144 Hz, esos tiempos por celda se mantienen: no se reducen a la mitad ni a un tercio.
- [ ] Los giros y el consumo de dots siguen ocurriendo solo al estar alineado con una celda.
- [ ] Al perder una vida o reiniciar desde GANASTE/PERDISTE, los actores arrancan desde su posición inicial sin saltos superiores a una celda en el primer frame.
- [ ] Tras cambiar de pestaña y volver, el avance máximo es de 5 celdas de golpe, sin teletransportes.
- [ ] `PACMAN_SPEED` y `GHOST_SPEED` siguen siendo `0.125` y `0.1`; no existe pausa ni cuenta atrás nueva.

## Decisiones tomadas y descartadas

- **Sí:** acumulador de paso fijo `1000/60` en `main.js`. Desacopla la velocidad de los FPS y preserva los giros alineados de `game.js`.
- **Sí:** tope de 5 pasos por frame. Evita el bucle de death spiral y los saltos tras pestañas en segundo plano.
- **Sí:** mantener `0.125` y `0.1`, según tu elección. La reducción percibida en un monitor de 120 Hz llega al corregir los FPS, no al cambiar constantes.
- **Sí:** arranque inmediato sin pausa, según tu elección.
- **No:** escalar desplazamientos con delta time dentro de `update()`. Rompería la condición `aligned()` de la que dependen giros y dots.
- **No:** bajar las constantes ni añadir pausa de 1 s, cuenta atrás o espera a la primera tecla. Quedan descartados explícitamente.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| `timestamp` del primer frame no es 0 | `lastTime = null` y `elapsed = 0` en el primer frame. |
| Delta enorme al volver de otra pestaña | Tope de `STEP_MS * MAX_STEPS_PER_FRAME` y `accumulator = 0` fuera de `playing`. |
| A 120 Hz `frame++` ya no coincide con los updates | `frame` sigue contando frames renderizados y solo se usa para animación, nunca para lógica. |

## Lo que **no** incluye esta spec

Cambios de velocidad base, pausa inicial, cuenta atrás, nuevas reglas de fantasmas, laberinto, vidas ni HUD. Si se quiere cualquiera de eso, va en su propia spec.
