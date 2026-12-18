const CHECK_INTERVAL = 60 * 60 * 1000;
const FIRST_CHECK_DELAY = 10 * 1000;
const INSTALL_IDLE_DELAY = 30 * 1000;

// NSIS downloads and validates the update using the GitHub release metadata.
// Wait until the monitor confirms the game has been closed before restarting.
function startUpdater({ updater, canRestart, saveSettings, onStatus, onError = console.warn }) {
  let checkInProgress = false;
  let downloaded = false;
  let installing = false;
  let idleSince = null;

  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = false;
  updater.allowPrerelease = false;
  updater.allowDowngrade = false;

  function reportError(error) {
    if (installing) {
      installing = false;
      idleSince = null;
    }
    onStatus('Não foi possível atualizar. Nova tentativa automática em breve.');
    onError(error);
  }

  updater.on('checking-for-update', () => onStatus('Verificando atualizações…'));
  updater.on('update-available', () => onStatus('Baixando atualização…'));
  updater.on('update-not-available', () => onStatus('442 atualizado'));
  updater.on('update-downloaded', () => {
    downloaded = true;
    idleSince = null;
    onStatus('Atualização pronta. Aguardando o FiveM fechar.');
  });
  updater.on('error', reportError);

  async function check() {
    if (checkInProgress || downloaded || installing) return;
    checkInProgress = true;
    try {
      const result = await updater.checkForUpdates();
      if (result?.downloadPromise) await result.downloadPromise;
    } catch (error) {
      reportError(error);
    } finally {
      checkInProgress = false;
    }
  }

  function tick() {
    if (!downloaded || installing) return;
    if (!canRestart()) {
      idleSince = null;
      return;
    }
    if (idleSince === null) idleSince = Date.now();
    if (Date.now() - idleSince < INSTALL_IDLE_DELAY) return;
    if (!saveSettings()) {
      onStatus('Atualização aguardando o salvamento das preferências.');
      idleSince = null;
      return;
    }
    installing = true;
    onStatus('Instalando atualização…');
    try {
      updater.quitAndInstall(true, true);
    } catch (error) {
      installing = false;
      idleSince = null;
      reportError(error);
    }
  }

  const first = setTimeout(check, FIRST_CHECK_DELAY);
  const periodic = setInterval(check, CHECK_INTERVAL);
  const install = setInterval(tick, 3000);

  return () => {
    clearTimeout(first);
    clearInterval(periodic);
    clearInterval(install);
  };
}

module.exports = { startUpdater };
