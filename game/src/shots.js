import { STEP } from './config.js';
import { isOnTrack } from './track.js';
import { startFinishLine, TRACK_POINTS } from './track.js';
import { aiControls, autopilotControls, raceStandings, resolveCollisions } from './ai.js';
import { drive } from './car.js';
import { emitParticle, updateParticles } from './particles.js';

export function stageShot(name, world) {
  const { game, seed } = world;
  const randomSeed = seed + name.length * 977;
  if (name === 'race') {
    stageGrid(game);
    game.countdown = 0.01;
    simulate(game, 11, randomSeed, 3);
    tightenPack(game);
    addRaceEffects(game);
    game.camera.zoom = 1.24;
  } else if (name === 'drift') {
    stageGrid(game);
    game.countdown = 0.01;
    simulateUntil(game, 18, randomSeed, (candidate) => candidate.cars[0].drift > 0.42);
    forceDriftPose(game.cars[0], game);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'smoke', 28);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'spark', 4);
    game.camera.zoom = 1.32;
  } else if (name === 'finish') {
    stageGrid(game);
    game.countdown = 0.01;
    simulate(game, 12, randomSeed, 3);
    arrangeFinishCrossing(game);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'spark', 18);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'smoke', 10);
    game.state = 'finished';
    game.standings = raceStandings(game.cars);
    game.camera.zoom = 1.52;
    game.cars[0].finished = true;
    game.cars[0].motionStreaks = [];
  } else if (name === 'grid') {
    stageGrid(game);
    simulate(game, 0.5, randomSeed, 2);
    game.cars.forEach((car, index) => {
      car.speed = 108 - index * 11;
      car.vx = Math.cos(car.heading) * car.speed;
      car.vy = Math.sin(car.heading) * car.speed;
      car.currentLapTime = 0.12;
      constrainShotCar(game, car);
    });
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'smoke', 14);
    emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'smoke', 11);
    game.state = 'countdown';
    game.countdown = 2.75;
    game.raceTime = 0.12;
    game.camera.zoom = 1.3;
  }
}

function stageGrid(game) {
  game.state = 'racing';
  game.countdown = 0;
  game.raceTime = 0;
  game.particles.list = [];
  game.camera.x = game.cars[0].x;
  game.camera.y = game.cars[0].y;
  game.camera.zoom = 1.28;
}

function simulate(game, seconds, seed, multiplier) {
  const frames = Math.floor(seconds * 60);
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
  game.raceTime += STEP;
  for (const car of game.cars) {
    const controls = car.isPlayer
      ? autopilotControls(game, car, seed * 31 + car.index)
      : aiControls(game, car);
    drive(car, controls.throttle, controls.steer, STEP, seed + car.index);
  }
  resolveCollisions(game.cars);
  updateShotEffects(game);
  updateParticles(game.particles, STEP);
  updateCamera(game);
}

function updateShotEffects(game) {
  for (const car of game.cars) {
    if (car.drift > 0.18) emitParticle(game.particles, car.x, car.y, 'smoke', Math.ceil(car.drift * 5));
    if (car.drift > 0.16) {
      const forwardX = Math.cos(car.heading);
      const forwardY = Math.sin(car.heading);
      for (let side = -1; side <= 1; side += 2) {
        car.tireMarks.push({
          x: car.x - forwardX * 12 + forwardY * side * 8,
          y: car.y - forwardY * 12 - forwardX * side * 8,
          angle: car.heading, life: 4,
        });
      }
      if (car.tireMarks.length > 300) car.tireMarks.splice(0, car.tireMarks.length - 300);
    }
    if (!isOnTrack(car.x, car.y) && car.speed > 60) emitParticle(game.particles, car.x, car.y, 'dust', 2);
  }
}

function updateCamera(game) {
  game.camera.x += (game.cars[0].x - game.camera.x) * 0.12;
  game.camera.y += (game.cars[0].y - game.camera.y) * 0.12;
}

function tightenPack(game) {
  const player = game.cars[0];
  game.cars.slice(1).forEach((car, index) => {
    const back = 34 + index * 13;
    car.x = player.x - Math.cos(player.heading) * back + Math.sin(player.heading) * (index % 2 ? 16 : -16);
    car.y = player.y - Math.sin(player.heading) * back - Math.cos(player.heading) * (index % 2 ? 16 : -16);
    car.heading = player.heading + (index - 1) * 0.08;
    car.speed = 232;
    car.vx = Math.cos(player.heading) * 232;
    car.vy = Math.sin(player.heading) * 232;
    constrainShotCar(game, car);
  });
  player.speed = 238;
  player.vx = Math.cos(player.heading) * 238;
  player.vy = Math.sin(player.heading) * 238;
  player.driftMeter = 0.58;
  player.drift = 0.27;
  player.currentLapTime = 12.68;
  constrainShotCar(game, player);
  player.heading += 0.08;
  player.vx = Math.cos(player.heading) * 234 - Math.sin(player.heading) * 18;
  player.vy = Math.sin(player.heading) * 234 + Math.cos(player.heading) * 18;
  game.cars.forEach((car, index) => { car.laps = index < 2 ? 1 : 0; });
}

function addRaceEffects(game) {
  const player = game.cars[0];
  emitParticle(game.particles, player.x, player.y, 'smoke', 12);
  emitParticle(game.particles, player.x, player.y, 'spark', 3);
  emitParticle(game.particles, game.cars[1].x, game.cars[1].y, 'smoke', 8);
  emitParticle(game.particles, game.cars[2].x, game.cars[2].y, 'smoke', 6);
  emitParticle(game.particles, game.cars[0].x, game.cars[0].y, 'spark', 24);
}

function forceDriftPose(car, game) {
  const poseIndex = Math.floor(game.cars[0].progress * TRACK_POINTS.length);
  const pose = TRACK_POINTS[poseIndex];
  const tangent = TRACK_POINTS[(poseIndex + 14) % TRACK_POINTS.length];
  car.x = pose.x;
  car.y = pose.y;
  car.heading = Math.atan2(tangent.y - pose.y, tangent.x - pose.x);
  car.speed = 212;
  car.vx = Math.cos(car.heading) * 180 - Math.sin(car.heading) * 88;
  car.vy = Math.sin(car.heading) * 180 + Math.cos(car.heading) * 88;
  car.drift = 0.86;
  car.driftMeter = 0.72;
  for (let index = 0; index < 38; index += 1) {
    const progress = index / 38;
    const distance = progress * 165;
    const angle = car.heading + 0.16 - progress * 0.34;
    for (let side = -1; side <= 1; side += 2) {
      car.tireMarks.push({ x: car.x - Math.cos(angle) * distance, y: car.y - Math.sin(angle) * distance, angle, life: 4 });
      car.tireMarks.push({ x: car.x - Math.cos(angle) * distance + 16, y: car.y - Math.sin(angle) * distance + 16, angle, life: 4 });
    }
  }
  car.tireMarks.splice(0, Math.max(0, car.tireMarks.length - 300));
}

function arrangeFinishCrossing(game) {
  const player = game.cars[0];
  const line = startFinishLine();
  player.speed = 252;
  player.vx = Math.cos(player.heading) * 252;
  player.vy = Math.sin(player.heading) * 252;
  player.currentLapTime = 31.84;
  player.lapTimes = [31.84, 31.58];
  player.laps = 3;
  player.rawLaps = 3;
  player.heading = line.angle;
  player.x = line.x - Math.cos(line.angle) * 38;
  player.y = line.y - Math.sin(line.angle) * 38;
  player.vx = Math.cos(line.angle) * player.speed;
  player.vy = Math.sin(line.angle) * player.speed;
  for (let index = 0; index < 34; index += 1) {
    const distance = 24 + index * 8;
    const side = index % 2 ? 9 : -9;
    player.tireMarks.push({
      x: player.x - Math.cos(line.angle) * distance - Math.sin(line.angle) * side,
      y: player.y - Math.sin(line.angle) * distance + Math.cos(line.angle) * side,
      angle: line.angle, life: 4,
    });
  }
  constrainShotCar(game, player);
  game.cars.slice(1).forEach((car, index) => {
    const back = 72 + index * 15;
    car.x = line.x - Math.cos(line.angle) * back + Math.sin(line.angle) * (index % 2 ? 14 : -14);
    car.y = line.y - Math.sin(line.angle) * back - Math.cos(line.angle) * (index % 2 ? 14 : -14);
    car.heading = player.heading + (index - 1) * 0.05;
    car.speed = 234 - index * 8;
    car.vx = Math.cos(car.heading) * car.speed;
    car.vy = Math.sin(car.heading) * car.speed;
    car.laps = 2;
    car.currentLapTime = 29 + index * 0.8;
    car.lapTimes = [30.1 + index * 0.6, car.currentLapTime - 0.6];
    constrainShotCar(game, car);
  });
}

function constrainShotCar(game, car) {
  car.x = Math.max(30, Math.min(1250, car.x));
  car.y = Math.max(30, Math.min(690, car.y));
  if (isOnTrack(car.x, car.y, 6)) return;
  drive(car, 0, 0, STEP, 99 + car.index);
}
