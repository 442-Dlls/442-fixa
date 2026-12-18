const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { startUpdater } = require('../updater.cjs');

test('downloads automatically and only installs after the game closes and settings are saved', async t => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: 0 });
  const updater = new EventEmitter();
  let checks = 0;
  let installs = 0;
  let playing = true;
  let canSave = false;
  const status = [];
  updater.checkForUpdates = async () => { checks++; updater.emit('update-downloaded'); };
  updater.quitAndInstall = (silent, restart) => {
    assert.equal(silent, true);
    assert.equal(restart, true);
    installs++;
  };
  const stop = startUpdater({ updater, canRestart: () => !playing, saveSettings: () => canSave,
    onStatus: message => status.push(message), onError: error => { throw error; } });
  t.after(stop);
  t.mock.timers.tick(10000);
  await Promise.resolve();
  assert.equal(checks, 1);
  assert.equal(updater.autoDownload, true);
  assert.equal(updater.allowPrerelease, false);
  assert.equal(updater.allowDowngrade, false);
  t.mock.timers.tick(60000);
  assert.equal(installs, 0);
  playing = false;
  for (let i = 0; i < 12; i++) t.mock.timers.tick(3000);
  assert.equal(installs, 0);
  assert.ok(status.includes('Atualização aguardando o salvamento das preferências.'));
  playing = true;
  t.mock.timers.tick(3000);
  playing = false;
  canSave = true;
  for (let i = 0; i < 12; i++) t.mock.timers.tick(3000);
  assert.equal(installs, 1);
  t.mock.timers.tick(60000);
  assert.equal(installs, 1);
});
