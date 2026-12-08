// Quêtes perso secrètes : chaque joueur (imposteur compris) en reçoit une au hasard à chaque manche,
// adaptée à la lane qu'il a choisie. pts = points si réussie.
// lanes = les lanes qui peuvent recevoir la quête (sans « lanes » : toutes les lanes).
// t = le texte dans chaque langue du site (fr, en, es, pt). Chaque joueur voit la quête dans sa langue.
const LANES = ['top', 'jungle', 'mid', 'adc', 'support'];

const q = (fr, en, es, pt) => ({ fr, en, es, pt });

const QUESTS = [
  // ── Toutes les lanes ──
  { pts: 10, t: q('Achète au moins 2 wards de contrôle.', 'Buy at least 2 control wards.', 'Compra al menos 2 wards de control.', 'Compra pelo menos 2 wards de controlo.') },
  { pts: 10, t: q('Détruis au moins 5 wards ennemies.', 'Destroy at least 5 enemy wards.', 'Destruye al menos 5 wards enemigas.', 'Destrói pelo menos 5 wards inimigas.') },
  { pts: 20, t: q('Ne meurs pas plus de 3 fois.', 'Don’t die more than 3 times.', 'No mueras más de 3 veces.', 'Não morras mais de 3 vezes.') },
  { pts: 20, t: q('Fais une série d’au moins 3 kills sans mourir.', 'Get a killing spree of at least 3 kills without dying.', 'Consigue una racha de al menos 3 asesinatos sin morir.', 'Faz uma série de pelo menos 3 abates sem morrer.') },
  { pts: 20, t: q('Finis avec plus de kills que de morts.', 'Finish with more kills than deaths.', 'Termina con más asesinatos que muertes.', 'Termina com mais abates do que mortes.') },
  { pts: 20, t: q('Fais un double kill.', 'Get a double kill.', 'Consigue un doble asesinato.', 'Faz um double kill.') },
  { pts: 30, t: q('Finis avec plus de 10 morts.', 'Finish with more than 10 deaths.', 'Termina con más de 10 muertes.', 'Termina com mais de 10 mortes.') },
  { pts: 30, t: q('Finis avec 2 morts ou moins.', 'Finish with 2 deaths or fewer.', 'Termina con 2 muertes o menos.', 'Termina com 2 mortes ou menos.') },
  { pts: 20, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Finis avec le plus d’or de ton équipe.', 'Finish with the most gold on your team.', 'Termina con más oro que nadie de tu equipo.', 'Termina com mais ouro do que qualquer outro da tua equipa.') },

  // ── Top ──
  { pts: 10, lanes: ['top'], t: q('Finis avec le plus de dégâts subis de ton équipe.', 'Finish with the most damage taken on your team.', 'Termina con más daño recibido que nadie de tu equipo.', 'Termina com mais dano sofrido do que qualquer outro da tua equipa.') },
  { pts: 20, lanes: ['top', 'mid'], t: q('Finis avec plus de kills que ton vis-à-vis.', 'Finish with more kills than your lane opponent.', 'Termina con más asesinatos que tu rival de línea.', 'Termina com mais abates do que o teu adversário de lane.') },

  // ── Jungle ──
  { pts: 20, lanes: ['jungle'], t: q('Ton équipe finit avec au moins 3 dragons.', 'Your team finishes with at least 3 dragons.', 'Tu equipo termina con al menos 3 dragones.', 'A tua equipa termina com pelo menos 3 dragões.') },
  { pts: 30, lanes: ['jungle'], t: q('Finis avec un score de vision plus élevé que ton support.', 'Finish with a higher vision score than your support.', 'Termina con más puntuación de visión que tu support.', 'Termina com mais pontuação de visão do que o teu support.') },
  // ── Mid ──
  { pts: 20, lanes: ['mid'], t: q('Finis avec au moins 250 de farm.', 'Finish with at least 250 CS.', 'Termina con al menos 250 de farm.', 'Termina com pelo menos 250 de farm.') },

  // ── ADC ──
  { pts: 20, lanes: ['adc'], t: q('Finis avec au moins 300 de farm.', 'Finish with at least 300 CS.', 'Termina con al menos 300 de farm.', 'Termina com pelo menos 300 de farm.') },

  // ── Support ──
  { pts: 20, lanes: ['support'], t: q('Pose au moins 30 wards.', 'Place at least 30 wards.', 'Coloca al menos 30 wards.', 'Coloca pelo menos 30 wards.') },
  { pts: 20, lanes: ['support'], t: q('Détruis au moins 10 wards ennemies.', 'Destroy at least 10 enemy wards.', 'Destruye al menos 10 wards enemigas.', 'Destrói pelo menos 10 wards inimigas.') },
  { pts: 30, lanes: ['support'], t: q('Finis avec plus d’assists que n’importe qui dans la partie.', 'Finish with more assists than anyone else in the game.', 'Termina con más asistencias que nadie en la partida.', 'Termina com mais assistências do que qualquer outro jogador da partida.') },
  { pts: 30, lanes: ['support'], t: q('Finis avec au moins 4 kills.', 'Finish with at least 4 kills.', 'Termina con al menos 4 asesinatos.', 'Termina com pelo menos 4 abates.') },

  // ── Plusieurs lanes ──
  { pts: 10, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Pose au moins 12 wards.', 'Place at least 12 wards.', 'Coloca al menos 12 wards.', 'Coloca pelo menos 12 wards.') },
  { pts: 10, lanes: ['top', 'mid', 'adc'], t: q('Fais au moins 8 assists.', 'Get at least 8 assists.', 'Consigue al menos 8 asistencias.', 'Faz pelo menos 8 assistências.') },
  { pts: 20, lanes: ['jungle', 'support'], t: q('Fais au moins 15 assists.', 'Get at least 15 assists.', 'Consigue al menos 15 asistencias.', 'Faz pelo menos 15 assistências.') },
  { pts: 10, lanes: ['top', 'mid', 'adc'], t: q('Détruis au moins 2 tours toi-même.', 'Destroy at least 2 turrets yourself.', 'Destruye tú mismo al menos 2 torretas.', 'Destrói tu mesmo pelo menos 2 torres.') },
  { pts: 10, lanes: ['top', 'mid', 'adc'], t: q('Finis la game avec plus de farm que ton vis-à-vis.', 'Finish the game with more CS than your lane opponent.', 'Termina la partida con más farm que tu rival de línea.', 'Termina a partida com mais farm do que o teu adversário de lane.') },
  { pts: 20, lanes: ['top', 'mid', 'adc'], t: q('Finis 1er de ton équipe en dégâts aux champions.', 'Finish 1st on your team in damage to champions.', 'Termina 1.º de tu equipo en daño a campeones.', 'Termina em 1.º na tua equipa em dano a campeões.') },
  { pts: 30, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Fais un pentakill.', 'Get a pentakill.', 'Consigue un pentakill.', 'Faz um pentakill.') },
  { pts: 30, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Finis avec au moins 15 kills.', 'Finish with at least 15 kills.', 'Termina con al menos 15 asesinatos.', 'Termina com pelo menos 15 abates.') },
  { pts: 30, lanes: ['jungle', 'mid', 'adc', 'support'], t: q('Finis avec plus de morts que de kills et d’assists réunis.', 'Finish with more deaths than kills and assists combined.', 'Termina con más muertes que asesinatos y asistencias juntos.', 'Termina com mais mortes do que abates e assistências juntos.') },
  { pts: 30, lanes: ['top', 'jungle', 'mid', 'adc'], t: q('Fais passer le support pour l’imposteur : réussie seulement s’il reçoit au moins un vote (le tien ne compte pas).', 'Make the support look like the impostor: only counts if they get at least one vote (yours doesn’t count).', 'Haz que el support parezca el impostor: solo cuenta si recibe al menos un voto (el tuyo no cuenta).', 'Faz o support parecer o impostor: só conta se ele receber pelo menos um voto (o teu não conta).') },
];

module.exports = { QUESTS, LANES };
