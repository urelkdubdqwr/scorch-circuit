import { CAR, CAR_COLORS, COLORS, COUNTDOWN_TIME, STEP, VIEW, makeRng } from './config.js';
import { MINIMAP_POINTS, TRACK_POINTS, startingGrid } from './track.js';
import { createCar, drive } from './car.js';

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
    time: 0, countdown: COUNTDOWN_TIME, raceTime: 0, shake: 0,
    camera: { x: cars[0].x, y: cars[0].y, zoom: 1 },
  };
}

function updateCamera(game) {
  const player = game.cars[0];
  const targetZoom = 1.12 - Math.min(0.2, Math.abs(player.speed) / CAR.maxSpeed * 0.2);
  game.camera.zoom += (targetZoom - game.camera.zoom) * 0.08;
  game.camera.x += (player.x - game.camera.x) * 0.12;
  game.camera.y += (player.y - game.camera.y) * 0.12;
  game.shake = Math.max(0, game.shake - 0.03);
}

function updateEffects(game) {
  for (const car of game.cars) {
    if (car.wallContact) game.shake = Math.min(1, game.shake + 0.2);
    if (game.random() > 0.94 && Math.abs(car.speed) > 60) {
      car.dust.push({ x: car.x, y: car.y, vx: (game.random() - 0.5) * 35, vy: (game.random() - 0.5) * 35, life: 0.5 });
    }
  }
}

function update(game, input) {
  game.time += STEP;
  if (game.state === STATE_TITLE || game.state === STATE_FINISHED) {
    updateCamera(game);
    return;
  }
  if (game.state === STATE_COUNTDOWN) {
    game.countdown -= STEP;
    game.shake = Math.max(game.shake, 0.04 + Math.max(0, 1 - game.countdown / COUNTDOWN_TIME) * 0.06);
    if (game.countdown <= 0) game.state = STATE_RACING;
    updateCamera(game);
    return;
  }
  game.raceTime += STEP;
  for (const car of game.cars) {
    const throttle = car.isPlayer ? input.throttle : Math.sin(game.time * 0.3 + car.index) * 0.8;
    const steer = car.isPlayer ? input.steer : Math.sin(game.time * 0.7 + car.index * 2) * 0.4;
    drive(car, car.finished ? 0 : throttle, steer, STEP, car.index * 91 + 7);
  }
  updateEffects(game);
  updateCamera(game);
}

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function drawTrack(context) {
  context.lineWidth = 142;
  context.strokeStyle = COLORS.teal;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  TRACK_POINTS.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
  context.closePath();
  context.stroke();
  context.lineWidth = 112;
  context.strokeStyle = COLORS.asphalt;
  context.stroke();
  context.lineWidth = 2;
  context.strokeStyle = `${COLORS.cream}55`;
  context.stroke();
  for (let index = 0; index < 12; index += 1) {
    context.fillStyle = index % 2 ? COLORS.deep : COLORS.cream;
    context.fillRect(268 + index * 5, 534 + (index % 2) * 5, 5, 10);
  }
}

function drawCar(context, car) {
  for (const mark of car.tireMarks) {
    context.save();
    context.translate(mark.x, mark.y);
    context.rotate(mark.angle);
    context.fillStyle = `rgba(20,30,30,${mark.life * 0.18})`;
    context.fillRect(-6, -6, 12, 2);
    context.restore();
  }
  for (const particle of car.dust) {
    context.fillStyle = `rgba(230,215,185,${particle.life * 0.4})`;
    context.beginPath();
    context.arc(particle.x, particle.y, 4 + (1 - particle.life) * 6, 0, Math.PI * 2);
    context.fill();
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
  if (car.color.detail === 'stripe') context.fillRect(-CAR.length / 2 + 4, -1.5, CAR.length - 8, 3);
  else if (car.color.detail === 'scoop') context.fillRect(-2, -4, 8, 8);
  else context.fillRect(CAR.length / 2 - 5, -CAR.width / 2 - 1, 3, CAR.width + 2);
  context.restore();
}

function drawHud(game) {
  const context = game.context;
  const player = game.cars[0];
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = `${COLORS.deep}cc`;
  roundRect(context, 20, 20, 220, 80, 16);
  context.fill();
  context.fillStyle = COLORS.cream;
  context.font = '700 40px system-ui, sans-serif';
  context.fillText(`${Math.abs(Math.round(player.speed))}`, 36, 65);
  context.font = '600 12px system-ui, sans-serif';
  context.fillText('KM/H', 118, 66);
  context.fillText(`LAP ${Math.max(1, player.laps + 1)}/3  ${game.raceTime.toFixed(2)}s`, 36, 88);
  context.fillStyle = COLORS.coral;
  roundRect(context, 20, 590, 220, 10, 5);
  context.fill();
  context.fillStyle = COLORS.cream;
  roundRect(context, 20, 590, 220 * player.driftMeter, 10, 5);
  context.fill();
  context.save();
  context.translate(1040, 540);
  context.scale(0.22, 0.22);
  context.strokeStyle = `${COLORS.cream}88`;
  context.lineWidth = 14;
  context.beginPath();
  MINIMAP_POINTS.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
  context.closePath();
  context.stroke();
  context.restore();
  for (const car of game.cars) {
    context.fillStyle = car.color.body;
    context.beginPath();
    context.arc(1040 + car.x * 0.22, 540 + car.y * 0.22, 5, 0, Math.PI * 2);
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
  for (const car of game.cars) drawCar(context, car);
  context.restore();
  drawHud(game);
  if (game.state === STATE_TITLE) {
    context.fillStyle = `${COLORS.deep}dd`;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = COLORS.cream;
    context.textAlign = 'center';
    context.font = '800 64px system-ui, sans-serif';
    context.fillText('SCORCH CIRCUIT', VIEW.width / 2, VIEW.height / 2 - 20);
    context.font = '600 24px system-ui, sans-serif';
    context.fillText('SERPENT BAY — PRESS SPACE TO RACE', VIEW.width / 2, VIEW.height / 2 + 24);
    context.textAlign = 'left';
  }
  if (game.state === STATE_COUNTDOWN) {
    context.fillStyle = COLORS.cream;
    context.textAlign = 'center';
    context.font = '800 100px system-ui, sans-serif';
    context.fillText(Math.ceil(game.countdown - 0.6), VIEW.width / 2, 140);
    context.textAlign = 'left';
  }
}

export function startMain() {
  const { canvas, context } = setupCanvas();
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : 20261202;
  const game = createGame(canvas, context, seed);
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
    const input = {
      throttle: keys.has('ArrowUp') || keys.has('KeyW') ? 1 : keys.has('ArrowDown') || keys.has('KeyS') ? -1 : 0,
      steer: keys.has('ArrowLeft') || keys.has('KeyA') ? -1 : keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0,
    };
    while (accumulator >= STEP) {
      update(game, input);
      accumulator -= STEP;
    }
    draw(game);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') startMain();
