'use strict';
// Fenster zum Exportieren/Importieren des Spielstands (normales HTML über dem Spielfeld,
// damit man den Code bequem kopieren und einfügen kann).
const Dialog = (() => {
  const $ = (id) => document.getElementById(id);
  const api = { open: false, show, close, init };
  let mode = null;

  function show(m) {
    mode = m;
    api.open = true;
    Input.clear();
    $('dlg').hidden = false;
    $('dlg-msg').textContent = '';
    const code = $('dlg-code');
    if (m === 'export') {
      $('dlg-title').textContent = 'Spielstand exportieren';
      $('dlg-text').textContent =
        'Kopiere diesen Code und füge ihn auf dem anderen Gerät unter Optionen → Stand importieren ein. Er eignet sich auch als Sicherung.';
      code.value = Save.exportCode();
      code.readOnly = true;
      $('dlg-ok').textContent = 'Kopieren';
      code.focus();
      code.select();
    } else {
      $('dlg-title').textContent = 'Spielstand importieren';
      $('dlg-text').textContent =
        'Füge hier deinen Code ein. Achtung: Der aktuelle Spielstand auf diesem Gerät wird dabei ersetzt.';
      code.value = '';
      code.readOnly = false;
      $('dlg-ok').textContent = 'Laden';
      code.focus();
    }
  }

  function close() {
    $('dlg').hidden = true;
    api.open = false;
    Input.clear();
    $('game').focus();
  }

  function copy(text) {
    const msg = $('dlg-msg');
    const done = () => (msg.textContent = 'Kopiert!');
    const manual = () => {
      $('dlg-code').select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      msg.textContent = ok ? 'Kopiert!' : 'Bitte den markierten Code selbst kopieren.';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, manual);
    else manual();
  }

  function ok() {
    const code = $('dlg-code');
    if (mode === 'export') {
      copy(code.value);
      return;
    }
    if (Save.importCode(code.value)) {
      $('dlg-msg').textContent = 'Spielstand geladen!';
      Audio8.play('buy');
      setTimeout(close, 900);
    } else {
      $('dlg-msg').textContent = 'Ungültiger Code. Bitte den ganzen Code einfügen.';
      Audio8.play('deny');
    }
  }

  function init() {
    $('dlg-ok').addEventListener('click', ok);
    $('dlg-close').addEventListener('click', close);
    $('dlg').addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    });
  }

  return api;
})();
