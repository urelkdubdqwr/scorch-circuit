export function createAudio() {
  const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass) return { enabled: false, update() {}, start() {}, reset() {} };
  const context = new AudioContextClass();
  const master = context.createGain();
  master.gain.value = 0.08;
  master.connect(context.destination);
  const engine = context.createOscillator();
  const engineGain = context.createGain();
  engine.type = 'sawtooth';
  engine.frequency.value = 60;
  engineGain.gain.value = 0;
  engine.connect(engineGain).connect(master);
  engine.start();
  const skid = context.createOscillator();
  const skidGain = context.createGain();
  skid.type = 'triangle';
  skid.frequency.value = 980;
  skidGain.gain.value = 0;
  skid.connect(skidGain).connect(master);
  skid.start();
  return { enabled: true, update, start, reset, playBeep };
  function update(car) {
    if (!car) return;
    engine.frequency.value = 48 + Math.abs(car.speed) * 0.65 + (car.boostTime > 0 ? 38 : 0);
    engineGain.gain.value = car.isPlayer ? 0.18 : 0;
    skidGain.gain.value = car.isPlayer && car.drift > 0.2 ? Math.min(0.15, car.drift * 0.28) : 0;
  }
  function start() { context.resume().catch(() => {}); }
  function reset() { engineGain.gain.value = 0; skidGain.gain.value = 0; }
}

function beep(frequency, duration) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = 'square';
  oscillator.frequency.value = frequency;
  gain.gain.value = 0.15;
  oscillator.connect(gain).connect(master);
  oscillator.start();
  gain.gain.setValueAtTime(0.15, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
  oscillator.stop(context.currentTime + duration);
}

function playBeep(number) {
  beep(number > 0 ? 520 : 760, number > 0 ? 0.16 : 0.4);
}

export function playCountdown(audio, number) {
  if (!audio?.enabled || number < 0) return;
  audio.playBeep(number);
}
