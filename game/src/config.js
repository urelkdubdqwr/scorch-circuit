export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAP_COUNT = 3;
export const COUNTDOWN_TIME = 3.6;

export const COLORS = {
  sand: '#e3c193',
  sandDeep: '#d1ab7c',
  asphalt: '#22565a',
  asphaltLight: '#2d686c',
  kerbRed: '#e2654f',
  kerbCream: '#f6ecd7',
  coral: '#f26b5e',
  cream: '#f7ead4',
  deep: '#20303a',
  teal: '#184d51',
  grass: '#889e62',
  shadow: 'rgba(28, 42, 44, 0.28)',
};

export const CAR_COLORS = [
  { body: '#f26b5e', trim: '#f7ead4', detail: 'stripe' },
  { body: '#4fb3a9', trim: '#20303a', detail: 'scoop' },
  { body: '#e8b558', trim: '#20303a', detail: 'spoiler' },
  { body: '#9a7ac8', trim: '#f7ead4', detail: 'stripe' },
];

export const CAR = {
  length: 36,
  width: 21,
  maxSpeed: 305,
  reverseSpeed: 55,
  enginePower: 250,
  brakePower: 430,
  reversePower: 130,
  drag: 0.35,
  rollingDrag: 0.65,
  grip: 8.4,
  turnRate: 2.9,
  turnFalloff: 0.42,
  wallRestitution: 0.55,
  grassDrag: 3.4,
};

export function makeRng(seed) {
  let state = Number.isFinite(seed) ? Math.floor(seed) >>> 0 : 0;
  if (state === 0) state = 0x2f6e2b1;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
