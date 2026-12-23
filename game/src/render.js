// Canvas renderer: camera, track actors, HUD and race overlays.
import { center, drawTrack, H, W } from './track.js';
import { standings } from './race.js';

const ordinal = (number) => (
  number === 1 ? '1st' : number === 2 ? '2nd' : number === 3 ? '3rd' : `${number}th`
);

function roundedRect(ctx, x, y, width, height, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function formatTime(time) {
  if (time == null || !Number.isFinite(time)) return '--:--.--';
  const minutes = Math.floor(time / 60);
  const seconds = (time % 60).toFixed(2).padStart(5, '0');
  return `${String(minutes).padStart(2, '0')}:${seconds}`;
}

export function render(ctx, state, width, height) {
  ctx.clearRect(0, 0, width, height);
  if (state.phase === 'title') {
    drawTitle(ctx, width, height);
    return;
  }

  const player = state.karts[0];
  const speed = Math.hypot(player.vx, player.vy);
  const zoom = 0.68 - Math.min(0.035, speed / 11000);
  const shake = state.shake ? Math.sin(state.elapsed * 61) * state.shake : 0;
  const cameraX = player.x + Math.cos(player.angle) * 95;
  const cameraY = player.y + Math.sin(player.angle) * 95;

  ctx.save();
  ctx.translate(width / 2 + shake, height / 2 + shake);
  ctx.scale(zoom, zoom);
  ctx.translate(-cameraX, -cameraY);
  drawTrack(ctx);
  drawSkids(ctx, state.skids);
  for (const box of state.items) {
    if (box.alive) drawItemBox(ctx, box.x, box.y, state.elapsed);
  }
  for (const effect of state.effects) drawEffect(ctx, effect, state.elapsed, state);

  const renderOrder = [...state.karts].sort((a, b) => Number(a.id === 0) - Number(b.id === 0));
  for (const kart of renderOrder) drawKart(ctx, kart, state.elapsed);
  drawRivalLabels(ctx, state, player);
  ctx.restore();

  drawHud(ctx, state, width, height, speed);
  if (state.phase === 'countdown') drawCountdown(ctx, state, width, height);
  if (state.goFlash > 0 && state.phase === 'race') banner(ctx, 'GO!', width, height, '#51edb3');
  if (state.finalLap && state.phase === 'race' && state.elapsed - state.lastLap < 65) {
    banner(ctx, 'FINAL LAP', width, height, '#ffd166');
  }
  if (state.phase === 'results') drawResults(ctx, state, width, height);
}

// Faint rubber and dust details are kept below the kart layer.
function drawSkids(ctx, skids) {
  for (const skid of skids) {
    ctx.globalAlpha = Math.min(0.48, skid.life / 2);
    ctx.fillStyle = '#24282a';
    ctx.beginPath();
    ctx.arc(skid.x, skid.y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  ctx.scale(1.22, 1.22);

  if (kart.boost > 0) drawBoostFlames(ctx, time);
  ctx.fillStyle = 'rgba(24,24,25,.38)';
  ctx.beginPath();
  ctx.ellipse(4, 8, 27, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  const steering = kart.id === 0 ? 0 : Math.sin(time * 2 + kart.id) * 0.12;
  const wheels = [[-13, -15, false], [-13, 15, false], [13, -15, true], [13, 15, true]];
  for (const [x, y, front] of wheels) {
    ctx.save();
    ctx.translate(x, y);
    if (front) ctx.rotate(steering);
    ctx.fillStyle = '#191d20';
    ctx.beginPath();
    ctx.roundRect(-9, -4, 18, 9, 3);
    ctx.fill();
    ctx.fillStyle = '#777879';
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }

  ctx.fillStyle = '#23272a';
  ctx.beginPath();
  ctx.roundRect(-22, -13, 46, 26, 8);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.roundRect(-19, -12, 38, 24, 7);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.32)';
  ctx.beginPath();
  ctx.ellipse(5, -7, 11, 3, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#292c31';
  ctx.beginPath();
  ctx.arc(-1, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.id === 0 ? '#c8fff2' : '#f5c7a1';
  ctx.beginPath();
  ctx.arc(7, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.arc(7, 0, 8, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b3940';
  ctx.beginPath();
  ctx.ellipse(9, -1, 3, 2, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6db72';
  ctx.fillRect(20, -8, 4, 6);
  ctx.fillRect(20, 2, 4, 6);
  ctx.fillStyle = '#26282a';
  ctx.fillRect(-24, -14, 6, 28);

  if (kart.id === 0) {
    ctx.fillStyle = '#eafff9';
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(-42, -9);
    ctx.lineTo(-39, 0);
    ctx.lineTo(-42, 9);
    ctx.closePath();
    ctx.fill();
  }
  if (kart.shield > 0) {
    const pulse = Math.sin(time * 8) * 3;
    ctx.fillStyle = 'rgba(83,211,255,.12)';
    ctx.strokeStyle = 'rgba(132,237,255,.96)';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#5fe2ff';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.ellipse(0, 0, 53 + pulse, 43 + pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  ctx.restore();
}

function drawBoostFlames(ctx, time) {
  const flicker = Math.sin(time * 34) * 3;
  ctx.fillStyle = '#ff694b';
  ctx.beginPath();
  ctx.moveTo(-21, -8);
  ctx.lineTo(-58 - flicker, 0);
  ctx.lineTo(-21, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd36b';
  ctx.beginPath();
  ctx.moveTo(-20, -4);
  ctx.lineTo(-47 - flicker * 0.5, 0);
  ctx.lineTo(-20, 4);
  ctx.closePath();
  ctx.fill();
}

// Limit the number of plates near a pack and stagger each remaining label.
function drawRivalLabels(ctx, state, player) {
  const candidates = state.karts
    .filter((kart) => kart.id !== 0)
    .map((kart) => ({ kart, distance: Math.hypot(kart.x - player.x, kart.y - player.y) }))
    .filter((entry) => entry.distance < 410)
    .sort((a, b) => a.distance - b.distance);
  const selected = [];

  for (const candidate of candidates) {
    const overlaps = selected.some((entry) => (
      Math.hypot(entry.kart.x - candidate.kart.x, entry.kart.y - candidate.kart.y) < 112
    ));
    if (!overlaps) selected.push(candidate);
    if (selected.length >= 4) break;
  }

  selected.forEach(({ kart }, index) => {
    ctx.save();
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'center';
    const labelWidth = ctx.measureText(kart.name).width + 14;
    const x = kart.x;
    const y = kart.y - 37 - index * 17;
    roundedRect(ctx, x - labelWidth / 2, y - 12, labelWidth, 17, 7, 'rgba(20,25,26,.78)', 'rgba(255,255,255,.12)');
    ctx.fillStyle = '#fff5df';
    ctx.fillText(kart.name, x, y);
    ctx.restore();
  });
}

function drawItemBox(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.4);
  ctx.shadowColor = '#74f5dc';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffdb72';
  ctx.beginPath();
  ctx.roundRect(-15, -15, 30, 30, 5);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#674936';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#695037';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1);
  ctx.restore();
}

function drawEffect(ctx, effect, time, state) {
  ctx.save();
  if (effect.type === 'oil') {
    const puddle = ctx.createRadialGradient(
      effect.x - 8, effect.y - 6, 2, effect.x, effect.y, 38,
    );
    puddle.addColorStop(0, 'rgba(118,137,144,.95)');
    puddle.addColorStop(0.24, 'rgba(38,48,55,.98)');
    puddle.addColorStop(0.72, 'rgba(10,15,20,.96)');
    puddle.addColorStop(1, 'rgba(35,43,45,.86)');
    ctx.fillStyle = puddle;
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, 39, 25, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,241,235,.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(effect.x - 8, effect.y - 6, 18, 5, -0.24, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();
    ctx.fillStyle = 'rgba(237,255,246,.9)';
    ctx.beginPath();
    ctx.ellipse(effect.x - 13, effect.y - 8, 5, 2, -0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (effect.type === 'bee') {
    const target = state.karts[effect.targetId];
    const angle = target?.angle || 0;
    const x = target ? target.x - Math.cos(angle) * 70 : effect.x;
    const y = target ? target.y - Math.sin(angle) * 70 : effect.y;
    ctx.strokeStyle = 'rgba(255,224,119,.82)';
    ctx.lineWidth = 3;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - Math.cos(angle) * 95, y - Math.sin(angle) * 95);
    ctx.lineTo(x - Math.cos(angle) * 22, y - Math.sin(angle) * 22);
    ctx.stroke();
    ctx.setLineDash([]);
    const bob = Math.sin(time * 18) * 4;
    ctx.fillStyle = '#fff7d8';
    ctx.beginPath();
    ctx.ellipse(x - 5, y - 18 + bob, 11, 7, -0.55, 0, Math.PI * 2);
    ctx.ellipse(x + 9, y - 17 - bob, 11, 7, 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd13f';
    ctx.beginPath();
    ctx.ellipse(x, y, 17, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#272a2c';
    ctx.fillRect(x - 5, y - 11, 5, 22);
    ctx.fillRect(x + 4, y - 10, 4, 20);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x + 12, y - 3, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#272a2c';
    ctx.beginPath();
    ctx.arc(x + 13, y - 3, 1, 0, Math.PI * 2);
    ctx.fill();
  } else if (effect.type === 'dust') {
    ctx.globalAlpha = Math.max(0.1, effect.life / 1.5);
    ctx.fillStyle = '#e9c18a';
    ctx.beginPath();
    ctx.ellipse(effect.x, effect.y, 23, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const progress = 1 - effect.life / (effect.type === 'confetti' ? 8 : 1.1);
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.strokeStyle = effect.type === 'shield' ? '#7ceaff' : effect.type === 'pickup' ? '#ffe175' : '#ffad48';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(effect.x, effect.y, 18 + progress * 55, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTitle(ctx, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, '#263f4a');
  gradient.addColorStop(0.48, '#b9684a');
  gradient.addColorStop(1, '#f0b95f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = `rgba(66,49,54,${0.16 + i * 0.025})`;
    ctx.beginPath();
    ctx.moveTo(0, 390 + i * 23);
    ctx.lineTo(180, 230 + i * 27);
    ctx.lineTo(380, 370 + i * 18);
    ctx.lineTo(620, 210 + i * 33);
    ctx.lineTo(850, 360 + i * 16);
    ctx.lineTo(1100, 220 + i * 28);
    ctx.lineTo(width, 380 + i * 18);
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20,27,31,.3)';
  ctx.fillRect(0, 0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffdc83';
  ctx.font = '900 18px sans-serif';
  ctx.fillText('THE DUSTBOWL GRAND PRIX', width / 2, 152);
  ctx.fillStyle = '#fff7df';
  ctx.font = '900 72px sans-serif';
  ctx.fillText('MESA MIRAGE', width / 2, 235);
  ctx.fillStyle = '#6af0d0';
  ctx.font = '900 54px sans-serif';
  ctx.fillText('RALLY', width / 2, 291);
  roundedRect(ctx, width / 2 - 210, 334, 420, 65, 18, 'rgba(25,35,38,.76)', 'rgba(255,255,255,.2)');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText('ENTER  /  CLICK TO START', width / 2, 375);
  ctx.fillStyle = '#f5dfbd';
  ctx.font = '16px sans-serif';
  ctx.fillText('ARROWS / WASD drive     SPACE / SHIFT drift     E item     P pause     M mute', width / 2, 451);
  ctx.fillStyle = 'rgba(255,246,222,.76)';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('8 DRIVERS  •  3 LAPS  •  ONE VERY DUSTY TROPHY', width / 2, 493);
}

function drawHud(ctx, state, width, height, speed) {
  const player = state.karts[0];
  roundedRect(ctx, 20, 18, 252, 90, 14, 'rgba(22,30,33,.88)', 'rgba(255,255,255,.13)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6d77f';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('POSITION', 38, 42);
  ctx.fillStyle = '#fff';
  ctx.font = '900 32px sans-serif';
  ctx.fillText(`${ordinal(player.place)} / 8`, 38, 78);
  ctx.fillStyle = '#b9d9cf';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(`LAP ${Math.min(3, player.lap + 1)} / 3`, 164, 42);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText(formatTime(state.elapsed), 164, 72);
  ctx.fillStyle = '#a9c4bd';
  ctx.font = '11px sans-serif';
  ctx.fillText(`BEST ${formatTime(state.bestLap)}`, 164, 93);

  drawSpeedPanel(ctx, state, height, speed);
  drawItemHud(ctx, state, width, height);
  drawMap(ctx, state, width, height);
  if (state.muted) {
    ctx.fillStyle = '#f1d99e';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('◖ MUTED', width - 24, height - 22);
  }
  if (state.paused) {
    ctx.fillStyle = 'rgba(11,18,20,.55)';
    ctx.fillRect(0, 0, width, height);
    banner(ctx, 'PAUSED', width, height, '#f6d77f');
  }
}

function drawSpeedPanel(ctx, state, height, speed) {
  roundedRect(ctx, 20, height - 111, 228, 87, 13, 'rgba(22,30,33,.88)', 'rgba(255,255,255,.13)');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#a9c4bd';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('SPEED', 37, height - 86);
  ctx.fillStyle = '#fff';
  ctx.font = '900 34px sans-serif';
  ctx.fillText(String(Math.round(speed * 1.05)), 37, height - 48);
  ctx.fillStyle = '#a9c4bd';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('KM/H', 117, height - 48);
  roundedRect(ctx, 38, height - 35, 187, 10, 5, '#384449');
  const charge = Math.max(state.drift, state.karts[0].boost > 0 ? 1 : 0);
  roundedRect(ctx, 38, height - 35, 187 * charge, 10, 5, state.karts[0].boost > 0 ? '#59e3be' : '#f3b34f');
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText(state.karts[0].boost > 0 ? 'BOOST' : 'DRIFT CHARGE', 38, height - 22);
}

function drawItemHud(ctx, state, width, height) {
  const x = width - 96;
  const y = height - 91;
  roundedRect(ctx, x - 47, y - 46, 92, 82, 12, 'rgba(22,30,33,.88)', 'rgba(255,255,255,.15)');
  ctx.fillStyle = '#a9c4bd';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ITEM  [E]', x, y - 28);
  const item = state.playerItem;
  ctx.fillStyle = item ? '#ffdb72' : '#78888a';
  ctx.beginPath();
  ctx.roundRect(x - 20, y - 17, 40, 40, 9);
  ctx.fill();
  ctx.fillStyle = '#29353a';
  ctx.font = 'bold 23px sans-serif';
  ctx.fillText(item ? ({ turbo: '↗', bubble: '◉', oil: '●', bee: '✦' }[item] || '?') : '?', x, y + 11);
  ctx.fillStyle = '#e8eee5';
  ctx.font = 'bold 10px sans-serif';
  ctx.fillText(item ? item.toUpperCase() : 'DRIVE THROUGH', x, y + 31);
}

function drawMap(ctx, state, width, height) {
  const x = width - 214;
  const y = 18;
  const mapWidth = 190;
  const mapHeight = 124;
  roundedRect(ctx, x, y, mapWidth, mapHeight, 13, 'rgba(22,30,33,.86)', 'rgba(255,255,255,.13)');
  ctx.save();
  ctx.translate(x + 8, y + 8);
  ctx.scale((mapWidth - 16) / W, (mapHeight - 16) / H);
  ctx.beginPath();
  center.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#c6aa7c';
  ctx.lineWidth = 140;
  ctx.stroke();
  for (const kart of state.karts) {
    ctx.fillStyle = kart.id === 0 ? '#64f4d7' : kart.color;
    ctx.beginPath();
    ctx.arc(kart.x, kart.y, kart.id === 0 ? 38 : 27, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#c6d3c9';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('MESA MIRAGE  •  2.8 KM', x + 13, y + mapHeight - 8);
}

function drawCountdown(ctx, state, width, height) {
  const number = Math.ceil(state.countdown);
  roundedRect(ctx, width / 2 - 96, 116, 192, 52, 15, 'rgba(15,20,22,.78)', 'rgba(255,255,255,.16)');
  for (let light = 0; light < 3; light += 1) {
    ctx.fillStyle = light >= 3 - number ? '#ff654d' : '#51595a';
    ctx.beginPath();
    ctx.arc(width / 2 - 54 + light * 54, 142, 13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'center';
  ctx.font = '900 66px sans-serif';
  ctx.fillStyle = '#fff1ca';
  ctx.shadowColor = '#ff9e58';
  ctx.shadowBlur = 24;
  ctx.fillText(number > 0 ? String(number) : 'GO!', width / 2, 243);
  ctx.shadowBlur = 0;
}

function banner(ctx, text, width, height, color) {
  roundedRect(ctx, width / 2 - 180, height * 0.18, 360, 66, 17, 'rgba(22,30,33,.88)', 'rgba(255,255,255,.18)');
  ctx.textAlign = 'center';
  ctx.font = '900 31px sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(text, width / 2, height * 0.18 + 43);
}

function drawResults(ctx, state, width, height) {
  ctx.fillStyle = 'rgba(13,20,22,.68)';
  ctx.fillRect(0, 0, width, height);
  roundedRect(ctx, width / 2 - 300, 35, 600, 650, 20, 'rgba(29,40,42,.97)', 'rgba(255,255,255,.22)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4cd72';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('MESA MIRAGE  •  GRAND PRIX COMPLETE', width / 2, 70);
  const playerPlaced = state.karts[0].place <= 3;
  ctx.fillStyle = '#fff5df';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(playerPlaced ? 'PODIUM FINISH' : 'RACE COMPLETE', width / 2, 116);
  if (playerPlaced) drawTrophy(ctx, width / 2, 153);

  const results = standings(state);
  results.forEach((kart, index) => {
    const y = 222 + index * 43;
    roundedRect(ctx, width / 2 - 250, y - 25, 500, 36, 9, index === 0 ? 'rgba(237,194,84,.22)' : 'rgba(255,255,255,.045)');
    ctx.textAlign = 'left';
    ctx.fillStyle = index === 0 ? '#f4cd72' : '#a9c4bd';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(ordinal(index + 1), width / 2 - 231, y);
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(width / 2 - 180, y - 5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(kart.name, width / 2 - 163, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#d7e4db';
    ctx.font = '13px monospace';
    ctx.fillText(formatTime(kart.finishTime), width / 2 + 230, y);
  });

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6db8a';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(`YOUR TIME  ${formatTime(state.karts[0].finishTime)}     BEST LAP  ${formatTime(state.bestLap)}`, width / 2, 594);
  ctx.fillStyle = '#d5e0d8';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('PRESS R OR CLICK TO RACE AGAIN', width / 2, 641);
}

function drawTrophy(ctx, x, y) {
  ctx.fillStyle = '#f7c94f';
  ctx.beginPath();
  ctx.moveTo(x - 22, y - 15);
  ctx.lineTo(x + 22, y - 15);
  ctx.lineTo(x + 17, y + 12);
  ctx.quadraticCurveTo(x, y + 27, x - 17, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f7c94f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(x - 22, y - 5, 10, Math.PI / 2, Math.PI * 1.5);
  ctx.arc(x + 22, y - 5, 10, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.fillStyle = '#b87b2d';
  ctx.fillRect(x - 5, y + 22, 10, 10);
  ctx.fillRect(x - 16, y + 32, 32, 6);
}
