// ------------------------------------------------------------
// ENTWICKLER-TESTCODE – nur zum Testen!
// Vor der Veröffentlichung DEV_MODE auf false setzen.
//
// Im Spiel "toplux" tippen: alles wird freigeschaltet.
// Nochmal "toplux" tippen: alter Spielstand kommt zurück.
// ------------------------------------------------------------

const DEV_MODE = true;
const DEV_CODE = 'toplux'; // enthält bewusst keine Steuerungstasten

export function setupDevMode({ saveKey, unlockAll, saveGame, showToast }) {
  const backupKey = `${saveKey}_dev_backup`;
  let typed = '';
  let restoring = false;

  function toggle() {
    try {
      const backup = localStorage.getItem(backupKey);
      if (backup === null) {
        saveGame();
        const current = localStorage.getItem(saveKey);
        if (current === null) throw new Error('kein Spielstand');
        localStorage.setItem(backupKey, current);
        unlockAll();
        saveGame();
        showToast('Testmodus an: alles freigeschaltet. Reisen über [M].', 'ok');
      } else {
        restoring = true; // verhindert, dass der Teststand zurückgeschrieben wird
        localStorage.setItem(saveKey, backup);
        localStorage.removeItem(backupKey);
        location.reload();
      }
    } catch (err) {
      showToast('Testmodus nicht möglich: Speichern ist blockiert.', 'bad');
    }
  }

  if (DEV_MODE) {
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-DEV_CODE.length);
      if (typed === DEV_CODE) {
        typed = '';
        toggle();
      }
    });
  }

  return {
    isRestoring: () => restoring,
    clearBackup: () => localStorage.removeItem(backupKey),
  };
}
