import { CAR, CAR_COLORS, COLORS, COUNTDOWN_TIME, STEP, VIEW, makeRng } from './config.js';
import { TRACK_POINTS, isOnTrack, startingGrid } from './track.js';
import { createCar, drive } from './car.js';
import { aiControls, isRaceOver, raceStandings, resolveCollisions } from './ai.js';
import { createParticles, drawParticles, emitParticle, updateParticles } from './particles.js';
import { drawFinish, drawHud } from './hud.js';
import { createAudio, playCountdown } from './audio.js';
import { stageShot } from './shots.js';

const STATE_TITLE = 'title';
const STATE_COUNTDOWN = 'countdown';
const STATE_RACING = 'racing';
const STATE_FINISHED = 'finished';

function setupCanvas() {
  const canvas = document.getElementById('game');
  const context = canvas.getContext('2d');
  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${VIEW.width * scale}px`;
    canvas.style.height = `${VIEW.height * scale}px`;
  }
  resize();
  window.addEventListener('resize', resize);
  return { canvas, context };
}

function readKeys() {
  const keys = new Set();
  window.addEventListener('keydown', (event) => {
    keys.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  return keys;
}

export function createGame(canvas, context, seed = 1) {
  const grid = startingGrid();
  const cars = grid.map((pose, index) => createCar(index, pose, CAR_COLORS[index], index === 0, `DRIVER ${index + 1}`));
  return {
    canvas, context, random: makeRng(seed), cars, state: STATE_TITLE,
    time: 0, countdown: COUNTDOWN_TIME, raceTime: 0, shake: 0, lastBeep: null,
    particles: createParticles(seed), standings: [], audio: createAudio(),
    camera: { x: cars[0].x, y: cars[0].y, zoom: 1.38 },
  };
}

function updateCamera(game) {
  const player = game.cars[0];
  const targetZoom = 1.3 - Math.min(0.18, Math.abs(player.speed) / CAR.maxSpeed * 0.18);
  game.camera.zoom += (targetZoom - game.camera.zoom) * 0.08;
  game.camera.x += (player.x - game.camera.x) * 0.12;
  game.camera.y += (player.y - game.camera.y) * 0.12;
  game.shake = Math.max(0, game.shake - 0.03);
}

function updateEffects(game) {
  for (const car of game.cars) {
    if (car.wallContact) game.shake = Math.min(1, game.shake + 0.18);
    if (car.drift > 0.16) emitParticle(game.particles, car.x, car.y, 'smoke', Math.ceil(car.drift * 4));
    if (!isOnTrack(car.x, car.y)) emitParticle(game.particles, car.x, car.y, 'dust');
    if (car.speed > 225) emitParticle(game.particles, car.x - Math.cos(car.heading) * 14, car.y - Math.sin(car.heading) * 14, 'speed');
    if (Math.abs(car.speed) > 235) emitParticle(game.particles, car.x - Math.cos(car.heading) * 18, car.y - Math.sin(car.heading) * 18, 'exhaust');
  }
  updateParticles(game.particles, STEP);
  game.audio.update(game.cars[0]);
}

function playerControls(keys, game) {
  const boostKey = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('Space');
  const player = game.cars[0];
  if (boostKey && player.driftMeter > 0.08 && game.state === STATE_RACING) {
    player.driftMeter = Math.max(0, player.driftMeter - STEP * 0.7);
    player.boostTime = Math.max(player.boostTime, 0.08);
  }
  return {
    throttle: keys.has('ArrowUp') || keys.has('KeyW') ? 1 : keys.has('ArrowDown') || keys.has('KeyS') ? -1 : 0,
    steer: keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0,
  };
}

function update(game, input) {
  game.time += STEP;
  if (game.state === STATE_TITLE || game.state === STATE_FINISHED) {
    updateCamera(game);
    return;
  }
  if (game.state === STATE_COUNTDOWN) {
    game.countdown -= STEP;
    const number = Math.ceil(game.countdown - 0.6);
    if (number !== game.lastBeep) {
      game.lastBeep = number;
      playCountdown(game.audio, number);
    }
    game.shake = Math.max(game.shake, 0.04 + Math.max(0, 1 - game.countdown / COUNTDOWN_TIME) * 0.06);
    if (game.countdown <= 0) game.state = STATE_RACING;
    updateCamera(game);
    return;
  }
  game.raceTime += STEP;
  for (const car of game.cars) {
    const controls = car.isPlayer ? input : aiControls(game, car);
    drive(car, car.finished ? 0 : controls.throttle, controls.steer, STEP, car.index * 91 + 7);
  }
  resolveCollisions(game.cars);
  updateEffects(game);
  updateCamera(game);
  if (isRaceOver(game.cars) && game.state === STATE_RACING) {
    game.state = STATE_FINISHED;
    game.standings = raceStandings(game.cars);
    game.audio.reset();
  }
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawTrack(context) {
  context.fillStyle = COLORS.sandDeep;
  for (const [x, y, width, height] of [[70, 610, 230, 70], [1130, 105, 190, 90], [180, 90, 140, 75], [980, 635, 210, 60]]) {
    context.beginPath();
    context.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
    context.fill();
  }
  context.fillStyle = `${COLORS.teal}66`;
  for (const [x, y, height] of [[340, 590, 38], [700, 100, 42], [1080, 590, 36], [190, 350, 34]]) {
    context.beginPath();
    context.ellipse(x, y, 5, height, 0, 0, Math.PI * 2);
    context.fill();
    for (let leaf = 0; leaf < 6; leaf += 1) {
      const angle = (Math.PI * 2 * leaf) / 6 + (x % 3) * 0.2;
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.beginPath();
      context.ellipse(height * 0.55, 0, height * 0.45, height * 0.11, 0, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }
  }
  context.lineWidth = 142;
  context.strokeStyle = COLORS.teal;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  TRACK_POINTS.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
  context.closePath();
  context.lineWidth = 128;
  context.strokeStyle = COLORS.deep;
  context.stroke();
  context.stroke();
  context.lineWidth = 112;
  context.strokeStyle = COLORS.asphalt;
  context.stroke();
  context.lineWidth = 2;
  context.strokeStyle = `${COLORS.deep}ee`;
  context.stroke();
  for (let index = 0; index < TRACK_POINTS.length; index += 2) {
    const point = TRACK_POINTS[index];
    const tangent = TRACK_POINTS[(index + 1) % TRACK_POINTS.length];
    const angle = Math.atan2(tangent.y - point.y, tangent.x - point.x);
    context.save();
    context.translate(point.x, point.y);
    context.rotate(angle);
    context.fillStyle = index % 4 === 0 ? COLORS.kerbRed : COLORS.kerbCream;
    context.fillRect(-7, 56, 14, 18);
    context.fillRect(-7, -74, 14, 18);
    context.lineWidth = 1;
    context.strokeStyle = `${COLORS.deep}55`;
    context.strokeRect(-7, 56, 14, 18);
    context.strokeRect(-7, -74, 14, 18);
    context.restore();
  }
  const start = TRACK_POINTS[Math.floor(TRACK_POINTS.length * 0.03)];
  const next = TRACK_POINTS[(Math.floor(TRACK_POINTS.length * 0.03) + 1) % TRACK_POINTS.length];
  const startAngle = Math.atan2(next.y - start.y, next.x - start.x);
  context.save();
  context.translate(start.x, start.y);
  context.rotate(startAngle);
  for (let row = -2; row <= 2; row += 1) {
    for (let column = -7; column <= 7; column += 1) {
      context.fillStyle = (row + column) % 2 ? COLORS.cream : COLORS.deep;
      context.fillRect(row * 5 - 2, column * 8 - 4, 5, 8);
    }
  }
  context.fillStyle = COLORS.deep;
  context.fillRect(20, -86, 16, 172);
  context.fillRect(20, -86, 46, 22);
  context.fillRect(20, 64, 46, 22);
  context.fillStyle = COLORS.coral;
  context.fillRect(36, -70, 8, 140);
  context.fillStyle = COLORS.cream;
  context.fillRect(58, -38, 54, 76);
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 4; column += 1) {
      context.fillStyle = (row + column) % 2 ? COLORS.deep : COLORS.cream;
      context.fillRect(63 + row * 9, -33 + column * 9, 9, 9);
    }
  }
  context.restore();
}

function drawCar(context, car) {
  for (const streak of car.motionStreaks) {
    context.save();
    context.translate(streak.x, streak.y);
    context.rotate(streak.angle);
    context.fillStyle = `rgba(247,234,212,${Math.min(0.7, streak.life * 2.1)})`;
    context.fillRect(-streak.length, -1.6, streak.length, 3.2);
    context.restore();
  }
  for (const mark of car.tireMarks) {
    context.save();
    context.translate(mark.x, mark.y);
    context.rotate(mark.angle);
    context.fillStyle = `rgba(28,34,36,${Math.min(0.24, mark.life * 0.09)})`;
    context.fillRect(-10, -7, 20, 4);
    context.restore();
  }
  for (const particle of car.sparks) {
    context.fillStyle = `rgba(255,190,90,${particle.life * 2})`;
    context.fillRect(particle.x, particle.y, 2, 2);
  }
  context.save();
  context.translate(car.x, car.y);
  context.rotate(car.heading);
  context.fillStyle = COLORS.shadow;
  roundRect(context, -CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 5);
  context.fill();
  context.fillStyle = car.color.body;
  roundRect(context, -CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 5);
  context.fill();
  context.fillStyle = car.color.trim;
  if (car.color.detail === 'stripe') context.fillRect(-CAR.length / 2 + 4, -3, CAR.length - 8, 6);
  else if (car.color.detail === 'scoop') context.fillRect(-3, -6, 11, 12);
  else context.fillRect(CAR.length / 2 - 7, -CAR.width / 2 - 2, 5, CAR.width + 4);
  context.fillStyle = 'rgba(23,38,45,0.78)';
  context.beginPath();
  context.roundRect(CAR.length * 0.03, -CAR.width * 0.29, CAR.length * 0.23, CAR.width * 0.58, 3);
  context.fill();
  context.fillStyle = car.color.body;
  context.fillRect(CAR.length / 2 - 8, -CAR.width / 2 - 3, CAR.length * 0.15, CAR.width + 6);
  if (car.isPlayer) {
    context.fillStyle = COLORS.cream;
    context.beginPath();
    context.moveTo(-CAR.length * 0.42, -CAR.width * 0.28);
    context.lineTo(-CAR.length * 0.24, 0);
    context.lineTo(-CAR.length * 0.42, CAR.width * 0.28);
    context.lineTo(-CAR.length * 0.34, 0);
    context.closePath();
    context.fill();
  }
  context.restore();
}

function draw(game) {
  const context = game.context;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = COLORS.sand;
  context.fillRect(0, 0, VIEW.width, VIEW.height);
  const shakeX = (game.random() - 0.5) * game.shake * 18;
  const shakeY = (game.random() - 0.5) * game.shake * 18;
  context.save();
  context.translate(VIEW.width / 2 + shakeX, VIEW.height / 2 + shakeY);
  context.scale(game.camera.zoom, game.camera.zoom);
  context.translate(-game.camera.x, -game.camera.y);
  drawTrack(context);
  drawParticles(context, game.particles);
  for (const car of game.cars) drawCar(context, car);
  context.restore();
  drawHud(game);
  drawSpeedLines(game);
  if (game.state === STATE_TITLE) {
    context.fillStyle = `${COLORS.deep}dd`;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = COLORS.cream;
    context.textAlign = 'center';
    context.font = '800 64px system-ui, sans-serif';
    context.fillText('SCORCH CIRCUIT', VIEW.width / 2, VIEW.height / 2 - 20);
    context.font = '600 24px system-ui, sans-serif';
    context.fillText('SERPENT BAY — PRESS SPACE TO RACE', VIEW.width / 2, VIEW.height / 2 + 24);
  context.fillText('↑ ACCEL   ← → STEER   SHIFT NITRO', VIEW.width / 2, VIEW.height / 2 + 62);
    context.textAlign = 'left';
  }
  if (game.state === STATE_COUNTDOWN) {
    context.fillStyle = COLORS.cream;
    context.textAlign = 'center';
    context.font = '800 100px system-ui, sans-serif';
    context.fillText(Math.ceil(game.countdown - 0.6), VIEW.width / 2, 140);
    context.textAlign = 'left';
  }
  if (game.state === STATE_FINISHED) drawFinish(context, game.standings);
}

function drawSpeedLines(game) {
  const player = game.cars[0];
  const ratio = Math.max(0, Math.min(1, (player.speed - 220) / 90));
  if (ratio <= 0) return;
  const context = game.context;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = 'screen';
  context.lineCap = 'round';
  for (let index = 0; index < 22; index += 1) {
    const phase = index / 22;
    const seed = Math.sin(index * 47.3 + game.time * 18) * 0.5 + 0.5;
    const horizontal = index % 2 === 0;
    const offset = horizontal ? 42 + seed * 150 : 28 + seed * 110;
    const thickness = 2 + seed * 3.4;
    context.strokeStyle = `rgba(247,234,212,${0.06 + ratio * (0.10 + seed * 0.10)})`;
    context.lineWidth = thickness;
    context.beginPath();
    if (horizontal) {
      const top = phase < 0.5 ? offset + phase * 420 : VIEW.height - offset - (1 - phase) * 420;
      context.moveTo(30 + seed * 85, top);
      context.lineTo(30 + seed * 85 + 120 + ratio * 130, top);
      context.moveTo(VIEW.width - 30 - seed * 85, top);
      context.lineTo(VIEW.width - 30 - seed * 85 - 120 - ratio * 130, top);
    } else {
      const left = phase < 0.5 ? offset + phase * 780 : VIEW.width - offset - (1 - phase) * 780;
      context.moveTo(left, 30 + seed * 80);
      context.lineTo(left, 30 + seed * 80 + 95 + ratio * 115);
      context.moveTo(left, VIEW.height - 30 - seed * 80);
      context.lineTo(left, VIEW.height - 30 - seed * 80 - 95 - ratio * 115);
    }
    context.stroke();
  }
  context.restore();
}

export function startMain() {
  const { canvas, context } = setupCanvas();
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : 20261202;
  const game = createGame(canvas, context, seed);
  const shotName = params.get('shot');
  if (shotName) {
    game.state = STATE_COUNTDOWN;
    stageShot(shotName, { game, seed });
    draw(game);
    window.__shotReady = true;
    return;
  }
  const keys = readKeys();
  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, 0.25);
    last = now;
    if (keys.has('Space') && (game.state === STATE_TITLE || game.state === STATE_FINISHED)) {
      Object.assign(game, createGame(canvas, context, seed), { state: STATE_COUNTDOWN });
      accumulator = 0;
    }
    const input = playerControls(keys, game);
    while (accumulator >= STEP) {
      update(game, input);
      accumulator -= STEP;
    }
    draw(game);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') startMain();
if (typeof window !== 'undefined') window.scorch = { createGame, update };
