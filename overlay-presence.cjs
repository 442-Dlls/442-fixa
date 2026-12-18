const FOCUS_GRACE_MS = 2500;
const MONITOR_GRACE_MS = 12000;

function createPresenceTracker() {
  let lastRunning = -Infinity;
  let lastActive = -Infinity;
  let sample = { running: false, active: false, error: true };

  function read(now) {
    const grace = sample.error ? MONITOR_GRACE_MS : FOCUS_GRACE_MS;
    return {
      running: sample.running || now - lastRunning < grace,
      active: sample.active || now - lastActive < grace,
      error: sample.error
    };
  }

  function update(value, now) {
    sample = { running: !value.error && !!value.running, active: !value.error && !!value.active, error: !!value.error };
    if (sample.running || sample.active) lastRunning = now;
    if (sample.active) lastActive = now;
    return read(now);
  }

  return { read, update };
}

function shouldShowOverlay(config, connection, now, compareUntil, testUntil) {
  if (!config.enabled || now < compareUntil) return false;
  if (now < testUntil) return true;
  return config.overlayMode === 'manual' ||
    (config.overlayMode === 'running' && connection.running) ||
    (config.overlayMode === 'focus' && connection.active);
}

module.exports = { createPresenceTracker, shouldShowOverlay };
