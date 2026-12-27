// ------------------------------------------------------------
// ENTWICKLER-TESTCODE – nur zum Testen!
// Vor der Veröffentlichung DEV_MODE auf false setzen.
//
// Im Spiel den Chat mit [Enter] öffnen und "toplux" senden: alles wird freigeschaltet.
// Nochmal "toplux" senden: alter Spielstand kommt zurück.
// ------------------------------------------------------------

const DEV_MODE = true;
const DEV_CODE = 'toplux'; // enthält bewusst keine Steuerungstasten

export function setupDevMode({ saveKey, unlockAll, saveGame, showToast }) {
  const backupKey = `${saveKey}_dev_backup`;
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
        showToast('Testmodus an: alles freigeschaltet.', 'ok');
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

  // Gibt true zurück, wenn der Chat-Text der Geheimcode war
  function tryCode(text) {
    if (!DEV_MODE || text.trim().toLowerCase() !== DEV_CODE) return false;
    toggle();
    return true;
  }

  return {
    tryCode,
    isRestoring: () => restoring,
    clearBackup: () => localStorage.removeItem(backupKey),
  };
}
