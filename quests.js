// Quêtes perso secrètes : chaque joueur (imposteur compris) en reçoit une au hasard à chaque manche,
// adaptée à la lane qu'il a choisie. pts = points si réussie.
// lanes = les lanes qui peuvent recevoir la quête (sans « lanes » : toutes les lanes).
const LANES = ['top', 'jungle', 'mid', 'adc', 'support'];

const QUESTS = [
  // ── Toutes les lanes ──
  { t: 'Participe à la prise d’au moins 2 dragons.', pts: 10 },
  { t: 'Détruis au moins 5 wards ennemies.', pts: 10 },
  { t: 'Ne meurs pas plus de 3 fois.', pts: 20 },
  { t: 'Fais le first blood (kill ou assist).', pts: 20 },
  { t: 'Finis avec plus de kills que de morts.', pts: 20 },
  { t: 'Fais un double kill.', pts: 20 },
  { t: 'Finis avec plus de 10 morts.', pts: 30 },
  { t: 'Ne meurs pas une seule fois avant la 20e minute.', pts: 30 },
  { t: 'Recall pile au moment où ton équipe engage un fight, au moins 2 fois.', pts: 20 },

  // ── Top ──
  { t: 'Utilise ta Téléportation pour rejoindre un combat au moins 2 fois.', pts: 10, lanes: ['top'] },
  { t: 'Fais un solo kill sur ton vis-à-vis.', pts: 20, lanes: ['top', 'mid'] },

  // ── Jungle ──
  { t: 'Prends au moins 3 dragons.', pts: 20, lanes: ['jungle'] },
  { t: 'Vole un objectif à l’ennemi (dragon, Héraut ou Baron).', pts: 30, lanes: ['jungle'] },
  { t: 'Participe à un kill dans les 3 lanes avant la 15e minute.', pts: 30, lanes: ['jungle'] },

  // ── Mid ──
  { t: 'Participe à un kill en top ou en bot avant la 10e minute.', pts: 20, lanes: ['mid'] },

  // ── ADC ──
  { t: 'Finis avec au moins 250 de farm.', pts: 20, lanes: ['adc'] },

  // ── Support ──
  { t: 'Pose au moins 30 wards.', pts: 20, lanes: ['support'] },
  { t: 'Détruis au moins 10 wards ennemies.', pts: 20, lanes: ['support'] },
  { t: 'Finis avec plus d’assists que n’importe qui dans la partie.', pts: 30, lanes: ['support'] },
  { t: 'Vole au moins 3 kills à ta team.', pts: 30, lanes: ['support'] },

  // ── Plusieurs lanes ──
  { t: 'Pose au moins 12 wards.', pts: 10, lanes: ['top', 'jungle', 'mid', 'adc'] },
  { t: 'Fais au moins 8 assists.', pts: 10, lanes: ['top', 'mid', 'adc'] },
  { t: 'Fais au moins 15 assists.', pts: 20, lanes: ['jungle', 'support'] },
  { t: 'Détruis au moins 2 tours toi-même.', pts: 10, lanes: ['top', 'mid', 'adc'] },
  { t: 'Finis la game avec plus de farm que ton vis-à-vis.', pts: 10, lanes: ['top', 'mid', 'adc'] },
  { t: 'Finis 1er de ton équipe en dégâts aux champions.', pts: 20, lanes: ['top', 'mid', 'adc'] },
  { t: 'Fais un pentakill.', pts: 30, lanes: ['top', 'mid', 'adc'] },
  { t: 'Finis avec au moins 15 kills.', pts: 30, lanes: ['top', 'jungle', 'mid', 'adc'] },
  { t: 'Fake un gank : fais croire à un coéquipier que tu viens l’aider. Réussie seulement s’il se fait tuer en comptant sur toi.', pts: 30, lanes: ['jungle', 'mid', 'adc', 'support'] },
  { t: 'Fais passer le support pour l’imposteur : réussie seulement s’il reçoit au moins un vote (le tien ne compte pas).', pts: 20, lanes: ['top', 'jungle', 'mid', 'adc'] },
];

module.exports = { QUESTS, LANES };
