import { CAR, makeRng } from './config.js';
import { isOnTrack, lapProgress, nearestTrackPoint, trackWidthAt } from './track.js';

export function createCar(index, pose, color, isPlayer = false, name = '') {
  return {
    index, name, isPlayer, color, x: pose.x, y: pose.y,
    heading: pose.heading, vx: 0, vy: 0, speed: 0,
    drift: 0, driftMeter: 0.25, boostTime: 0,
    progress: 0, rawLaps: 0, laps: 0, lapTimes: [], currentLapTime: 0,
    bestLap: Infinity, finished: false, wallContact: false,
    sparks: [], dust: [], tireMarks: [], motionStreaks: [],
  };
}

export function drive(car, throttle, steerInput, dt, seed = 1) {
  const random = makeRng(seed + Math.floor(car.x * 0.01) + Math.floor(car.y * 0.01));
  const forwardX = Math.cos(car.heading);
  const forwardY = Math.sin(car.heading);
  const rightX = -forwardY;
  const rightY = forwardX;
  let forward = car.vx * forwardX + car.vy * forwardY;
  let lateral = car.vx * rightX + car.vy * rightY;
  const onTrack = isOnTrack(car.x, car.y, 8);
  if (throttle > 0) forward += (forward < 0 ? CAR.brakePower : CAR.enginePower) * throttle * dt;
  else if (throttle < 0) forward += (forward > 0 ? -CAR.brakePower : -CAR.reversePower) * -throttle * dt;
  forward -= forward * CAR.drag * dt + Math.sign(forward) * CAR.rollingDrag * (onTrack ? 1 : CAR.grassDrag) * dt;
  const grip = onTrack ? CAR.grip : CAR.grip * 0.52;
  lateral -= lateral * grip * dt;
  const speedFactor = Math.min(1, Math.abs(forward) / 130);
  const steer = Math.max(-1, Math.min(1, steerInput)) * speedFactor * (1 - CAR.turnFalloff * Math.abs(forward) / CAR.maxSpeed);
  car.heading += steer * CAR.turnRate * Math.sign(forward || 1) * dt;
  car.drift = Math.abs(lateral) / 105;
  if (car.drift > 0.16 && car.isPlayer) {
    car.driftMeter = Math.min(1, car.driftMeter + car.drift * dt * 1.15);
    if (random() > 0.2) car.tireMarks.push({ x: car.x, y: car.y, angle: car.heading, life: 4 });
    if (random() > 0.72) car.dust.push({ x: car.x - forwardX * 10, y: car.y - forwardY * 10, vx: (random() - 0.5) * 30, vy: (random() - 0.5) * 30, life: 0.7 });
  }
  if (car.driftMeter >= 1 && car.isPlayer) {
    car.driftMeter = 0.15;
    car.boostTime = 1.8;
  }
  car.boostTime = Math.max(0, car.boostTime - dt);
  if (!onTrack && Math.abs(forward) > 20 && random() > 0.82) {
    car.dust.push({ x: car.x, y: car.y, vx: (random() - 0.5) * 50, vy: (random() - 0.5) * 50, life: 0.65 });
  }
  car.vx = forwardX * forward + rightX * lateral;
  car.vy = forwardY * forward + rightY * lateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  constrainToTrack(car, dt);
  forward = car.vx * forwardX + car.vy * forwardY;
  car.speed = Math.hypot(car.vx, car.vy) * Math.sign(forward || 1);
  updateRaceProgress(car, dt);
  updateEffects(car, dt);
  car.wallContact = false;
}

function constrainToTrack(car, dt) {
  const centre = nearestTrackPoint(car.x, car.y);
  const dx = car.x - centre.x;
  const dy = car.y - centre.y;
  const distance = Math.hypot(dx, dy);
  const boundary = Math.max(40, trackWidthAt(car.x, car.y) - 16);
  if (distance <= boundary) return;
  const normalX = dx / distance;
  const normalY = dy / distance;
    car.x = centre.x + normalX * boundary;
    car.y = centre.y + normalY * boundary;
  const normalSpeed = car.vx * normalX + car.vy * normalY;
  if (normalSpeed > 0) {
    car.vx -= (1 + CAR.wallRestitution) * normalSpeed * normalX;
    car.vy -= (1 + CAR.wallRestitution) * normalSpeed * normalY;
  }
  car.wallContact = true;
  if (Math.abs(normalSpeed) > 25) {
    const random = makeRng(Math.floor(car.x * 31 + car.y * 17) >>> 0);
    for (let i = 0; i < 5; i += 1) car.sparks.push({ x: car.x, y: car.y, vx: (random() - 0.5) * 180, vy: (random() - 0.5) * 180, life: 0.35 });
  }
  car.vx *= 0.97;
  car.vy *= 0.97;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
}

function updateRaceProgress(car, dt) {
  const previous = car.progress;
  car.progress = lapProgress(car.x, car.y, previous);
  car.currentLapTime += dt;
  if (previous > 0.75 && car.progress < 0.25) {
    car.rawLaps += 1;
    car.laps = Math.min(3, car.rawLaps);
    car.lapTimes.push(car.currentLapTime);
    car.bestLap = Math.min(car.bestLap, car.currentLapTime);
    car.currentLapTime = 0;
    car.finished = car.laps >= 3;
  }
}

function updateEffects(car, dt) {
  if (car.speed > CAR.maxSpeed * 0.6) {
    const streakCount = car.speed > CAR.maxSpeed * 0.82 ? 4 : 3;
    for (let index = 0; index < streakCount; index += 1) {
      car.motionStreaks.push({
        x: car.x - Math.cos(car.heading) * 18 + (index - 1) * 7 * Math.sin(car.heading),
        y: car.y - Math.sin(car.heading) * 18 - (index - 1) * 7 * Math.cos(car.heading),
        angle: car.heading, length: 18 + car.speed * 0.28, life: 0.24,
      });
    }
  }
  car.dust = car.dust.filter((p) => (p.life -= dt) > 0);
  car.sparks = car.sparks.filter((p) => (p.life -= dt) > 0);
  car.motionStreaks = car.motionStreaks.filter((p) => (p.life -= dt) > 0);
  car.tireMarks = car.tireMarks.filter((p) => (p.life -= dt) > 0);
  for (const p of car.dust) { p.x += p.vx * dt; p.y += p.vy * dt; }
  for (const p of car.sparks) { p.x += p.vx * dt; p.y += p.vy * dt; }
  if (car.dust.length > 60) car.dust.splice(0, car.dust.length - 60);
  if (car.motionStreaks.length > 64) car.motionStreaks.splice(0, car.motionStreaks.length - 64);
  if (car.tireMarks.length > 300) car.tireMarks.splice(0, car.tireMarks.length - 300);
}
