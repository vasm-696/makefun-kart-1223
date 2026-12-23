import assert from 'node:assert/strict';
import { center, nearest, pointAt, tangentAt, trackLength } from '../game/src/track.js';
import { itemTypes, newRace, startRace, updateLaps } from '../game/src/race.js';

assert.ok(center.length > 100, 'track has a detailed sampled spline');
for (const point of center) {
  assert.ok(Number.isFinite(point.x) && Number.isFinite(point.y), 'spline coordinates are finite');
}
assert.deepEqual(pointAt(1), pointAt(0), 'the sampled course closes at its start');

const length = trackLength();
assert.ok(length >= 4000 && length <= 12000, `track length is sane (${length})`);

const grid = newRace(1);
startRace(grid, 'grid');
assert.equal(grid.karts[0].place, 4, 'player occupies the fourth grid slot');
for (const kart of grid.karts) {
  assert.ok(kart.progress > 0.94 && kart.progress < 1, 'grid slot is behind the start line');
  const direction = tangentAt(Math.round(kart.progress * center.length) % center.length).angle;
  const angleError = Math.atan2(Math.sin(kart.angle - direction), Math.cos(kart.angle - direction));
  assert.ok(Math.abs(angleError) < 1e-9, 'grid kart follows the course tangent');
}

const state = newRace(1);
const player = state.karts[0];
player.progress = 0.95;
const nextPoint = pointAt(0.02);
player.x = nextPoint.x;
player.y = nextPoint.y;
player.vx = 100;
player.vy = 0;
state.elapsed = 42;
state.lastLap = 0;
updateLaps(state);
assert.equal(player.lap, 1, 'crossing the start line advances one lap');
assert.ok(player.progress < 0.08, 'nearest progress follows the point after the line');

assert.deepEqual([...itemTypes].sort(), ['bee', 'bubble', 'oil', 'turbo']);
console.log(`Smoke test passed: ${center.length} spline samples, ${Math.round(length)} track units, lap crossing, 4 item types.`);
