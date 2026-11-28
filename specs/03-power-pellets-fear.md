# SPEC 03 — Power pellets, modo miedo y fantasmas comestibles

> **Estado:** Aprobado
> **Depende de:** SPEC 01 — Cuatro fantasmas con comportamientos propios; SPEC 02 — Velocidad independiente de la tasa de refresco
> **Fecha:** 2026-11-28
> **Objetivo:** Añadir cuatro power pellets en las esquinas del laberinto que permitan a Pac-Man comer fantasmas durante 4 segundos mientras estos huyen de él.

## Alcance

**In:**

- Cuatro power pellets en `(1,1)`, `(26,1)`, `(1,29)` y `(26,29)`, representados como valor `4` en `game.grid` y contados en `dotsRemaining`.
- Consumo al estar alineado con la celda: `+50` puntos, desaparición del pellet y activación del modo miedo.
- Duración de 240 actualizaciones del bucle fijo de 60 Hz (`FEAR_UPDATES = 240`), reiniciable al comer otro pellet.
- Huida de los cuatro fantasmas mediante el BFS existente hacia la celda simétrica respecto a Pac-Man, con velocidad `0.1` sin cambios.
- Colisión con un fantasma asustado: `+200` puntos, sin pérdida de vidas, y el fantasma vuelve a su `GHOST_STARTS[i]` en modo normal.
- Cancelación del efecto al perder una vida, sin restaurar los pellets ya comidos.
- Render de fantasmas azules con parpadeo en el último segundo.

**Fuera de alcance (para specs futuras):**

- Escalada clásica de puntos (200/400/800/1600), vidas extra, bonus ni nuevos niveles.
- HUD del tiempo restante, sonidos, pausa o cuenta atrás.
- Cambios en `src/js/main.js`, `src/index.html`, `src/css/style.css`, el canvas de 560×620 ni las velocidades base `0.125`/`0.1`.
- Cambios en las reglas de persecución normal de los fantasmas ni en la geometría del laberinto (salvo los cuatro caracteres de pellet).
- Salida escalonada del pen, persistencia ni tests automatizados.

## Modelo de datos

```js
// src/js/maze.js — MAZE_STR mantiene 31 filas de 28 caracteres.
// Las 4 esquinas interiores pasan de '.' a 'o'.
// parseTile('o') devuelve 4. MAZE sigue siendo pristino.

// src/js/game.js
const POWER_PELLET = 4;
const FEAR_UPDATES = 240;        // 4 s a 60 actualizaciones/s
const POWER_PELLET_POINTS = 50;
const GHOST_POINTS = 200;

// createGame() añade al objeto game:
fearTicks: 0,                    // entero; 0 = modo normal

// dotsRemaining cuenta celdas con valor 2 o 4.
```

El resto del estado se mantiene: `{ x, y, dir, nextDir, speed }` para Pac-Man y `{ x, y, dir, speed, kind }` para los fantasmas. El objetivo de huida se calcula con `clampCell(2 * px - gx, 2 * py - gy, W, H)`, usando celdas redondeadas y los límites `[0,27] × [0,30]` ya existentes. El temporizador baja **al final** de `update()`, de modo que la colisión se resuelve antes del decremento y el efecto cubre exactamente 240 actualizaciones.

## Plan de implementación

1. En `src/js/maze.js`, cambiar los cuatro caracteres de las esquinas por `o` y hacer que `parseTile()` devuelva `4`. En `src/js/render.js`, dibujar el valor `4` como círculo de radio `6` en `drawDots()`. En `src/js/game.js`, contar `2` y `4` en `dotsRemaining` y consumir el valor `4` en `movePacman()` sumando `50`. Comprobación: abrir `src/index.html`, pulsar Start, ver cuatro pellets grandes, comerlos y ver que desaparecen sin errores en consola; todavía no hay efecto de miedo.
2. Añadir `fearTicks: 0` en `createGame()`, activarlo a `FEAR_UPDATES` al comer un pellet (reiniciándolo si ya estaba activo), decrementarlo al final de `update()` y ponerlo a `0` en `resetPositions()`. Comprobación: comer un pellet y ver en consola que `game.fearTicks` baja de 240 a 0 en ≈4 s; al perder una vida vuelve a 0.
3. En `src/js/game.js`, hacer que `decideGhost()` use el objetivo simétrico cuando `game.fearTicks > 0`, reutilizando `bfsNextDir()`, `ghostChoices()` y la velocidad `0.1`. Comprobación: comer un pellet y ver a los cuatro fantasmas alejarse de Pac-Man sin atravesar muros ni usar la puerta los fantasmas de forma indebida.
4. En `update()`, tratar la colisión con `fearTicks > 0` como comida de fantasma: `+200`, sin quitar vidas, y devolver el fantasma a `GHOST_STARTS[i]` con `dir = 'up'`. La colisión normal sigue restando una vida y llamando a `resetPositions()`. Comprobación: comer un fantasma sin perder vida, verlo reaparecer y volver a perseguir; fuera del efecto, chocar sí quita vida.
5. En `src/js/render.js`, pintar los fantasmas en azul `#0000ff` mientras `fearTicks > 0`, alternando con blanco cada 6 frames renderizados cuando `fearTicks <= 60`. Comprobación: comer un pellet, ver el azul, el parpadeo en el último segundo y los colores originales al terminar.

## Criterios de aceptación

- [ ] Aparecen exactamente cuatro pellets grandes en `(1,1)`, `(26,1)`, `(1,29)` y `(26,29)`; `MAZE` no se muta.
- [ ] Comer un pellet suma `50`, lo elimina de `game.grid` y reduce `dotsRemaining`; no se puede GANAR sin comerlos.
- [ ] Al comer un pellet, `fearTicks = 240`; comer otro durante el efecto lo vuelve a poner a `240`.
- [ ] El efecto termina a los 240 updates (≈4 s a 60 Hz) y no avanza mientras la pestaña está en segundo plano.
- [ ] Durante el efecto, los cuatro fantasmas toman en cada celda el primer paso de un BFS hacia la celda simétrica respecto a Pac-Man, a `0.1` celda/frame, sin cruzar muros (`1`).
- [ ] La puerta (`3`) sigue siendo transitable solo por fantasmas y el túnel (fila 14) sigue con wrap horizontal.
- [ ] Chocar con un fantasma asustado suma `200`, no quita vidas y el fantasma reaparece en su `GHOST_STARTS[i]` en modo normal.
- [ ] Fuera del efecto, chocar con un fantasma quita una vida y devuelve a todos a sus posiciones iniciales.
- [ ] Al perder una vida durante el efecto, `fearTicks` pasa a `0` y los pellets ya comidos no vuelven a aparecer.
- [ ] Los fantasmas son azules durante el efecto, parpadean en el último segundo y recuperan rojo/rosa/cian/naranja al terminar.
- [ ] Reiniciar desde GANASTE o PERDISTE restaura los cuatro pellets y deja `fearTicks = 0`.
- [ ] Abrir `src/index.html` y pulsar Start no produce errores en consola.

## Decisiones tomadas y descartadas

- **Sí:** cuatro esquinas interiores, según tu elección. No se toca la geometría del tablero.
- **Sí:** carácter `o` en `MAZE_STR` y `parseTile()` → `4`, con `MAZE` pristino. El laberinto sigue siendo la única fuente de verdad; no hay una lista de coordenadas duplicada que pueda desincronizarse.
- **Sí:** 240 updates del bucle fijo en lugar de reloj real, según tu elección. Coherente con SPEC 02 y con el tope de 5 pasos por frame.
- **Sí:** reiniciar el contador al comer otro pellet, según tu elección. Cada pellet da un efecto fresco de 4 s sin acumular tiempo.
- **Sí:** huida mediante objetivo simétrico, BFS y velocidad `0.1`, según tu elección. Reutiliza la maquinaria de SPEC 01 sin cambiar constantes.
- **Sí:** `+50` por pellet y `+200` por fantasma, fijos, según tu elección. Verificables directamente en el HUD actual.
- **Sí:** azul con parpadeo en el último segundo, según tu elección. Aviso visual sin HUD nuevo.
- **Sí:** cancelar el efecto al perder vida sin restaurar pellets, según tu elección. Mantiene el progreso del nivel.
- **No:** escalada 200/400/800/1600, HUD de tiempo, sonidos, vidas extra, nuevos niveles ni cambios en `main.js`/`index.html`. Quedan fuera de esta spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| El BFS de huida puede acercarse a Pac-Man en un pasillo sin salida lateral | El objetivo simétrico se calcula con celdas redondeadas y se recorta a `[0,27] × [0,30]`; se documenta que la huida es un objetivo, no una garantía de distancia mínima. |
| El contador y el parpadeo usan relojes distintos (updates vs frames renderizados) | El parpadeo es solo visual y depende de `frame`; la lógica depende solo de `fearTicks`. |
| Colisión en el mismo update en que expira el efecto | El decremento se hace al final de `update()`, después de resolver colisiones, para que los 240 updates sean completos. |

## Lo que **no** incluye esta spec

Puntos escalados, HUD de tiempo restante, sonidos, vidas extra, nuevos niveles, cambios de laberinto más allá de los cuatro pellets, cambios de velocidad ni modificaciones en `src/js/main.js` o `src/index.html`. Si se quiere cualquiera de eso, va en su propia spec.
