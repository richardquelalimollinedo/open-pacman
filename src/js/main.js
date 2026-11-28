// main.js
// Bucle, teclado y pantallas. Usa createGame/update/draw (globals).

const canvas = document.getElementById( 'game' );
const ctx = canvas.getContext( '2d' );
const overlay = document.getElementById( 'overlay' );
const actionBtn = document.getElementById( 'action-btn' );

let game = createGame();
let frame = 0;

const STEP_MS = 1000 / 60;
const MAX_STEPS_PER_FRAME = 5;
let lastTime = null;
let accumulator = 0;

const KEY_DIR = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

document.addEventListener( 'keydown', ( e ) => {
  const dir = KEY_DIR[ e.key ];
  if ( !dir ) return;
  e.preventDefault();
  if ( game.state === 'playing' ) game.pacman.nextDir = dir;
} );

function showOverlay( title, cls, btnLabel ) {
  overlay.innerHTML =
    '<h1' + ( cls ? ' class="' + cls + '"' : '' ) + '>' + title + '</h1>' +
    '<button id="action-btn">' + btnLabel + '</button>';
  overlay.classList.add( 'show' );
  document.getElementById( 'action-btn' ).addEventListener( 'click', startGame );
}

function startGame() {
  game = createGame();
  accumulator = 0;
  game.state = 'playing';
  overlay.classList.remove( 'show' );
}

if ( actionBtn ) actionBtn.addEventListener( 'click', startGame );

function loop( timestamp ) {
  frame++;
  const elapsed = lastTime === null ? 0 : timestamp - lastTime;
  lastTime = timestamp;

  if ( game.state === 'playing' ) {
    accumulator += Math.min( elapsed, STEP_MS * MAX_STEPS_PER_FRAME );
    while ( accumulator >= STEP_MS && game.state === 'playing' ) {
      update( game );
      accumulator -= STEP_MS;
    }
    if ( game.state === 'won' ) showOverlay( 'GANASTE', 'win', 'Reiniciar' );
    else if ( game.state === 'lost' ) showOverlay( 'PERDISTE', 'lose', 'Reiniciar' );
  } else {
    accumulator = 0;
  }
  draw( ctx, game, frame );
  requestAnimationFrame( loop );
}

loop();
