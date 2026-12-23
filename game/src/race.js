// Deterministic kart roster, race setup, AI and player physics.
import { center, nearest, pointAt, tangentAt } from './track.js';

export const drivers = [
  { name: 'YOU', color: '#39d6ce', skill: 1.0, offset: -0.018 },
  { name: 'Roxy', color: '#ff6557', skill: 0.96, offset: 0.025 },
  { name: 'Cactus Jack', color: '#f4c249', skill: 0.92, offset: -0.042 },
  { name: 'Vega', color: '#b58cff', skill: 0.99, offset: 0.052 },
  { name: 'Dusty', color: '#75d36d', skill: 0.89, offset: -0.066 },
  { name: 'Sol', color: '#ff9e52', skill: 0.94, offset: 0.073 },
  { name: 'Mako', color: '#68a9ff', skill: 0.91, offset: -0.091 },
  { name: 'Juniper', color: '#f184b9', skill: 0.9, offset: 0.105 },
];

export const itemTypes = Object.freeze(['turbo', 'bubble', 'oil', 'bee']);

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function random(state) {
  state.seed = (state.seed * 1664525 + 1013904223) >>> 0;
  return state.seed / 4294967296;
}

function makeKart(driver, id) {
  return {
    id,
    ...driver,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: 0,
    progress: 0,
    lap: 0,
    place: id + 1,
    finished: false,
    finishTime: 0,
    shield: 0,
    spin: 0,
    boost: 0,
    aiTimer: 1.5 + id * 0.7,
  };
}

export function newRace(seed = 4237) {
  const state = {
    seed,
    karts: drivers.map(makeKart),
    items: [],
    effects: [],
    skids: [],
    phase: 'title',
    elapsed: 0,
    countdown: 3,
    goFlash: 0,
    lapTimes: [],
    bestLap: null,
    finishOrder: [],
    playerItem: null,
    drifting: false,
    drift: 0,
    shake: 0,
    muted: false,
    paused: false,
    scene: '',
    lastLap: 0,
    finalLap: false,
  };

  for (let i = 0; i < 9; i += 1) {
    const progress = (0.055 + i * 0.101) % 1;
    const point = pointAt(progress);
    state.items.push({ x: point.x, y: point.y, alive: true, timer: 0 });
  }

  stagePackAtGrid(state);
  return state;
}

function placeKartAtProgress(kart, progress, lateralOffset = 0) {
  const point = pointAt(progress);
  const index = Math.round(progress * center.length) % center.length;
  const tangent = tangentAt(index);
  kart.x = point.x + tangent.nx * lateralOffset;
  kart.y = point.y + tangent.ny * lateralOffset;
  kart.angle = tangent.angle;
  kart.progress = ((progress % 1) + 1) % 1;
  kart.vx = 0;
  kart.vy = 0;
}

function stagePackAtGrid(state) {
  // Player starts fourth; remaining drivers fill the two-column grid in order.
  const slots = [3, 0, 1, 2, 4, 5, 6, 7];
  state.karts.forEach((kart, index) => {
    const slot = slots[index];
    const row = Math.floor(slot / 2);
    const column = slot % 2;
    const progress = 0.992 - row * 0.014 + (column === 1 ? 0.004 : 0);
    const lateral = column === 0 ? -31 : 31;
    placeKartAtProgress(kart, progress, lateral);
  });
}

// Query-string scenes are frozen, fully deterministic capture compositions.
export function startRace(state, scene = '') {
  state.scene = scene;
  state.paused = false;
  state.effects.length = 0;
  state.skids.length = 0;
  state.countdown = scene === 'grid' ? 2.65 : 0;
  state.phase = scene === 'grid' ? 'countdown' : scene === 'finish' ? 'results' : 'race';
  state.elapsed = scene === 'finish' ? 136.2 : scene === 'items' ? 126.4 : scene === 'race' ? 82.6 : 0;
  state.lastLap = scene === 'items' ? 84.3 : 42.1;
  state.finalLap = scene === 'items';
  state.goFlash = 0;
  state.bestLap = scene === 'grid' ? null : 41.82;

  if (scene === 'grid') {
    stagePackAtGrid(state);
    const gridPlaces = [4, 1, 2, 3, 5, 6, 7, 8];
    state.karts.forEach((kart) => {
      kart.lap = 0;
      kart.place = gridPlaces[kart.id];
    });
    state.playerItem = null;
    return;
  }

  if (scene === 'race') {
    stageRaceScene(state);
    return;
  }

  if (scene === 'items') {
    stageItemsScene(state);
    return;
  }

  if (scene === 'finish') {
    stageFinishScene(state);
    return;
  }

  stagePackAtGrid(state);
}

function stageRaceScene(state) {
  const progressByKart = [0.575, 0.617, 0.596, 0.558, 0.534, 0.638, 0.508, 0.661];
  const places = [4, 1, 3, 2, 5, 6, 7, 8];

  state.karts.forEach((kart, index) => {
    const progress = progressByKart[index];
    placeKartAtProgress(kart, progress, kart.offset * 360);
    kart.lap = 1;
    kart.place = places[index];
    kart.vx = Math.cos(kart.angle) * 175;
    kart.vy = Math.sin(kart.angle) * 175;
  });

  state.karts[0].boost = 0.6;
  state.drifting = true;
  state.drift = 0.78;
  state.playerItem = null;
  state.skids.push(
    { x: state.karts[0].x - 28, y: state.karts[0].y + 17, life: 1.5 },
    { x: state.karts[0].x - 48, y: state.karts[0].y + 25, life: 1.7 },
  );
  state.effects.push({ type: 'dust', x: state.karts[0].x - 42, y: state.karts[0].y + 22, life: 1.2 });
  stageVisibleItemBoxes(state, [0.635, 0.668, 0.698]);
}

function stageItemsScene(state) {
  const progressByKart = [0.735, 0.775, 0.707, 0.806, 0.675, 0.839, 0.647, 0.865];
  const places = [4, 2, 5, 1, 6, 3, 7, 8];

  state.karts.forEach((kart, index) => {
    placeKartAtProgress(kart, progressByKart[index], kart.offset * 330);
    kart.lap = 2;
    kart.place = places[index];
    kart.vx = Math.cos(kart.angle) * 190;
    kart.vy = Math.sin(kart.angle) * 190;
  });

  const player = state.karts[0];
  player.shield = 1;
  player.boost = 1.4;
  state.playerItem = 'turbo';
  state.drifting = true;
  state.drift = 1;
  state.effects.push(
    { type: 'oil', x: player.x - Math.cos(player.angle) * 100, y: player.y - Math.sin(player.angle) * 100, life: 8 },
    { type: 'bee', x: state.karts[3].x - 46, y: state.karts[3].y - 22, life: 8, targetId: 3 },
    { type: 'dust', x: player.x - 37, y: player.y + 16, life: 1.5 },
  );
  stageVisibleItemBoxes(state, [0.802, 0.835, 0.88]);
}

function stageFinishScene(state) {
  const times = [136.2, 133.7, 134.1, 135.0, 137.2, 136.5, 138.6, 139.4];
  const finishOrder = times
    .map((time, id) => ({ id, time }))
    .sort((a, b) => a.time - b.time)
    .map((entry) => entry.id);

  state.finishOrder = finishOrder;
  state.karts.forEach((kart, index) => {
    placeKartAtProgress(kart, 0.48 + index * 0.012, kart.offset * 300);
    kart.lap = 3;
    kart.finished = true;
    kart.finishTime = times[index];
    kart.place = finishOrder.indexOf(index) + 1;
  });

  state.bestLap = 41.82;
  state.lapTimes = [45.11, 43.36, 41.82];
  state.karts[0].finished = true;
  state.effects.push({ type: 'confetti', x: state.karts[0].x, y: state.karts[0].y, life: 8 });
}

function stageVisibleItemBoxes(state, progressList) {
  state.items.forEach((box) => {
    box.alive = false;
    box.timer = 0;
  });
  for (const progress of progressList) {
    const point = pointAt(progress);
    state.items.push({ x: point.x, y: point.y, alive: true, timer: 0 });
  }
}

export function update(state, dt, input) {
  if (state.paused || state.phase === 'title' || state.phase === 'results') return;
  if (state.scene === 'race' || state.scene === 'items') return;

  state.elapsed += dt;
  state.shake = Math.max(0, state.shake - dt * 24);
  state.goFlash = Math.max(0, state.goFlash - dt);

  if (state.phase === 'countdown') {
    state.countdown -= dt;
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.goFlash = 1.15;
    }
    return;
  }

  updatePlayer(state, dt, input);
  updateRivals(state, dt);
  resolveItemEffects(state);
  resolveKartContacts(state);
  updateLaps(state);
  updateItemBoxes(state, dt);
  ageEffects(state, dt);
  updatePlaces(state);
}

function updatePlayer(state, dt, input) {
  const player = state.karts[0];
  const wasDrifting = state.drifting;
  const speed = Math.hypot(player.vx, player.vy);
  state.drifting = Boolean(input.drift) && speed > 0.8;

  const throttle = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  const steering = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (state.drifting) state.drift = clamp(state.drift + dt * (0.35 + speed * 0.13), 0, 1);

  if (wasDrifting && !state.drifting && state.drift > 0.17) {
    player.boost = Math.max(player.boost, 1.2 + state.drift * 2.1);
    state.drift = 0;
    state.effects.push({ type: 'burst', x: player.x, y: player.y, life: 0.65 });
  }

  player.boost = Math.max(0, player.boost - dt);
  player.angle += steering * dt * (1.45 + speed * 0.032) * (state.drifting ? 1.4 : 1);
  const acceleration = throttle * (throttle > 0 ? 330 : 210) + (player.boost > 0 ? 190 : 0);
  player.vx += Math.cos(player.angle) * acceleration * dt;
  player.vy += Math.sin(player.angle) * acceleration * dt;

  const road = nearest(player.x, player.y);
  const offRoad = road.distance > 82;
  const drag = offRoad ? 0.87 : 0.982;
  player.vx *= Math.pow(drag, dt * 60);
  player.vy *= Math.pow(drag, dt * 60);
  if (offRoad) {
    player.vx *= 0.95;
    player.vy *= 0.95;
  }

  const maxSpeed = player.boost > 0 ? 380 : state.drifting ? 245 : 300;
  const currentSpeed = Math.hypot(player.vx, player.vy);
  if (currentSpeed > maxSpeed) {
    player.vx *= maxSpeed / currentSpeed;
    player.vy *= maxSpeed / currentSpeed;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (state.drifting && speed > 1.5 && Math.floor(state.elapsed * 13) !== Math.floor((state.elapsed - dt) * 13)) {
    state.skids.push({
      x: player.x - Math.cos(player.angle) * 22,
      y: player.y - Math.sin(player.angle) * 22,
      life: 2.2,
    });
  }
}

function updateRivals(state, dt) {
  for (let index = 1; index < state.karts.length; index += 1) {
    const kart = state.karts[index];
    if (kart.finished) continue;

    const road = nearest(kart.x, kart.y);
    const target = pointAt(road.progress + 0.014 + kart.offset);
    const dx = target.x - kart.x;
    const dy = target.y - kart.y;
    const desiredAngle = Math.atan2(dy, dx);
    let angleDifference = Math.atan2(
      Math.sin(desiredAngle - kart.angle),
      Math.cos(desiredAngle - kart.angle),
    );
    let blocked = false;

    for (const other of state.karts) {
      if (other === kart || other.finished) continue;
      const distance = Math.hypot(other.x - kart.x, other.y - kart.y);
      if (distance < 68 && distance > 0) {
        blocked = true;
        angleDifference += Math.sign(kart.id - other.id || 1) * 0.4;
      }
    }

    kart.angle += clamp(angleDifference, -2.1, 2.1) * dt * (2.8 + kart.skill);
    const targetSpeed = 164 + kart.skill * 58 + (blocked ? 18 : 0);
    const currentSpeed = Math.hypot(kart.vx, kart.vy);
    const power = clamp((targetSpeed - currentSpeed) * 2.3, -100, 165);
    kart.vx += Math.cos(kart.angle) * power * dt;
    kart.vy += Math.sin(kart.angle) * power * dt;
    kart.vx *= 0.99;
    kart.vy *= 0.99;
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;

    if (kart.spin > 0) {
      kart.spin -= dt;
      kart.angle += dt * 8;
      kart.vx *= 0.94;
      kart.vy *= 0.94;
    }

    kart.aiTimer -= dt;
    if (kart.aiTimer <= 0) {
      kart.aiTimer = 2.8 + random(state) * 4.5;
      if (random(state) < 0.34) kart.boost = 1.25;
    }
    kart.boost = Math.max(0, kart.boost - dt);
  }
}

function resolveItemEffects(state) {
  for (const effect of state.effects) {
    if (effect.type !== 'oil') continue;
    for (const kart of state.karts) {
      if (kart.id === 0 || kart.finished) continue;
      if (Math.hypot(kart.x - effect.x, kart.y - effect.y) > 27) continue;
      if (kart.shield > 0) {
        kart.shield = 0;
      } else {
        kart.spin = 1.15;
        kart.vx *= 0.35;
        kart.vy *= 0.35;
      }
      effect.life = 0;
      state.shake = Math.max(state.shake, 2);
    }
  }
}

function resolveKartContacts(state) {
  for (let first = 0; first < state.karts.length; first += 1) {
    for (let second = first + 1; second < state.karts.length; second += 1) {
      const a = state.karts[first];
      const b = state.karts[second];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (distance >= 34 || distance <= 0.01) continue;

      const nx = dx / distance;
      const ny = dy / distance;
      const push = (34 - distance) * 0.52;
      a.x -= nx * push;
      b.x += nx * push;
      a.y -= ny * push;
      b.y += ny * push;
      a.vx -= nx * 28;
      b.vx += nx * 28;
      a.vy -= ny * 28;
      b.vy += ny * 28;
      if (a.id === 0 || b.id === 0) state.shake = Math.max(state.shake, 4);
    }
  }
}

export function updateLaps(state) {
  for (const kart of state.karts) {
    const road = nearest(kart.x, kart.y);
    if (road.distance >= 78) continue;
    const previousProgress = kart.progress;
    kart.progress = road.progress;
    if (previousProgress <= 0.92 || road.progress >= 0.08 || Math.hypot(kart.vx, kart.vy) <= 25) continue;

    kart.lap += 1;
    if (kart.id === 0) {
      const lapTime = state.elapsed - state.lastLap;
      state.lapTimes.push(lapTime);
      state.bestLap = state.bestLap === null ? lapTime : Math.min(state.bestLap, lapTime);
      state.lastLap = state.elapsed;
      if (kart.lap === 2) state.finalLap = true;
      if (kart.lap >= 3) {
        kart.finished = true;
        kart.finishTime = state.elapsed;
        state.finishOrder.push(kart.id);
        state.phase = 'results';
        state.goFlash = 0;
        state.effects.push({ type: 'confetti', x: kart.x, y: kart.y, life: 4 });
      }
    } else if (kart.lap >= 3) {
      kart.finished = true;
      kart.finishTime = state.elapsed;
      state.finishOrder.push(kart.id);
    }
  }
}

function updateItemBoxes(state, dt) {
  const player = state.karts[0];
  for (const box of state.items) {
    if (!box.alive) {
      box.timer -= dt;
      if (box.timer <= 0) box.alive = true;
      continue;
    }
    if (Math.hypot(player.x - box.x, player.y - box.y) >= 34) continue;
    box.alive = false;
    box.timer = 5.5;
    state.playerItem = itemTypes[Math.floor(random(state) * itemTypes.length)];
    state.effects.push({ type: 'pickup', x: box.x, y: box.y, life: 0.65 });
  }
}

function ageEffects(state, dt) {
  for (const effect of state.effects) effect.life -= dt;
  state.effects = state.effects.filter((effect) => effect.life > 0);
  for (const skid of state.skids) skid.life -= dt;
  state.skids = state.skids.filter((skid) => skid.life > 0);
}

function updatePlaces(state) {
  for (const kart of state.karts) {
    kart.place = 1 + state.karts.filter((other) => (
      other.lap > kart.lap || (other.lap === kart.lap && other.progress > kart.progress)
    )).length;
  }
}

export function useItem(state) {
  const item = state.playerItem;
  if (!item || state.phase !== 'race') return;
  state.playerItem = null;
  const player = state.karts[0];

  if (item === 'turbo') {
    player.boost = 2.7;
    state.effects.push({ type: 'burst', x: player.x, y: player.y, life: 0.7 });
  } else if (item === 'bubble') {
    player.shield = 1;
    state.effects.push({ type: 'shield', x: player.x, y: player.y, life: 1.1 });
  } else if (item === 'oil') {
    state.effects.push({
      type: 'oil',
      x: player.x - Math.cos(player.angle) * 56,
      y: player.y - Math.sin(player.angle) * 56,
      life: 7,
    });
  } else if (item === 'bee') {
    const target = state.karts
      .filter((kart) => kart.id !== 0 && !kart.finished)
      .sort((a, b) => (b.lap + b.progress) - (a.lap + a.progress))[0];
    if (target) {
      target.spin = 1.2;
      target.vx *= 0.4;
      target.vy *= 0.4;
      state.effects.push({ type: 'bee', x: target.x, y: target.y, life: 1.1, targetId: target.id });
    }
  }
}

export function standings(state) {
  return [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.lap - a.lap || b.progress - a.progress;
  });
}
