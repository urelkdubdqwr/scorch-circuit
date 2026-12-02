import { CAR, COLORS, LAP_COUNT } from './config.js';
import { MINIMAP_POINTS } from './track.js';
import { raceStandings } from './ai.js';

function panel(context, x, y, width, height) {
  context.fillStyle = `${COLORS.deep}d6`;
  context.beginPath();
  context.roundRect(x, y, width, height, 14);
  context.fill();
}

export function drawHud(game) {
  const context = game.context;
  const player = game.cars[0];
  const standings = raceStandings(game.cars);
  const position = standings.indexOf(player) + 1;
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  const speedRatio = Math.max(0, (player.speed - 260) / (CAR.maxSpeed - 260));
  if (speedRatio > 0) {
    context.save();
    context.globalAlpha = speedRatio * 0.16;
    context.strokeStyle = COLORS.cream;
    context.lineCap = 'round';
    context.lineWidth = 3;
    for (let index = 0; index < 20; index += 1) {
      const angle = (Math.PI * 2 * index) / 20 + game.time * 2;
      const inner = 360 + (index % 4) * 28;
      const outer = inner + 80 + speedRatio * 90;
      context.beginPath();
      context.moveTo(640 + Math.cos(angle) * inner, 360 + Math.sin(angle) * inner);
      context.lineTo(640 + Math.cos(angle) * outer, 360 + Math.sin(angle) * outer);
      context.stroke();
    }
    context.restore();
  }
  panel(context, 18, 18, 258, 108);
  context.fillStyle = COLORS.cream;
  context.textBaseline = 'alphabetic';
  context.font = '800 44px system-ui, sans-serif';
  context.fillText(String(Math.max(0, Math.round(player.speed))), 36, 60);
  context.font = '700 16px system-ui, sans-serif';
  context.fillText('KM/H', 126, 58);
  context.fillText(`POS ${position}/4`, 182, 60);
  context.font = '700 17px system-ui, sans-serif';
  context.fillText(`LAP ${Math.min(LAP_COUNT, player.laps + 1)}/${LAP_COUNT}`, 36, 93);
  context.fillText(`NOW ${player.currentLapTime.toFixed(2)}`, 110, 93);
  context.fillText(`BEST ${Number.isFinite(player.bestLap) ? player.bestLap.toFixed(2) : '--'}`, 200, 93);
  panel(context, 18, 604, 258, 36);
  context.fillStyle = `${COLORS.coral}99`;
  context.beginPath();
  context.roundRect(26, 612, 242, 20, 10);
  context.fill();
  context.fillStyle = COLORS.coral;
  context.beginPath();
  context.roundRect(26, 612, 242 * player.driftMeter, 20, 10);
  context.fill();
  context.fillStyle = COLORS.cream;
  context.font = '800 12px system-ui, sans-serif';
  context.fillText('NITRO  SHIFT / SPACE', 44, 627);
  drawMinimap(context, game.cars);
  context.restore();
}

function drawMinimap(context, cars) {
  context.save();
  context.translate(1038, 548);
  context.scale(0.2, 0.2);
  context.strokeStyle = `${COLORS.cream}9c`;
  context.lineWidth = 15;
  context.beginPath();
  MINIMAP_POINTS.forEach((point, index) => index === 0 ? context.moveTo(point.x, point.y) : context.lineTo(point.x, point.y));
  context.closePath();
  context.stroke();
  context.restore();
  for (const car of cars) {
    context.fillStyle = car.color.body;
    context.beginPath();
    context.arc(1038 + car.x * 0.2, 548 + car.y * 0.2, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
    context.fill();
  }
}

export function drawFinish(context, cars) {
  context.textAlign = 'center';
  context.textBaseline = 'alphabetic';
  context.fillStyle = COLORS.coral;
  context.font = '900 36px system-ui, sans-serif';
  context.fillText('FINISH', 640, 76);
  context.textAlign = 'left';
  panel(context, 886, 500, 372, 190);
  context.fillStyle = COLORS.coral;
  context.font = '800 20px system-ui, sans-serif';
  context.fillText('STANDINGS', 908, 532);
  cars.forEach((car, index) => {
    const y = 562 + index * 30;
    context.fillStyle = car.color.body;
    context.beginPath();
    context.roundRect(908, y - 13, 14, 20, 4);
    context.fill();
    context.fillStyle = COLORS.cream;
    context.font = '700 16px system-ui, sans-serif';
    context.fillText(`${index + 1} ${car.name}`, 934, y + 2);
    context.fillText(`${(car.currentLapTime || 0).toFixed(2)}`, 1186, y + 2);
  });
}

function panel2(context, x, y, width, height) {
  context.fillStyle = `${COLORS.teal}e6`;
  context.beginPath();
  context.roundRect(x, y, width, height, 14);
  context.fill();
}
