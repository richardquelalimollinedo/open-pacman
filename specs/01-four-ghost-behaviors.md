# SPEC 01 — Cuatro fantasmas con comportamientos propios

> **Estado:** Aprobado
> **Depende de:** Ninguna (no existen specs previas)
> **Fecha:** 2026-11-28
> **Objetivo:** Incorporar cuatro fantasmas con comportamientos distintos —Blinky, Pinky, Inky y Clyde— donde Blinky persiga agresivamente a Pac-Man.

## Alcance

**In:**

- Cuatro entradas en `GHOST_STARTS` con `kind`: `blinky`, `pinky`, `inky`, `clyde`.
- Cuatro reglas de decisión de giro distintas en `src/js/game.js`, aplicadas solo al estar alineado con una celda.
- BFS propio sobre `game.grid` para el camino más corto de Blinky hasta Pac-Man.
- Objetivos distintos para Pinky (emboscada), Inky (flanqueo con Blinky) y Clyde (persecución o huida a 5 celdas Manhattan).
- Colores clásicos por fantasma en `src/js/render.js`: rojo, rosa, cian, naranja.

**Fuera de alcance (para specs futuras):**

- Power pellets, modo miedo y comer fantasmas.
- Salida escalonada del pen mediante temporizadores.
- Cambios al laberinto, nuevas vidas, niveles o HUD (salvo el orden de colores).
- Librerías externas de pathfinding.

## Modelo de datos

```js
// src/js/maze.js — pen: fila 14, columnas 11-16; puerta: fila 12, columnas 13-14
const GHOST_STARTS = [
  { x: 12, y: 14, kind: 'blinky' }, // rojo, perseguidor agresivo
  { x: 13, y: 14, kind: 'pinky' },  // rosa, emboscador
  { x: 14, y: 14, kind: 'inky' },   // cian, flanqueador
  { x: 15, y: 14, kind: 'clyde' },  // naranja, tímido
];
```

Los fantasmas conservan la forma actual `{ x, y, dir, speed, kind }`; no se añaden campos persistentes. Las funciones de objetivo y BFS son puras y leen `game.grid` y `game.pacman`. Coordenadas: origen arriba-izquierda. Velocidad: `0.1` celda/frame para los cuatro. Giros y decisiones solo cuando `aligned(x) && aligned(y)`.

## Plan de implementación

1. Ampliar `GHOST_STARTS` en `src/js/maze.js` a las cuatro entradas indicadas. Los dos nuevos caen temporalmente en la rama aleatoria actual, así que el juego sigue funcionando. Comprobación: abrir `src/index.html`, pulsar Start y ver cuatro fantasmas sin errores en consola.
2. En `src/js/game.js`, extraer la lista de direcciones válidas (excluyendo la inversa salvo en callejón) y añadir `bfsNextDir(grid, from, target)`: primer paso del camino más corto, respetando muros, puerta y túnel. Conectar `kind === 'blinky'` a BFS hacia la celda redondeada de Pac-Man. Los demás siguen aleatorios. Comprobación: Blinky avanza hacia Pac-Man sin quedarse atrapado frente a un muro.
3. Añadir los objetivos de Pinky (4 celdas por delante de Pac-Man), Inky (vector Blinky→objetivo de Pinky duplicado) y Clyde (Pac-Man si la distancia Manhattan es mayor que 5; esquina `(1,29)` si es 5 o menos), con límites `x ∈ [0,27]` e `y ∈ [0,30]`. Despachar por `g.kind` en `decideGhost`. Comprobación manual: los cuatro toman decisiones distintas desde posiciones equivalentes.
4. Reordenar `GHOST_COLORS` en `src/js/render.js` a `['#ff0000', '#ffb8ff', '#00ffff', '#ffb852']` y verificar que `resetPositions()` devuelve los cuatro fantasmas al pen. Comprobación: perder una vida, ver los cuatro reintentar y la consola limpia.

## Criterios de aceptación

- [ ] Abrir `src/index.html` y pulsar Start no produce errores en consola.
- [ ] Aparecen exactamente cuatro fantasmas, uno rojo, uno rosa, uno cian y uno naranja.
- [ ] Blinky elige en cada celda el primer paso de un camino mínimo calculado con BFS hasta la celda de Pac-Man.
- [ ] Pinky apunta a la celda cuatro posiciones por delante de Pac-Man en su dirección actual.
- [ ] Inky apunta al resultado de duplicar el vector desde Blinky hasta el objetivo de Pinky.
- [ ] Clyde persigue si la distancia Manhattan a Pac-Man es mayor que 5 y huye a una esquina si es 5 o menor.
- [ ] Ningún fantasma atraviesa muros (`1`); la puerta (`3`) sigue siendo transitable solo por fantasmas.
- [ ] Al perder una vida, los cuatro fantasmas vuelven a `GHOST_STARTS` y la partida continúa.
- [ ] Comer todos los dots muestra GANASTE y agotar las vidas muestra PERDISTE.
- [ ] No existen power pellets, modo miedo ni temporizadores de salida.

## Decisiones tomadas y descartadas

- **Sí:** nombres y colores clásicos, en el orden `GHOST_STARTS` = orden de `GHOST_COLORS`. Da identidad visual inmediata sin leyenda nueva.
- **Sí:** BFS propio en `game.js` para Blinky. El tablero es 28×31 y no justifica una dependencia.
- **Sí:** umbral de Clyde en 5 celdas Manhattan, según tu elección.
- **Sí:** velocidad uniforme `0.1` y los cuatro fantasmas dentro del pen, según tu elección.
- **No:** `0.15` ni `1.5` celdas/frame. No alinean con la celda y romperían los giros actuales.
- **No:** modo miedo, salida escalonada ni cambios de laberinto. Quedan para otra spec.

## Riesgos

| Riesgo | Mitigación |
| --- | --- |
| BFS recalculado constantemente | Se ejecuta solo en celdas alineadas, como máximo una vez cada 10 frames por fantasma, sobre 868 celdas. |
| Objetivos de Pinky/Inky fuera del tablero | Recortar coordenadas a `[0,27]` y `[0,30]` antes de buscar el camino. |

## Lo que **no** incluye esta spec

Power pellets, modo miedo, comer fantasmas, temporizadores de salida, nuevos niveles ni cambios de HUD. Si se quiere cualquiera de eso, va en su propia spec.
