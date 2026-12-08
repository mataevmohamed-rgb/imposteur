// Serveur du jeu de l'imposteur : salons de 5 joueurs, rôles attribués par le serveur.
// Aucune dépendance : Node.js seul. Lancer avec `node server.js` (port 3000 ou $PORT).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { QUESTS, LANES } = require('./quests');
const { LIST: CHAMPS, champImage } = require('./champions');

const PORT = process.env.PORT || 3000;
const MAX = 5;

// Barème des points (une manche = une game de LoL).
const PTS_INNOCENT = 25;      // part de chaque innocent dans la cagnotte (100 pts pour 4 innocents)
const BONUS_VICTOIRE = 1.5;   // en victoire la cagnotte passe à 150 pts

// Imposteur. Gros lot quand personne ne l'a trouvé : 100 pts si l'équipe perd, 70 si elle gagne.
const GROS_LOT_IMP_DEFAITE = 100;
const GROS_LOT_IMP_VICTOIRE = 70;
const PTS_IMP_DEFAITE = 20;    // l'imposteur a fait perdre l'équipe
const PTS_IMP_PAR_ERREUR = 10; // l'imposteur gagne ça pour chaque joueur qui n'a pas voté contre lui

// Tirage équilibré : plus un joueur a déjà été imposteur par rapport aux autres, moins il a de chances
// de l'être encore (3 fois moins par manche d'avance). Personne n'est jamais exclu à 100 %,
// donc on ne peut pas deviner l'imposteur en comptant qui ne l'a pas encore été.
function drawImpostor(room) {
  const min = Math.min(...room.players.map(x => x.impCount));
  const w = room.players.map(x => 3 ** (min - x.impCount)); // 1, 1/3, 1/9...
  let r = (crypto.randomInt(1e9) / 1e9) * w.reduce((a, b) => a + b, 0);
  let i = 0;
  while (i < w.length - 1 && (r -= w[i]) >= 0) i++;
  room.players[i].impCount++;
  return room.players[i].id;
}

// Cagnotte des innocents : 25 par innocent (x2 si victoire), partagée entre ceux qui ont trouvé l'imposteur.
function score(room, win) {
  const gains = {};
  const innocents = room.players.filter(x => x.id !== room.impId);
  const right = innocents.filter(x => room.votes.get(x.id) === room.impId);
  const pot = PTS_INNOCENT * innocents.length * (win ? BONUS_VICTOIRE : 1);
  for (const x of innocents) gains[x.id] = right.includes(x) ? Math.round(pot / right.length) : 0;
  const fooled = innocents.length - right.length;
  gains[room.impId] = right.length === 0 && innocents.length
    ? (win ? GROS_LOT_IMP_VICTOIRE : GROS_LOT_IMP_DEFAITE)
    : (win ? 0 : PTS_IMP_DEFAITE) + PTS_IMP_PAR_ERREUR * fooled;
  for (const x of room.players) x.score += gains[x.id];
  return gains;
}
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
    total: room.total,
    ended: !!room.ended,
    me: p.id,
    host: room.hostId,
    max: MAX,
    players: room.players.map(x => ({ id: x.id, name: x.name, online: x.streams.size > 0, voted: room.votes.has(x.id), score: x.score })),
  };
  if (room.phase !== 'lobby' && room.phase !== 'final') {
    v.role = p.id === room.impId ? 'imposteur' : 'innocent';
    // Lane et champion : tirés au hasard, connus de tous (il faut bien les jouer).
    for (const x of v.players) { x.lane = room.lanes.get(x.id); x.champ = room.champs.get(x.id); x.champImg = x.champ ? champImage(x.champ) : null; x.hasQuest = room.quests.has(x.id); }
    v.quest = room.quests.has(p.id) ? QUESTS[room.quests.get(p.id)] : null; // reste secrète jusqu'à la fin des votes
  }
  if (room.phase === 'vote') {
    v.myVote = room.votes.get(p.id) || null;
    v.voteLeft = Math.max(0, room.voteEnd - Date.now());
    v.voteSecs = VOTE_MS / 1000;
  }
  if (['talk', 'vote'].includes(room.phase)) v.win = room.win;
  // Après les votes : l'imposteur est révélé, puis les quêtes sont montrées à tous
  // et jugées une par une par l'hôte (null = pas encore jugée).
  if (room.phase === 'quests') {
    v.win = room.win;
    v.impostor = room.impId;
    v.votes = Object.fromEntries(room.votes);
    v.quests = Object.fromEntries(room.players.map(x => [x.id, { ...questOf(room, x.id), done: room.qdone.has(x.id) ? room.qdone.get(x.id) : null }]));
    v.qorder = room.qorder;
    v.qidx = room.qidx;
  }
  if (room.phase === 'talk') {
    v.talkOrder = room.talkOrder;
    v.talkIdx = room.talkIdx;
    v.talkLeft = Math.max(0, room.talkEnd - Date.now());
    v.talkSecs = TALK_MS / 1000;
  }
  if (room.phase === 'reveal') {
    v.impostor = room.impId;
    v.votes = Object.fromEntries(room.votes);
    v.win = room.win;
    v.gains = room.gains;
    v.qgains = room.qgains;
    v.quests = room.qresult;
  }
  return v;
}

// Décision de l'hôte pour chaque quête (une quête non cochée est ratée).
function questResults(room) {
  return Object.fromEntries(room.players.map(x => [x.id, { ...questOf(room, x.id), done: room.quests.has(x.id) && room.qdone.get(x.id) === true }]));
}

// Quête d'un joueur, ou « pas de quête » s'il n'a pas choisi sa difficulté.
function questOf(room, id) {
  return room.quests.has(id) ? QUESTS[room.quests.get(id)] : { t: null, pts: 0 };
}

const NIVEAUX = { 1: 10, 2: 20, 3: 30 }; // facile, moyenne, difficile -> points

// Déroulé d'une manche : roles (on joue la game LoL) -> result (victoire/défaite) -> talk (1 min de parole
// chacun) -> vote -> quests (imposteur révélé, quêtes jugées une par une) -> reveal (points).
const IN_ROUND = ['roles', 'result', 'quests', 'talk', 'vote'];
const inRound = room => IN_ROUND.includes(room.phase);
const TALK_MS = Number(process.env.TALK_MS) || 60e3; // temps de parole par joueur

const VOTE_MS = Number(process.env.VOTE_MS) || 10e3; // temps pour voter, après les tours de parole

// Arrête les chronos en cours (tour de parole et vote).
function stopTalk(room) { clearTimeout(room.talkTimer); room.talkTimer = null; clearTimeout(room.voteTimer); room.voteTimer = null; }

// Passe la parole au joueur suivant ; après le dernier, on vote.
function nextTalk(room) {
  stopTalk(room);
  room.talkIdx++;
  if (room.talkIdx >= room.talkOrder.length) {
    room.phase = 'vote';
    room.votes = new Map();
    // 10 secondes pour voter : ceux qui n'ont pas voté à temps ne comptent pas.
    room.voteEnd = Date.now() + VOTE_MS;
    room.voteTimer = setTimeout(() => { if (room.phase === 'vote') { startQuests(room); push(room); } }, VOTE_MS);
  } else {
    room.talkEnd = Date.now() + TALK_MS;
    room.talkTimer = setTimeout(() => { if (room.phase === 'talk') { nextTalk(room); push(room); } }, TALK_MS);
  }
}

function startTalk(room) {
  room.phase = 'talk';
  room.talkOrder = room.players.map(x => x.id);
  for (let i = room.talkOrder.length - 1; i > 0; i--) { const j = rnd(i + 1); [room.talkOrder[i], room.talkOrder[j]] = [room.talkOrder[j], room.talkOrder[i]]; }
  room.talkIdx = -1;
  nextTalk(room);
}

// Fin des votes : l'imposteur est révélé et on juge les quêtes une par une.
function startQuests(room) {
  stopTalk(room);
  room.qorder = room.players.map(x => x.id).filter(id => room.quests.has(id));
  room.qidx = 0;
  room.phase = 'quests';
  afterQuest(room);
}

// Quêtes jugées : quand il n'en reste plus, on calcule les points.
function afterQuest(room) {
  if (room.qidx >= room.qorder.length) finish(room);
}

// Fin des votes : points de la manche, de quêtes, et révélation de l'imposteur.
function finish(room) {
  room.gains = score(room, room.win);
  room.qresult = questResults(room);
  room.qgains = {};
  for (const x of room.players) {
    room.qgains[x.id] = room.qresult[x.id].done ? room.qresult[x.id].pts : 0;
    x.score += room.qgains[x.id];
  }
  room.phase = 'reveal';
  if (room.round >= room.total) room.ended = true; // dernière manche jouée : fin de la série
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
    const p = { id: token().slice(0, 8), token: token(), name, streams: new Set(), score: 0, impCount: 0 };
    rooms.set(code, { code, players: [p], hostId: p.id, phase: 'lobby', impId: null, round: 0, total: 5, votes: new Map(), touched: Date.now() });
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
    const p = { id: token().slice(0, 8), token: token(), name, streams: new Set(), score: 0, impCount: 0 };
    p.impCount = Math.min(...room.players.map(x => x.impCount)); // un nouveau venu n'est pas favorisé au tirage
    room.players.push(p);
    push(room);
    return [200, { code: room.code, token: p.token }];
  },
  start(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut lancer.' }];
    if (inRound(room)) return [409, { error: 'Manche déjà en cours.' }];
    if (room.players.length !== MAX) return [409, { error: `Il faut exactement ${MAX} joueurs.` }];
    if (room.ended || room.round >= room.total) return [409, { error: 'La série est finie : lance une nouvelle série.' }];
    room.impId = drawImpostor(room);
    // Une lane différente pour chacun, puis un champion au hasard de cette lane.
    const lanes = [...LANES];
    for (let i = lanes.length - 1; i > 0; i--) { const j = rnd(i + 1); [lanes[i], lanes[j]] = [lanes[j], lanes[i]]; }
    room.lanes = new Map(room.players.map((x, i) => [x.id, lanes[i]]));
    room.champs = new Map(room.players.map(x => { const c = CHAMPS[room.lanes.get(x.id)]; return [x.id, c[rnd(c.length)]]; }));
    room.quests = new Map(); // remplie quand chacun choisit sa difficulté
    room.qdone = new Map(); // quête de X -> réussie (true/false), décidé par l'hôte
    room.phase = 'roles';
    room.round++;
    room.votes = new Map();
    push(room);
    return [200, { ok: true }];
  },
  vote(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (room.phase !== 'vote') return [409, { error: 'Pas de vote en cours.' }];
    if (body.target === p.id || !room.players.some(x => x.id === body.target)) return [400, { error: 'Vote invalide.' }];
    room.votes.set(p.id, body.target);
    if (room.votes.size === room.players.length) startQuests(room);
    push(room);
    return [200, { ok: true }];
  },
  // L'hôte signale que la game de LoL est finie.
  endgame(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut faire ça.' }];
    if (room.phase !== 'roles') return [409, { error: 'Pas de game en cours.' }];
    room.phase = 'result';
    push(room);
    return [200, { ok: true }];
  },
  // Tour de parole : le joueur qui parle (ou l'hôte) peut passer au suivant avant la fin de la minute.
  skiptalk(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (room.phase !== 'talk') return [409, { error: 'Pas de tour de parole en cours.' }];
    if (p.id !== room.hostId && p.id !== room.talkOrder[room.talkIdx]) return [403, { error: 'Seul celui qui parle ou l’hôte peut passer.' }];
    if (body.idx !== undefined && body.idx !== room.talkIdx) return [200, { ok: true }]; // double clic
    nextTalk(room);
    push(room);
    return [200, { ok: true }];
  },
  // Chacun choisit la difficulté de sa quête (1 facile, 2 moyenne, 3 difficile) ; la quête est tirée
  // au hasard parmi celles de sa lane. Choix définitif pour la manche.
  pickquest(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (room.phase !== 'roles') return [409, { error: 'La quête se choisit en début de manche.' }];
    if (room.quests.has(p.id)) return [409, { error: 'Tu as déjà ta quête.' }];
    const pts = NIVEAUX[body.level];
    if (!pts) return [400, { error: 'Difficulté inconnue.' }];
    const lane = room.lanes.get(p.id);
    const used = new Set(room.quests.values());
    const fits = QUESTS.map((q, i) => i).filter(i => QUESTS[i].pts === pts && (!QUESTS[i].lanes || QUESTS[i].lanes.includes(lane)));
    const pool = fits.filter(i => !used.has(i)).length ? fits.filter(i => !used.has(i)) : fits;
    if (!pool.length) return [409, { error: 'Aucune quête de ce niveau pour ta lane.' }];
    room.quests.set(p.id, pool[rnd(pool.length)]);
    push(room);
    return [200, { ok: true }];
  },
  // Après les votes, les quêtes sont jugées une par une : tout le monde en discute, l'hôte valide.
  quest(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'C’est l’hôte qui valide les quêtes.' }];
    if (room.phase !== 'quests') return [409, { error: 'Pas de quête à juger maintenant.' }];
    const target = room.qorder[room.qidx];
    if (body.target !== undefined && body.target !== target) return [409, { error: 'Cette quête est déjà jugée.' }];
    room.qdone.set(target, !!body.done);
    room.qidx++;
    afterQuest(room);
    push(room);
    return [200, { ok: true }];
  },
  // L'hôte revient sur la quête précédente (erreur de clic).
  questback(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'C’est l’hôte qui valide les quêtes.' }];
    if (room.phase !== 'quests' || room.qidx === 0) return [409, { error: 'Rien à corriger.' }];
    room.qidx--;
    room.qdone.delete(room.qorder[room.qidx]);
    push(room);
    return [200, { ok: true }];
  },
  // L'hôte arrête les votes sans attendre tout le monde.
  reveal(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut faire ça.' }];
    if (room.phase !== 'vote') return [409, { error: 'Pas de vote en cours.' }];
    startQuests(room);
    push(room);
    return [200, { ok: true }];
  },
  // Game finie : l'hôte dit si elle est gagnée ou perdue, puis tours de parole.
  result(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut donner le résultat.' }];
    if (room.phase !== 'result') return [409, { error: 'La game n’est pas finie.' }];
    room.win = !!body.win;
    startTalk(room);
    push(room);
    return [200, { ok: true }];
  },
  // L'hôte choisit le nombre de manches de la série (1 à 10), dans le salon.
  // Pendant une série, on ne peut pas descendre sous le nombre de manches déjà jouées.
  config(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut faire ça.' }];
    if (room.phase !== 'lobby') return [409, { error: 'Seulement dans le salon.' }];
    const n = Math.floor(Number(body.total));
    if (!(n >= 1 && n <= 10)) return [400, { error: 'Entre 1 et 10 manches.' }];
    if (n < room.round) return [409, { error: `Déjà ${room.round} manches jouées.` }];
    room.total = n;
    push(room);
    return [200, { ok: true }];
  },
  // L'hôte arrête la série quand il veut. Une manche en cours (sans résultat) est annulée et ne compte pas.
  endseries(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut faire ça.' }];
    if (inRound(room)) room.round--;
    stopTalk(room);
    room.ended = true;
    room.phase = 'final';
    room.impId = null;
    room.votes = new Map();
    push(room);
    return [200, { ok: true }];
  },
  // Nouvelle série : on remet les points à zéro et on retourne au salon.
  newseries(body) {
    const { room, p } = auth(body);
    if (!p) return [403, { error: 'Session invalide.' }];
    if (p.id !== room.hostId) return [403, { error: 'Seul l’hôte peut faire ça.' }];
    if (inRound(room)) return [409, { error: 'Manche en cours.' }];
    for (const x of room.players) x.score = 0;
    room.round = 0;
    room.ended = false;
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
    stopTalk(room);
    if (!room.players.length) { rooms.delete(room.code); return [200, { ok: true }]; }
    if (room.hostId === p.id) room.hostId = room.players[0].id;
    // Manche interrompue avant le résultat : elle ne compte pas dans la série.
    if (inRound(room)) room.round--;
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

// Publicité Google AdSense : rien ne s'affiche tant que ADSENSE_CLIENT n'est pas réglé sur Render.
// ADSENSE_CLIENT = « ca-pub-XXXXXXXXXXXXXXXX », ADSENSE_SLOT = numéro du bloc d'annonce créé dans AdSense.
const ADSENSE_CLIENT = /^ca-pub-\d+$/.test(process.env.ADSENSE_CLIENT || '') ? process.env.ADSENSE_CLIENT : '';
const ADSENSE_SLOT = /^\d+$/.test(process.env.ADSENSE_SLOT || '') ? process.env.ADSENSE_SLOT : '';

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
  // ads.txt : fichier demandé par Google pour autoriser les annonces sur le site.
  if (req.method === 'GET' && url.pathname === '/ads.txt' && ADSENSE_CLIENT) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end(`google.com, ${ADSENSE_CLIENT.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
  }
  const file = STATIC[url.pathname];
  if (req.method === 'GET' && file) {
    const p = fs.existsSync(path.join(__dirname, file)) ? path.join(__dirname, file) : path.join(__dirname, 'public', file);
    const html = fs.readFileSync(p, 'utf8').replace('__ADSENSE_CLIENT__', ADSENSE_CLIENT).replace('__ADSENSE_SLOT__', ADSENSE_SLOT);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
    return res.end(html);
  }
  send(res, 404, { error: 'Page introuvable.' });
}).listen(PORT, () => console.log(`Imposteur en ligne sur http://localhost:${PORT}`));
// Pas de limite de temps : une partie reste ouverte tant qu'il reste au moins un joueur dedans.

// Sur Render (offre gratuite), le site s'endort après 15 min sans visite, ce qui effacerait les parties.
// Le serveur se rend visite lui-même toutes les 10 minutes pour rester allumé en permanence.
// Mettre DISABLE_KEEPALIVE=1 sur un site secondaire pour le laisser s'endormir (économise les 750 h gratuites).
const SELF = process.env.RENDER_EXTERNAL_URL || process.env.KEEPALIVE_URL;
if (SELF && !process.env.DISABLE_KEEPALIVE) setInterval(() => fetch(SELF + '/health').catch(() => {}), 10 * 60e3);
