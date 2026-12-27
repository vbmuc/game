// ============================================================
// Chat (mit Geheimcode-Eingabe), Raum-Fenster und die Figuren
// der Freunde in der Welt
// ============================================================

import * as THREE from 'three';
import { createNet, cleanName, cleanText, cleanCode } from './net.js';
import { createPerson } from './people.js';

const NAME_KEY = 'scrapsort_name';

function nameTag(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 128, 34, 240);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
  sprite.scale.set(1.5, 0.38, 1);
  sprite.position.y = 2.35;
  return sprite;
}

// options: scene, getLocalPos(), onCommand(text) -> boolean, openPanel(), openChat(), closeChat()
export function setupFriends({ scene, getLocalPos, onCommand, openPanel, openChat, closeChat }) {
  const $ = (id) => document.getElementById(id);
  const log = $('chat-log');
  const input = $('chat-input');
  const figures = new Map(); // id -> { person, target, dig, phase }

  function addLine(text, name) {
    const line = document.createElement('div');
    line.className = name ? 'chat-line' : 'chat-line system';
    if (name) {
      const who = document.createElement('b');
      who.textContent = `${name}: `;
      line.appendChild(who);
    }
    line.appendChild(document.createTextNode(text));
    log.appendChild(line);
    while (log.children.length > 40) log.firstChild.remove();
    log.scrollTop = log.scrollHeight;
    setTimeout(() => line.classList.add('old'), 9000);
  }

  const net = createNet({
    onJoin(id, name) {
      const person = createPerson([...id].reduce((n, c) => n + c.charCodeAt(0), 0));
      person.group.add(nameTag(name));
      person.group.visible = false;
      scene.add(person.group);
      figures.set(id, { person, target: null, dig: false });
      renderPanel();
    },
    onLeave(id) {
      const f = figures.get(id);
      if (f) scene.remove(f.person.group);
      figures.delete(id);
      renderPanel();
    },
    onPos(id, pos) {
      const f = figures.get(id);
      if (!f) return;
      if (!f.target) {
        f.person.group.position.set(pos.x, pos.y, pos.z);
        f.person.group.visible = true;
      }
      f.target = pos;
    },
    onChat: (name, text) => addLine(text, name),
    onSystem: (text) => addLine(text),
    onStatus: () => renderPanel(),
  });

  // ---------- Raum-Fenster ----------
  const nameInput = $('friend-name');
  const codeInput = $('friend-code');
  const status = $('friend-status');
  try {
    nameInput.value = localStorage.getItem(NAME_KEY) || '';
  } catch (err) {
    /* ohne Speicher bleibt das Feld leer */
  }

  const inviteLink = () => `${location.origin}${location.pathname}?room=${net.state.room}`;

  function renderPanel() {
    const on = net.state.connected;
    $('friend-offline').style.display = on ? 'none' : '';
    $('friend-online').style.display = on ? '' : 'none';
    $('friend-badge').textContent = on ? `Raum ${net.state.room} · ${net.players.size + 1} Spieler` : '';
    if (!on) return;
    $('friend-room').textContent = net.state.room;
    $('friend-list').textContent = [`${net.state.name} (du)`, ...net.players.values()].join(', ');
  }

  async function connect(action) {
    const name = cleanName(nameInput.value);
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch (err) {
      /* nicht schlimm */
    }
    status.textContent = 'Verbinde …';
    $('friend-host').disabled = $('friend-join').disabled = true;
    try {
      await action(name);
      status.textContent = '';
    } catch (err) {
      status.textContent = err.type ? 'Verbindung fehlgeschlagen. Versuch es noch einmal.' : err.message;
    }
    $('friend-host').disabled = $('friend-join').disabled = false;
    renderPanel();
  }

  $('friend-host').addEventListener('click', () => connect((name) => net.host(name)));
  $('friend-join').addEventListener('click', () => connect((name) => net.join(codeInput.value, name)));
  $('friend-leave').addEventListener('click', () => net.leave());
  $('friend-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(inviteLink());
      status.textContent = 'Einladungslink kopiert.';
    } catch (err) {
      status.textContent = inviteLink();
    }
  });

  // ---------- Chat ----------
  function startTyping() {
    openChat();
    $('chat').classList.add('typing');
    input.focus();
  }
  function stopTyping() {
    if (!$('chat').classList.contains('typing')) return;
    $('chat').classList.remove('typing');
    input.value = '';
    input.blur();
    closeChat();
  }
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') stopTyping();
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const text = cleanText(input.value);
    stopTyping();
    // Geheimcode bleibt bei mir und wird nie an andere geschickt
    if (!text || onCommand(text)) return;
    if (!net.state.connected) {
      addLine('Noch niemand da. Mit [F] spielst du mit Freunden.');
      return;
    }
    addLine(text, net.state.name);
    net.sendChat(text);
  });
  input.addEventListener('blur', stopTyping);

  const invited = cleanCode(new URLSearchParams(location.search).get('room'));
  if (invited) {
    codeInput.value = invited;
    status.textContent = 'Du wurdest eingeladen: Namen eingeben und „Beitreten“ klicken.';
    setTimeout(openPanel, 0); // erst nach dem restlichen Spielstart
  }
  renderPanel();

  setInterval(() => net.sendPos(getLocalPos()), 100);

  function update(dt, elapsed) {
    for (const f of figures.values()) {
      if (!f.target) continue;
      const { group, legs, arms, body } = f.person;
      const p = group.position;
      const dist = Math.hypot(f.target.x - p.x, f.target.z - p.z);
      const k = dist > 8 ? 1 : Math.min(1, dt * 10);
      p.x += (f.target.x - p.x) * k;
      p.y += (f.target.y - p.y) * k;
      p.z += (f.target.z - p.z) * k;
      group.rotation.y = f.target.yaw + Math.PI;
      const swing = dist > 0.08 ? Math.sin(elapsed * 9) * 0.6 : 0;
      const chop = f.target.dig ? Math.sin(elapsed * 7.8) : 0;
      legs[0].rotation.x = swing;
      legs[1].rotation.x = -swing;
      body.rotation.x = f.target.dig ? 0.38 + chop * 0.14 : 0;
      arms[0].rotation.x = f.target.dig ? -0.9 + chop * 0.5 : -swing * 0.8;
      arms[1].rotation.x = f.target.dig ? -0.9 + chop * 0.6 : swing * 0.8;
    }
  }

  return {
    update,
    startTyping,
    positions: () => Array.from(figures.values(), (f) => f.person.group).filter((g) => g.visible).map((g) => g.position),
  };
}
