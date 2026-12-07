// Quêtes perso secrètes : chaque joueur (imposteur compris) en reçoit une au hasard à chaque manche,
// adaptée à la lane qu'il a choisie. pts = points si réussie.
// lanes = les lanes qui peuvent recevoir la quête (sans « lanes » : toutes les lanes).
// t = le texte dans chaque langue du site (fr, en, es, pt). Chaque joueur voit la quête dans sa langue.
const LANES = ['top', 'jungle', 'mid', 'adc', 'support'];

const q = (fr, en, es, pt) => ({ fr, en, es, pt });

const QUESTS = [
  // ── Toutes les lanes ──
  { pts: 10, t: q('Participe à la prise d’au moins 2 dragons.', 'Take part in securing at least 2 dragons.', 'Participa en la captura de al menos 2 dragones.', 'Participa na captura de pelo menos 2 dragões.') },
  { pts: 10, t: q('Détruis au moins 5 wards ennemies.', 'Destroy at least 5 enemy wards.', 'Destruye al menos 5 wards enemigas.', 'Destrói pelo menos 5 wards inimigas.') },
  { pts: 20, t: q('Ne meurs pas plus de 3 fois.', 'Don’t die more than 3 times.', 'No mueras más de 3 veces.', 'Não morras mais de 3 vezes.') },
  { pts: 20, t: q('Fais le first blood (kill ou assist).', 'Get first blood (kill or assist).', 'Consigue la primera sangre (asesinato o asistencia).', 'Faz o first blood (abate ou assistência).') },
  { pts: 20, t: q('Finis avec plus de kills que de morts.', 'Finish with more kills than deaths.', 'Termina con más asesinatos que muertes.', 'Termina com mais abates do que mortes.') },
  { pts: 20, t: q('Fais un double kill.', 'Get a double kill.', 'Consigue un doble asesinato.', 'Faz um double kill.') },
  { pts: 30, t: q('Finis avec plus de 10 morts.', 'Finish with more than 10 deaths.', 'Termina con más de 10 muertes.', 'Termina com mais de 10 mortes.') },
  { pts: 30, t: q('Ne meurs pas une seule fois avant la 20e minute.', 'Don’t die a single time before minute 20.', 'No mueras ni una sola vez antes del minuto 20.', 'Não morras nem uma vez antes do minuto 20.') },
  { pts: 20, t: q('Recall pile au moment où ton équipe engage un fight, au moins 2 fois.', 'Recall right when your team starts a fight, at least 2 times.', 'Vuelve a base justo cuando tu equipo inicia una pelea, al menos 2 veces.', 'Faz recall mesmo quando a tua equipa inicia uma luta, pelo menos 2 vezes.') },

  // ── Top ──
  { pts: 10, lanes: ['top'], t: q('Utilise ta Téléportation pour rejoindre un combat au moins 2 fois.', 'Use Teleport to join a fight at least 2 times.', 'Usa Teleportar para unirte a una pelea al menos 2 veces.', 'Usa o Teleporte para entrar numa luta pelo menos 2 vezes.') },
  { pts: 20, lanes: ['top', 'mid'], t: q('Fais un solo kill sur ton vis-à-vis.', 'Solo kill your lane opponent.', 'Mata en solitario a tu rival de línea.', 'Faz um solo kill ao teu adversário de lane.') },

  // ── Jungle ──
  { pts: 20, lanes: ['jungle'], t: q('Prends au moins 3 dragons.', 'Take at least 3 dragons.', 'Consigue al menos 3 dragones.', 'Apanha pelo menos 3 dragões.') },
  { pts: 30, lanes: ['jungle'], t: q('Vole un objectif à l’ennemi (dragon, Héraut ou Baron).', 'Steal an objective from the enemy (dragon, Herald or Baron).', 'Róbale un objetivo al enemigo (dragón, Heraldo o Barón).', 'Rouba um objetivo ao inimigo (dragão, Arauto ou Barão).') },
  { pts: 30, lanes: ['jungle'], t: q('Participe à un kill dans les 3 lanes avant la 15e minute.', 'Take part in a kill in all 3 lanes before minute 15.', 'Participa en un asesinato en las 3 líneas antes del minuto 15.', 'Participa num abate nas 3 lanes antes do minuto 15.') },

  // ── Mid ──
  { pts: 20, lanes: ['mid'], t: q('Participe à un kill en top ou en bot avant la 10e minute.', 'Take part in a kill top or bot before minute 10.', 'Participa en un asesinato en top o en bot antes del minuto 10.', 'Participa num abate no top ou no bot antes do minuto 10.') },

  // ── ADC ──
  { pts: 20, lanes: ['adc'], t: q('Finis avec au moins 250 de farm.', 'Finish with at least 250 CS.', 'Termina con al menos 250 de farm.', 'Termina com pelo menos 250 de farm.') },

  // ── Support ──
  { pts: 20, lanes: ['support'], t: q('Pose au moins 30 wards.', 'Place at least 30 wards.', 'Coloca al menos 30 wards.', 'Coloca pelo menos 30 wards.') },
  { pts: 20, lanes: ['support'], t: q('Détruis au moins 10 wards ennemies.', 'Destroy at least 10 enemy wards.', 'Destruye al menos 10 wards enemigas.', 'Destrói pelo menos 10 wards inimigas.') },
  { pts: 30, lanes: ['support'], t: q('Finis avec plus d’assists que n’importe qui dans la partie.', 'Finish with more assists than anyone else in the game.', 'Termina con más asistencias que nadie en la partida.', 'Termina com mais assistências do que qualquer outro jogador da partida.') },
  { pts: 30, lanes: ['support'], t: q('Vole au moins 3 kills à ta team.', 'Steal at least 3 kills from your team.', 'Róbale al menos 3 asesinatos a tu equipo.', 'Rouba pelo menos 3 abates à tua equipa.') },

  // ── Plusieurs lanes ──
  { pts: 10, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Pose au moins 12 wards.', 'Place at least 12 wards.', 'Coloca al menos 12 wards.', 'Coloca pelo menos 12 wards.') },
  { pts: 10, lanes: ['top', 'mid', 'adc'], t: q('Fais au moins 8 assists.', 'Get at least 8 assists.', 'Consigue al menos 8 asistencias.', 'Faz pelo menos 8 assistências.') },
  { pts: 20, lanes: ['jungle', 'support'], t: q('Fais au moins 15 assists.', 'Get at least 15 assists.', 'Consigue al menos 15 asistencias.', 'Faz pelo menos 15 assistências.') },
  { pts: 10, lanes: ['top', 'mid', 'adc'], t: q('Détruis au moins 2 tours toi-même.', 'Destroy at least 2 turrets yourself.', 'Destruye tú mismo al menos 2 torretas.', 'Destrói tu mesmo pelo menos 2 torres.') },
  { pts: 10, lanes: ['top', 'mid', 'adc'], t: q('Finis la game avec plus de farm que ton vis-à-vis.', 'Finish the game with more CS than your lane opponent.', 'Termina la partida con más farm que tu rival de línea.', 'Termina a partida com mais farm do que o teu adversário de lane.') },
  { pts: 20, lanes: ['top', 'mid', 'adc'], t: q('Finis 1er de ton équipe en dégâts aux champions.', 'Finish 1st on your team in damage to champions.', 'Termina 1.º de tu equipo en daño a campeones.', 'Termina em 1.º na tua equipa em dano a campeões.') },
  { pts: 30, lanes: ['top', 'mid', 'adc'], t: q('Fais un pentakill.', 'Get a pentakill.', 'Consigue un pentakill.', 'Faz um pentakill.') },
  { pts: 30, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Finis avec au moins 15 kills.', 'Finish with at least 15 kills.', 'Termina con al menos 15 asesinatos.', 'Termina com pelo menos 15 abates.') },
  { pts: 30, lanes: ['jungle', 'mid', 'adc', 'support'], t: q('Fake un gank : fais croire à un coéquipier que tu viens l’aider. Réussie seulement s’il se fait tuer en comptant sur toi.', 'Fake a gank: make a teammate think you’re coming to help. Only counts if they die counting on you.', 'Finge un gank: haz creer a un compañero que vas a ayudarle. Solo cuenta si muere esperándote.', 'Finge um gank: faz um colega de equipa acreditar que vais ajudá-lo. Só conta se ele morrer à tua espera.') },
  { pts: 20, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Fais passer le support pour l’imposteur : réussie seulement s’il reçoit au moins un vote (le tien ne compte pas).', 'Make the support look like the impostor: only counts if they get at least one vote (yours doesn’t count).', 'Haz que el support parezca el impostor: solo cuenta si recibe al menos un voto (el tuyo no cuenta).', 'Faz o support parecer o impostor: só conta se ele receber pelo menos um voto (o teu não conta).') },
];

module.exports = { QUESTS, LANES };
