import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getRandomRespawnPosition } from '../src/Respawn.js';

test('selects each of the four map corners based on the random value', () => {
  const worldWidth = 2400;
  const worldHeight = 3200;
  const expected = [
    { x: 128, y: 128 },
    { x: worldWidth - 128, y: 128 },
    { x: 128, y: worldHeight - 128 },
    { x: worldWidth - 128, y: worldHeight - 128 },
  ];

  expected.forEach((corner, index) => {
    assert.deepEqual(getRandomRespawnPosition(worldWidth, worldHeight, () => index / 4), corner);
  });
});