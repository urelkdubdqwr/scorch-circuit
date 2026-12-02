import { STEP, LAP_COUNT } from './config.js';
import { isOnTrack } from './track.js';
import { aiControls, autopilotControls, isRaceOver, raceStandings, resolveCollisions } from './ai.js';
import { drive } from './car.js';
import { updateParticles, emitParticle } from './particles.js';

export function stageShot(name, world) {
  const { game, seed } = world;
  const randomSeed = seed + name.length * 977;
  if (name === 'start') {
    game.state = 'title';
    return;
  }
  if (name === 'race') simulate(game, 25, randomSeed, 3);
  if (name === 'drift') simulateUntil(game, 42, randomSeed, (g) => g.cars[0].drift > 0.55);
  if (name === 'finish') {
    simulate(game, 240, randomSeed, 12, true);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'smoke', 3);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'smoke', 2);
    game.state = 'finished';
    game.standings = raceStandings(game.cars);
  }
}

function simulate(game, seconds, seed, multiplier, untilFinish = false) {
  const frames = seconds * 60;
  for (let frame = 0; frame < frames; frame += 1) {
    for (let repeat = 0; repeat < multiplier; repeat += 1) stepGame(game, seed + frame * multiplier + repeat);
  }
}

function simulateUntil(game, seconds, seed, condition) {
  const frames = seconds * 60;
  for (let frame = 0; frame < frames; frame += 1) {
    stepGame(game, seed + frame);
    if (condition(game)) break;
  }
}

function stepGame(game, seed) {
  game.time += STEP;
  if (game.state === 'countdown') {
    game.countdown -= STEP;
    if (game.countdown <= 0) game.state = 'racing';
    return;
  }
  game.raceTime += STEP;
  for (const car of game.cars) {
    const controls = car.isPlayer ? autopilotControls(game, car, seed * 31 + car.index) : aiControls(game, car);
    drive(car, car.finished ? 0 : controls.throttle, controls.steer, STEP, seed + car.index);
  }
  resolveCollisions(game.cars);
  updateEffects(game);
  updateParticles(game.particles, STEP);
  updateCamera(game);
}

function updateEffects(game) {
  for (const car of game.cars) {
    if (car.drift > 0.18) emitParticle(game.particles, car.x, car.y, 'smoke', Math.ceil(car.drift * 4));
    if (!isOnTrack(car.x, car.y) && car.speed > 60) emitParticle(game.particles, car.x, car.y, 'dust');
  }
}

function updateCamera(game) {
  const player = game.cars[0];
  game.camera.x += (player.x - game.camera.x) * 0.12;
  game.camera.y += (player.y - game.camera.y) * 0.12;
}
