// Serveur du jeu de l'imposteur : salons de 5 joueurs, rôles attribués par le serveur.
// Aucune dépendance : Node.js seul. Lancer avec `node server.js` (port 3000 ou $PORT).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const MAX = 5;
const rooms = new Map(); // code -> salon

const rnd = n => crypto.randomInt(n);
const token = () => crypto.randomBytes(16).toString('hex');

function newCode() {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let c;
  do { c = Array.from({ length: 4 }, () => L[rnd(L.length)]).join(''); } while (rooms.has(c));
  return c;
}

function cleanName(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 16);
}

// Ce que voit un joueur : jamais le rôle des autres.
function viewFor(room, p) {
  const v = {
    code: room.code,
    phase: room.phase,
    round: room.round,
    me: p.id,
    host: room.hostId,
    max: MAX,
    players: room.players.map(x => ({ id: x.id, name: x.name, online: x.streams.size > 0, voted: room.votes.has(x.id) })),
  };
  if (room.phase !== 'lobby') v.role = p.id === room.impId ? 'imposteur' : 'innocent';
  if (room.phase === 'roles') v.myVote = room.votes.get(p.id) || null;
  if (room.phase === 'reveal') {
    v.impostor = room.impId;
    v.votes = Object.fromEntries(room.votes);
  }
  return v;
}

function push(room) {
  room.touched = Date.now();
  for (const p of room.players) {
    const data = `data: ${JSON.stringify(viewFor(room, p))}\n\n`;
    for (const res of p.streams) res.write(data);
  }
}

function send(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise(resolve => {
    let b = '';
    req.on('data', c => { b += c; if (b.length > 1e4) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(b || '{}')); } catch { resolve({}); } });
  });
}

function auth(body) {
  const room = rooms.get(String(body.code || '').toUpperCase());
  if (!room) return {};
  const p = room.players.find(x => x.token === body.token);
  return { room, p };
}

const actions = {
  create(body) {
    const name = cleanName(body.name);
    if (!name) return [400, { error: 'Entre ton pseudo.' }];
    const code = newCode();
    const p = { id: token().slice(0, 8), token: token(), name, streams: new Set() };
    rooms.set(code, { code, players: [p], hostId: p.id, phase: 'lobby', impId: null, round: 0, votes: new Map(), touched: Date.now() });
    return [200, { code, token: p.token }];
  },
  join(body) {
    const name = cleanName(body.name);
    const room = rooms.get(String(body.code || '').toUpperCase().trim());
    if (!name) return [400, { error: 'Entre ton pseudo.' }];
    if (!room) return [404, { error: 'Aucune partie avec ce code.' }];
    if (room.phase !== 'lobby') return [409, { error: 'La partie a déjà commencé.' }];
    if (room.players.length >= MAX) return [409, { error: 'La partie est pleine (5 joueurs).' }];
    if (room.players.some(x => x.name.toLowerCase() === name.toLowerCase())) return [409, { error: 'Ce pseudo est déjà pris dans cette partie.' }];
    const p = { id: token().slice(0, 8), token: token(), name, streams: new Set() };
    room.players.push(p);
    push(room);
    return [200, { code: room.code, token: p.token }];
  },
  start(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut lancer.' }];
    if (room.phase === 'roles') return [409, { error: 'Manche déjà en cours.' }];
    if (room.players.length !== MAX) return [409, { error: `Il faut exactement ${MAX} joueurs.` }];
    room.impId = room.players[rnd(room.players.length)].id;
    room.phase = 'roles';
    room.round++;
    room.votes = new Map();
    push(room);
    return [200, { ok: true }];
  },
  vote(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (room.phase !== 'roles') return [409, { error: 'Pas de vote en cours.' }];
    if (body.target === p.id || !room.players.some(x => x.id === body.target)) return [400, { error: 'Vote invalide.' }];
    room.votes.set(p.id, body.target);
    if (room.votes.size === room.players.length) room.phase = 'reveal';
    push(room);
    return [200, { ok: true }];
  },
  reveal(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut révéler.' }];
    if (room.phase !== 'roles') return [409, { error: 'Rien à révéler.' }];
    room.phase = 'reveal';
    push(room);
    return [200, { ok: true }];
  },
  lobby(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut faire ça.' }];
    room.phase = 'lobby';
    room.impId = null;
    room.votes = new Map();
    push(room);
    return [200, { ok: true }];
  },
  leave(body) {
    const { room, p } = auth(body);
    if (!p) return [200, { ok: true }];
    for (const res of p.streams) res.end();
    room.players = room.players.filter(x => x !== p);
    if (!room.players.length) { rooms.delete(room.code); return [200, { ok: true }]; }
    if (room.hostId === p.id) room.hostId = room.players[0].id;
    if (room.phase !== 'lobby') { room.phase = 'lobby'; room.impId = null; room.votes = new Map(); }
    push(room);
    return [200, { ok: true }];
  },
};

function events(req, res, url) {
  const { room, p } = auth({ code: url.searchParams.get('code'), token: url.searchParams.get('token') });
  if (!p) return send(res, 403, { error: 'Session invalide.' });
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write('retry: 2000\n\n');
  p.streams.add(res);
  push(room);
  const ping = setInterval(() => res.write(': ping\n\n'), 20000);
  req.on('close', () => {
    clearInterval(ping);
    p.streams.delete(res);
    if (rooms.get(room.code) === room) push(room);
  });
}

const STATIC = { '/': 'index.html', '/index.html': 'index.html' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'GET' && url.pathname === '/api/events') return events(req, res, url);
  if (url.pathname === '/health') return send(res, 200, { ok: true });
  if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
    const fn = actions[url.pathname.slice(5)];
    if (!fn) return send(res, 404, { error: 'Inconnu.' });
    const [code, obj] = fn(await readBody(req));
    return send(res, code, obj);
  }
  const file = STATIC[url.pathname];
  if (req.method === 'GET' && file) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    const p = fs.existsSync(path.join(__dirname, file)) ? path.join(__dirname, file) : path.join(__dirname, 'public', file);
    return fs.createReadStream(p).pipe(res);
  }
  send(res, 404, { error: 'Page introuvable.' });
}).listen(PORT, () => console.log(`Imposteur en ligne sur http://localhost:${PORT}`));
// Pas de limite de temps : une partie reste ouverte tant qu'il reste au moins un joueur dedans.

// Sur Render (offre gratuite), le site s'endort après 15 min sans visite, ce qui effacerait les parties.
// Le serveur se rend visite lui-même toutes les 10 minutes pour rester allumé en permanence.
// Mettre DISABLE_KEEPALIVE=1 sur un site secondaire pour le laisser s'endormir (économise les 750 h gratuites).
const SELF = process.env.RENDER_EXTERNAL_URL || process.env.KEEPALIVE_URL;
if (SELF && !process.env.DISABLE_KEEPALIVE) setInterval(() => fetch(SELF + '/health').catch(() => {}), 10 * 60e3);
