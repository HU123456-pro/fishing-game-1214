// Emberlake Angler entry point: canvas sizing, keyboard + mouse input, the
// fixed-step game loop, and ?shot= screenshot staging. The world, renderer,
// species catalogue and audio live in their own modules.

import { LakeAudio } from './audio.js';
import { drawGame } from './render.js';
import { stageShot } from './shots.js';
import { FishingWorld, PHASE, VIEW } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const world = new FishingWorld(seed);
const audio = new LakeAudio();
const ui = { help: false, paused: false };
const keys = new Set();
let holding = false;
let shotFrozen = false;

function fitCanvas() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

if (params.has('shot')) {
  stageShot(params.get('shot'), world);
  shotFrozen = true;
  drawGame(ctx, world, ui);
}

function press() {
  audio.ensureStarted();
  if (ui.paused || ui.help) return;
  holding = true;
  world.pressAction();
}
function release() {
  holding = false;
  world.releaseAction();
}

addEventListener('keydown', (event) => {
  if (event.repeat) return;
  const key = event.key.toLowerCase();
  keys.add(key);
  if (event.key === ' ') {
    event.preventDefault();
    press();
  } else if (key === 's') world.sellBasket();
  else if (key === '1' || key === '2' || key === '3') world.buyUpgrade(Number(key) - 1);
  else if (key === 'h') ui.help = !ui.help;
  else if (key === 'p') ui.paused = !ui.paused;
  else if (key === 'm') { audio.muted = !audio.muted; world.say(audio.muted ? 'Sound off' : 'Sound on'); }
  else if (key === 'r') { world.resetDay(world.day, true); world.say('Day restarted'); }
  else if (key === 'arrowleft' || key === 'arrowright') {
    if (world.phase === PHASE.AIM) {
      world.aimX = Math.max(360, Math.min(880, world.aimX + (key === 'arrowleft' ? -36 : 36)));
      world.power = (world.aimX - 360) / 520;
    }
  }
});
addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === ' ') release();
});
canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  press();
});
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);

let last = performance.now();
let accumulator = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (shotFrozen) return;
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!ui.paused && !ui.help) {
    accumulator += elapsed;
    const lean = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    while (accumulator >= 1 / 60) {
      world.step(1 / 60, { holding, lean });
      accumulator -= 1 / 60;
    }
    for (const event of world.events.splice(0)) audio.play(event);
    status.textContent = `${world.message} Catches ${world.catchCount}, basket ${world.basketValue} coins.`;
  }
  drawGame(ctx, world, ui);
}
requestAnimationFrame(frame);
