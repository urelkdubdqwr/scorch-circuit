const CONTROL_POINTS = [
  { x: 300, y: 540 },
  { x: 210, y: 430 },
  { x: 300, y: 285 },
  { x: 480, y: 205 },
  { x: 630, y: 265 },
  { x: 720, y: 400 },
  { x: 825, y: 495 },
  { x: 985, y: 495 },
  { x: 1105, y: 385 },
  { x: 1015, y: 230 },
  { x: 830, y: 170 },
  { x: 640, y: 130 },
  { x: 435, y: 135 },
  { x: 280, y: 175 },
  { x: 235, y: 300 },
  { x: 260, y: 430 },
  { x: 280, y: 520 },
];

const WIDTHS = [50, 46, 54, 62, 54, 50, 46, 48, 54, 58, 54, 48, 52, 54, 52, 48, 50];
const START_S = 0.03;
const SAMPLE_DENSITY = 0.22;

function createLoop() {
  const points = [];
  const widths = [];
  const count = CONTROL_POINTS.length;
  for (let i = 0; i < count; i += 1) {
    const a = CONTROL_POINTS[(i - 1 + count) % count];
    const b = CONTROL_POINTS[i];
    const c = CONTROL_POINTS[(i + 1) % count];
    const d = CONTROL_POINTS[(i + 2) % count];
    const samples = Math.max(12, Math.round(Math.hypot(c.x - b.x, c.y - b.y) * SAMPLE_DENSITY));
    for (let s = 0; s < samples; s += 1) {
      const t = s / samples;
      const t2 = t * t;
      const t3 = t2 * t;
      points.push({
        x: 0.5 * ((2 * b.x) + (-a.x + c.x) * t + (2 * a.x - 5 * b.x + 4 * c.x - d.x) * t2 + (-a.x + 3 * b.x - 3 * c.x + d.x) * t3),
        y: 0.5 * ((2 * b.y) + (-a.y + c.y) * t + (2 * a.y - 5 * b.y + 4 * c.y - d.y) * t2 + (-a.y + 3 * b.y - 3 * c.y + d.y) * t3),
      });
      widths.push(WIDTHS[i] * (1 - t) + WIDTHS[(i + 1) % count] * t);
    }
  }
  let cumulative = 0;
  const arc = [];
  for (let i = 0; i < points.length; i += 1) {
    arc.push(cumulative);
    const next = points[(i + 1) % points.length];
    cumulative += Math.hypot(next.x - points[i].x, next.y - points[i].y);
  }
  return { points, widths, arc, length: cumulative };
}

export const trackData = createLoop();
export const TRACK_POINTS = trackData.points;
export const TRACK_LENGTH = trackData.length;
export const MINIMAP_POINTS = TRACK_POINTS.filter((_, i) => i % 7 === 0);

function nearestSample(x, y) {
  let index = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < TRACK_POINTS.length; i += 1) {
    const dx = x - TRACK_POINTS[i].x;
    const dy = y - TRACK_POINTS[i].y;
    const distance = dx * dx + dy * dy;
    if (distance < bestDistance) {
      bestDistance = distance;
      index = i;
    }
  }
  return { index, distance: Math.sqrt(bestDistance) };
}

export function trackCenterline() {
  return TRACK_POINTS;
}

export function trackWidthAt(x, y) {
  return trackData.widths[nearestSample(x, y).index];
}

export function isOnTrack(x, y, margin = 0) {
  const sample = nearestSample(x, y);
  return sample.distance <= trackData.widths[sample.index] + margin;
}

export function trackSurface(x, y) {
  return isOnTrack(x, y) ? 'asphalt' : 'grass';
}

export function nearestTrackPoint(x, y) {
  return TRACK_POINTS[nearestSample(x, y).index];
}

export function lapProgress(x, y, previousProgress = 0) {
  const sample = nearestSample(x, y);
  const point = TRACK_POINTS[sample.index];
  const next = TRACK_POINTS[(sample.index + 1) % TRACK_POINTS.length];
  const forwardX = next.x - point.x;
  const forwardY = next.y - point.y;
  const segmentLength = Math.hypot(forwardX, forwardY) || 1;
  const along = Math.max(0, Math.min(1, ((x - point.x) * forwardX + (y - point.y) * forwardY) / (segmentLength * segmentLength)));
  const progress = (trackData.arc[sample.index] + along * segmentLength) / trackData.length;
  if (previousProgress > 0.8 && progress < 0.2) return 1;
  if (previousProgress < 0.2 && progress > 0.8) return 0;
  return progress;
}

export function startFinishLine() {
  const index = Math.floor(START_S * TRACK_POINTS.length);
  const point = TRACK_POINTS[index];
  const next = TRACK_POINTS[(index + 1) % TRACK_POINTS.length];
  return { x: point.x, y: point.y, angle: Math.atan2(next.y - point.y, next.x - point.x), width: trackData.widths[index] * 2 };
}

export function startingGrid() {
  const line = startFinishLine();
  return Array.from({ length: 4 }, (_, index) => {
    const back = 52 + Math.floor(index / 2) * 34;
    const side = index % 2 === 0 ? -12 : 12;
    return {
      x: line.x - Math.cos(line.angle) * back - Math.sin(line.angle) * side,
      y: line.y - Math.sin(line.angle) * back + Math.cos(line.angle) * side,
      heading: line.angle,
    };
  });
}
