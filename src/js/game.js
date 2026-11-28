// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames
const GHOST_SPEED = 0.1;    // 1/10 celda/frame
const POWER_PELLET = 4;     // valor de celda del power pellet
const POWER_PELLET_POINTS = 50;
const GHOST_POINTS = 200;   // por fantasma comido durante el efecto
const FEAR_UPDATES = 240;   // 4 s a 60 actualizaciones/s

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 || v === POWER_PELLET ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    fearTicks: 0,
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEED,
      kind: g.kind,
    } ) ),
  };
}

function aligned( v ) {
  return Math.abs( v - Math.round( v ) ) < 1e-3;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot o power pellet.
    const tile = grid[ p.y ][ p.x ];
    if ( tile === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    } else if ( tile === POWER_PELLET ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += POWER_PELLET_POINTS;
      game.dotsRemaining--;
      game.fearTicks = FEAR_UPDATES; // efecto fresco, aunque ya estuviera activo
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function ghostChoices( grid, g ) {
  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  return options.length ? options : [ OPPOSITE[ g.dir ] ];
}

// Primer paso del camino más corto desde from hasta target (celdas enteras).
// Respeta muros (1), permite puerta (3) y túnel (fila 14, wrap horizontal).
function bfsNextDir( grid, from, target ) {
  const W = grid[ 0 ].length;
  const H = grid.length;
  const sx = Math.round( from.x );
  const sy = Math.round( from.y );
  const tx = Math.max( 0, Math.min( W - 1, Math.round( target.x ) ) );
  const ty = Math.max( 0, Math.min( H - 1, Math.round( target.y ) ) );
  if ( sx === tx && sy === ty ) return null;

  const key = ( x, y ) => y * W + x;
  const total = W * H;
  const seen = new Uint8Array( total );
  const prev = new Int32Array( total );
  prev.fill( -1 );
  const prevDir = new Array( total ).fill( null );
  const queue = [ { x: sx, y: sy } ];
  let qi = 0;
  seen[ key( sx, sy ) ] = 1;

  const dirs = Object.keys( DIRS );
  while ( qi < queue.length ) {
    const cur = queue[ qi++ ];
    for ( const dir of dirs ) {
      const d = DIRS[ dir ];
      let nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if ( ny === TUNNEL_ROW ) {
        if ( nx < 0 ) nx += W;
        else if ( nx >= W ) nx -= W;
      }
      if ( ny < 0 || ny >= H || nx < 0 || nx >= W ) continue;
      if ( grid[ ny ][ nx ] === 1 ) continue; // muro; puerta (3) permitida
      const k = key( nx, ny );
      if ( seen[ k ] ) continue;
      seen[ k ] = 1;
      prev[ k ] = key( cur.x, cur.y );
      prevDir[ k ] = dir;
      if ( nx === tx && ny === ty ) {
        let ck = k;
        let first = dir;
        while ( prev[ ck ] !== -1 && prev[ ck ] !== key( sx, sy ) ) {
          first = prevDir[ ck ];
          ck = prev[ ck ];
        }
        return first;
      }
      queue.push( { x: nx, y: ny } );
    }
  }
  return null;
}

function clampCell( x, y, W, H ) {
  return {
    x: Math.max( 0, Math.min( W - 1, x ) ),
    y: Math.max( 0, Math.min( H - 1, y ) ),
  };
}

function ghostTarget( game, g ) {
  const grid = game.grid;
  const W = grid[ 0 ].length;
  const H = grid.length;
  const px = Math.round( game.pacman.x );
  const py = Math.round( game.pacman.y );
  const pDir = DIRS[ game.pacman.dir ] || { x: 0, y: 0 };

  if ( g.kind === 'blinky' ) {
    return { x: px, y: py };
  }

  if ( g.kind === 'pinky' ) {
    return clampCell( px + pDir.x * 4, py + pDir.y * 4, W, H );
  }

  if ( g.kind === 'inky' ) {
    const blinky = game.ghosts.find( ( ghost ) => ghost.kind === 'blinky' );
    const pinkyTarget = clampCell( px + pDir.x * 4, py + pDir.y * 4, W, H );
    if ( !blinky ) return pinkyTarget;
    const bx = Math.round( blinky.x );
    const by = Math.round( blinky.y );
    return clampCell( bx + ( pinkyTarget.x - bx ) * 2, by + ( pinkyTarget.y - by ) * 2, W, H );
  }

  if ( g.kind === 'clyde' ) {
    const gx = Math.round( g.x );
    const gy = Math.round( g.y );
    const manhattan = Math.abs( gx - px ) + Math.abs( gy - py );
    if ( manhattan > 5 ) return { x: px, y: py };
    return clampCell( 1, 29, W, H );
  }

  return { x: px, y: py };
}

// Huida: objetivo simétrico respecto a Pac-Man, recortado al tablero.
function fearTarget( game, g ) {
  const grid = game.grid;
  const W = grid[ 0 ].length;
  const H = grid.length;
  const px = Math.round( game.pacman.x );
  const py = Math.round( game.pacman.y );
  const gx = Math.round( g.x );
  const gy = Math.round( g.y );
  return clampCell( 2 * px - gx, 2 * py - gy, W, H );
}

function decideGhost( game, g ) {
  const grid = game.grid;
  const choices = ghostChoices( grid, g );
  const target = game.fearTicks > 0 ? fearTarget( game, g ) : ghostTarget( game, g );
  const step = bfsNextDir( grid, g, target );
  g.dir = step && choices.includes( step ) ? step : choices[ Math.floor( Math.random() * choices.length ) ];
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  const d = DIRS[ g.dir ];
  g.x += d.x * g.speed;
  g.y += d.y * g.speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  game.fearTicks = 0;
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( let i = 0; i < game.ghosts.length; i++ ) {
    const g = game.ghosts[ i ];
    if ( !collides( game.pacman, g ) ) continue;

    if ( game.fearTicks > 0 ) {
      game.score += GHOST_POINTS;
      const start = GHOST_STARTS[ i ];
      g.x = start.x;
      g.y = start.y;
      g.dir = 'up';
      continue;
    }

    game.lives--;
    if ( game.lives <= 0 ) {
      game.state = 'lost';
      return;
    }
    resetPositions( game );
    break;
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';

  // El decremento va al final: la colision de este update ve el efecto activo.
  if ( game.fearTicks > 0 ) game.fearTicks--;
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
