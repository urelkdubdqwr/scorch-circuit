import { COLORS, LAP_COUNT } from './config.js';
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
  context.fillStyle = `${COLORS.deep}ee`;
  context.fillRect(0, 0, 1280, 720);
  context.textAlign = 'center';
  context.fillStyle = COLORS.coral;
  context.font = '800 62px system-ui, sans-serif';
  context.fillText('FINISH — SERPENT BAY', 640, 126);
  context.textAlign = 'left';
  cars.forEach((car, index) => {
    const y = 230 + index * 90;
    panel2(context, 330, y, 620, 68);
    context.fillStyle = car.color.body;
    context.beginPath();
    context.roundRect(350, y + 18, 32, 32, 9);
    context.fill();
    context.fillStyle = COLORS.cream;
    context.font = '800 30px system-ui, sans-serif';
    context.fillText(`${index + 1}. ${car.name}`, 400, y + 44);
    context.font = '700 20px system-ui, sans-serif';
    const times = car.lapTimes.map((time) => time.toFixed(2)).join('   ');
    context.fillText(times, 620, y + 43);
  });
}

function panel2(context, x, y, width, height) {
  context.fillStyle = `${COLORS.teal}e6`;
  context.beginPath();
  context.roundRect(x, y, width, height, 14);
  context.fill();
}
