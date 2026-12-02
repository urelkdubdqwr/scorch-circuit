import { CAR, LAP_COUNT, makeRng } from './config.js';
import { TRACK_POINTS, TRACK_LENGTH, isOnTrack, nearestTrackPoint } from './track.js';

export const AI_PERSONALITIES = [
  { name: 'MARA', straight: 1.04, corner: 0.93, cornerCut: 0.78, brake: 0.9, driftBias: 1.4 },
  { name: 'IVOR', straight: 0.98, corner: 0.98, cornerCut: 0.90, brake: 1.0, driftBias: 0.9 },
  { name: 'KEST', straight: 0.90, corner: 0.82, cornerCut: 1.00, brake: 1.22, driftBias: 0.6 },
];

function sampleAt(progress) {
  const wrapped = ((progress % 1) + 1) % 1;
  return TRACK_POINTS[Math.floor(wrapped * TRACK_POINTS.length) % TRACK_POINTS.length];
}

function curvatureAt(progress) {
  const previous = sampleAt(progress - 0.012);
  const current = sampleAt(progress);
  const next = sampleAt(progress + 0.012);
  const firstAngle = Math.atan2(current.y - previous.y, current.x - previous.x);
  const secondAngle = Math.atan2(next.y - current.y, next.x - current.x);
  let difference = secondAngle - firstAngle;
  while (difference > Math.PI) difference -= Math.PI * 2;
  while (difference < -Math.PI) difference += Math.PI * 2;
  return Math.abs(difference);
}

function lapProgressOf(car) {
  return car.progress;
}

export function aiControls(game, car) {
  const personality = AI_PERSONALITIES[car.index - 1] || AI_PERSONALITIES[0];
  const noiseSeed = 0.7 + Math.sin(car.index * 73.1 + Math.floor(game.time * 1.4) * 0.13) * 0.3;
  const progress = lapProgressOf(car);
  const curve = curvatureAt(progress);
  const rubberBand = (game.cars[0].progress - car.progress) * 3.2;
  const baseSpeed = CAR.maxSpeed * (curve > 0.05 ? personality.corner : personality.straight);
  const targetSpeed = Math.max(65, baseSpeed - curve * 1400 + rubberBand * 18) * noiseSeed;
  let lookahead = progress + (72 + car.speed * 0.72) / TRACK_LENGTH;
  let target = sampleAt(lookahead);
  const centre = nearestTrackPoint(car.x, car.y);
  if (!isOnTrack(car.x, car.y, 0)) {
    target = centre;
  } else {
    const side = car.index % 2 ? 1 : -1;
    target.x += (target.y - centre.y) / 32 * personality.cornerCut * side;
    target.y += (centre.x - target.x) / 32 * personality.cornerCut * side;
  }
  const desiredAngle = Math.atan2(target.y - car.y, target.x - car.x);
  let angle = desiredAngle - car.heading;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  const speedDifference = car.speed - targetSpeed;
  const throttle = speedDifference > 25 ? -1 : speedDifference > -5 ? 0 : 1;
  return { throttle, steer: Math.max(-1, Math.min(1, angle * 2.2)) };
}

export function autopilotControls(game, car, seed) {
  const progress = car.progress;
  const curve = curvatureAt(progress);
  const target = sampleAt(progress + (95 + car.speed * 0.95) / TRACK_LENGTH);
  let angle = Math.atan2(target.y - car.y, target.x - car.x) - car.heading;
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  const targetSpeed = Math.max(115, CAR.maxSpeed * 0.94 - curve * 1100);
  const throttle = car.speed < targetSpeed ? 1 : -0.5;
  const random = makeRng(seed + Math.floor(game.time * 60));
  return { throttle, steer: Math.max(-1, Math.min(1, angle * 2.4 + (random() - 0.5) * 0.03)), curve };
}

export function resolveCollisions(cars) {
  for (let a = 0; a < cars.length; a += 1) {
    for (let b = a + 1; b < cars.length; b += 1) {
      const first = cars[a];
      const second = cars[b];
      const dx = second.x - first.x;
      const dy = second.y - first.y;
      const distance = Math.hypot(dx, dy);
      const minimum = 34;
      if (distance >= minimum || distance === 0) continue;
      const pushX = dx / distance * (minimum - distance) * 0.5;
      const pushY = dy / distance * (minimum - distance) * 0.5;
      first.x -= pushX;
      first.y -= pushY;
      second.x += pushX;
      second.y += pushY;
      const normalX = dx / distance;
      const normalY = dy / distance;
      const relative = (second.vx - first.vx) * normalX + (second.vy - first.vy) * normalY;
      if (relative < -5) {
        const impulse = relative * 0.45;
        first.vx += normalX * impulse;
        first.vy += normalY * impulse;
        second.vx -= normalX * impulse;
        second.vy -= normalY * impulse;
        first.wallContact = true;
        second.wallContact = true;
      }
    }
  }
}

export function raceStandings(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    if (a.finished && b.finished) return a.lapTimes.reduce((s,t)=>s+t,0) - b.lapTimes.reduce((s,t)=>s+t,0);
    return (a.laps + a.progress) - (b.laps + b.progress);
  });
}

export function isRaceOver(cars) {
  return cars.every((car) => car.laps >= LAP_COUNT && car.finished);
}
