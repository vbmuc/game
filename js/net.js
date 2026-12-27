// ============================================================
// Mit Freunden spielen: direkte Verbindung zwischen den Browsern
// (WebRTC über PeerJS). Wer den Raum erstellt, ist der Gastgeber
// und leitet Positionen und Chat an alle anderen weiter.
// Jeder behält seinen eigenen Spielstand.
// ============================================================

const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const PREFIX = 'vbmuc-scrapsort-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // ohne 0/O und 1/I
export const MAX_PLAYERS = 8;

export const cleanName = (name) => String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Gast';
export const cleanText = (text) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
export const cleanCode = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

function loadPeerJs() {
  if (window.Peer) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = PEERJS_URL;
    s.onload = resolve;
    s.onerror = () => {
      s.remove();
      reject(new Error('Verbindungsdienst nicht erreichbar.'));
    };
    document.head.appendChild(s);
  });
}

function cleanPos(m) {
  const { x, y, z, yaw } = m;
  if (![x, y, z, yaw].every(Number.isFinite)) return null;
  return { x, y, z, yaw, dig: !!m.dig };
}

// events: onJoin(id, name), onLeave(id), onPos(id, pos), onChat(name, text), onSystem(text), onStatus()
export function createNet(events) {
  let peer = null;
  let hostLink = null; // Gast: Verbindung zum Gastgeber
  const links = new Map(); // Gastgeber: id -> { conn, name, lastChat }
  const state = { room: null, isHost: false, name: 'Gast', connected: false };
  const players = new Map(); // id -> name (ohne mich selbst)

  const send = (conn, msg) => {
    if (conn?.open) conn.send(msg);
  };
  const broadcast = (msg, except) => {
    for (const [id, link] of links) if (id !== except) send(link.conn, msg);
  };
  const addPlayer = (id, name) => {
    players.set(id, name);
    events.onJoin(id, name);
  };
  const removePlayer = (id) => {
    if (!players.has(id)) return;
    const name = players.get(id);
    players.delete(id);
    events.onLeave(id);
    events.onSystem(`${name} ist gegangen.`);
  };

  function leave(silent = false) {
    const was = state.connected;
    state.room = null;
    state.connected = false;
    state.isHost = false;
    for (const id of [...players.keys()]) {
      players.delete(id);
      events.onLeave(id);
    }
    links.clear();
    hostLink = null;
    const old = peer;
    peer = null;
    old?.destroy();
    if (was && !silent) events.onSystem('Du hast den Raum verlassen.');
    events.onStatus();
  }

  function openPeer(id) {
    return new Promise((resolve, reject) => {
      const p = new window.Peer(id, window.__PEER_OPTS || {});
      const timer = setTimeout(() => {
        p.destroy();
        reject(new Error('Keine Antwort vom Verbindungsdienst.'));
      }, 12000);
      p.on('open', () => {
        clearTimeout(timer);
        resolve(p);
      });
      p.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });
    });
  }

  function acceptGuest(conn) {
    const id = conn.peer;
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      const link = links.get(id);
      if (msg.t === 'hi' && !link) {
        if (links.size >= MAX_PLAYERS - 1) {
          send(conn, { t: 'full' });
          return;
        }
        const name = cleanName(msg.name);
        send(conn, { t: 'welcome', players: [['host', state.name], ...players] });
        links.set(id, { conn, name, lastChat: 0 });
        broadcast({ t: 'join', id, name }, id);
        addPlayer(id, name);
        events.onSystem(`${name} ist beigetreten.`);
      } else if (link && msg.t === 'pos') {
        const pos = cleanPos(msg);
        if (!pos) return;
        events.onPos(id, pos);
        broadcast({ t: 'pos', id, ...pos }, id);
      } else if (link && msg.t === 'chat') {
        const text = cleanText(msg.text);
        if (!text || Date.now() - link.lastChat < 400) return;
        link.lastChat = Date.now();
        events.onChat(link.name, text);
        broadcast({ t: 'chat', name: link.name, text }, id);
      }
    });
    const drop = () => {
      if (!links.delete(id)) return;
      broadcast({ t: 'leave', id });
      removePlayer(id);
      events.onStatus();
    };
    conn.on('close', drop);
    conn.on('error', drop);
    conn.on('iceStateChanged', (s) => {
      if (s === 'disconnected' || s === 'failed') drop();
    });
  }

  async function host(name) {
    leave(true);
    await loadPeerJs();
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETTERS[n % LETTERS.length]).join('');
    peer = await openPeer(PREFIX + code);
    Object.assign(state, { room: code, isHost: true, connected: true, name: cleanName(name) });
    peer.on('connection', acceptGuest);
    events.onSystem(`Raum ${code} ist offen. Schick deinen Freunden den Code.`);
    events.onStatus();
    return code;
  }

  async function join(rawCode, name) {
    const code = cleanCode(rawCode);
    if (code.length !== 6) throw new Error('Der Raumcode hat 6 Zeichen.');
    leave(true);
    await loadPeerJs();
    peer = await openPeer(undefined);
    state.name = cleanName(name);
    const me = peer;
    await new Promise((resolve, reject) => {
      const conn = me.connect(PREFIX + code, { reliable: true });
      let done = false;
      const fail = (text) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        leave(true);
        reject(new Error(text));
      };
      const timer = setTimeout(() => fail('Keine Verbindung. Ist der Raum noch offen?'), 15000);
      me.on('error', (err) => fail(err.type === 'peer-unavailable' ? 'Diesen Raum gibt es nicht.' : 'Verbindung fehlgeschlagen.'));
      conn.on('open', () => conn.send({ t: 'hi', name: state.name }));
      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object' || peer !== me) return;
        if (msg.t === 'full') fail('Der Raum ist voll.');
        else if (msg.t === 'welcome') {
          done = true;
          clearTimeout(timer);
          hostLink = conn;
          Object.assign(state, { room: code, isHost: false, connected: true });
          for (const [id, n] of msg.players) addPlayer(String(id), cleanName(n));
          events.onSystem(`Du bist im Raum ${code}.`);
          events.onStatus();
          resolve();
        } else if (msg.t === 'join') {
          addPlayer(String(msg.id), cleanName(msg.name));
          events.onSystem(`${cleanName(msg.name)} ist beigetreten.`);
          events.onStatus();
        } else if (msg.t === 'leave') {
          removePlayer(String(msg.id));
          events.onStatus();
        } else if (msg.t === 'pos') {
          const pos = cleanPos(msg);
          if (pos) events.onPos(String(msg.id), pos);
        } else if (msg.t === 'chat') {
          events.onChat(cleanName(msg.name), cleanText(msg.text));
        }
      });
      const lost = () => {
        if (!done) return fail('Verbindung fehlgeschlagen.');
        if (peer !== me) return;
        leave(true);
        events.onSystem('Der Gastgeber hat den Raum geschlossen.');
      };
      conn.on('close', lost);
      conn.on('iceStateChanged', (s) => {
        if (s === 'disconnected' || s === 'failed') lost();
      });
    });
  }

  return {
    state,
    players,
    host,
    join,
    leave,
    sendPos(pos) {
      if (!state.connected) return;
      if (state.isHost) broadcast({ t: 'pos', id: 'host', ...pos });
      else send(hostLink, { t: 'pos', ...pos });
    },
    sendChat(text) {
      if (!state.connected) return;
      if (state.isHost) broadcast({ t: 'chat', name: state.name, text });
      else send(hostLink, { t: 'chat', text });
    },
  };
}
