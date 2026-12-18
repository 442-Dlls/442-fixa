const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createPresenceTracker, shouldShowOverlay } = require('../overlay-presence.cjs');

const inGame = { running: true, active: true, error: false };
const outOfFocus = { running: true, active: false, error: false };
const stopped = { running: false, active: false, error: false };
const focus = { enabled: true, overlayMode: 'focus' };

test('brief focus changes do not hide the crosshair but sustained focus loss does', () => {
  const presence = createPresenceTracker();
  assert.equal(presence.update(inGame, 100).active, true);
  assert.equal(presence.update(outOfFocus, 750).active, true);
  assert.equal(presence.update(inGame, 1400).active, true);
  assert.equal(presence.update(outOfFocus, 2000).active, true);
  assert.equal(presence.read(3900).active, false);
  assert.equal(presence.read(3900).running, true);
});

test('temporary detector failures keep the crosshair visible and recover without user action', () => {
  const presence = createPresenceTracker();
  presence.update(inGame, 1000);
  const unknown = presence.update({ error: true }, 8000);
  assert.deepEqual(unknown, { running: true, active: true, error: true });
  assert.equal(shouldShowOverlay(focus, unknown, 8000, 0, 0), true);
  assert.equal(presence.update(inGame, 10000).error, false);
  presence.update({ error: true }, 16000);
  assert.equal(presence.read(22000).active, false);
  assert.equal(presence.read(22000).running, false);
});

test('the running mode tolerates process restarts without showing indefinitely after exit', () => {
  const presence = createPresenceTracker();
  const running = { enabled: true, overlayMode: 'running' };
  presence.update(inGame, 1000);
  assert.equal(shouldShowOverlay(running, presence.update(stopped, 1500), 1500, 0, 0), true);
  assert.equal(shouldShowOverlay(running, presence.read(3500), 3500, 0, 0), false);
});

test('manual disable, temporary comparison, native mode and explicit tests retain their behavior', () => {
  assert.equal(shouldShowOverlay({ ...focus, enabled: false }, inGame, 100, 0, 1000), false);
  assert.equal(shouldShowOverlay(focus, inGame, 100, 1000, 1000), false);
  assert.equal(shouldShowOverlay({ ...focus, overlayMode: 'manual' }, stopped, 100, 0, 0), true);
  assert.equal(shouldShowOverlay({ ...focus, overlayMode: 'native' }, inGame, 100, 0, 0), false);
  assert.equal(shouldShowOverlay({ ...focus, overlayMode: 'native' }, inGame, 100, 0, 200), true);
});
