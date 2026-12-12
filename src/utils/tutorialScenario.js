import { createInitialGameState } from './cyberpunkEngine.js';

/**
 * Construye una partida corta interactiva de 3 turnos para la modalidad "Aprende a Jugar".
 * Cubre: Fixer/Gigs -> Venta a Eddies -> Call Leyenda -> Despliegue/Blocker -> Quick (Safety Override) -> Equipar Gear -> Asalto a Gigs -> Go Solo y Victoria.
 */
export function createTutorialGameState(allCards = []) {
  const byId = new Map();
  (allCards || []).forEach((c) => {
    if (c?.id) byId.set(String(c.id).toUpperCase(), c);
  });

  const pick = (id) => byId.get(String(id).toUpperCase()) || null;

  const makeEntry = (id, qty = 1) => {
    const c = pick(id);
    if (!c) return null;
    return { id: c.id, slug: c.slug, name: c.name, image: c.image, qty };
  };

  // Mazo del Jugador (diseñado para mostrar todas las mecánicas oficiales)
  const playerLegends = ['CP-139', 'CP-104', 'CP-050'].map(pick).filter(Boolean); // V // Streetkid, River Ward, Jackie Welles
  const playerMainList = [
    makeEntry('CP-012', 3), // Augmented Negotiators (Blocker coste 3)
    makeEntry('CP-112', 3), // Safety Override (Quick coste 2)
    makeEntry('CP-069', 3), // Mantis Blades (Gear coste 1, +2)
    makeEntry('CP-039', 3), // Gorilla Arms (Gear coste 2, +3)
    makeEntry('CP-080', 3), // Mox Inciters (Unidad coste 3, Fuerza 4)
    makeEntry('CP-001', 3), // 6th Street Recruits (Unidad coste 4, Fuerza 6)
    makeEntry('CP-036', 3), // Floor It! (Quick +2)
    makeEntry('CP-085', 3), // Nocturne Op55N1 (Robar 2)
    makeEntry('CP-151', 3), // Zetatech Faceplate (Gear +2)
    makeEntry('CP-121', 3), // Sketchy Ripper
    makeEntry('CP-037', 3), // Fool on the Hill
    makeEntry('CP-074', 3), // Memory Relapse
    makeEntry('CP-106', 4)  // Riot Shield
  ].filter(Boolean);

  // Mazo del Bot Entrenador (sencillo y claro para que el jugador brille)
  const botLegends = ['CP-082', 'CP-090', 'CP-029'].map(pick).filter(Boolean);
  const botMainList = [
    makeEntry('CP-001', 4), // 6th Street Recruits
    makeEntry('CP-035', 4), // Field Operator
    makeEntry('CP-069', 4), // Mantis Blades
    makeEntry('CP-036', 4), // Floor It!
    makeEntry('CP-080', 4), // Mox Inciters
    makeEntry('CP-121', 4), // Sketchy Ripper
    makeEntry('CP-074', 4), // Memory Relapse
    makeEntry('CP-106', 4), // Riot Shield
    makeEntry('CP-039', 4), // Gorilla Arms
    makeEntry('CP-085', 4)  // Nocturne Op55N1
  ].filter(Boolean);

  const playerDeck = {
    id: 'tutorial-player',
    name: 'Mazo Entrenamiento Night City',
    legends: playerLegends,
    deckList: playerMainList,
    sideboard: []
  };

  const botDeck = {
    id: 'tutorial-bot',
    name: 'Simulador Viktor (Entrenador)',
    legends: botLegends,
    deckList: botMainList,
    sideboard: []
  };

  const state = createInitialGameState(playerDeck, botDeck, allCards, {
    startingPlayer: 'player',
    isRematch: false,
    botDifficulty: 1
  });

  // Saltar D20 y Mulligan: entrar directo al Turno 1 interactivo con mano y mesa preparadas
  delete state.pendingFirstPlayerSelection;
  state.mulliganDecided = true;
  state.isTutorial = true;
  state.turnNumber = 1;
  state.activePlayer = 'player';
  state.phase = 'START_GIG_SELECT';
  state.pendingGigRoll = true;
  state.player.name = 'Netrunner (Tú)';
  state.bot.name = 'Viktor // Entrenador IA';

  // Preparar 3 Gigs iniciales al jugador y 3 al entrenador para que la partida sea rápida (3 turnos -> 7 Gigs)
  state.player.fixerDice = ['d10', 'd12', 'd20'];
  state.player.gigs = [
    { die: 'd4', value: 3, id: 'tut-p-d4' },
    { die: 'd6', value: 5, id: 'tut-p-d6' },
    { die: 'd8', value: 6, id: 'tut-p-d8' }
  ];
  state.bot.fixerDice = ['d10', 'd12', 'd20'];
  state.bot.gigs = [
    { die: 'd4', value: 2, id: 'tut-b-d4' },
    { die: 'd6', value: 4, id: 'tut-b-d6' },
    { die: 'd8', value: 5, id: 'tut-b-d8' }
  ];

  // Dar 2 Eddies ya en la zona de Eddies del jugador (+ 3 Leyendas listas = 5€$ totales para practicar todo sin atascarse)
  const extractFromDeck = (side, id) => {
    const idx = (side.deck || []).findIndex((c) => String(c.id || '').toUpperCase() === id);
    if (idx >= 0) return side.deck.splice(idx, 1)[0];
    return null;
  };

  const pEddies = ['CP-037', 'CP-074']
    .map((id) => extractFromDeck(state.player, id))
    .filter(Boolean)
    .map((c) => ({ ...c, isSpent: false }));
  state.player.eddies = pEddies;

  // Leyendas listas sin penalización Turno 1
  state.player.legends = (state.player.legends || []).map((l) => ({
    ...l,
    isFaceUp: false,
    isSpent: false,
    isOnField: false
  }));

  // Mano inicial curada del jugador: Blocker, Quick Safety Override, Gear Mantis Blades, Unidad Mox Inciters y Gorilla Arms
  const desiredHandIds = ['CP-012', 'CP-112', 'CP-069', 'CP-080', 'CP-039'];
  // Devolver mano aleatoria al mazo primero
  state.player.deck.push(...(state.player.hand || []));
  state.player.hand = [];
  desiredHandIds.forEach((id) => {
    const found = extractFromDeck(state.player, id);
    if (found) state.player.hand.push(found);
  });

  // Colocar 1 unidad atacante lista en el entrenador (6th Street Recruits) para enseñar Blocker + Safety Override en el Turno 1 rival
  const botUnit = extractFromDeck(state.bot, 'CP-001');
  if (botUnit) {
    state.bot.field = [
      {
        ...botUnit,
        isSpent: false,
        hasLag: false,
        gear: [],
        turnEntered: 0
      }
    ];
  }
  const bEddies = ['CP-069', 'CP-036', 'CP-074']
    .map((id) => extractFromDeck(state.bot, id))
    .filter(Boolean)
    .map((c) => ({ ...c, isSpent: false }));
  state.bot.eddies = bEddies;

  state.actionLog = [
    '🎓 [APRENDE A JUGAR] ¡Bienvenido al Tutorial Interactivo de 3 Turnos de Cyberpunk TCG!',
    '🎲 [PASO 1] Comienza rodando uno de tus dados del Fixer (D10 o D12) en el panel derecho.'
  ];

  return { gameState: state, playerDeck, botDeck };
}

/**
 * Pasos guiados del Tutorial Interactivo (se evalúan reactivamente contra el gameState real).
 */
export const TUTORIAL_STEPS = [
  {
    id: 'roll_fixer',
    turnLabel: 'TURNO 1 · INICIO',
    title: '1. Rueda un dado de tu Fixer',
    instruction:
      'Haz clic en el dado D10 o D12 parpadeante en tu Zona del Fixer (panel derecho) para lanzarlo a tu Zona de Gigs.',
    tip: 'Cada turno lanzas 1 dado. El D20 siempre es el último. ¡Ganas la partida al empezar tu turno con 7 Gigs (o en Overtime al instante)!',
    isDone: (gs) => Boolean(!gs?.pendingGigRoll && (gs?.player?.gigs || []).length >= 4)
  },
  {
    id: 'sell_eddie',
    turnLabel: 'TURNO 1 · RECURSOS',
    title: '2. Vende 1 carta para generar Eddies (+1 €$).',
    instruction:
      'Haz clic en una carta con sello amarillo €$ en tu mano (ej. Gorilla Arms o Mantis Blades) y pulsa «VENDER (+1 €$)».',
    tip: 'Solo puedes vender 1 carta por turno (Programas, Gears o Flathead). Queda boca abajo como fuente permanente de Eddies.',
    isDone: (gs) => Boolean(gs?.player?.hasSoldThisTurn || (gs?.player?.eddies || []).length >= 3)
  },
  {
    id: 'call_legend',
    turnLabel: 'TURNO 1 · LEYENDAS',
    title: '3. Haz CALL a una Leyenda (1 €$).',
    instruction:
      'Haz clic en una de tus 3 Leyendas boca abajo (ej. V // Streetkid) y pulsa «CALL (1 €$)» para darle la vuelta.',
    tip: 'Las Leyendas dan +1 €$ al girarlas, pero al hacer CALL boca arriba activas sus habilidades y desbloqueas GO SOLO.',
    isDone: (gs) => Boolean((gs?.player?.legends || []).some((l) => l.isFaceUp))
  },
  {
    id: 'deploy_blocker',
    turnLabel: 'TURNO 1 · DEFENSA',
    title: '4. Despliega una Unidad con Blocker',
    instruction:
      'Selecciona «Augmented Negotiators» en tu mano y pulsa «JUGAR UNIDAD» (o arrástrala al campo).',
    tip: 'Las unidades entran con LAG (no atacan en su primer turno), ¡pero las que tienen BLOCKER SÍ pueden defender en el turno rival!',
    isDone: (gs) => Boolean((gs?.player?.field || []).length >= 1)
  },
  {
    id: 'end_turn_1',
    turnLabel: 'TURNO 1 · CIERRE',
    title: '5. Termina tu Turno 1',
    instruction:
      'Deja al menos 2 Eddies/Leyendas sin girar para tu carta [Quick] «Safety Override» y pulsa «TERMINAR TURNO ➔».',
    tip: 'En Cyberpunk TCG, dejar 2 €$ abiertos te permite sorprender al rival con Programas [Quick] durante su ataque.',
    isDone: (gs) => Boolean((gs?.turnNumber || 1) >= 2 || gs?.activePlayer === 'bot')
  },
  {
    id: 'reaction_block_quick',
    turnLabel: 'TURNO RIVAL · REACCIÓN',
    title: '6. Bloquea y responde con [Quick]',
    instruction:
      'Cuando Viktor ataque tus Gigs, haz clic en tu unidad BLOCKER para interceptar y lanza «Safety Override» [Quick] antes de pulsar PASS.',
    tip: 'Si bloqueas, no te roban ningún Gig. Y con Safety Override, aunque tu Blocker tenga menos Fuerza, ¡destruyes también al atacante!',
    isDone: (gs) => Boolean((gs?.turnNumber || 1) >= 2 && gs?.activePlayer === 'player')
  },
  {
    id: 'equip_and_raid',
    turnLabel: 'TURNO 2 · ATAQUE',
    title: '7. Equipa un Gear y Asalta los Gigs rivales',
    instruction:
      'Equipa «Mantis Blades» a tu unidad (o ataca directamente), selecciona tu unidad lista y pulsa en los Gigs del rival para robarle un dado.',
    tip: 'Una unidad de Fuerza 1–9 roba 1 Gig; una de Fuerza 10 o más roba ¡2 Gigs de golpe!',
    isDone: (gs) =>
      Boolean(
        (gs?.player?.field || []).some((u) => (u.gear || []).length > 0) ||
          (gs?.player?.gigs || []).some((g) => g.stolenFromOpponent) ||
          (gs?.turnNumber || 1) >= 3
      )
  },
  {
    id: 'go_solo_win',
    turnLabel: 'TURNO 3 · REMATE',
    title: '8. Activa GO SOLO o llega a 7 Gigs para ganar',
    instruction:
      'Haz clic en tu Leyenda boca arriba y pulsa «GO SOLO» (entra SIN LAG y puede atacar al instante) para robar tus últimos Gigs y ganar.',
    tip: '¡Dominas lo esencial de Night City! Ahora ya estás listo para la Torre Arasaka, Ranked BO3 o Duelos Online PvP.',
    isDone: (gs) =>
      Boolean(
        gs?.isGameOver ||
          (gs?.player?.legends || []).some((l) => l.isOnField) ||
          (gs?.player?.gigs || []).length >= 7
      )
  }
];
