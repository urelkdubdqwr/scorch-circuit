export function createParticles(seed) { return { list: [], random: mulberry(seed ^ 0x7a19d2), seed }; }

function mulberry(seed) {
  let state = seed >>> 0 || 1;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function emitParticle(system, x, y, kind, amount = 1) {
  for (let i = 0; i < amount; i += 1) {
    const random = system.random;
    system.list.push({
      x: x + (random() - 0.5) * 5, y: y + (random() - 0.5) * 5, kind,
      vx: (random() - 0.5) * (kind === 'spark' ? 220 : kind === 'speed' ? -40 : 45),
      vy: (random() - 0.5) * (kind === 'spark' ? 220 : 45),
      size: kind === 'spark' ? 1.6 : 4 + random() * 5,
      life: kind === 'spark' ? 0.35 : kind === 'speed' ? 0.25 : 0.65,
      maxLife: kind === 'spark' ? 0.35 : kind === 'speed' ? 0.25 : 0.65,
    });
  }
}

export function updateParticles(system, dt) {
  for (const particle of system.list) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.94;
    particle.vy *= 0.94;
    particle.life -= dt;
  }
  system.list = system.list.filter((particle) => particle.life > 0);
  if (system.list.length > 340) system.list.splice(0, system.list.length - 340);
}

export function drawParticles(context, system) {
  for (const particle of system.list) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    if (particle.kind === 'smoke') context.fillStyle = `rgba(238,230,217,${alpha * 0.38})`;
    else if (particle.kind === 'dust') context.fillStyle = `rgba(223,192,138,${alpha * 0.4})`;
    else if (particle.kind === 'spark') context.fillStyle = `rgba(255,196,100,${alpha})`;
    else context.fillStyle = `rgba(247,234,212,${alpha * 0.12})`;
    context.beginPath();
    context.arc(particle.x, particle.y, particle.size * (particle.kind === 'speed' ? 1 : 1.25 + (1 - alpha)), 0, Math.PI * 2);
    context.fill();
  }
}
