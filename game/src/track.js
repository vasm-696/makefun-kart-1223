// Mesa Mirage Rally course geometry and scenery.
export const W = 2400;
export const H = 1600;

// Clockwise course: long northern start straight, eastern hairpin,
// southern S-curves, and a broad western sweep back to the line.
export const controls = [
  [760, 330],
  [1180, 330],
  [1600, 340],
  [1840, 390],
  [1990, 500],
  [2040, 680],
  [1990, 840],
  [1850, 930],
  [1660, 940],
  [1480, 870],
  [1330, 820],
  [1190, 870],
  [1110, 1010],
  [1190, 1150],
  [1370, 1210],
  [1480, 1320],
  [1420, 1450],
  [1220, 1510],
  [960, 1480],
  [720, 1390],
  [520, 1260],
  [400, 1080],
  [350, 860],
  [360, 650],
  [330, 470],
  [360, 330],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1
    + (-p0 + p2) * t
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export const center = [];
const SAMPLES_PER_CONTROL = 14;

for (let i = 0; i < controls.length; i += 1) {
  const p0 = controls[(i - 1 + controls.length) % controls.length];
  const p1 = controls[i];
  const p2 = controls[(i + 1) % controls.length];
  const p3 = controls[(i + 2) % controls.length];

  for (let j = 0; j < SAMPLES_PER_CONTROL; j += 1) {
    const t = j / SAMPLES_PER_CONTROL;
    center.push({
      x: catmullRom(p0[0], p1[0], p2[0], p3[0], t),
      y: catmullRom(p0[1], p1[1], p2[1], p3[1], t),
    });
  }
}

export function pointAt(progress) {
  const index = ((Math.round(progress * center.length) % center.length) + center.length) % center.length;
  return center[index];
}

export function trackLength() {
  let length = 0;
  for (let index = 0; index < center.length; index += 1) {
    const next = center[(index + 1) % center.length];
    length += Math.hypot(next.x - center[index].x, next.y - center[index].y);
  }
  return length;
}

export function tangentAt(index) {
  const before = center[(index - 3 + center.length) % center.length];
  const after = center[(index + 3) % center.length];
  const angle = Math.atan2(after.y - before.y, after.x - before.x);
  return { angle, nx: -Math.sin(angle), ny: Math.cos(angle) };
}

export function nearest(x, y) {
  let bestDistanceSquared = Infinity;
  let bestIndex = 0;

  for (let i = 0; i < center.length; i += 1) {
    const point = center[i];
    const distanceSquared = (x - point.x) ** 2 + (y - point.y) ** 2;
    if (distanceSquared < bestDistanceSquared) {
      bestDistanceSquared = distanceSquared;
      bestIndex = i;
    }
  }

  return {
    index: bestIndex,
    progress: bestIndex / center.length,
    distance: Math.sqrt(bestDistanceSquared),
    ...tangentAt(bestIndex),
  };
}

export function atSide(progress, side = 1, offset = 150) {
  const index = Math.round(progress * center.length) % center.length;
  const point = center[index];
  const tangent = tangentAt(index);
  return {
    x: point.x + tangent.nx * offset * side,
    y: point.y + tangent.ny * offset * side,
  };
}

// Draw the complete course, then its fixed scenic dressing.
export function drawTrack(ctx) {
  drawTerrain(ctx);
  drawRoad(ctx);
  drawStartLine(ctx);
  drawCourseScenery(ctx);
}

function drawTerrain(ctx) {
  const gradient = ctx.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, '#c87d43');
  gradient.addColorStop(0.48, '#e8ae68');
  gradient.addColorStop(1, '#b9683c');
  ctx.fillStyle = gradient;
  ctx.fillRect(-5000, -5000, 10000, 10000);

  // Fine sand patches use fixed coordinates so captures are repeatable.
  for (let i = 0; i < 160; i += 1) {
    const x = (i * 337 + 83) % W;
    const y = (i * 197 + 61) % H;
    const rx = 13 + (i * 29) % 57;
    const ry = 5 + (i * 11) % 20;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(111,61,42,.09)' : 'rgba(255,222,159,.10)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (i % 9) * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }

  drawMesas(ctx);
}

function strokeCourse(ctx, width, color) {
  ctx.beginPath();
  center.forEach((point, index) => {
    if (index === 0) {
      ctx.moveTo(point.x, point.y);
    } else {
      ctx.lineTo(point.x, point.y);
    }
  });
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function drawRoad(ctx) {
  strokeCourse(ctx, 186, 'rgba(62,39,34,.32)');
  strokeCourse(ctx, 174, '#754632');
  strokeCourse(ctx, 158, '#e5c38d');
  strokeCourse(ctx, 142, '#30373b');
  drawKerbEdge(ctx, -76);
  drawKerbEdge(ctx, 76);
  strokeCourse(ctx, 3, 'rgba(241,226,193,.38)');
  drawCenterDashes(ctx);
  drawTireStacks(ctx);
}

// Alternating short strokes join end-to-end along each road edge.
function drawKerbEdge(ctx, offset) {
  const segmentLength = 5;
  for (let start = 0; start < center.length; start += segmentLength) {
    const end = (start + segmentLength) % center.length;
    const first = center[start];
    const last = center[end];
    const firstTangent = tangentAt(start);
    const lastTangent = tangentAt(end);
    const x1 = first.x + firstTangent.nx * offset;
    const y1 = first.y + firstTangent.ny * offset;
    const x2 = last.x + lastTangent.nx * offset;
    const y2 = last.y + lastTangent.ny * offset;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = Math.floor(start / segmentLength) % 2 === 0 ? '#e64c40' : '#fff0d1';
    ctx.lineWidth = 14;
    ctx.lineCap = 'butt';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x1, y1, 7, 0, Math.PI * 2);
    ctx.fillStyle = Math.floor(start / segmentLength) % 2 === 0 ? '#e64c40' : '#fff0d1';
    ctx.fill();
  }
}

function drawCenterDashes(ctx) {
  for (let i = 0; i < center.length; i += 11) {
    const first = center[i];
    const last = center[(i + 4) % center.length];
    ctx.beginPath();
    ctx.moveTo(first.x, first.y);
    ctx.lineTo(last.x, last.y);
    ctx.strokeStyle = 'rgba(244,229,198,.52)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 14]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawStartLine(ctx) {
  const point = center[0];
  const tangent = tangentAt(0);
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.rotate(tangent.angle);
  const roadHalfWidth = 71;
  const square = 13;
  const columns = Math.ceil((roadHalfWidth * 2) / square);
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < 2; row += 1) {
      ctx.fillStyle = (column + row) % 2 === 0 ? '#fff5dc' : '#252a2d';
      ctx.fillRect(-square + row * square, -roadHalfWidth + column * square, square, square);
    }
  }
  ctx.restore();
}

function drawMesas(ctx) {
  const mesas = [
    [90, 180, 170, 72], [850, 70, 210, 58], [2220, 180, 175, 80],
    [2240, 1120, 210, 85], [1730, 1510, 220, 72], [160, 1450, 190, 78],
    [860, 1200, 100, 42], [2110, 590, 86, 40], [120, 830, 110, 45],
  ];

  for (const [x, y, rx, ry] of mesas) {
    ctx.fillStyle = 'rgba(107,57,45,.22)';
    ctx.beginPath();
    ctx.ellipse(x + 8, y + 14, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a85b42';
    ctx.beginPath();
    ctx.moveTo(x - rx, y + ry * 0.5);
    ctx.lineTo(x - rx * 0.8, y - ry * 0.45);
    ctx.lineTo(x - rx * 0.32, y - ry * 0.68);
    ctx.lineTo(x - rx * 0.08, y - ry * 0.38);
    ctx.lineTo(x + rx * 0.48, y - ry * 0.66);
    ctx.lineTo(x + rx * 0.86, y - ry * 0.28);
    ctx.lineTo(x + rx, y + ry * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d17a50';
    ctx.fillRect(x - rx * 0.75, y - ry * 0.49, rx * 0.48, 5);
  }
}

function drawCourseScenery(ctx) {
  drawCactiAndScrub(ctx);
  drawRocks(ctx);
  drawGrandstand(ctx);
  drawGantry(ctx);
  drawBannerFlags(ctx);
  drawCloudWisps(ctx);
}

function drawCactiAndScrub(ctx) {
  // Fixed pattern, filtered away from the asphalt and kerb shoulder.
  for (let i = 0; i < 118; i += 1) {
    const x = (i * 191 + 107) % W;
    const y = (i * 263 + 149) % H;
    if (nearest(x, y).distance < 145) continue;
    const scale = 0.68 + (i % 5) * 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = i % 4 === 0 ? '#39765a' : '#32694f';
    ctx.fillRect(-5, -24, 10, 43);
    ctx.fillRect(-18, -12, 9, 20);
    ctx.fillRect(-18, -12, 9, -11);
    ctx.fillRect(9, -4, 9, 17);
    ctx.fillRect(9, -4, 9, -13);
    ctx.restore();
  }

  for (let i = 0; i < 190; i += 1) {
    const x = (i * 149 + 37) % W;
    const y = (i * 223 + 89) % H;
    if (nearest(x, y).distance < 130) continue;
    ctx.strokeStyle = i % 2 === 0 ? '#6c7849' : '#927543';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 4);
    ctx.lineTo(x - 3, y - 4);
    ctx.lineTo(x + 1, y + 3);
    ctx.lineTo(x + 8, y - 5);
    ctx.stroke();
  }
}

function drawRocks(ctx) {
  for (let i = 0; i < 80; i += 1) {
    const x = (i * 173 + 71) % W;
    const y = (i * 251 + 132) % H;
    if (nearest(x, y).distance < 135) continue;
    ctx.fillStyle = i % 2 ? '#a64f39' : '#80513c';
    ctx.beginPath();
    ctx.ellipse(x, y, 8 + (i % 15), 5 + (i % 8), (i % 5) * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTireStacks(ctx) {
  const apexes = [0.17, 0.2, 0.47, 0.52, 0.72, 0.76, 0.9];
  for (const progress of apexes) {
    const point = atSide(progress, 1, 102);
    for (let tire = 0; tire < 3; tire += 1) {
      ctx.fillStyle = '#232629';
      ctx.beginPath();
      ctx.arc(point.x + tire * 8, point.y - tire * 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#54595a';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawGrandstand(ctx) {
  const x = 760;
  const y = 190;
  ctx.fillStyle = 'rgba(48,35,32,.28)';
  ctx.fillRect(x - 12, y + 8, 330, 85);
  ctx.fillStyle = '#54423b';
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 62);
  ctx.lineTo(x + 28, y + 8);
  ctx.lineTo(x + 308, y + 8);
  ctx.lineTo(x + 328, y + 62);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d5a766';
  ctx.fillRect(x - 8, y + 59, 322, 10);

  for (let row = 0; row < 4; row += 1) {
    for (let seat = 0; seat < 25; seat += 1) {
      ctx.fillStyle = ['#f3d17b', '#61c9b1', '#e97457', '#f4eee0'][(seat + row) % 4];
      ctx.beginPath();
      ctx.arc(x + 15 + seat * 11, y + 20 + row * 10, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#fff0c8';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MESA MIRAGE  •  GRANDSTAND', x + 155, y - 4);
}

function drawGantry(ctx) {
  const start = center[0];
  const tangent = tangentAt(0);
  const normalX = tangent.nx;
  const normalY = tangent.ny;
  const left = { x: start.x + normalX * 94, y: start.y + normalY * 94 };
  const right = { x: start.x - normalX * 94, y: start.y - normalY * 94 };
  ctx.strokeStyle = '#3e302d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y);
  ctx.lineTo(left.x + tangent.nx * -20, left.y + tangent.ny * -20);
  ctx.lineTo(right.x + tangent.nx * -20, right.y + tangent.ny * -20);
  ctx.lineTo(right.x, right.y);
  ctx.stroke();
  ctx.fillStyle = '#263b3e';
  ctx.fillRect(start.x - 7, start.y - 104, 14, 29);
  ctx.fillStyle = '#f5d578';
  ctx.font = '900 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MESA MIRAGE RALLY', start.x, start.y - 84);
  ctx.fillStyle = '#e5b95e';
  ctx.fillRect(start.x - 92, start.y - 74, 184, 8);
}

function drawBannerFlags(ctx) {
  const flags = [0.035, 0.06, 0.085, 0.11, 0.14, 0.32, 0.35, 0.38, 0.82, 0.85];
  for (let i = 0; i < flags.length; i += 1) {
    const pole = atSide(flags[i], i % 2 === 0 ? -1 : 1, 116);
    ctx.fillStyle = '#47352e';
    ctx.fillRect(pole.x, pole.y - 43, 3, 45);
    ctx.fillStyle = ['#e75d48', '#f2cf69', '#4dbba5'][i % 3];
    ctx.beginPath();
    ctx.moveTo(pole.x + 3, pole.y - 42);
    ctx.lineTo(pole.x + 30, pole.y - 34);
    ctx.lineTo(pole.x + 3, pole.y - 25);
    ctx.closePath();
    ctx.fill();
  }
}

function drawCloudWisps(ctx) {
  for (const [x, y, width] of [[220, 340, 58], [1080, 170, 46], [1750, 1150, 64], [840, 1540, 52], [2300, 820, 48]]) {
    ctx.fillStyle = 'rgba(255,244,216,.13)';
    ctx.beginPath();
    ctx.ellipse(x, y, width, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
