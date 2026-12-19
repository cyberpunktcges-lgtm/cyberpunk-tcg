/**
 * botAi.js
 * Inteligencia Artificial Táctica v2 para el Bot de Cyberpunk TCG (Set 01)
 *
 * Principios tácticos incorporados:
 * - Turno 1 saliendo primero (2 Leyendas giradas -> 1 €$ base): vende 1 carta -> 2 €$.
 *   Si tiene Unidad de coste 2 (o 1), la juega; si no, llama 1 Leyenda (Call) y pasa.
 * - Turno 1 saliendo segundo (3 Leyendas listas -> 3 €$ base, 4 €$ tras vender):
 *   Prioriza desplegar Unidades fuertes en mesa y llamar Leyendas progresivamente con el sobrante.
 * - Turnos siguientes: prioriza Unidades y Gears antes que Programas, salvo Programas de
 *   robo/ventaja de cartas o de destrucción/bottom-deck cuando el rival tiene objetivo válido.
 * - Nunca desperdicia Programas ni Quick sin objetivo útil; activa habilidades (↷) de Leyendas
 *   y Unidades cuando generan ventaja; equipa Gears al portador óptimo; evalúa Blockers y Johnny vs CORPO.
 */

import {
  getAvailableEddies,
  getEffectiveCardCost,
  getCardType,
  sellCardForEddies,
  playCard,
  playUnitCard,
  playGearCard,
  callLegendFaceUp,
  playLegendToField,
  getGoSoloEffectiveCost,
  attackRivalGigs,
  fightRivalUnit,
  resolveFight,
  passTurn,
  hasKeyword,
  calculateGigsToSteal,
  isCardVendible,
  parseCardCost,
  parseCardPower,
  canUnitAttack,
  canUnitBeBlocked,
  getEffectiveFightPower,
  getAttackPowerBonus,
  executeStartPhase
} from './cyberpunkEngine.js';
import {
  executeUnitAttackTrigger,
  executeBlockerUsedTrigger,
  executeCardSpentTriggers,
  resolveCardId,
  getGigMaxFace
} from './cardEffects.js';
import {
  getCardActivatedAbilities,
  executeCardActivatedAbility
} from './activatedAbilities.js';
import {
  evaluateBoardState,
  assessDangerAndSurvival,
  findBotLethalPlan,
  chooseBestActionFromCurvePlan,
  detectBotArchetypePlaybook,
  chooseBestAttackObjectiveForUnit
} from './botTactics.js';

// =========================================================================
// HELPERS TÁCTICOS
// =========================================================================

function isCorpoUnit(u) {
  return /\bCORPO\b/i.test(`${u?.traits || ''} ${u?.cardType || ''}`);
}

function isJohnnyUnit(u) {
  return String(u?.id || '').toUpperCase() === 'CP-054';
}

/**
 * Ayudante para que la IA gire automáticamente sus cartas de Eddies o Leyendas
 * para reunir la cantidad necesaria de Eddies en bot.floatingEddies antes de pagar una acción.
 */
function botPrepareEddies(bot, neededAmount, preserveLegendId = null, gameState = null) {
  let current = bot.floatingEddies || 0;
  if (current >= neededAmount) return true;

  // 1. Girar cartas de Eddies del bot primero (preservar Leyendas listas para sus habilidades ↷)
  for (const ed of bot.eddies || []) {
    if (current >= neededAmount) break;
    if (!ed.isSpent) {
      ed.isSpent = true;
      current++;
    }
  }

  // 2. Si todavía faltan, girar Leyendas boca abajo primero, luego boca arriba (evitando preserveLegendId)
  const sortedLegends = [...(bot.legends || [])].sort((a, b) => (a.isFaceUp ? 1 : 0) - (b.isFaceUp ? 1 : 0));
  for (const leg of sortedLegends) {
    if (current >= neededAmount) break;
    if (!leg.isSpent && !leg.isOnField && !leg.isRemovedFromGame && leg.instanceId !== preserveLegendId) {
      leg.isSpent = true;
      current++;
      if (gameState) executeCardSpentTriggers(gameState, 'bot', leg);
    }
  }

  // 3. Como último recurso, girar también la leyenda preservada si hace falta
  if (current < neededAmount && preserveLegendId) {
    const preserved = (bot.legends || []).find((l) => l.instanceId === preserveLegendId);
    if (preserved && !preserved.isSpent && !preserved.isOnField && !preserved.isRemovedFromGame) {
      preserved.isSpent = true;
      current++;
      if (gameState) executeCardSpentTriggers(gameState, 'bot', preserved);
    }
  }

  bot.floatingEddies = current;
  return current >= neededAmount;
}

/**
 * Calcula la capacidad total máxima de Eddies que el bot puede generar este turno.
 */
function getBotMaxCapacity(bot) {
  const current = bot.floatingEddies || 0;
  const readyEddies = (bot.eddies || []).filter((e) => !e.isSpent).length;
  const readyLegends = (bot.legends || []).filter(
    (l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame
  ).length;
  return current + readyEddies + readyLegends;
}

/**
 * Calcula cuántos Eddies abiertos tiene el rival (para valorar amenaza de Safety Override / Quick).
 */
function getSideOpenEddies(side) {
  if (!side) return 0;
  const floating = side.floatingEddies || 0;
  const readyEddies = (side.eddies || []).filter((e) => !e.isSpent).length;
  const readyLegends = (side.legends || []).filter(
    (l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame
  ).length;
  return floating + readyEddies + readyLegends;
}

/**
 * Valor estratégico estimado de una unidad en mesa (para decidir si merece arriesgarla ante Safety Override / trades).
 */
function getUnitStrategicValue(unit) {
  if (!unit) return 0;
  const power = Number(unit.currentPower ?? unit.parsedPower ?? 0);
  const cost = Number(unit.parsedCost ?? parseCardCost(unit.cost) ?? 0);
  const gearBonus = (unit.gear || []).length * 3.5;
  const legendBonus = unit.isLegendUnit || unit.officialType === 'LEGEND' ? 4 : 0;
  return power + cost * 0.8 + gearBonus + legendBonus;
}

/**
 * Selector inteligente de Gigs rivales a robar (IA Táctica v3):
 * Combina Street Cred, sinergias propias en mesa (6th Street D6, V Roamer, Gorilla Arms),
 * rotura de pares rivales, creación de pares/variedad propia y techo del dado.
 */
export function chooseOptimalGigsToStealForBot(gameState, attackerUnit) {
  const bot = gameState?.bot;
  const player = gameState?.player;
  if (!bot || !player || !attackerUnit || !(player.gigs || []).length) return [];

  const atkBonus = getAttackPowerBonus(attackerUnit, bot);
  const effectiveAtkPower = Math.max(0, Number(attackerUnit.currentPower || 0) + atkBonus.bonus);
  const gigsToSteal = calculateGigsToSteal(effectiveAtkPower);
  if (gigsToSteal <= 0) return [];

  const isAttackerLegend =
    attackerUnit.officialType === 'LEGEND' ||
    attackerUnit.isLegendUnit ||
    Boolean(attackerUnit.isLegend);

  const stealable = (player.gigs || []).filter((g) => {
    if (player.chromeFangProtectionActive && (g.value || 0) > effectiveAtkPower) return false;
    if (player.westbrookProtectionActive && isAttackerLegend && (g.value || 0) < effectiveAtkPower) return false;
    return true;
  });
  if (stealable.length === 0) return [];

  const count = Math.min(gigsToSteal, stealable.length);
  const attackerId = resolveCardId(attackerUnit);
  const recruitsCount = (bot.field || []).filter((u) => resolveCardId(u) === 'CP-001').length;
  const hasGorilla =
    !attackerUnit.usedGorillaArmsThisTurn &&
    (attackerUnit.gear || []).some((g) => resolveCardId(g) === 'CP-039');
  const botMaxHeadroom = Math.max(
    0,
    ...(bot.gigs || []).map((g) => Math.max(0, getGigMaxFace(g) - (g.value || 1)))
  );
  const botValueSet = new Set((bot.gigs || []).map((g) => Number(g.value)));
  const playerValueCounts = {};
  (player.gigs || []).forEach((g) => {
    const v = Number(g.value);
    playerValueCounts[v] = (playerValueCounts[v] || 0) + 1;
  });

  const hasPeaceOffering = (bot.hand || []).some((c) => resolveCardId(c) === 'CP-094');
  const hasOverTheEdge = (bot.hand || []).some((c) => resolveCardId(c) === 'CP-088');
  const hasZetatech =
    (bot.field || []).some((u) => (u.gear || []).some((g) => resolveCardId(g) === 'CP-151')) ||
    (bot.legends || []).some((l) => l.isFaceUp && (l.gear || []).some((g) => resolveCardId(g) === 'CP-151')) ||
    (bot.hand || []).some((c) => resolveCardId(c) === 'CP-005');
  const hasAltMinGig = (bot.legends || []).some((l) => l.isFaceUp && resolveCardId(l) === 'CP-008');

  // Si tiene Gorilla Arms, reservar el Gig rival de valor único más alto para el robo bonus (si hay >= 2 robables)
  let gorillaReserveId = null;
  if (hasGorilla && stealable.length > count) {
    const uniqueHigh = [...stealable]
      .filter((g) => !botValueSet.has(Number(g.value)))
      .sort((a, b) => (b.value || 0) - (a.value || 0))[0];
    if (uniqueHigh) gorillaReserveId = uniqueHigh.id || null;
  }

  const scored = stealable.map((g, idx) => {
    const die = String(g.die || '').toLowerCase();
    const val = Number(g.value || 1);
    const maxFace = getGigMaxFace(g);
    let score = val * 4 + maxFace * 0.6;

    // 1. Sinergia 6th Street Recruits (CP-001): robar D6 aumenta hasta +6 un Gig propio por cada copia
    if (die === 'd6' && recruitsCount > 0) {
      const gainPerRecruit = Math.min(6, Math.max(botMaxHeadroom, maxFace - val));
      score += recruitsCount * (14 + gainPerRecruit * 4);
    }

    // 2. Sinergia V // Roamer of the Badlands (CP-136): +5 al Gig robado
    if (attackerId === 'CP-136') {
      const roamerGain = Math.min(5, Math.max(0, maxFace - val));
      score += roamerGain * 4.2;
    }

    // 3. Romper pares de Gigs del rival (corta Peace Offering y sinergias de pares)
    if ((playerValueCounts[val] || 0) >= 2) {
      score += 12;
    }

    // 4. Sinergias propias en mano/mesa
    if (hasPeaceOffering && botValueSet.has(val)) score += 10;
    if (hasZetatech && !botValueSet.has(val)) score += 8;
    if (hasOverTheEdge && die === 'd20' && !(bot.gigs || []).some((bg) => String(bg.die || '').toLowerCase() === 'd20')) {
      score += 22;
    }
    if (hasAltMinGig && val === 1 && !botValueSet.has(1)) score += 6;

    // 5. Gorilla Arms: evitar pisar el único dado de valor único si podemos robar otro y llevarnos ambos
    if (gorillaReserveId && g.id === gorillaReserveId) {
      score -= 18;
    }

    return { gig: g, idx, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, count).map(({ gig }) => ({
    id: gig.id,
    die: String(gig.die || '').toLowerCase(),
    value: gig.value
  }));
}

/**
 * Evalúa si un Programa es útil en el estado actual del tablero y devuelve una puntuación táctica:
 * - 0 = NO JUGAR (sin objetivo válido, desperdicio o Quick que debe guardarse para Reacción)
 * - 30..49 = Utilidad secundaria (solo tras jugar Unidades/Gears si sobran Eddies)
 * - 55..90 = Alta prioridad (robo de cartas o removal/bottom-deck contra amenaza rival real)
 */
function evaluateProgramScore(card, bot, player, gameState) {
  const cid = resolveCardId(card);
  const oppUnits = player.field || [];
  const myUnits = bot.field || [];
  const myGigs = bot.gigs || [];
  const oppGigs = player.gigs || [];
  const myHandSize = (bot.hand || []).length;

  // --- PROGRAMAS QUICK: reservar para Fase de Reacción (salvo Detonate si hay Gear rival) ---
  if (hasKeyword(card, 'Quick') || ['CP-021', 'CP-025', 'CP-036', 'CP-100', 'CP-112', 'CP-123', 'CP-125'].includes(cid)) {
    if (cid === 'CP-025') {
      // Detonate: destruir Gear rival con poder <= 2 (en Unidades o en Leyendas boca arriba)
      const hasUnitGear = oppUnits.some((u) => (u.gear || []).some((g) => (parseCardPower(g.powerVal || g.power) || 0) <= 2));
      const hasLegendGear = (player.legends || []).some(
        (l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && (l.gear || []).some((g) => (parseCardPower(g.powerVal || g.power) || 0) <= 2)
      );
      return hasUnitGear || hasLegendGear ? 62 : 0;
    }
    return 0; // Guardar el resto de Quick para Fase de Reacción
  }

  // --- EXCEPCIÓN DE ALTA PRIORIDAD 1: ROBO / VENTAJA DE CARTAS ---
  if (cid === 'CP-129') return (bot.deck?.length || 0) >= 2 ? 70 : 0; // Three Mouths, One Desire
  if (cid === 'CP-037') return (bot.deck?.length || 0) >= 2 ? 66 : 0; // Fool on the Hill
  if (cid === 'CP-006') return (bot.deck?.length || 0) >= 3 ? 64 : 0; // All Is Lost (Trash 3, add Unit)
  if (cid === 'CP-127') return (bot.deck?.length || 0) >= 4 ? 62 : 0; // The Heist (Trash 4, add Gear)
  if (cid === 'CP-085') return (bot.deck?.length || 0) >= 2 ? 72 : 0; // Nocturne Op55N1 (Draw 2)
  if (cid === 'CP-014') {
    // Bootleg Black Sapphire: vender top + robar 2 si tienes Gig par e impar
    const hasEven = myGigs.some((g) => Number(g.value) % 2 === 0);
    const hasOdd = myGigs.some((g) => Number(g.value) % 2 === 1);
    return hasEven && hasOdd ? 74 : 25;
  }
  if (cid === 'CP-120') {
    // Shattered Memories: solo si tiene pocas cartas en mano (<= 2) y el rival tiene más
    return myHandSize <= 2 && (bot.deck?.length || 0) >= 5 ? 70 : 0;
  }
  if (cid === 'CP-144') {
    // We Gotta Live Together: revivir hasta 2 Unidades de coste <= 3 desde Trash
    const trashUnits = (bot.trash || []).filter(
      (c) => getCardType(c) === 'UNIT' && (c.parsedCost || parseCardCost(c.cost) || 0) <= 3
    );
    if (trashUnits.length >= 2) return 84;
    if (trashUnits.length === 1) return 60;
    return 0;
  }

  // --- EXCEPCIÓN DE ALTA PRIORIDAD 2: DESTRUIR / BOTTOM-DECK UNIDAD RIVAL ---
  if (cid === 'CP-013') {
    // Bonnie and Clyde: derrotar unidad rival con poder <= 4
    const targets = oppUnits.filter((u) => (u.currentPower || 0) <= 4);
    return targets.length > 0 ? 74 + targets.length * 6 : 0;
  }
  if (cid === 'CP-016') {
    // Carnage at the Colosseum: derrotar unidad rival con menor poder que una unidad aliada
    const maxMyPower = Math.max(0, ...myUnits.map((u) => u.currentPower || 0));
    const hasTarget = oppUnits.some((u) => (u.currentPower || 0) < maxMyPower);
    return hasTarget ? 76 : 0;
  }
  if (cid === 'CP-028') {
    // (Don't Fear) The Reaper: girar todas las unidades rivales + destruir 1
    return oppUnits.length >= 2 ? 85 : oppUnits.length === 1 ? 66 : 0;
  }
  if (cid === 'CP-062') {
    // Les Éléments: bottom-deck la unidad rival de menor poder
    return oppUnits.length > 0 ? 72 : 0;
  }
  if (cid === 'CP-088') {
    // Over the Edge: derrotar unidad con poder <= valor de d20 aliado
    const myD20 = myGigs.find((g) => String(g.die || '').toLowerCase() === 'd20');
    if (!myD20) return 0;
    const hasTarget = oppUnits.some((u) => (u.currentPower || 0) <= (myD20.value || 0));
    return hasTarget ? 78 : 0;
  }
  if (cid === 'CP-098') {
    // Pyramid Song: -4 poder a unidad rival (o bottom-deck si poder 0)
    if (oppUnits.length === 0) return 0;
    const hasZero = oppUnits.some((u) => (u.currentPower || 0) === 0);
    const hasMinD4 = myGigs.some((g) => String(g.die || '').toLowerCase() === 'd4' && Number(g.value) === 1);
    if (hasZero || (hasMinD4 && oppUnits.some((u) => (u.currentPower || 0) <= 4))) return 82;
    // Útil si el bot va a combatir este turno contra esa unidad o bajar una amenaza grande
    const hasReadyAttacker = myUnits.some((u) => canUnitAttack(u, bot, gameState, 'UNIT'));
    return hasReadyAttacker || oppUnits.some((u) => (u.currentPower || 0) >= 5) ? 68 : 0;
  }
  if (cid === 'CP-130') {
    // Towerfall: -5 a todas las rivales (+ bottom-deck si 0)
    if (oppUnits.length === 0) return 0;
    return oppUnits.length >= 2 ? 86 : 64;
  }
  if (cid === 'CP-134') {
    // Unlikely Bond: bottom-deck aliada lista + rival gastada
    const readyAlly = myUnits.find((u) => !u.isSpent && (u.currentPower || 0) <= 3);
    const spentBigOpp = oppUnits.find((u) => u.isSpent && (u.currentPower || 0) >= 4);
    return readyAlly && spentBigOpp ? 72 : 0;
  }
  if (cid === 'CP-146') {
    // Wild in the Streets: derrotar unidad gastada
    const spentOpp = oppUnits.find((u) => u.isSpent);
    return spentOpp ? 75 : 0;
  }
  if (cid === 'CP-063') {
    // Live With the Aftermath: cada jugador destruye 1 unidad
    if (oppUnits.length === 0) return 0;
    const minMy = myUnits.length > 0 ? Math.min(...myUnits.map((u) => u.currentPower || 0)) : 0;
    const maxOpp = Math.max(...oppUnits.map((u) => u.currentPower || 0));
    return myUnits.length === 0 || maxOpp >= minMy + 2 ? 70 : 0;
  }

  // --- CONTROL DE UNIDADES RIVALES ---
  if (cid === 'CP-018') {
    // Chrome Reverie: congelar unidad rival (+ Call gratis si min Gig)
    return oppUnits.length > 0 ? 52 : 0;
  }
  if (cid === 'CP-020') {
    // Corporate Surveillance: girar unidad rival de coste <= 4
    const readyOpp = oppUnits.some((u) => !u.isSpent && (u.parsedCost || parseCardCost(u.cost) || 0) <= 4);
    return readyOpp ? 50 : 0;
  }
  if (cid === 'CP-074') {
    // Memory Relapse: girar rival + no endereza (+ robar si cred par)
    return oppUnits.length > 0 ? 58 : 0;
  }

  // --- AJUSTE DE GIGS (secundarios: solo si realmente dan robo o ventaja clara, tras Unidades/Gears) ---
  if (cid === 'CP-005') {
    // Afterparty at Lizzie's: ±1 Gig + robar si 2+ valores distintos
    if (myGigs.length + oppGigs.length === 0) return 0;
    return myGigs.length >= 2 ? 48 : 0;
  }
  if (cid === 'CP-048') {
    // Industrial Assembly: +4 Gig + robar si 8+
    const canGrow = myGigs.some((g) => (g.value || 1) < getGigMaxFace(g));
    if (!canGrow) return 0;
    const hitsEight = myGigs.some((g) => Math.min(getGigMaxFace(g), (g.value || 1) + 4) >= 8);
    return hitsEight ? 54 : 36;
  }
  if (cid === 'CP-132') {
    // Trust No One: -3 Gig + robar si min Gig (1)
    if (myGigs.length + oppGigs.length === 0) return 0;
    const hitsMin = myGigs.some((g) => g.value >= 2 && g.value <= 4);
    return hitsMin ? 56 : oppGigs.some((g) => g.value >= 6) ? 38 : 0;
  }
  if (cid === 'CP-094') {
    // Peace Offering: copiar valor + robar si pareja
    if (myGigs.length + oppGigs.length < 2) return 0;
    return myGigs.length >= 2 ? 46 : 0;
  }

  // --- BUFFOS DE COMBATE EN FASE PRINCIPAL ---
  if (cid === 'CP-010' || cid === 'CP-043') {
    const hasAttacker = myUnits.some((u) => canUnitAttack(u, bot, gameState));
    return hasAttacker && oppUnits.length > 0 ? 45 : 0;
  }

  return 30;
}

/**
 * Elige la mejor unidad aliada (o leyenda si es Gear de trigger al girar) para equipar un Gear.
 */
function chooseBestGearTarget(gear, bot, player, gameState) {
  const cid = resolveCardId(gear);
  const myUnits = bot.field || [];
  const isLegendFriendlyGear = ['CP-011', 'CP-084', 'CP-089', 'CP-102', 'CP-114', 'CP-126', 'CP-151'].includes(cid);
  const grantsBlocker = hasKeyword(gear, 'Blocker');

  if (myUnits.length > 0) {
    const dangerInfo = assessDangerAndSurvival(gameState);
    let best = null;
    let bestScore = -999;
    for (const u of myUnits) {
      let score = (u.currentPower || 0) * 2;
      if (!u.isSpent) score += 8;
      if (canUnitAttack(u, bot, gameState)) score += 10;
      if (grantsBlocker) {
        score += hasKeyword(u, 'Blocker') ? -20 : dangerInfo.isDanger ? 30 : 18;
      }
      if (dangerInfo.isDanger && !u.isSpent && hasKeyword(u, 'Blocker')) {
        score += 14; // Reforzar un Blocker listo en turno crítico defensivo
      }
      if (dangerInfo.enemyHasSmasherThreat && (u.gear || []).length >= 1) {
        score -= 22; // Evitar apilar 2 Gears en la misma unidad si Adam Smasher rival amenaza destruirla
      }
      if (cid === 'CP-030' && /^V(\s|$|\/\/)/i.test(String(u.name || '').trim())) {
        score += 25; // Dying Night sobre V endereza 2 Eddies
      }
      if ((cid === 'CP-039' || cid === 'CP-116') && (u.currentPower || 0) >= 4) {
        score += 12; // Gorilla Arms / Satori sobre atacante fuerte
      }
      if (resolveCardId(u) === 'CP-065' && (u.gear || []).length === 0) {
        score += 16; // Maelstrom Goons equipada fuerza descarte al robar Gig
      }
      const pBonus = parseCardPower(gear.powerVal || gear.power) || 0;
      const curPow = u.currentPower || 0;
      if (curPow < 10 && curPow + pBonus >= 10) {
        score += 18; // Cruzar umbral oficial de 10 fuerza (robar 2 Gigs)
      }
      if (score > bestScore) {
        bestScore = score;
        best = u;
      }
    }
    return best;
  }

  // Equipar en Leyenda boca arriba si es un Gear con efecto activo en la Zona de Leyendas
  if (isLegendFriendlyGear) {
    return (bot.legends || []).find((l) => l.isFaceUp && !l.isRemovedFromGame && !l.isOnField) || null;
  }
  return null;
}

/**
 * Decide qué carta vender (si conviene vender) siguiendo la estrategia de curva de Eddies:
 * - Turno 1 saliendo primero (1 Leyenda lista): SIEMPRE vender para llegar a 2 €$,
 *   SIN vender tu única Unidad de coste 2.
 * - Turno 1 saliendo segundo (3 Leyendas listas): vender para llegar a 4 €$,
 *   SIN vender tu única Unidad de coste 3–4.
 * - Turnos posteriores: vender hasta alcanzar ~7 Eddies de capacidad o poder pagar cartas caras en mano.
 */
function chooseCardToSellForBot(bot, player, gameState) {
  if (bot.hasSoldThisTurn || !bot.hand || bot.hand.length === 0) return null;

  const vendible = bot.hand.filter((c) => isCardVendible(c));
  if (vendible.length === 0) return null;

  const currentCap = getBotMaxCapacity(bot);
  const isTurn1GoingFirst = gameState.turnNumber === 1;
  const isTurn1GoingSecond = gameState.turnNumber === 2;
  const maxHandCost = Math.max(0, ...bot.hand.map((c) => getEffectiveCardCost(c, bot, gameState)));

  // Si ya tiene mucha capacidad (>= 7) y puede pagar toda su mano con holgura, conservar cartas
  if (!isTurn1GoingFirst && !isTurn1GoingSecond && currentCap >= 7 && currentCap >= maxHandCost) {
    return null;
  }
  // Si solo le queda 1 carta y ya tiene >= 4 Eddies, no quedarse con la mano vacía salvo que no pueda jugarla
  if (bot.hand.length === 1 && currentCap >= 4 && getEffectiveCardCost(bot.hand[0], bot, gameState) <= currentCap) {
    return null;
  }

  const unitsOfCost2 = bot.hand.filter(
    (c) => getCardType(c) === 'UNIT' && getEffectiveCardCost(c, bot, gameState) === 2
  );
  const unitsOfCost3to4 = bot.hand.filter((c) => {
    const cost = getEffectiveCardCost(c, bot, gameState);
    return getCardType(c) === 'UNIT' && cost >= 3 && cost <= 4;
  });

  // Puntuar cada carta vendible: mayor puntuación = MEJOR candidata para vender
  let bestCard = null;
  let bestSellScore = -999;

  for (const card of vendible) {
    const type = getCardType(card);
    const cost = getEffectiveCardCost(card, bot, gameState);
    let sellScore = 0;

    // 1. Proteger la jugada clave de Turno 1
    if (isTurn1GoingFirst && type === 'UNIT' && cost === 2 && unitsOfCost2.length === 1) {
      sellScore -= 100; // NUNCA vender tu única unidad de coste 2 en Turno 1 saliendo primero
    }
    if (isTurn1GoingSecond && type === 'UNIT' && cost >= 3 && cost <= 4 && unitsOfCost3to4.length === 1) {
      sellScore -= 80; // Proteger tu unidad en curva de Turno 1 saliendo segundo
    }

    // 2. Cartas caras imposibles de jugar aún son las mejores para vender al inicio
    if (cost >= currentCap + 3) sellScore += 35;
    else if (cost >= currentCap + 2) sellScore += 22;
    else if (cost >= 5 && gameState.turnNumber <= 4) sellScore += 18;

    // 3. Copias duplicadas en mano se venden con mucha menos pena
    const cid = resolveCardId(card);
    const copies = bot.hand.filter((c) => resolveCardId(c) === cid).length;
    if (copies >= 2) sellScore += 20;

    // 3b. Proteger trucos Quick de alto impacto y piezas únicas clave del Playbook del mazo (Chicago Meta)
    const playbook = detectBotArchetypePlaybook(bot);
    if (copies === 1 && ['CP-112', 'CP-125', 'CP-036'].includes(cid)) {
      sellScore -= 18; // Proteger Safety Override, Take Control, Floor It!
    }
    if (copies === 1 && playbook.protectFromSellIds.has(cid)) {
      sellScore -= 16; // Proteger piezas clave del arquetipo (Towerfall, Les Éléments, Placide, Overwatch, Satori, Pepe...)
    }
    // Con River Ward boca arriba, proteger al menos 1 Gear de coste <= 2 para jugarlo GRATIS a velocidad Quick
    if (
      playbook.preferHoldQuickGear &&
      type === 'GEAR' &&
      cost <= 2 &&
      (bot.legends || []).some((l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-104')
    ) {
      const cheapGearsInHand = (bot.hand || []).filter(
        (c) => getCardType(c) === 'GEAR' && getEffectiveCardCost(c, bot, gameState) <= 2
      ).length;
      if (cheapGearsInHand === 1) sellScore -= 24;
    }

    // 4. Programas situacionales o inútiles ahora son excelentes para vender
    if (type === 'PROGRAM') {
      const progUtility = evaluateProgramScore(card, bot, player, gameState);
      if (progUtility === 0) sellScore += 25;
      else if (progUtility < 50) sellScore += 10;
      else sellScore -= 15; // Conservar robo/removal útil
    } else if (type === 'GEAR') {
      // Si aún no hay unidades en mesa, vender Gears sobrantes es buena idea
      if ((bot.field || []).length === 0) sellScore += 16;
      else sellScore += 6;
    } else if (type === 'UNIT') {
      // Evitar vender unidades en curva jugables este turno
      if (cost <= currentCap + 1) sellScore -= 20;
    }

    if (sellScore > bestSellScore) {
      bestSellScore = sellScore;
      bestCard = card;
    }
  }

  return bestCard;
}

/**
 * Elige qué Leyenda boca abajo revelar (Call) SIN hacer trampas:
 * Las Leyendas boca abajo están ocultas para ambos jugadores, así que el Bot
 * solo usa información pública (preferir una ya girada si existe) y elige al azar.
 */
function chooseBestLegendToCall(bot) {
  const faceDown = (bot.legends || []).filter((l) => !l.isFaceUp && !l.isRemovedFromGame && !l.isOnField);
  if (faceDown.length === 0) return null;

  const spentFaceDown = faceDown.filter((l) => l.isSpent);
  const pool = spentFaceDown.length > 0 ? spentFaceDown : faceDown;
  const pickIdx = Math.floor(Math.random() * pool.length);
  return pool[pickIdx];
}

let botArrowBatchSeq = 1;

function shortArrowName(card, fallback = 'RIVAL') {
  const raw = String(card?.name || fallback).split(':')[0].trim();
  return raw.length > 22 ? `${raw.slice(0, 21)}…` : raw;
}

function captureBotActionSnapshot(gameState) {
  const p = gameState?.player || {};
  const b = gameState?.bot || {};
  return {
    playerField: (p.field || []).map((u) => ({
      instanceId: u.instanceId,
      name: u.name || 'Unidad',
      currentPower: Number(u.currentPower ?? u.parsedPower ?? 0),
      isSpent: Boolean(u.isSpent),
      cannotReadyNextTurn: Boolean(u.cannotReadyUntilNextTurn || u.cannotReadyNextTurn),
      cannotAttackUntilNextTurn: Boolean(u.cannotAttackUntilNextTurn),
      cannotBlock: Boolean(u.cannotBlock || u.cannotBlockThisTurn),
      mustAttackNextTurn: Boolean(u.mustAttackNextTurn),
      gearCount: (u.gear || []).length
    })),
    playerGigsSig: (p.gigs || []).map((g) => `${g.die}:${g.value}`).join('|'),
    playerGigsCount: (p.gigs || []).length,
    playerHandLen: (p.hand || []).length,
    playerLegends: (p.legends || []).map((l) => ({
      instanceId: l.instanceId,
      isFaceUp: Boolean(l.isFaceUp),
      isSpent: Boolean(l.isSpent)
    })),
    botField: (b.field || []).map((u) => ({
      instanceId: u.instanceId,
      name: u.name || 'Unidad',
      currentPower: Number(u.currentPower ?? u.parsedPower ?? 0),
      gearCount: (u.gear || []).length
    })),
    botLegends: (b.legends || []).map((l) => ({
      instanceId: l.instanceId,
      isFaceUp: Boolean(l.isFaceUp)
    })),
    botGigsSig: (b.gigs || []).map((g) => `${g.die}:${g.value}`).join('|'),
    botGigsCount: (b.gigs || []).length,
    hadModalChoice: Boolean(gameState?.pendingModalChoice),
    logLen: (gameState?.actionLog || []).length
  };
}

function findBotGearHostInstanceId(botState, gearInstanceId) {
  if (!botState || !gearInstanceId) return null;
  for (const u of botState.field || []) {
    if ((u.gear || []).some((g) => g.instanceId === gearInstanceId)) return u.instanceId;
  }
  for (const l of botState.legends || []) {
    if ((l.gear || []).some((g) => g.instanceId === gearInstanceId)) return l.instanceId;
  }
  return null;
}

function recordBotActionArrows(
  beforeSnap,
  gameState,
  { actionType = 'ACTION', card = null, sourceAnchor = null, explicitTargetId = null, extraArrows = [] } = {}
) {
  if (!beforeSnap || !gameState) return [];
  const p = gameState.player || {};
  const b = gameState.bot || {};
  const labelBase = shortArrowName(card, actionType);

  let sourceCandidates = ['bot-trash', 'bot-pill', 'bot-field'];
  if (sourceAnchor) {
    const rawList = Array.isArray(sourceAnchor) ? sourceAnchor : [sourceAnchor];
    const resolvedList = rawList.flatMap((anc) => {
      if (!anc) return [];
      const hostId = findBotGearHostInstanceId(b, anc);
      return hostId ? [hostId, anc] : [anc];
    });
    sourceCandidates = [...new Set([...resolvedList, 'bot-trash', 'bot-pill'])];
  } else if (card) {
    if (actionType === 'GEAR') {
      sourceCandidates = ['bot-pill', 'bot-trash', 'bot-field'];
    } else if (actionType === 'PROGRAM') {
      sourceCandidates = ['bot-trash', 'bot-pill', 'bot-field'];
    } else {
      const matchingFieldUnit = (b.field || []).find(
        (u) => u.instanceId === card.instanceId || u.legendInstanceId === card.instanceId
      );
      const gearHostId = findBotGearHostInstanceId(b, card.instanceId);
      sourceCandidates = [
        ...new Set(
          [
            matchingFieldUnit?.instanceId,
            gearHostId,
            card.instanceId,
            'bot-trash',
            'bot-pill',
            'bot-field'
          ].filter(Boolean)
        )
      ];
    }
  }

  const primarySourceId =
    sourceCandidates.find((c) => c && !['bot-trash', 'bot-pill', 'bot-field'].includes(c)) ||
    card?.instanceId ||
    null;

  const arrows = [...extraArrows];
  const afterPlayerField = p.field || [];
  const afterPlayerFieldMap = new Map(afterPlayerField.map((u) => [u.instanceId, u]));
  const afterPlayerTrashIds = new Set((p.trash || []).map((c) => c.instanceId));
  const afterPlayerHandIds = new Set((p.hand || []).map((c) => c.instanceId));

  // 1. Cambios sobre unidades del jugador (debuff, giro/congelado, cannotBlock, mustAttack, quitar gear, destrucción/bounce)
  for (const prevU of beforeSnap.playerField) {
    const curU = afterPlayerFieldMap.get(prevU.instanceId);
    if (curU) {
      const curPow = Number(curU.currentPower ?? curU.parsedPower ?? 0);
      const curCannotBlock = Boolean(curU.cannotBlock || curU.cannotBlockThisTurn);
      const curMustAttack = Boolean(curU.mustAttackNextTurn);
      if (curPow < prevU.currentPower) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: curU.instanceId,
          color: '#FF003C',
          dashed: true,
          label: `⚡ ${labelBase} (-${prevU.currentPower - curPow})`,
          targetPlayerUnitId: curU.instanceId
        });
      } else if (
        (!prevU.isSpent && curU.isSpent) ||
        (!prevU.cannotReadyNextTurn && Boolean(curU.cannotReadyUntilNextTurn || curU.cannotReadyNextTurn)) ||
        (!prevU.cannotAttackUntilNextTurn && Boolean(curU.cannotAttackUntilNextTurn))
      ) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: curU.instanceId,
          color: '#ff4fd8',
          dashed: true,
          label: `🔒 ${labelBase}`,
          targetPlayerUnitId: curU.instanceId
        });
      } else if ((!prevU.cannotBlock && curCannotBlock) || (!prevU.mustAttackNextTurn && curMustAttack)) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: curU.instanceId,
          color: '#ff4fd8',
          dashed: true,
          label: !prevU.cannotBlock && curCannotBlock ? `🚫 ${labelBase}` : `🎯 ${labelBase}`,
          targetPlayerUnitId: curU.instanceId
        });
      } else if ((curU.gear || []).length < prevU.gearCount) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: curU.instanceId,
          color: '#FF003C',
          dashed: true,
          label: `💥 ${labelBase} (-GEAR)`,
          targetPlayerUnitId: curU.instanceId
        });
      }
    } else {
      const uShort = shortArrowName(prevU, 'UNIDAD');
      if (afterPlayerTrashIds.has(prevU.instanceId)) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: ['player-trash', 'player-field'],
          color: '#FF003C',
          dashed: true,
          label: `☠️ ${labelBase} → ${uShort}`
        });
      } else if (afterPlayerHandIds.has(prevU.instanceId)) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: ['player-hand', 'player-field'],
          color: '#ff4fd8',
          dashed: true,
          label: `↩️ ${labelBase} → ${uShort}`
        });
      } else {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: ['player-deck', 'player-field'],
          color: '#FF003C',
          dashed: true,
          label: `⚡ ${labelBase} → ${uShort}`
        });
      }
    }
  }

  // 2. Cambios sobre Gigs del jugador (robo, ajuste, intercambio)
  const afterPlayerGigsSig = (p.gigs || []).map((g) => `${g.die}:${g.value}`).join('|');
  if (afterPlayerGigsSig !== beforeSnap.playerGigsSig) {
    const stoleGig = (p.gigs || []).length < beforeSnap.playerGigsCount;
    arrows.push({
      fromAnchor: sourceCandidates,
      toAnchor: ['player-gigs', 'player-field'],
      color: '#FF003C',
      dashed: true,
      label: stoleGig ? `🎲 ${labelBase} (ROBA GIG)` : `🎲 ${labelBase} (GIGS)`
    });
  }

  // 3. Descarte forzado en mano del jugador
  if ((p.hand || []).length < beforeSnap.playerHandLen) {
    arrows.push({
      fromAnchor: sourceCandidates,
      toAnchor: ['player-hand', 'player-trash', 'player-field'],
      color: '#ff4fd8',
      dashed: true,
      label: `🃏 ${labelBase} (MANO)`
    });
  }

  // 4. Leyendas del jugador afectadas
  const afterPlayerLegendsMap = new Map((p.legends || []).map((l) => [l.instanceId, l]));
  for (const prevL of beforeSnap.playerLegends) {
    const curL = afterPlayerLegendsMap.get(prevL.instanceId);
    if (curL && (Boolean(curL.isFaceUp) !== prevL.isFaceUp || Boolean(curL.isSpent) !== prevL.isSpent)) {
      arrows.push({
        fromAnchor: sourceCandidates,
        toAnchor: [curL.instanceId, 'player-field'],
        color: '#ff4fd8',
        dashed: true,
        label: `⚡ ${labelBase}`
      });
    }
  }

  // 5. Gear equipado por el rival sobre su propia unidad
  if (actionType === 'GEAR' && explicitTargetId) {
    arrows.push({
      fromAnchor: ['bot-pill', 'bot-trash'],
      toAnchor: [explicitTargetId, 'bot-field'],
      color: '#FCEE0A',
      dashed: true,
      label: `🔧 ${labelBase}`
    });
  }

  // 6. Buffs a unidades del rival por Programa / Habilidad / Trigger PLAY
  const afterBotFieldMap = new Map((b.field || []).map((u) => [u.instanceId, u]));
  for (const prevB of beforeSnap.botField) {
    const curB = afterBotFieldMap.get(prevB.instanceId);
    if (!curB || curB.instanceId === explicitTargetId) continue;
    const curPow = Number(curB.currentPower ?? curB.parsedPower ?? 0);
    if (curPow > prevB.currentPower) {
      arrows.push({
        fromAnchor: sourceCandidates,
        toAnchor: curB.instanceId,
        color: '#FCEE0A',
        dashed: true,
        label: `⚡ ${labelBase} (+${curPow - prevB.currentPower})`
      });
    }
  }

  // 6.B. Leyenda propia volteada gratis por PLAY/Programa (ej: Tyger's Whisper, Chrome Reverie)
  if (actionType !== 'CALL_LEGEND' && Array.isArray(beforeSnap.botLegends)) {
    const afterBotLegendsMap = new Map((b.legends || []).map((l) => [l.instanceId, l]));
    for (const prevBL of beforeSnap.botLegends) {
      const curBL = afterBotLegendsMap.get(prevBL.instanceId);
      if (curBL && !prevBL.isFaceUp && curBL.isFaceUp) {
        arrows.push({
          fromAnchor: sourceCandidates,
          toAnchor: [curBL.instanceId, 'bot-field'],
          color: '#FCEE0A',
          dashed: true,
          label: `👑 ${labelBase}`
        });
      }
    }
  }

  // 7. Gigs del propio rival modificados por Programa o Habilidad
  const afterBotGigsSig = (b.gigs || []).map((g) => `${g.die}:${g.value}`).join('|');
  if (afterBotGigsSig !== beforeSnap.botGigsSig && actionType !== 'END_BOT_TURN') {
    arrows.push({
      fromAnchor: sourceCandidates,
      toAnchor: 'bot-gigs',
      color: '#FCEE0A',
      dashed: true,
      label: `🎲 ${labelBase}`
    });
  }

  // 8. Decisión interactiva lanzada al jugador (ej: Fool on the Hill)
  if (!beforeSnap.hadModalChoice && gameState.pendingModalChoice && arrows.length === 0) {
    arrows.push({
      fromAnchor: sourceCandidates,
      toAnchor: ['player-field', 'player-pill'],
      color: '#ff4fd8',
      dashed: true,
      label: `⚡ ${labelBase}`
    });
  }

  // 9. Respaldo por log recién añadido (solo para efectos que no cambian stats/flags rastreados;
  // evita falsos positivos con cartas homónimas desplegadas por el rival o duplicadas en mesa)
  if (arrows.length === 0 && typeof beforeSnap.logLen === 'number') {
    const newCount = Math.max(0, (gameState.actionLog || []).length - beforeSnap.logLen);
    if (newCount > 0) {
      const rawRecentLogs = (gameState.actionLog || []).slice(0, newCount);
      const effectLogs = rawRecentLogs
        .filter((line) => {
          const txt = String(line || '');
          // Ignorar líneas de despliegue/venta/llamada/declaración que solo nombran la carta jugada por el rival
          if (/paga\s+\d+\s+€\$\s+y\s+(despliega|lleva\s+a\s+su\s+Leyenda|juega)/i.test(txt)) return false;
          if (/FASE 1: DECLARACIÓN DE ATAQUE|FASE 2: REACCIÓN|vende\s+"/i.test(txt)) return false;
          return true;
        })
        .map((line) => String(line || '').replace(/\[[^\]]+\]/g, '').trim());

      const effectLogsText = effectLogs.join(' \n ');
      if (effectLogsText) {
        const isAoELog = /todas\s+las\s+unidades|a\s+todas|all\s+rival/i.test(effectLogsText);
        for (const pu of afterPlayerField) {
          const puName = String(pu.name || '').trim();
          const puShort = puName.split('//')[0].split(':')[0].trim();
          if (
            (puName && effectLogsText.includes(`"${puName}"`)) ||
            (puName && effectLogsText.includes(puName)) ||
            (puShort && puShort.length >= 5 && effectLogsText.includes(`"${puShort}`))
          ) {
            arrows.push({
              fromAnchor: sourceCandidates,
              toAnchor: pu.instanceId,
              color: '#ff4fd8',
              dashed: true,
              label: `⚡ ${labelBase}`,
              targetPlayerUnitId: pu.instanceId
            });
            // Si hay varias copias con el mismo nombre y el efecto no es global (AoE),
            // apuntar como máximo a 1 instancia y nunca duplicar flechas por nombre.
            if (!isAoELog) break;
          }
        }
        if (arrows.length === 0 && /tus gigs|gig rival|roba.*gig|reduce.*gig/i.test(effectLogsText)) {
          arrows.push({
            fromAnchor: sourceCandidates,
            toAnchor: ['player-gigs', 'player-field'],
            color: '#FF003C',
            dashed: true,
            label: `🎲 ${labelBase}`
          });
        }
      }
    }
  }

  const batchId = `bot-arr-${Date.now()}-${botArrowBatchSeq++}`;
  if (arrows.length > 0) {
    gameState.lastBotActionArrows = {
      batchId,
      actionType,
      sourceInstanceId: primarySourceId,
      arrows: arrows.map((a, idx) => ({
        ...a,
        sourceInstanceId: a.sourceInstanceId || primarySourceId,
        id: `${batchId}-${idx}`
      }))
    };
  } else if (actionType !== 'COMBAT_RESULT') {
    // Limpiar explícitamente flechas de acciones previas para que nunca convivan
    // flechas viejas de una copia anterior con la nueva acción/ataque de otra copia.
    gameState.lastBotActionArrows = {
      batchId,
      actionType,
      sourceInstanceId: primarySourceId,
      arrows: []
    };
  }
  return arrows;
}

/**
 * Evalúa si conviene activar una habilidad (↷) de una Leyenda/Unidad del bot.
 * Regla clave: si activar la habilidad NO genera una ventaja táctica real (o rompe la reserva
 * de Eddies para cartas [Quick] defensivas), NO se activa y la Leyenda se conserva lista.
 */
function tryActivateBotAbilities(gameState, bot, player, options = {}) {
  const { phase = 'POST_PLAY', reservedQuickCost = 0 } = options;
  let activatedAny = false;
  const openCapacity = getBotMaxCapacity(bot);
  const botCred = (bot.gigs || []).reduce((s, g) => s + (Number(g.value) || 0), 0);
  const playerCred = (player.gigs || []).reduce((s, g) => s + (Number(g.value) || 0), 0);
  const playerHasMeredithPunish = (player.field || []).some(
    (u) => resolveCardId(u) === 'CP-075' || String(u.slug || '').toLowerCase().includes('meredith-stout')
  );
  const botHasAltMinGigSynergy = (bot.legends || []).some(
    (l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-008'
  );
  const dangerSnap = assessDangerAndSurvival(gameState);
  const mustAttackForGigs = (player.gigs || []).length >= 7 || dangerSnap.isCriticalDanger;

  const hasValuePair = (gigs) => {
    const seen = new Set();
    for (const g of gigs || []) {
      const v = Number(g.value);
      if (seen.has(v)) return true;
      seen.add(v);
    }
    return false;
  };
  const wouldCreateOwnPair = (targetGig, newVal) => {
    if (hasValuePair(bot.gigs)) return false;
    return (bot.gigs || []).some((g) => g !== targetGig && Number(g.value) === Number(newVal));
  };
  const wouldBreakOppPair = (targetGig, newVal) => {
    const counts = new Map();
    (player.gigs || []).forEach((g) => counts.set(Number(g.value), (counts.get(Number(g.value)) || 0) + 1));
    return (counts.get(Number(targetGig.value)) || 0) >= 2 && (counts.get(Number(newVal)) || 0) === 0;
  };

  const equippedGearsOnLegends = (bot.legends || [])
    .filter((l) => l.isFaceUp && !l.isSpent && !l.isOnField && !l.isRemovedFromGame)
    .flatMap((l) => l.gear || []);
  const equippedGearsOnUnits = (bot.field || [])
    .filter((u) => !u.isSpent && !u.isLagging)
    .flatMap((u) => u.gear || []);

  const candidates = [
    ...(bot.legends || []).filter((l) => l.isFaceUp && !l.isSpent && !l.isOnField && !l.isRemovedFromGame),
    ...(bot.field || []).filter((u) => !u.isSpent && !u.isLagging),
    ...equippedGearsOnLegends,
    ...equippedGearsOnUnits
  ];

  const getNumericCost = (c) =>
    typeof c?.parsedCost === 'number'
      ? c.parsedCost
      : typeof c?.costNum === 'number'
      ? c.costNum
      : parseInt(String(c?.cost || '').replace(/\D/g, ''), 10) || 0;

  const maxHandCost = Math.max(0, ...(bot.hand || []).map(getNumericCost));

  for (const card of candidates) {
    const cid = resolveCardId(card);
    const isLegendCard = (bot.legends || []).some((l) => l.instanceId === card.instanceId);
    const abilities = getCardActivatedAbilities(card, 'bot', gameState);
    for (const ab of abilities) {
      if (!ab.canActivateNow) continue;
      const totalEddieDrain = (ab.costEddie || 0) + (isLegendCard ? 1 : 0);
      // Si activar la habilidad rompe la reserva de Eddies para un [Quick] defensivo, NO gastarla
      if (reservedQuickCost > 0 && openCapacity - totalEddieDrain < reservedQuickCost) {
        continue;
      }

      let shouldUse = false;

      if (phase === 'PRE_PLAY') {
        // ANTES de jugar cartas de la mano, activar habilidades de tempo/ventaja neta inmediata
        if (cid === 'CP-104' && ab.id === 'CP-104-TAP') {
          // River Ward (QUICK ↷): equipar GRATIS un Gear de coste <= 2 sobre unidad en campo (ahorra 1-2 €$)
          const hasCheapGear = (bot.hand || []).some(
            (c) => getCardType(c) === 'GEAR' && getNumericCost(c) <= 2
          );
          const hasUnit = (bot.field || []).length > 0;
          const hasAdrenalineLag =
            (bot.hand || []).some((c) => resolveCardId(c) === 'CP-004') &&
            (bot.field || []).some((u) => u.isLagging);
          shouldUse = hasCheapGear && (hasUnit || hasAdrenalineLag);
        } else if (cid === 'CP-089' && ab.id === 'CP-089-TAP') {
          // Overwatch (QUICK 1 €$, ↷): destruir una unidad rival gastada peligrosa descartando carta sobrante
          const killableByOverwatch = (player.field || []).some(
            (u) =>
              u.isSpent &&
              !u.cannotBeDefeatedThisTurn &&
              getNumericCost(u) <= maxHandCost &&
              ((u.currentPower || 0) >= 4 || (u.gear || []).length > 0 || hasKeyword(u, 'Blocker'))
          );
          shouldUse = killableByOverwatch && (bot.hand || []).length >= 2;
        } else if (cid === 'CP-008' && ab.id === 'CP-008-DISCOUNT') {
          // Girar a Alt cuesta 1 €$ de capacidad: solo da ganancia neta si hay >= 2 min Gigs (descuento >= 2 €$)
          // y un Programa en mano de coste >= 3 que el Bot podrá pagar este turno.
          const minGigs = (bot.gigs || []).filter((g) => Number(g.value) === 1).length;
          if (minGigs >= 2) {
            shouldUse = (bot.hand || []).some((c) => {
              if (getCardType(c) !== 'PROGRAM') return false;
              const curCost = getEffectiveCardCost(c, bot, gameState);
              const discounted = Math.max(1, curCost - minGigs);
              return curCost - discounted >= 2 && discounted <= openCapacity - 1;
            });
          }
        } else if (cid === 'CP-059') {
          // Kerry Unit: robar 2 cartas solo si no hace falta para atacar por supervivencia/letal y quedan cartas en mazo
          shouldUse = !mustAttackForGigs && (bot.deck || []).length >= 2;
        } else if (cid === 'CP-057') {
          // Judy Legend: antes de jugar, solo si no hay ninguna jugada asequible en mano (para buscar Programa)
          const hasAnyPlayable = (bot.hand || []).some(
            (c) => getEffectiveCardCost(c, bot, gameState) <= openCapacity
          );
          shouldUse = !hasAnyPlayable && (bot.deck || []).length >= 1;
        }
      } else {
        // POST_PLAY (tras jugar cartas y respetando reserva Quick):
        // Activar habilidades gratuitas O de pago (Alt Trash, River Ward, Overwatch, Panam, Evelyn) cuando generen VENTAJA REAL.
        if (cid === 'CP-104' && ab.id === 'CP-104-TAP') {
          const hasCheapGear = (bot.hand || []).some(
            (c) => getCardType(c) === 'GEAR' && getNumericCost(c) <= 2
          );
          const hasTarget =
            (bot.field || []).length > 0 ||
            (bot.legends || []).some((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame);
          shouldUse = hasCheapGear && hasTarget;
        } else if (cid === 'CP-008' && ab.id === 'CP-008-RECURSION') {
          // Alt Cunningham (1 €$, ↷): reciclar Programas de alto impacto desde la Basura (clave BBG / BBR Chicago!)
          const remainingAfterAlt = openCapacity - 2; // 1 por girar a Alt + 1 por coste de activación
          const highImpactIds = new Set(['CP-130', 'CP-062', 'CP-074', 'CP-085', 'CP-129', 'CP-098', 'CP-025', 'CP-094', 'CP-018']);
          const oppHasUnits = (player.field || []).length > 0;
          shouldUse = (bot.trash || []).some((prog) => {
            if (getCardType(prog) !== 'PROGRAM') return false;
            const pid = resolveCardId(prog);
            if (!highImpactIds.has(pid)) return false;
            if (['CP-130', 'CP-062', 'CP-074', 'CP-018'].includes(pid) && !oppHasUnits) return false;
            if (pid === 'CP-025' && !(player.field || []).some((u) => (u.gear || []).length > 0)) return false;
            const progCost = getEffectiveCardCost(prog, bot, gameState);
            return progCost <= remainingAfterAlt && openCapacity - 2 - progCost >= reservedQuickCost;
          });
        } else if (cid === 'CP-089' && ab.id === 'CP-089-TAP') {
          // Overwatch (1 €$, ↷): rematar unidad rival gastada peligrosa
          const killableByOverwatch = (player.field || []).some(
            (u) =>
              u.isSpent &&
              !u.cannotBeDefeatedThisTurn &&
              getNumericCost(u) <= maxHandCost &&
              ((u.currentPower || 0) >= 3 || (u.gear || []).length > 0 || hasKeyword(u, 'Blocker'))
          );
          shouldUse = killableByOverwatch && (bot.hand || []).length >= 1;
        } else if (cid === 'CP-092' && ab.id === 'CP-092-TAP') {
          // Panam Palmer (2 €$, ↷): transferir Gear a una unidad gastada sin Gear para enderezarla y volver a atacar
          const hasSpentUnequipped = (bot.field || []).some((u) => u.isSpent && (!u.gear || u.gear.length === 0));
          shouldUse = hasSpentUnequipped && (card.gear || []).length > 0;
        } else if (cid === 'CP-033' && ab.id === 'CP-033-TAP') {
          // Evelyn Parker (1 €$, ↷): obligar a atacar a una unidad rival débil/utilitaria si tenemos mesa para cazarla
          const hasWeakRival = (player.field || []).some((u) => (u.currentPower || 0) <= 3 && !u.mustAttackNextTurn);
          shouldUse = hasWeakRival && (bot.field || []).length > 0;
        } else if (cid === 'CP-059') {
          shouldUse = !mustAttackForGigs && (bot.deck || []).length >= 1;
        } else if (cid === 'CP-057') {
          // Judy: filtrar top deck solo si quedan cartas en mazo y no compromete reserva Quick
          shouldUse = (bot.deck || []).length >= 1;
        } else if (cid === 'CP-026') {
          // Dexter Legend (+2 a Gig): activar solo si genera +2 reales, crea pareja, cruza 8+ o da la vuelta al Street Cred
          shouldUse = (bot.gigs || []).some((g) => {
            const maxF = getGigMaxFace(g);
            const delta = Math.min(2, maxF - (g.value || 1));
            if (delta <= 0) return false;
            const newV = (g.value || 1) + delta;
            const flipsCred = botCred <= playerCred && botCred + delta > playerCred;
            const crosses8 = (g.value || 1) < 8 && newV >= 8;
            const makesPair = wouldCreateOwnPair(g, newV);
            return delta >= 2 || flipsCred || crosses8 || makesPair;
          });
        } else if (cid === 'CP-082') {
          // Muamar Reyes (±1 a Gig): activar SOLO si genera ventaja real (pareja, romper pareja rival, umbral 8+, min Gig para Alt o voltear Street Cred)
          const ownAdv = (bot.gigs || []).some((g) => {
            const maxF = getGigMaxFace(g);
            if ((g.value || 1) < maxF) {
              const nv = (g.value || 1) + 1;
              if (wouldCreateOwnPair(g, nv)) return true;
              if ((g.value || 1) === 7 && nv === 8) return true;
              if (botCred <= playerCred && botCred + 1 > playerCred) return true;
            }
            if (botHasAltMinGigSynergy && (g.value || 1) === 2) return true;
            return false;
          });
          const oppAdv =
            !playerHasMeredithPunish &&
            (player.gigs || []).some((g) => {
              if ((g.value || 1) <= 1) return false;
              const nv = (g.value || 1) - 1;
              if (wouldBreakOppPair(g, nv)) return true;
              if ((g.value || 1) === 8 && nv === 7) return true;
              if (playerCred >= botCred && playerCred - 1 < botCred) return true;
              return false;
            });
          shouldUse = ownAdv || oppAdv;
        } else if (cid === 'CP-143') {
          // Wakako (-2 a Gig rival): activar solo si resta 2 reales, rompe pareja, baja de 8+ o voltea Street Cred (evitando regalar trigger a Meredith)
          shouldUse = (player.gigs || []).some((g) => {
            const drop = Math.min(2, (g.value || 1) - 1);
            if (drop <= 0) return false;
            const nv = (g.value || 1) - drop;
            const breaksPair = wouldBreakOppPair(g, nv);
            const dropsBelow8 = (g.value || 1) >= 8 && nv < 8;
            const flipsCred = playerCred >= botCred && playerCred - drop < botCred;
            if (playerHasMeredithPunish) return breaksPair || dropsBelow8 || flipsCred;
            return drop >= 2 || breaksPair || dropsBelow8 || flipsCred;
          });
        } else if (cid === 'CP-045') {
          // Hanako (Swap Gig): solo si el intercambio aporta >= +2 Street Cred reales
          const minBot = Math.min(...(bot.gigs || []).map((g) => g.value || 99));
          const maxPlayer = Math.max(0, ...(player.gigs || []).map((g) => g.value || 0));
          shouldUse = (bot.gigs || []).length > 0 && (player.gigs || []).length > 0 && maxPlayer - minBot >= 2;
        } else if (cid === 'CP-091') {
          // Padre (igualar Gig al del otro jugador): comprobar ganancia REAL respetando maxFace en ambas direcciones
          let bestSwing = 0;
          let tacticalHit = false;
          for (const ownG of bot.gigs || []) {
            const maxF = getGigMaxFace(ownG);
            for (const oppG of player.gigs || []) {
              const newOwn = Math.max(1, Math.min(maxF, oppG.value || 1));
              const ownGain = newOwn - (ownG.value || 1);
              if (ownGain > bestSwing) bestSwing = ownGain;
              if (ownGain > 0 && (wouldCreateOwnPair(ownG, newOwn) || ((ownG.value || 1) < 8 && newOwn >= 8) || (botCred <= playerCred && botCred + ownGain > playerCred))) {
                tacticalHit = true;
              }
              if (!playerHasMeredithPunish) {
                const oppMaxF = getGigMaxFace(oppG);
                const newOpp = Math.max(1, Math.min(oppMaxF, ownG.value || 1));
                const oppDrop = (oppG.value || 1) - newOpp;
                if (oppDrop > bestSwing) bestSwing = oppDrop;
                if (oppDrop > 0 && (wouldBreakOppPair(oppG, newOpp) || ((oppG.value || 1) >= 8 && newOpp < 8) || (playerCred >= botCred && playerCred - oppDrop < botCred))) {
                  tacticalHit = true;
                }
              }
            }
          }
          shouldUse = bestSwing >= 3 || tacticalHit;
        }
      }

      if (shouldUse) {
        const snapBeforeAb = captureBotActionSnapshot(gameState);
        const res = executeCardActivatedAbility(gameState, 'bot', card.instanceId, ab.id);
        if (res && res.success) {
          recordBotActionArrows(snapBeforeAb, gameState, {
            actionType: 'ABILITY',
            card,
            sourceAnchor: card.instanceId
          });
          activatedAny = { card, ability: ab };
          break;
        }
      }
    }
    if (activatedAny) break;
  }
  return activatedAny;
}

// =========================================================================
// 1. FASE DE REACCIÓN DEL BOT (BLOCKER / CALL / QUICK)
// =========================================================================

/**
 * Decide si el bot desea interceptar un ataque del jugador usando una de sus unidades con Blocker.
 * IA Táctica v3:
 * - Respeta Johnny vs CORPO, unidades imbloqueables y bonos al atacar (Saburo +1 / Saul +2).
 * - Consciencia de Safety Override rival: no regala un Blocker valioso ante un atacante pequeño salvo riesgo letal.
 * - Soporta trampa proactiva de Safety Override propio (bloquear con unidad barata para destruir un gigante rival).
 */
export function decideBotBlocker(botState, attackerPower, isGigAttack = false, attackerUnit = null, gameState = null, options = {}) {
  // Reglas de imbloqueable (ej: CP-081 MT0D12 Flathead cuando el atacante tiene menor Street Cred)
  if (gameState && attackerUnit && !canUnitBeBlocked(attackerUnit, 'player', gameState)) {
    return null;
  }

  const readyBlockers = (botState.field || []).filter(
    (u) => !u.isSpent && hasKeyword(u, 'Blocker') && !u.cannotBlock && !u.cannotBlockThisTurn
  );
  if (readyBlockers.length === 0) return null;

  const player = gameState?.player || null;
  const attIsJohnny = isJohnnyUnit(attackerUnit);
  const atkBonus = attackerUnit && player ? getAttackPowerBonus(attackerUnit, player).bonus : 0;
  const effectiveAttPower = Math.max(0, Number(attackerUnit?.currentPower ?? attackerPower ?? 0) + atkBonus);
  const gigsStolen = calculateGigsToSteal(effectiveAttPower);
  const playerHasSafetyOverride = Boolean(player?.safetyOverrideActive);
  const attackerValue = getUnitStrategicValue(attackerUnit);
  const lethalGigThreat = Boolean(
    isGigAttack &&
    gigsStolen >= 1 &&
    (
      (gameState?.overtime && ((player?.gigs?.length || 0) + gigsStolen >= 7)) ||
      (botState.gigs || []).length <= gigsStolen + 1
    )
  );

  const canBlockerWin = (b) => {
    if (attackerUnit?.cannotBeDefeatedThisTurn) return false;
    if (attIsJohnny && isCorpoUnit(b)) return false;
    if (isJohnnyUnit(b) && isCorpoUnit(attackerUnit)) return true;
    const bPow = getEffectiveFightPower(b, botState, attackerUnit, false).power;
    const aPow = attackerUnit
      ? getEffectiveFightPower(attackerUnit, player, b, true).power
      : effectiveAttPower;
    return bPow > aPow;
  };
  const canBlockerTieOrWin = (b) => {
    if (attIsJohnny && isCorpoUnit(b)) return false;
    if (isJohnnyUnit(b) && isCorpoUnit(attackerUnit)) return true;
    const bPow = getEffectiveFightPower(b, botState, attackerUnit, false).power;
    const aPow = attackerUnit
      ? getEffectiveFightPower(attackerUnit, player, b, true).power
      : effectiveAttPower;
    return bPow >= aPow;
  };

  // Si el jugador tiene Safety Override ACTIVO: cualquier Blocker que gane el combate morirá igualmente por venganza.
  // Evitar sacrificar un Blocker valioso (coste >= 5, Leyenda o con Gear) salvo emergencia letal o intercambio favorable.
  const isSafeAgainstSafetyOverride = (b) => {
    if (!playerHasSafetyOverride) return true;
    if (lethalGigThreat) return true;
    const blockerVal = getUnitStrategicValue(b);
    return blockerVal <= attackerValue + 1.5;
  };

  // Trampa proactiva: si el Bot tiene Safety Override listo para jugar en Reacción y el atacante es un gigante,
  // sacrificar el Blocker más barato destruye al gigante rival.
  if (options.botHasSafetyOverrideReady && !attackerUnit?.cannotBeDefeatedThisTurn && attackerValue >= 10) {
    const cheapBlocker = [...readyBlockers]
      .filter((b) => !canBlockerWin(b) && getUnitStrategicValue(b) <= attackerValue - 2.5)
      .sort((a, b) => getUnitStrategicValue(a) - getUnitStrategicValue(b))[0];
    if (cheapBlocker) return cheapBlocker;
  }

  if (isGigAttack) {
    // 1. Mejor blocker que gane o empate limpiamente (respetando Safety Override rival)
    const strongBlocker = [...readyBlockers]
      .filter((b) => canBlockerTieOrWin(b) && isSafeAgainstSafetyOverride(b))
      .sort((a, b) => getUnitStrategicValue(a) - getUnitStrategicValue(b))[0];
    if (strongBlocker) return strongBlocker;

    // 2. Si el atacante va a robar Gigs críticos (o 2+ Gigs / pocos Gigs propios), sacrificar el blocker más barato
    if (gigsStolen >= 1 && (lethalGigThreat || (botState.gigs || []).length <= 4 || gigsStolen >= 2)) {
      const disposable = [...readyBlockers]
        .filter((b) => lethalGigThreat || !playerHasSafetyOverride || getUnitStrategicValue(b) <= 8)
        .sort((a, b) => getUnitStrategicValue(a) - getUnitStrategicValue(b))[0];
      if (disposable) return disposable;
    }
  } else {
    // Ataque a una unidad del bot: bloquear si el blocker GANA limpiamente (y no se regala ante Safety Override)
    const winningBlocker = [...readyBlockers]
      .filter((b) => canBlockerWin(b) && isSafeAgainstSafetyOverride(b))
      .sort((a, b) => getUnitStrategicValue(a) - getUnitStrategicValue(b))[0];
    if (winningBlocker) return winningBlocker;
  }

  return null;
}

/**
 * Evalúa y ejecuta la Fase de Respuesta (React Phase) del Bot cuando el Jugador declara un ataque (IA Táctica v3):
 * 1. Detecta si el Bot tiene Safety Override / Floor It! / Take Control disponibles y evalúa el Blocker óptimo.
 * 2. Puntúa y juega SOLO la carta Quick que realmente aporta ventaja (nunca desperdicia Safety Override si ya gana).
 * 3. Llama a una Leyenda boca arriba solo si sobra 1 €$ y resulta provechoso.
 */
export function executeBotReaction(gameState, attackerUnit, targetType, targetUnitId = null) {
  const bot = gameState.bot;
  const player = gameState.player;
  const isGigAttack = targetType === 'GIGS';
  const botCap = getBotMaxCapacity(bot);
  const atkBonus = getAttackPowerBonus(attackerUnit, player).bonus;
  const effectiveAttPower = Math.max(0, Number(attackerUnit?.currentPower || 0) + atkBonus);
  const gigsStolen = calculateGigsToSteal(effectiveAttPower);

  const botSafetyOverrideCard = (bot.hand || []).find(
    (c) => resolveCardId(c) === 'CP-112' && getEffectiveCardCost(c, bot, gameState) <= botCap
  );
  const botHasSafetyOverrideReady = Boolean(botSafetyOverrideCard && !bot.safetyOverrideActive);

  // 1. Evaluar Blocker (consciente de Safety Override rival y de trampa Safety Override propia)
  const attackerIsUnblockable = !canUnitBeBlocked(attackerUnit, 'player', gameState);
  let chosenBlocker = decideBotBlocker(bot, effectiveAttPower, isGigAttack, attackerUnit, gameState, {
    botHasSafetyOverrideReady
  });
  const defenderUnit =
    chosenBlocker ||
    (!isGigAttack && targetUnitId
      ? (bot.field || []).find((u) => u.instanceId === targetUnitId) || null
      : null);
  const willFight = Boolean(defenderUnit);

  // Calcular resultado previsto del combate si habrá pelea
  let botWillLoseFight = false;
  let fightGap = 0; // positivo = atacante supera al defensor por N puntos
  if (willFight && attackerUnit && defenderUnit) {
    const attFightPow = getEffectiveFightPower(attackerUnit, player, defenderUnit, true).power;
    const defFightPow = getEffectiveFightPower(defenderUnit, bot, attackerUnit, false).power;
    const johnnyWins = isJohnnyUnit(attackerUnit) && isCorpoUnit(defenderUnit);
    const botJohnnyWins = isJohnnyUnit(defenderUnit) && isCorpoUnit(attackerUnit);
    fightGap = attFightPow - defFightPow;
    botWillLoseFight = johnnyWins || (!botJohnnyWins && attFightPow > defFightPow);
  }

  // 1.B: Habilidades [Quick] de Leyendas y Gears en Fase de Reacción (Overwatch, River Ward, Goro Takemura, Dum Dum)
  const attackerStillAlive = () => (player.field || []).some((u) => u.instanceId === attackerUnit?.instanceId);

  // 1.B.1: Overwatch [Quick 1 €$, ↷] — destruir al atacante (ya está Spent!) si es amenaza mayor
  if (attackerUnit && !attackerUnit.cannotBeDefeatedThisTurn && (bot.hand || []).length >= 1) {
    const attackerCost =
      typeof attackerUnit.parsedCost === 'number'
        ? attackerUnit.parsedCost
        : typeof attackerUnit.costNum === 'number'
        ? attackerUnit.costNum
        : parseInt(String(attackerUnit.cost || '').replace(/\D/g, ''), 10) || 0;
    const isMajorThreat =
      effectiveAttPower >= 5 ||
      (attackerUnit.gear || []).length > 0 ||
      gigsStolen >= 2 ||
      (isGigAttack && !chosenBlocker && ((player.gigs?.length || 0) + gigsStolen >= 7 || (bot.gigs?.length || 0) <= 3));
    if (isMajorThreat) {
      const overwatchGears = [
        ...(bot.legends || []).filter((l) => l.isFaceUp && !l.isSpent && !l.isOnField && !l.isRemovedFromGame).flatMap((l) => l.gear || []),
        ...(bot.field || []).filter((u) => !u.isSpent && !u.isLagging).flatMap((u) => u.gear || [])
      ].filter((g) => resolveCardId(g) === 'CP-089');
      const maxHandC = Math.max(
        0,
        ...(bot.hand || []).map((c) =>
          typeof c.parsedCost === 'number' ? c.parsedCost : typeof c.costNum === 'number' ? c.costNum : parseInt(String(c.cost || '').replace(/\D/g, ''), 10) || 0
        )
      );
      if (overwatchGears.length > 0 && maxHandC >= attackerCost) {
        const ow = overwatchGears[0];
        const ab = getCardActivatedAbilities(ow, 'bot', gameState).find((a) => a.id === 'CP-089-TAP' && a.canActivateNow);
        if (ab) {
          const snapOw = captureBotActionSnapshot(gameState);
          const owRes = executeCardActivatedAbility(gameState, 'bot', ow.instanceId, ab.id);
          if (owRes?.success) {
            recordBotActionArrows(snapOw, gameState, { actionType: 'ABILITY', card: ow, sourceAnchor: ow.instanceId });
            gameState.actionLog.unshift(`⚡ [FASE 2: REACCIÓN] ¡QUICK OVERWATCH! El rival dispara Overwatch en respuesta a tu ataque.`);
            if (!attackerStillAlive()) return null;
          }
        }
      }
    }
  }

  // 1.B.2: River Ward [Quick ↷] — equipar Gear gratis coste <= 2 para voltear combate o dar Blocker (Riot Shield)
  const readyRiver = (bot.legends || []).find(
    (l) => l.isFaceUp && !l.isSpent && !l.isOnField && !l.isRemovedFromGame && resolveCardId(l) === 'CP-104'
  );
  if (readyRiver && attackerStillAlive()) {
    const riverAb = getCardActivatedAbilities(readyRiver, 'bot', gameState).find((a) => a.id === 'CP-104-TAP' && a.canActivateNow);
    if (riverAb) {
      const cheapHandGears = (bot.hand || []).filter(
        (c) => getCardType(c) === 'GEAR' && ((c.costNum ?? c.parsedCost ?? parseInt(String(c.cost || '').replace(/\D/g, ''), 10)) || 0) <= 2
      );
      const maxCheapPow = Math.max(0, ...cheapHandGears.map((g) => parseCardPower(g.powerVal || g.power || 0) || 0));
      const hasRiotShield = cheapHandGears.some((g) => resolveCardId(g) === 'CP-103');
      if (willFight && defenderUnit && (botWillLoseFight || fightGap === 0) && maxCheapPow > 0 && fightGap <= maxCheapPow) {
        gameState._botRiverPreferredTargetId = defenderUnit.instanceId;
        const snapRw = captureBotActionSnapshot(gameState);
        const rwRes = executeCardActivatedAbility(gameState, 'bot', readyRiver.instanceId, riverAb.id);
        if (rwRes?.success) {
          recordBotActionArrows(snapRw, gameState, { actionType: 'ABILITY', card: readyRiver, sourceAnchor: readyRiver.instanceId });
          gameState.actionLog.unshift(`⚡ [FASE 2: REACCIÓN] ¡QUICK RIVER WARD! Equipa Gear gratis en mitad del combate.`);
          const attFightPow = getEffectiveFightPower(attackerUnit, player, defenderUnit, true).power;
          const defFightPow = getEffectiveFightPower(defenderUnit, bot, attackerUnit, false).power;
          fightGap = attFightPow - defFightPow;
          botWillLoseFight =
            (isJohnnyUnit(attackerUnit) && isCorpoUnit(defenderUnit)) ||
            (!(isJohnnyUnit(defenderUnit) && isCorpoUnit(attackerUnit)) && attFightPow > defFightPow);
        }
      } else if (isGigAttack && !chosenBlocker && !attackerIsUnblockable && hasRiotShield && gigsStolen >= 1 && (bot.field || []).some((u) => !u.isSpent)) {
        const readyHost = [...(bot.field || [])].filter((u) => !u.isSpent).sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        if (readyHost) {
          gameState._botRiverPreferredTargetId = readyHost.instanceId;
          const rwRes = executeCardActivatedAbility(gameState, 'bot', readyRiver.instanceId, riverAb.id);
          if (rwRes?.success) {
            chosenBlocker = decideBotBlocker(bot, effectiveAttPower, isGigAttack, attackerUnit, gameState, { botHasSafetyOverrideReady });
          }
        }
      }
    }
  }

  // 1.B.3: Goro Takemura [Quick 1 €$, ↷] — conceder Blocker a unidad lista coste <= 4 ante robo peligroso
  if (isGigAttack && !chosenBlocker && !attackerIsUnblockable && gigsStolen >= 1 && ((player.gigs?.length || 0) + gigsStolen >= 6 || gigsStolen >= 2 || (bot.gigs?.length || 0) <= 3)) {
    const readyGoro = (bot.legends || []).find(
      (l) => l.isFaceUp && !l.isSpent && !l.isOnField && !l.isRemovedFromGame && resolveCardId(l) === 'CP-042'
    );
    if (readyGoro) {
      const goroAb = getCardActivatedAbilities(readyGoro, 'bot', gameState).find((a) => a.id === 'CP-042-TAP' && a.canActivateNow);
      if (goroAb) {
        const gRes = executeCardActivatedAbility(gameState, 'bot', readyGoro.instanceId, goroAb.id);
        if (gRes?.success) {
          gameState.actionLog.unshift(`⚡ [FASE 2: REACCIÓN] ¡QUICK GORO TAKEMURA! Concede BLOCKER en respuesta al asalto.`);
          chosenBlocker = decideBotBlocker(bot, effectiveAttPower, isGigAttack, attackerUnit, gameState, { botHasSafetyOverrideReady });
        }
      }
    }
  }

  // 1.B.4: Dum Dum [Quick 1 €$, ↷] — +1 por Gear al defensor en combate si cambia el resultado
  if (willFight && defenderUnit && (botWillLoseFight || fightGap === 0) && (defenderUnit.gear || []).length > 0 && fightGap <= (defenderUnit.gear || []).length) {
    const readyDum = (bot.legends || []).find(
      (l) => l.isFaceUp && !l.isSpent && !l.isOnField && !l.isRemovedFromGame && resolveCardId(l) === 'CP-029'
    );
    if (readyDum) {
      const dumAb = getCardActivatedAbilities(readyDum, 'bot', gameState).find((a) => a.id === 'CP-029-TAP' && a.canActivateNow);
      if (dumAb) {
        const dRes = executeCardActivatedAbility(gameState, 'bot', readyDum.instanceId, dumAb.id);
        if (dRes?.success) {
          gameState.actionLog.unshift(`⚡ [FASE 2: REACCIÓN] ¡QUICK DUM DUM! Potencia a su defensor en mitad del combate.`);
          const attFightPow = getEffectiveFightPower(attackerUnit, player, defenderUnit, true).power;
          const defFightPow = getEffectiveFightPower(defenderUnit, bot, attackerUnit, false).power;
          fightGap = attFightPow - defFightPow;
          botWillLoseFight =
            (isJohnnyUnit(attackerUnit) && isCorpoUnit(defenderUnit)) ||
            (!(isJohnnyUnit(defenderUnit) && isCorpoUnit(attackerUnit)) && attFightPow > defFightPow);
        }
      }
    }
  }

  // 2. Puntuar cartas Quick útiles para ESTA situación concreta y elegir la óptima
  const quickCandidates = [];
  for (const c of bot.hand || []) {
    const cid = resolveCardId(c);
    const isQuick = hasKeyword(c, 'Quick') || ['CP-021', 'CP-025', 'CP-036', 'CP-100', 'CP-112', 'CP-123', 'CP-125'].includes(cid);
    if (!isQuick) continue;
    const cost = getEffectiveCardCost(c, bot, gameState);
    if (cost > getBotMaxCapacity(bot)) continue;

    let qScore = 0;
    if (cid === 'CP-125') {
      // Take Control: excelente si nos van a robar Gigs sin bloqueo
      if (isGigAttack && !chosenBlocker && gigsStolen >= 1) {
        qScore = 78 + gigsStolen * 12;
      }
    } else if (cid === 'CP-112') {
      // Safety Override: SOLO si habrá combate, el Bot VA A PERDER, y la unidad atacante merece ser destruida (o es Leyenda)
      if (
        willFight &&
        !bot.safetyOverrideActive &&
        botWillLoseFight &&
        !attackerUnit?.cannotBeDefeatedThisTurn &&
        (effectiveAttPower >= 4 || attackerUnit?.isLegendUnit || getUnitStrategicValue(attackerUnit) >= 7)
      ) {
        qScore = 80 + getUnitStrategicValue(attackerUnit) * 2;
      }
    } else if (cid === 'CP-025') {
      // Detonate [Quick]: destruir Gear rival (poder <= 2) en el atacante si cambia el combate, baja de 10 -> <10 o rompe Satori/Faceplate/Overwatch
      const attGears = (attackerUnit?.gear || []).filter((g) => (parseCardPower(g.powerBonus ?? g.powerVal ?? g.power) || 0) <= 2);
      const maxAttGearPow = Math.max(0, ...attGears.map((g) => parseCardPower(g.powerBonus ?? g.powerVal ?? g.power) || 0));
      const flipsCombat = willFight && maxAttGearPow > 0 && fightGap >= 0 && fightGap <= maxAttGearPow;
      const dropsGigTier = isGigAttack && !chosenBlocker && maxAttGearPow > 0 && calculateGigsToSteal(Math.max(0, effectiveAttPower - maxAttGearPow)) < gigsStolen;
      const hasEngineGear = attGears.some((g) => ['CP-116', 'CP-151', 'CP-089'].includes(resolveCardId(g)));
      if (flipsCombat) qScore = 88;
      else if (dropsGigTier) qScore = 84;
      else if (hasEngineGear) qScore = 72;
    } else if (cid === 'CP-036') {
      // Floor It! (-1 fuerza rival + robar 1): brutal si cambia resultado de combate o baja el umbral de 10 -> 9 (2 Gigs -> 1 Gig)
      const reducesGigTier = isGigAttack && !chosenBlocker && calculateGigsToSteal(Math.max(0, effectiveAttPower - 1)) < gigsStolen;
      const flipsCombat = willFight && (fightGap === 1 || fightGap === 0);
      if (reducesGigTier) qScore = 82;
      else if (flipsCombat) qScore = 76;
      else if (willFight || gigsStolen >= 1) qScore = 44;
    } else if (cid === 'CP-100' || cid === 'CP-123') {
      // Buffs Quick de combate: solo si ayudan a ganar/empatar una pelea que íbamos perdiendo o empatando
      if (willFight && fightGap >= 0 && fightGap <= 3) {
        qScore = 72;
      }
    } else if (cid === 'CP-021') {
      if (willFight && (bot.field || []).some((u) => (u.gear || []).length > 0)) {
        qScore = 60;
      }
    }

    if (qScore > 0) {
      quickCandidates.push({ card: c, cost, score: qScore });
    }
  }

  quickCandidates.sort((a, b) => b.score - a.score);
  if (quickCandidates.length > 0) {
    const picked = quickCandidates[0];
    const qCard = picked.card;
    const snapBeforeQuick = captureBotActionSnapshot(gameState);
    botPrepareEddies(bot, picked.cost, null, gameState);
    playCard(gameState, 'bot', qCard.instanceId);
    recordBotActionArrows(snapBeforeQuick, gameState, {
      actionType: 'PROGRAM',
      card: qCard,
      sourceAnchor: ['bot-trash', 'bot-pill']
    });
    gameState.actionLog.unshift(
      `⚡ [FASE 2: REACCIÓN] ¡QUICK! El rival responde jugando "${qCard.name}".`
    );
  }

  // 3. Evaluar si el Bot llama a una Leyenda en Reacción (solo si le sobra >= 1 €$ y tiene leyenda boca abajo)
  if (!bot.hasCalledLegendThisTurn && getBotMaxCapacity(bot) >= 1) {
    const uncalledLeg = chooseBestLegendToCall(bot, gameState.player);
    if (uncalledLeg) {
      const snapBeforeCall = captureBotActionSnapshot(gameState);
      botPrepareEddies(bot, 1, uncalledLeg.instanceId, gameState);
      callLegendFaceUp(gameState, 'bot', uncalledLeg.instanceId);
      recordBotActionArrows(snapBeforeCall, gameState, {
        actionType: 'CALL_LEGEND',
        card: uncalledLeg,
        sourceAnchor: uncalledLeg.instanceId
      });
      gameState.actionLog.unshift(
        `👑 [FASE 2: REACCIÓN] ¡CALL! El rival responde llamando a su Leyenda "${uncalledLeg.name}" boca arriba.`
      );
    }
  }

  if (chosenBlocker) {
    const snapBeforeBlock = captureBotActionSnapshot(gameState);
    chosenBlocker.isSpent = true;
    recordBotActionArrows(snapBeforeBlock, gameState, {
      actionType: 'BLOCKER',
      card: chosenBlocker,
      sourceAnchor: chosenBlocker.instanceId,
      extraArrows: attackerUnit?.instanceId
        ? [
            {
              fromAnchor: chosenBlocker.instanceId,
              toAnchor: attackerUnit.instanceId,
              color: '#FF003C',
              dashed: false,
              label: `🛡️ BLOCK: ${shortArrowName(chosenBlocker)}`,
              targetPlayerUnitId: attackerUnit.instanceId
            }
          ]
        : []
    });
    gameState.actionLog.unshift(
      `🛡️ [FASE 2: REACCIÓN] ¡BLOCKER! El rival gira a "${chosenBlocker.name}" [Fuerza: ${chosenBlocker.currentPower}] para interceptar el ataque.`
    );
  } else if (attackerIsUnblockable) {
    gameState.actionLog.unshift(
      `👻 [FASE 2: REACCIÓN] "${attackerUnit.name}" NO PUEDE SER BLOQUEADA (tu Street Cred es inferior al del rival).`
    );
  } else {
    gameState.actionLog.unshift(
      `🛡️ [FASE 2: REACCIÓN] El rival decide pasar sin bloquear.`
    );
  }

  return chosenBlocker;
}

/**
 * Evalúa jugadas OFENSIVAS con cartas [Quick] antes de que el Bot declare un ataque (IA Táctica v3):
 * - Safety Override (CP-112): sacrificar unidad barata contra gigante girado del jugador (trade-up brutal).
 * - Floor It! (CP-036): reducir fuerza rival -1 para convertir derrota/empate en victoria limpia o robar 1.
 * - Buffs Quick (CP-100 / CP-123): cruzar umbral de 10 fuerza (1 -> 2 Gigs) o ganar un combate clave.
 */
export function tryBotOffensiveQuickPlay(gameState) {
  const bot = gameState?.bot;
  const player = gameState?.player;
  if (!bot || !player) return null;
  const cap = getBotMaxCapacity(bot);
  if (cap <= 0) return null;

  const readyAttackers = (bot.field || []).filter((u) => canUnitAttack(u, bot, gameState));
  if (readyAttackers.length === 0) return null;
  const spentEnemies = (player.field || []).filter((u) => u.isSpent && !u.cannotBeDefeatedThisTurn);
  const playerReadyBlockers = (player.field || []).filter((u) => !u.isSpent && hasKeyword(u, 'Blocker'));

  // 1. Safety Override ofensivo: unidad barata lista vs amenaza girada gigante del jugador
  // NUNCA hacerlo si el rival ya tiene 7+ Gigs (ganaría al empezar su turno si gastamos atacantes en unidades!).
  const playerAtSevenPlusGigs = (player.gigs || []).length >= 7;
  const safetyCard = !playerAtSevenPlusGigs && !bot.safetyOverrideActive
    ? (bot.hand || []).find((c) => resolveCardId(c) === 'CP-112' && getEffectiveCardCost(c, bot, gameState) <= cap)
    : null;
  if (safetyCard && spentEnemies.length > 0) {
    const cheapAttacker = [...readyAttackers]
      .filter((u) => canUnitAttack(u, bot, gameState, 'UNIT') && !u.isLegendUnit && (u.gear || []).length === 0 && (u.currentPower || 0) <= 4)
      .sort((a, b) => getUnitStrategicValue(a) - getUnitStrategicValue(b))[0];
    if (cheapAttacker) {
      const giantTarget = [...spentEnemies]
        .filter((e) => {
          const ePow = getEffectiveFightPower(e, player, cheapAttacker, false).power;
          const myPow = getEffectiveFightPower(cheapAttacker, bot, e, true).power;
          return ePow >= myPow + 2 && (ePow >= 6 || e.isLegendUnit || getUnitStrategicValue(e) >= getUnitStrategicValue(cheapAttacker) + 4);
        })
        .sort((a, b) => getUnitStrategicValue(b) - getUnitStrategicValue(a))[0];
      if (giantTarget) {
        const cost = getEffectiveCardCost(safetyCard, bot, gameState);
        const snapBefore = captureBotActionSnapshot(gameState);
        botPrepareEddies(bot, cost, null, gameState);
        const res = playCard(gameState, 'bot', safetyCard.instanceId);
        if (res.success) {
          recordBotActionArrows(snapBefore, gameState, {
            actionType: 'PROGRAM',
            card: safetyCard,
            sourceAnchor: ['bot-trash', 'bot-pill']
          });
          gameState.actionLog.unshift(
            `⚡ [IA TÁCTICA // QUICK OFENSIVO] El rival prepara "${safetyCard.name}" para intercambiar "${cheapAttacker.name}" contra "${giantTarget.name}".`
          );
          return { card: safetyCard, preferredAttackerId: cheapAttacker.instanceId, preferredTargetId: giantTarget.instanceId };
        }
      }
    }
  }

  // 2. Floor It! (CP-036) ofensivo: convierte un empate/derrota por 1 punto en victoria limpia
  const floorItCard = (bot.hand || []).find(
    (c) => resolveCardId(c) === 'CP-036' && getEffectiveCardCost(c, bot, gameState) <= cap
  );
  if (floorItCard && (spentEnemies.length > 0 || playerReadyBlockers.length > 0)) {
    const targetsToCheck = [...spentEnemies, ...playerReadyBlockers];
    const hasFlip = readyAttackers.some((att) =>
      targetsToCheck.some((en) => {
        const myPow = getEffectiveFightPower(att, bot, en, true).power;
        const enPow = getEffectiveFightPower(en, player, att, false).power;
        return enPow === myPow || enPow === myPow + 1;
      })
    );
    if (hasFlip) {
      const cost = getEffectiveCardCost(floorItCard, bot, gameState);
      const snapBefore = captureBotActionSnapshot(gameState);
      botPrepareEddies(bot, cost, null, gameState);
      const res = playCard(gameState, 'bot', floorItCard.instanceId);
      if (res.success) {
        recordBotActionArrows(snapBefore, gameState, {
          actionType: 'PROGRAM',
          card: floorItCard,
          sourceAnchor: ['bot-trash', 'bot-pill']
        });
        gameState.actionLog.unshift(
          `⚡ [IA TÁCTICA // QUICK OFENSIVO] El rival juega "${floorItCard.name}" antes de atacar para inclinar el combate a su favor.`
        );
        return { card: floorItCard };
      }
    }
  }

  return null;
}

// Nota (Regla oficial 9.7 & 9.7.1 - React Step): solo el jugador DEFENSOR puede tomar reacciones
// durante el React Step de un ataque; el atacante no puede jugar cartas [Quick] en respuesta a un Blocker.

// =========================================================================
// 2. TURNO PRINCIPAL DEL BOT (IA TÁCTICA v2)
// =========================================================================

/**
 * Ejecuta el turno del Bot paso a paso con decisiones tácticas reales.
 * Si se proporciona `pauseForAck`, el Bot se detiene tras cada carta/habilidad jugada
 * hasta que el jugador pulsa "OK" para revisar exactamente qué ha ocurrido.
 */
export async function runBotTurn(gameState, updateCallback, delayMs = 1450, pauseForAck = null) {
  if (gameState.isGameOver || gameState.activePlayer !== 'bot' || gameState.pendingStartPhase) return;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const bot = gameState.bot;
  const player = gameState.player;
  const stepPreDelay = Math.max(550, Math.round(delayMs * 0.55));
  const autoReadDelay = Math.max(1750, Math.round(delayMs * 1.25));

  const captureLogsSince = (prevLen) => {
    const all = gameState.actionLog || [];
    const addedCount = Math.max(0, all.length - prevLen);
    return all.slice(0, addedCount).reverse();
  };

  let aborted = false;
  const pauseAfterPlay = async (actionType, card, prevLogLen, targetName = '', subtitle = '') => {
    if (card && actionType !== 'END_BOT_TURN') {
      gameState.lastBotLiveAction = {
        id: `bot-act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        actionType,
        card,
        targetName,
        logs: prevLogLen !== null ? captureLogsSince(prevLogLen) : []
      };
    }
    updateCallback({ ...gameState });
    // Si la jugada del Bot abrió una decisión interactiva para el jugador (ej: Fool on the Hill, descarte forzado),
    // detenemos aquí el bucle del Bot y se reanudará automáticamente en cuanto el jugador resuelva el modal.
    if (gameState.pendingModalChoice || gameState.pendingCardChoice || gameState.pendingTargetSelection) {
      aborted = true;
      return false;
    }
    let waitedManually = false;
    if (typeof pauseForAck === 'function' && !gameState.isGameOver) {
      const ack = await pauseForAck({
        actionType,
        card: card || null,
        targetName,
        subtitle,
        logs: prevLogLen !== null ? captureLogsSince(prevLogLen) : []
      });
      if (ack?.cancelled || gameState.isGameOver || gameState.activePlayer !== 'bot') {
        aborted = true;
        return false;
      }
      waitedManually = !ack?.autoSkipped;
    }
    // En modo fluido (sin pausa manual), dar tiempo amplio y claro para leer la carta y las flechas sobre el tablero
    if (!waitedManually && !gameState.isGameOver && gameState.activePlayer === 'bot') {
      await wait(actionType === 'END_BOT_TURN' ? Math.max(950, Math.round(delayMs * 0.7)) : autoReadDelay);
    }
    return true;
  };

  // Tras enderezar cartas y lanzar el dado del Bot, esperar un respiro visual (~950ms) antes de su primera jugada
  if (gameState._botIntroWaitedTurn !== gameState.turnNumber) {
    gameState._botIntroWaitedTurn = gameState.turnNumber;
    await wait(950);
    if (gameState.isGameOver || gameState.activePlayer !== 'bot') return;
  }

  // Salvaguarda de Turno 1: si el bot empieza la partida y aún no se ejecutó su Fase de Inicio (0 dados lanzados)
  if (gameState.turnNumber === 1 && (bot.gigs || []).length === 0 && (bot.fixerDice || []).length === 6) {
    executeStartPhase(gameState, 'bot');
    updateCallback({ ...gameState });
  }

  const isBotTurn1GoingFirst = gameState.turnNumber === 1;
  const isBotTurn1GoingSecond = gameState.turnNumber === 2;

  // -----------------------------------------------------------------------
  // PASO 1: VENDER 1 CARTA PARA EDDIES (CON PROTECCIÓN DE CURVA)
  // -----------------------------------------------------------------------
  const cardToSell = chooseCardToSellForBot(bot, player, gameState);
  if (cardToSell) {
    await wait(stepPreDelay);
    sellCardForEddies(gameState, 'bot', cardToSell.instanceId);
    updateCallback({ ...gameState });
    await wait(Math.max(850, Math.round(delayMs * 0.65)));
  }

  // -----------------------------------------------------------------------
  // PASO 2: APERTURA DE TURNO 1 SALIENDO PRIMERO (2 €$ DISPONIBLES)
  // Regla táctica oficial del jugador:
  // - Si tiene Unidad de coste 2 (o 1) -> Juega la Unidad (NO gasta 1 €$ en Call antes!)
  // - Si NO tiene Unidad de coste 2 (ni 1) -> Hace Call a 1 Leyenda y pasa.
  // -----------------------------------------------------------------------
  if (isBotTurn1GoingFirst) {
    const cap = getBotMaxCapacity(bot);
    const playableOpeningUnits = (bot.hand || [])
      .filter((c) => getCardType(c) === 'UNIT' && getEffectiveCardCost(c, bot, gameState) <= cap)
      .sort((a, b) => {
        // Priorizar Unidad de coste 2 en curva, luego mayor poder
        const costDiff = getEffectiveCardCost(b, bot, gameState) - getEffectiveCardCost(a, bot, gameState);
        if (costDiff !== 0) return costDiff;
        return (b.parsedPower || parseCardPower(b.power) || 0) - (a.parsedPower || parseCardPower(a.power) || 0);
      });

    if (playableOpeningUnits.length > 0) {
      const unitToPlay = playableOpeningUnits[0];
      const uCost = getEffectiveCardCost(unitToPlay, bot, gameState);
      await wait(stepPreDelay);
      const logBefore = (gameState.actionLog || []).length;
      const snapBefore = captureBotActionSnapshot(gameState);
      botPrepareEddies(bot, uCost, null, gameState);
      const res = playUnitCard(gameState, 'bot', unitToPlay.instanceId);
      if (res.success) {
        recordBotActionArrows(snapBefore, gameState, { actionType: 'UNIT', card: unitToPlay });
        const cont = await pauseAfterPlay('UNIT', unitToPlay, logBefore);
        if (!cont) return;
      }
    } else {
      // Sin unidad de coste 2 (ni 1): llamar 1 Leyenda boca arriba y pasar turno
      if (!bot.hasCalledLegendThisTurn && getBotMaxCapacity(bot) >= 1) {
        const leg = chooseBestLegendToCall(bot, player);
        if (leg) {
          await wait(stepPreDelay);
          const logBefore = (gameState.actionLog || []).length;
          const snapBefore = captureBotActionSnapshot(gameState);
          botPrepareEddies(bot, 1, leg.instanceId, gameState);
          callLegendFaceUp(gameState, 'bot', leg.instanceId);
          recordBotActionArrows(snapBefore, gameState, {
            actionType: 'CALL_LEGEND',
            card: leg,
            sourceAnchor: leg.instanceId
          });
          const cont = await pauseAfterPlay('CALL_LEGEND', leg, logBefore);
          if (!cont) return;
        }
      }
      // Si la unidad jugada tuviera Adrenaline (no hubo) -> aquí no hay ataques posibles en Turno 1 sin unidades
      const contEnd1 = await pauseAfterPlay(
        'END_BOT_TURN',
        null,
        null,
        '',
        'El rival ha terminado su Turno 1. Revisa la mesa y pulsa «EMPEZAR MI TURNO» para robar carta y lanzar tu dado de Gig.'
      );
      if (!contEnd1) return;
      passTurn(gameState, { deferStartPhase: true });
      updateCallback({ ...gameState });
      return;
    }
  } else {
    // ---------------------------------------------------------------------
    // PASO 3: FASE PRINCIPAL (TURNO 1 SALIENDO SEGUNDO Y TURNOS SIGUIENTES)
    // Prioridad:
    //   1. Programas de robo o destrucción/bottom-deck con objetivo real
    //   2. Unidades (en curva, priorizando presencia de mesa) y Gears al mejor portador
    //   3. Go Solo cuando sea rentable o remate partida
    //   4. Llamar a 1 Leyenda (Call) progresivamente sin ahogar el despliegue de Unidades
    //   5. Habilidades activadas (↷) de Leyendas y Unidades
    // ---------------------------------------------------------------------

    // 3.A: Antes de jugar cartas, solo activar habilidades (↷) que generen ventaja inmediata para el turno (ej: descuento Alt rentable o robo)
    const logBeforeAb1 = (gameState.actionLog || []).length;
    const activated1 = tryActivateBotAbilities(gameState, bot, player, { phase: 'PRE_PLAY' });
    if (activated1) {
      await wait(stepPreDelay);
      const cont = await pauseAfterPlay(
        'ABILITY',
        activated1.card,
        logBeforeAb1,
        activated1.ability?.title || ''
      );
      if (!cont) return;
    }

    // 3.B: Bucle táctico de despliegue (Unidades, Gears, Programas de alto valor, Go Solo)
    const botDifficulty = Math.max(1, Math.min(3, Number(gameState?.botDifficulty || 1)));
    let keepPlaying = true;
    let safetyCounter = 0;
    while (keepPlaying && !aborted && !gameState.isGameOver && safetyCounter < 12) {
      safetyCounter++;
      const rawMaxCapacity = getBotMaxCapacity(bot);
      if (rawMaxCapacity <= 0) break;

      // IA v4/v5/v6: Analizar peligro mortal (supervivencia), 7+ Gigs del rival (derrota al pasar turno) y ventana de letal
      const dangerInfo = assessDangerAndSurvival(gameState);
      const lethalPlan = findBotLethalPlan(gameState, bot, player);
      const mustDropPlayerBelow7 = (player.gigs || []).length >= 7;

      // Nivel 2+ (Edgerunner / Adam Smasher): reservar Eddies para 1 carta Quick defensiva si el jugador amenaza mesa
      // (En ventana de letal confirmada O si el rival ya tiene 7+ Gigs y perderíamos al pasar turno, NO retener Eddies!)
      let reservedQuickCost = 0;
      if (!mustDropPlayerBelow7 && !lethalPlan.isLethalWindow && botDifficulty >= 2 && (player.field || []).length > 0 && !gameState.overtime) {
        const defensiveQuick = (bot.hand || [])
          .filter(
            (c) =>
              hasKeyword(c, 'Quick') &&
              getCardType(c) === 'PROGRAM' &&
              getEffectiveCardCost(c, bot, gameState) <= Math.max(2, rawMaxCapacity - (dangerInfo.isDanger ? 1 : 2))
          )
          .sort((a, b) => getEffectiveCardCost(a, bot, gameState) - getEffectiveCardCost(b, bot, gameState))[0];
        if (defensiveQuick) {
          reservedQuickCost = getEffectiveCardCost(defensiveQuick, bot, gameState);
        }
      }
      const maxCapacity = Math.max(0, rawMaxCapacity - reservedQuickCost);

      const actions = [];
      const playerMaxBlockerPower = Math.max(
        0,
        ...(player.field || [])
          .filter((u) => !u.isSpent && hasKeyword(u, 'Blocker'))
          .map((u) => u.currentPower || 0)
      );

      // Evaluar cartas en mano
      for (const card of bot.hand || []) {
        const cost = getEffectiveCardCost(card, bot, gameState);
        const type = getCardType(card);
        const isLethalPiece = lethalPlan.isLethalWindow && lethalPlan.priorityIds.has(card.instanceId);
        // En Nivel 3 (Adam Smasher), ventana de Letal o emergencia 7+ Gigs del rival, permitir romper la reserva Quick
        const allowBreakQuickReserve = Boolean(
          mustDropPlayerBelow7 ||
          isLethalPiece ||
          (botDifficulty >= 3 && (hasKeyword(card, 'Adrenaline') || type === 'PROGRAM')) ||
          (dangerInfo.isCriticalDanger && hasKeyword(card, 'Blocker'))
        );
        const effectiveCap = allowBreakQuickReserve ? rawMaxCapacity : maxCapacity;
        if (cost > effectiveCap) continue;

        if (type === 'UNIT') {
          const power = card.parsedPower || parseCardPower(card.power) || 0;
          const cid = resolveCardId(card);
          let score = 62 + power * 4 + cost * 2.5;
          if (hasKeyword(card, 'Adrenaline')) score += botDifficulty >= 3 ? 24 : 14;
          if (hasKeyword(card, 'Blocker')) {
            if (dangerInfo.isCriticalDanger) score += 34;
            else if (dangerInfo.isDanger) score += 24;
            else if ((player.field || []).length > (bot.field || []).length) score += botDifficulty >= 2 ? 18 : 10;
          }
          if (isJohnnyUnit(card) && (player.field || []).some(isCorpoUnit)) score += botDifficulty >= 2 ? 24 : 16;
          if (dangerInfo.enemyHasJohnnyThreat && isCorpoUnit(card) && !hasKeyword(card, 'Blocker')) {
            score -= 12; // Evitar regalar unidades CORPO blandas si Johnny rival amenaza en mesa
          }
          if (botDifficulty >= 2 && power >= 5 && (bot.gigs?.length || 0) >= 4) score += 8;
          if (isLethalPiece) score += 55;
          // Emergencia 7+ Gigs rival: priorizar atacantes inmediatos (Adrenaline / Valentino dando Adrenaline) y penalizar unidades lentas con Lag
          if (mustDropPlayerBelow7) {
            const givesLaggingAdrenaline = cid === 'CP-139' && (bot.field || []).some((u) => u.isLagging && !u.isSpent);
            if (hasKeyword(card, 'Adrenaline') || givesLaggingAdrenaline) score += 85;
            else score -= 40;
          }
          // En Turno 1 saliendo segundo, priorizar aún más desplegar Unidades fuertes en curva
          if (isBotTurn1GoingSecond) score += 15;
          actions.push({ kind: 'CARD', card, cost, score, targetId: null, allowBreakQuickReserve });
        } else if (type === 'GEAR') {
          const target = chooseBestGearTarget(card, bot, player, gameState);
          if (!target) continue; // Nunca jugar Gear sin portador válido útil
          const pBonus = parseCardPower(card.power) || 0;
          const gid = resolveCardId(card);
          let score = 54 + pBonus * 5;
          if (hasKeyword(card, 'Blocker') && !hasKeyword(target, 'Blocker')) {
            score += dangerInfo.isDanger ? 26 : 12;
          }
          if (['CP-030', 'CP-039', 'CP-114', 'CP-116', 'CP-151'].includes(gid)) score += 10;
          // Nivel 2+: priorizar equipar Gear si permite superar al Blocker rival o alcanzar el umbral oficial de 2 Gigs (>= 10 fuerza)
          if (botDifficulty >= 2 && !target.isSpent && !target.isLagging) {
            const curPow = (target.currentPower || 0) + getAttackPowerBonus(target, bot).bonus;
            const newPow = curPow + pBonus;
            if (curPow < 10 && newPow >= 10) score += mustDropPlayerBelow7 ? 75 : 24;
            if (playerMaxBlockerPower > 0 && curPow <= playerMaxBlockerPower && newPow > playerMaxBlockerPower) {
              score += mustDropPlayerBelow7 ? 70 : (botDifficulty >= 3 ? 22 : 14);
            }
          }
          if (mustDropPlayerBelow7 && gid === 'CP-004' && target.isLagging) {
            score += 85; // Adrenaline Converter quita Lag para robar Gig YA!
          }
          if (isLethalPiece) score += 55;
          actions.push({ kind: 'CARD', card, cost, score, targetId: target.instanceId, targetName: target.name, allowBreakQuickReserve });
        } else if (type === 'PROGRAM') {
          let score = evaluateProgramScore(card, bot, player, gameState);
          if (score > 0) {
            const pid = resolveCardId(card);
            // En Nivel 2+, valorar aún más removal/debuff contra amenazas grandes, peligro mortal o Blockers del jugador
            if (botDifficulty >= 2 && score >= 65 && (dangerInfo.isDanger || playerMaxBlockerPower >= 3 || (player.field || []).some((u) => (u.currentPower || 0) >= 5))) {
              score += (dangerInfo.isDanger ? 14 : 0) + (botDifficulty >= 3 ? 16 : 10);
            }
            if (dangerInfo.enemyHasJohnnyThreat && (bot.field || []).some(isCorpoUnit) && score >= 65) {
              score += 18;
            }
            // Emergencia 7+ Gigs rival: priorizar despejar Blockers rivales para que entren los robos de Gigs YA!
            if (mustDropPlayerBelow7 && playerMaxBlockerPower > 0 && ['CP-028', 'CP-074', 'CP-018', 'CP-062', 'CP-130'].includes(pid)) {
              score += 90;
            }
            if (isLethalPiece) score += 55;
            // En Turno 1 saliendo segundo, solo jugar Programas si son robo o removal real (>= 60)
            if (isBotTurn1GoingSecond && score < 60) continue;
            actions.push({ kind: 'CARD', card, cost, score, targetId: null, allowBreakQuickReserve });
          }
        }
      }

      // Evaluar Leyendas boca arriba con Go Solo (respetando impuesto +2 €$ de Riot Shield rival)
      for (const leg of bot.legends || []) {
        if (leg.isOnField || leg.isRemovedFromGame || !leg.isFaceUp || !hasKeyword(leg, 'Go Solo')) continue;
        const cost = getGoSoloEffectiveCost(gameState, 'bot', leg, true);
        if (cost <= 0 || cost > rawMaxCapacity) continue;
        const power = leg.parsedPower || parseCardPower(leg.power) || 0;
        const isLethalPiece = lethalPlan.isLethalWindow && lethalPlan.priorityIds.has(leg.instanceId);
        let score = 66 + power * 4;
        if (gameState.overtime && (bot.gigs?.length || 0) >= 5) score += 30;
        if (botDifficulty >= 2 && (bot.gigs?.length || 0) >= 4) score += 10;
        if (botDifficulty >= 3 && (power > playerMaxBlockerPower || (player.field || []).length === 0)) score += 16;
        if (mustDropPlayerBelow7) score += 110; // Go Solo entra SIN LAG para robar Gigs inmediatamente y evitar perder!
        if (isLethalPiece) score += 60;
        actions.push({ kind: 'GO_SOLO', card: leg, cost, score, allowBreakQuickReserve: true });
      }

      if (actions.length === 0) {
        keepPlaying = false;
        break;
      }

      // Optimizador de curva completa del turno (combos 1/2/3 cartas + robo primero)
      let best = chooseBestActionFromCurvePlan(actions, maxCapacity, rawMaxCapacity, botDifficulty);

      // IA v5 — Lookahead 1-ply sobre clones del motor (Nivel 2+):
      // Simula los top 3 candidatos distintos en clones ligeros de gameState para verificar el impacto real en mesa
      if (botDifficulty >= 2 && actions.length >= 2) {
        try {
          const baseBoard = evaluateBoardState(gameState);
          const uniqueCandidates = [];
          const seenIds = new Set();
          for (const cand of [best, ...[...actions].sort((a, b) => b.score - a.score)]) {
            if (!cand || seenIds.has(cand.card?.instanceId)) continue;
            seenIds.add(cand.card?.instanceId);
            uniqueCandidates.push(cand);
            if (uniqueCandidates.length >= 3) break;
          }

          let bestCombined = -Infinity;
          let bestVerified = best;
          for (const cand of uniqueCandidates) {
            const sim = JSON.parse(JSON.stringify(gameState));
            const simBot = sim.bot;
            botPrepareEddies(simBot, cand.cost, null, sim);
            let simRes = { success: false };
            if (cand.kind === 'GO_SOLO') {
              simRes = playLegendToField(sim, 'bot', cand.card.instanceId, true);
            } else {
              const cType = getCardType(cand.card);
              simRes =
                cType === 'GEAR'
                  ? playGearCard(sim, 'bot', cand.card.instanceId, cand.targetId)
                  : playCard(sim, 'bot', cand.card.instanceId, cand.targetId);
            }
            if (!simRes?.success) continue;
            const boardDelta = evaluateBoardState(sim) - baseBoard;
            // Combinar la puntuación de curva/combo con la ganancia real verificada en el tablero
            const curveTieBonus = cand === best ? 8 : 0;
            const combined = cand.score + boardDelta * 0.55 + curveTieBonus;
            if (combined > bestCombined) {
              bestCombined = combined;
              bestVerified = cand;
            }
          }
          if (bestVerified) best = bestVerified;
        } catch {
          // Si falla la simulación en algún caso límite, mantener la elección del planificador de curva
        }
      }

      await wait(stepPreDelay);
      const logBefore = (gameState.actionLog || []).length;
      const snapBefore = captureBotActionSnapshot(gameState);
      if (best.kind === 'GO_SOLO') {
        botPrepareEddies(bot, best.cost, null, gameState);
        const res = playLegendToField(gameState, 'bot', best.card.instanceId, true);
        if (res.success) {
          recordBotActionArrows(snapBefore, gameState, { actionType: 'GO_SOLO', card: best.card });
          const cont = await pauseAfterPlay('GO_SOLO', best.card, logBefore);
          if (!cont) return;
        } else {
          keepPlaying = false;
        }
      } else {
        botPrepareEddies(bot, best.cost, null, gameState);
        const cardType = getCardType(best.card);
        const res =
          cardType === 'GEAR'
            ? playGearCard(gameState, 'bot', best.card.instanceId, best.targetId)
            : playCard(gameState, 'bot', best.card.instanceId, best.targetId);
        if (res.success) {
          recordBotActionArrows(snapBefore, gameState, {
            actionType: cardType || 'UNIT',
            card: best.card,
            explicitTargetId: best.targetId || null
          });
          const cont = await pauseAfterPlay(cardType || 'UNIT', best.card, logBefore, best.targetName || '');
          if (!cont) return;
        } else {
          keepPlaying = false;
        }
      }
    }

    if (aborted || gameState.isGameOver) return;

    // 3.C: Llamar a 1 Leyenda boca arriba progresivamente si queda >= 1 €$ disponible
    if (!bot.hasCalledLegendThisTurn && getBotMaxCapacity(bot) >= 1 && !gameState.isGameOver) {
      const faceDownLegend = chooseBestLegendToCall(bot, player);
      if (faceDownLegend) {
        await wait(stepPreDelay);
        const logBefore = (gameState.actionLog || []).length;
        const snapBeforeCall = captureBotActionSnapshot(gameState);
        botPrepareEddies(bot, 1, faceDownLegend.instanceId, gameState);
        callLegendFaceUp(gameState, 'bot', faceDownLegend.instanceId);
        recordBotActionArrows(snapBeforeCall, gameState, {
          actionType: 'CALL_LEGEND',
          card: faceDownLegend,
          sourceAnchor: faceDownLegend.instanceId
        });
        const cont = await pauseAfterPlay('CALL_LEGEND', faceDownLegend, logBefore);
        if (!cont) return;
      }
    }

    // 3.D: Activar habilidades (↷) de Leyendas/Unidades tras jugar cartas, SOLO si generan ventaja real y sin romper reserva [Quick]
    if (!aborted && !gameState.isGameOver) {
      let postPlayReservedQuick = 0;
      if (botDifficulty >= 2 && (player.field || []).length > 0 && !gameState.overtime) {
        const postQuick = (bot.hand || [])
          .filter(
            (c) =>
              hasKeyword(c, 'Quick') &&
              getCardType(c) === 'PROGRAM' &&
              getEffectiveCardCost(c, bot, gameState) <= getBotMaxCapacity(bot)
          )
          .sort((a, b) => getEffectiveCardCost(a, bot, gameState) - getEffectiveCardCost(b, bot, gameState))[0];
        if (postQuick) {
          postPlayReservedQuick = getEffectiveCardCost(postQuick, bot, gameState);
        }
      }
      for (let abPass = 0; abPass < 2 && !aborted && !gameState.isGameOver; abPass++) {
        const logBeforeAb2 = (gameState.actionLog || []).length;
        const activated2 = tryActivateBotAbilities(gameState, bot, player, {
          phase: 'POST_PLAY',
          reservedQuickCost: postPlayReservedQuick
        });
        if (!activated2) break;
        await wait(stepPreDelay);
        const cont = await pauseAfterPlay(
          'ABILITY',
          activated2.card,
          logBeforeAb2,
          activated2.ability?.title || ''
        );
        if (!cont) return;
      }
    }
  }

  if (aborted || gameState.isGameOver) return;

  // -----------------------------------------------------------------------
  // PASO 4: FASE DE ATAQUES (IA TÁCTICA v3: QUICK OFENSIVO, SAFETY OVERRIDE, BLOCKERS, LETHAL Y JOHNNY)
  // -----------------------------------------------------------------------
  const attackDifficulty = Math.max(1, Math.min(3, Number(gameState?.botDifficulty || 1)));
  const playerReadyBlockers = (player.field || []).filter(
    (u) => !u.isSpent && hasKeyword(u, 'Blocker')
  );
  const playerHasSafetyOverride = Boolean(player?.safetyOverrideActive);
  const playerOpenEddies = getSideOpenEddies(player);
  const playerHasHiddenTrickThreat = Boolean(
    attackDifficulty >= 2 && playerOpenEddies >= 2 && (player.hand || []).length > 0
  );

  const preReadyUnits = (bot.field || []).filter((u) => canUnitAttack(u, bot, gameState));
  if (preReadyUnits.length > 0) {
    // 4.0: Evaluar Quick ofensivo (Safety Override trade-up o Floor It! antes de atacar)
    const logBeforeOffQ = (gameState.actionLog || []).length;
    const offQuickRes = tryBotOffensiveQuickPlay(gameState);
    if (offQuickRes?.card) {
      await wait(stepPreDelay);
      const contOffQ = await pauseAfterPlay('PROGRAM', offQuickRes.card, logBeforeOffQ);
      if (!contOffQ) return;
      // Si preparó un Safety Override trade-up dirigido, ejecutar ese ataque de inmediato
      if (offQuickRes.preferredAttackerId && offQuickRes.preferredTargetId) {
        const tradeAtt = (bot.field || []).find((u) => u.instanceId === offQuickRes.preferredAttackerId);
        const tradeDef = (player.field || []).find((u) => u.instanceId === offQuickRes.preferredTargetId);
        if (tradeAtt && tradeDef && canUnitAttack(tradeAtt, bot, gameState, 'UNIT')) {
          const snapBeforeTrade = captureBotActionSnapshot(gameState);
          tradeAtt.isSpent = true;
          delete tradeAtt.mustAttackNextTurn;
          tradeAtt.hasTriggeredAttackThisDeclaration = true;
          executeCardSpentTriggers(gameState, 'bot', tradeAtt);
          executeUnitAttackTrigger(gameState, 'bot', tradeAtt);
          recordBotActionArrows(snapBeforeTrade, gameState, {
            actionType: 'ATTACK_TRIGGER',
            card: tradeAtt,
            sourceAnchor: tradeAtt.instanceId
          });
          gameState.pendingReaction = {
            attackerPlayerKey: 'bot',
            attackerUnitId: tradeAtt.instanceId,
            attackerName: tradeAtt.name,
            attackerPower: tradeAtt.currentPower,
            attackerImage: tradeAtt.image,
            targetType: 'UNIT',
            targetUnitId: tradeDef.instanceId,
            targetName: tradeDef.name,
            targetPower: tradeDef.currentPower,
            targetImage: tradeDef.image,
            blockerUnitId: null
          };
          gameState.actionLog.unshift(
            `⚔️ [FASE 1: DECLARACIÓN DE ATAQUE] "${tradeAtt.name}" [Fuerza: ${tradeAtt.currentPower}] del rival ataca a "${tradeDef.name}" con Safety Override activo. Se activa tu Fase de Reacción.`
          );
          updateCallback({ ...gameState });
          return;
        }
      }
    }

    await wait(Math.max(850, Math.round(delayMs * 0.65)));
    if (gameState.isGameOver || gameState.activePlayer !== 'bot') return;
  }

  const attackDanger = assessDangerAndSurvival(gameState);
  const hasDrawTriggerGear = (u) =>
    (u.gear || []).some((g) => ['CP-116', 'CP-151'].includes(resolveCardId(g)));

  const readyUnits = (bot.field || [])
    .filter((u) => canUnitAttack(u, bot, gameState))
    .sort((a, b) => {
      // Obligadas a atacar primero
      if (a.mustAttackNextTurn !== b.mustAttackNextTurn) {
        return (b.mustAttackNextTurn ? 1 : 0) - (a.mustAttackNextTurn ? 1 : 0);
      }
      // Si el jugador tiene Safety Override activo o Blocker + Eddies abiertos, mandar primero unidades baratas/sacrificables para baitear
      if (
        (playerHasSafetyOverride || (attackDifficulty >= 2 && playerReadyBlockers.length > 0 && (playerHasHiddenTrickThreat || attackDifficulty >= 3))) &&
        (bot.field || []).length >= 2
      ) {
        const aJohnnyEdge = isJohnnyUnit(a) && playerReadyBlockers.some(isCorpoUnit) ? 1 : 0;
        const bJohnnyEdge = isJohnnyUnit(b) && playerReadyBlockers.some(isCorpoUnit) ? 1 : 0;
        if (aJohnnyEdge !== bJohnnyEdge) return bJohnnyEdge - aJohnnyEdge;
        return getUnitStrategicValue(a) - getUnitStrategicValue(b);
      }
      // Sin trampas activas: atacar primero con unidades que lleven Satori / Zetatech Faceplate para disparar robo/ajuste de Gig antes
      const aUtil = hasDrawTriggerGear(a) ? 1 : 0;
      const bUtil = hasDrawTriggerGear(b) ? 1 : 0;
      if (aUtil !== bUtil) return bUtil - aUtil;
      return (b.currentPower || 0) - (a.currentPower || 0);
    });

  for (const unit of readyUnits) {
    if (gameState.isGameOver) break;

    const unitPower = unit.currentPower || 0;
    const effectiveAtkPower = Math.max(0, unitPower + getAttackPowerBonus(unit, bot).bonus);
    const isBotJohnny = isJohnnyUnit(unit);
    const botUnitIsCorpo = isCorpoUnit(unit);

    // Evaluar dinámicamente si el oponente amenaza ganar la partida en su próximo turno
    const playerGigsNow = (player.gigs || []).length;
    const botGigsNow = (bot.gigs || []).length;
    const willBeOvertimeNextTurn = Boolean(
      gameState.overtime || (gameState.consecutiveEmptyFixerTurns || 0) >= 1
    );
    const playerProjectedStartGigs = playerGigsNow + ((player.fixerDice || []).length > 0 ? 1 : 0);
    // Peligro inmediato: el rival YA tiene 7+ Gigs (ganaría al instante al empezar su turno si no le robamos Gigs)
    const mustStealToSurvive = playerGigsNow >= 7;
    // El rival amenaza ganar en su próximo turno (por 7 Gigs al inicio, por Overtime o por robo mortal)
    const opponentThreatensWinNextTurn =
      mustStealToSurvive ||
      (playerProjectedStartGigs >= 7 && willBeOvertimeNextTurn) ||
      (playerProjectedStartGigs + (attackDanger.maxPlayerStealNextTurn || 0) >= 7 &&
        (willBeOvertimeNextTurn || playerGigsNow >= 6)) ||
      attackDanger.isCriticalDanger;

    const remainingBotStealPotential = readyUnits
      .filter((u) => !u.isSpent && canUnitAttack(u, bot, gameState, 'GIGS'))
      .reduce((sum, u) => {
        const effP = Math.max(0, (u.currentPower || 0) + getAttackPowerBonus(u, bot).bonus);
        return sum + calculateGigsToSteal(effP);
      }, 0);
    const botCanThreaten7Gigs = botGigsNow + remainingBotStealPotential >= 7;

    // 4.A: Victoria inmediata en Overtime (si robar Gigs da 7+ Gigs y no hay Blocker invencible)
    const gigsToSteal = calculateGigsToSteal(effectiveAtkPower);
    const canOvertimeWin =
      gameState.overtime &&
      botGigsNow + gigsToSteal >= 7 &&
      playerGigsNow > 0 &&
      canUnitAttack(unit, bot, gameState, 'GIGS');

    // IA v4 — Retención de Blockers en Peligro Mortal:
    // Si el jugador amenaza cerrar la partida (7 Gigs) el próximo turno y esta unidad es un Blocker crítico reservado,
    // NO la gires salvo que: (1) este ataque cierre la partida YA, (2) el rival YA tenga 7+ Gigs (perdemos al inicio de su turno si no robamos ya), o (3) esté provocada.
    const mustHoldForDefense =
      attackDanger.mustHoldBlockerIds.has(unit.instanceId) &&
      !unit.mustAttackNextTurn &&
      !canOvertimeWin &&
      !mustStealToSurvive &&
      botGigsNow + gigsToSteal < 7;
    if (mustHoldForDefense) {
      continue;
    }

    if (canOvertimeWin) {
      const snapBeforeAtk = captureBotActionSnapshot(gameState);
      unit.isSpent = true;
      delete unit.mustAttackNextTurn;
      unit.hasTriggeredAttackThisDeclaration = true;
      executeCardSpentTriggers(gameState, 'bot', unit);
      executeUnitAttackTrigger(gameState, 'bot', unit);
      recordBotActionArrows(snapBeforeAtk, gameState, {
        actionType: 'ATTACK_TRIGGER',
        card: unit,
        sourceAnchor: unit.instanceId
      });
      gameState.pendingReaction = {
        attackerPlayerKey: 'bot',
        attackerUnitId: unit.instanceId,
        attackerName: unit.name,
        attackerPower: effectiveAtkPower,
        attackerImage: unit.image,
        targetType: 'GIGS',
        targetUnitId: null,
        targetName: 'Tus Gigs',
        targetPower: null,
        targetImage: null,
        blockerUnitId: null
      };
      gameState.actionLog.unshift(
        `⚔️ [FASE 1: DECLARACIÓN DE ATAQUE] "${unit.name}" [Fuerza: ${effectiveAtkPower}] del rival asalta tus Gigs buscando la victoria. Se activa tu Fase de Reacción.`
      );
      updateCallback({ ...gameState });
      return;
    }

    // 4.B/C/D (IA v6 — Evaluador Unificado Chicago Meta):
    // Compara matemáticamente matar cada unidad rival gastada (valor + Gears + Johnny free untap)
    // frente a robar Gigs (1 vs 2 Gigs >=10 poder, carrera a 7 Gigs, supervivencia y riesgo de Blockers).
    const botPlaybook = detectBotArchetypePlaybook(bot);
    const attackPlan = chooseBestAttackObjectiveForUnit(gameState, unit, readyUnits, {
      attackDanger,
      playerReadyBlockers,
      playerHasSafetyOverride,
      playbook: botPlaybook,
      getUnitStrategicValueFn: getUnitStrategicValue
    });

    if (attackPlan.decision === 'UNIT' && attackPlan.targetUnit) {
      const targetEnemy = attackPlan.targetUnit;
      const snapBeforeAtk = captureBotActionSnapshot(gameState);
      unit.isSpent = true;
      delete unit.mustAttackNextTurn;
      unit.hasTriggeredAttackThisDeclaration = true;
      executeCardSpentTriggers(gameState, 'bot', unit);
      executeUnitAttackTrigger(gameState, 'bot', unit);
      recordBotActionArrows(snapBeforeAtk, gameState, {
        actionType: 'ATTACK_TRIGGER',
        card: unit,
        sourceAnchor: unit.instanceId
      });

      gameState.pendingReaction = {
        attackerPlayerKey: 'bot',
        attackerUnitId: unit.instanceId,
        attackerName: unit.name,
        attackerPower: effectiveAtkPower,
        attackerImage: unit.image,
        targetType: 'UNIT',
        targetUnitId: targetEnemy.instanceId,
        targetName: targetEnemy.name,
        targetPower: targetEnemy.currentPower,
        targetImage: targetEnemy.image,
        blockerUnitId: null
      };
      gameState.actionLog.unshift(
        `⚔️ [FASE 1: DECLARACIÓN DE ATAQUE] "${unit.name}" [Fuerza: ${effectiveAtkPower}] del rival ataca a tu unidad gastada "${targetEnemy.name}". Se activa tu Fase de Reacción.`
      );
      updateCallback({ ...gameState });
      return;
    }

    if (attackPlan.decision === 'GIGS') {
      const snapBeforeAtk = captureBotActionSnapshot(gameState);
      unit.isSpent = true;
      delete unit.mustAttackNextTurn;
      unit.hasTriggeredAttackThisDeclaration = true;
      executeCardSpentTriggers(gameState, 'bot', unit);
      executeUnitAttackTrigger(gameState, 'bot', unit);
      recordBotActionArrows(snapBeforeAtk, gameState, {
        actionType: 'ATTACK_TRIGGER',
        card: unit,
        sourceAnchor: unit.instanceId
      });

      gameState.pendingReaction = {
        attackerPlayerKey: 'bot',
        attackerUnitId: unit.instanceId,
        attackerName: unit.name,
        attackerPower: effectiveAtkPower,
        attackerImage: unit.image,
        targetType: 'GIGS',
        targetUnitId: null,
        targetName: 'Tus Gigs',
        targetPower: null,
        targetImage: null,
        blockerUnitId: null
      };
      gameState.actionLog.unshift(
        `⚔️ [FASE 1: DECLARACIÓN DE ATAQUE] "${unit.name}" [Fuerza: ${effectiveAtkPower}] del rival asalta tus Gigs. Se activa tu Fase de Reacción.`
      );
      updateCallback({ ...gameState });
      return;
    }

    // 4.E: Garantía absoluta para unidades provocadas (Mox Inciters / Evelyn Parker: mustAttackNextTurn)
    // Si sigue lista y existe cualquier objetivo legal (Gigs o cualquier unidad atacable), DEBE atacar.
    if (unit.mustAttackNextTurn) {
      const canHitGigs = (player.gigs || []).length > 0 && canUnitAttack(unit, bot, gameState, 'GIGS');
      const fallbackUnitTarget = canUnitAttack(unit, bot, gameState, 'UNIT')
        ? [...(player.field || [])]
            .filter((pu) => pu.isSpent || unit.canAttackReadyUnits)
            .sort((a, b) => (a.currentPower || 0) - (b.currentPower || 0))[0] || null
        : null;

      if (canHitGigs || fallbackUnitTarget) {
        const snapBeforeAtk = captureBotActionSnapshot(gameState);
        unit.isSpent = true;
        delete unit.mustAttackNextTurn;
        unit.hasTriggeredAttackThisDeclaration = true;
        executeCardSpentTriggers(gameState, 'bot', unit);
        executeUnitAttackTrigger(gameState, 'bot', unit);
        recordBotActionArrows(snapBeforeAtk, gameState, {
          actionType: 'ATTACK_TRIGGER',
          card: unit,
          sourceAnchor: unit.instanceId
        });

        const attackingUnitTarget = !canHitGigs && Boolean(fallbackUnitTarget);
        gameState.pendingReaction = {
          attackerPlayerKey: 'bot',
          attackerUnitId: unit.instanceId,
          attackerName: unit.name,
          attackerPower: unit.currentPower,
          attackerImage: unit.image,
          targetType: attackingUnitTarget ? 'UNIT' : 'GIGS',
          targetUnitId: attackingUnitTarget ? fallbackUnitTarget.instanceId : null,
          targetName: attackingUnitTarget ? fallbackUnitTarget.name : 'Tus Gigs',
          targetPower: attackingUnitTarget ? fallbackUnitTarget.currentPower : null,
          targetImage: attackingUnitTarget ? fallbackUnitTarget.image : null,
          blockerUnitId: null
        };
        gameState.actionLog.unshift(
          attackingUnitTarget
            ? `⚔️ [FASE 1: ATAQUE OBLIGATORIO] "${unit.name}" [Fuerza: ${unit.currentPower}] (provocada) ataca a "${fallbackUnitTarget.name}". Se activa tu Fase de Reacción.`
            : `⚔️ [FASE 1: ATAQUE OBLIGATORIO] "${unit.name}" [Fuerza: ${unit.currentPower}] (provocada) asalta tus Gigs. Se activa tu Fase de Reacción.`
        );
        updateCallback({ ...gameState });
        return;
      }
    }
  }

  // Paso 5: Pausa de fin de turno del rival antes de abrir la tirada de dado del Jugador
  if (!gameState.isGameOver && gameState.activePlayer === 'bot') {
    const contEnd = await pauseAfterPlay(
      'END_BOT_TURN',
      null,
      null,
      '',
      'El rival ha terminado sus acciones. Revisa tranquilamente la mesa y pulsa «EMPEZAR MI TURNO» cuando estés listo para robar y tirar tu dado de Gig.'
    );
    if (!contEnd) return;
    passTurn(gameState, { deferStartPhase: true });
    updateCallback({ ...gameState });
  }
}

/**
 * Resuelve el combate pendiente tras la Fase de Respuesta del Jugador,
 * muestra el resultado antes de continuar, y sigue con los siguientes ataques o fin de turno del bot.
 */
export async function resolvePendingAttackAndContinueBot(gameState, updateCallback, delayMs = 1450, pauseForAck = null) {
  if (!gameState.pendingReaction) return;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const reaction = gameState.pendingReaction;
  const bot = gameState.bot;
  const player = gameState.player;
  const attackerUnit = (bot.field || []).find((u) => u.instanceId === reaction.attackerUnitId);
  const logLenBeforeCombat = (gameState.actionLog || []).length;
  const snapBeforeCombat = captureBotActionSnapshot(gameState);

  if (attackerUnit) {
    if (reaction.targetType === 'GIGS') {
      if (reaction.blockerUnitId) {
        const blocker = (player.field || []).find((u) => u.instanceId === reaction.blockerUnitId);
        if (blocker) {
          if (!reaction.blockerAlreadyCommitted) {
            blocker.isSpent = true;
            gameState.actionLog.unshift(
              `🛡️ ¡BLOCKER! "${blocker.name}" intercepta el ataque a tus Gigs. ¡No se roba ningún Gig!`
            );
            executeCardSpentTriggers(gameState, 'player', blocker);
            executeBlockerUsedTrigger(gameState, 'player', blocker);
          }
          resolveFight(gameState, 'bot', attackerUnit, 'player', blocker);
        }
      } else {
        // Selección óptima de Gigs a robar (6th Street D6, V Roamer, Gorilla Arms, rotura de pares, Street Cred)
        const optimalDice = chooseOptimalGigsToStealForBot(gameState, attackerUnit);
        attackRivalGigs(gameState, 'bot', attackerUnit.instanceId, null, optimalDice);
      }
    } else if (reaction.targetType === 'UNIT') {
      fightRivalUnit(
        gameState,
        'bot',
        attackerUnit.instanceId,
        reaction.targetUnitId,
        reaction.blockerUnitId,
        Boolean(reaction.blockerAlreadyCommitted)
      );
    }
    recordBotActionArrows(snapBeforeCombat, gameState, {
      actionType: 'COMBAT_RESULT',
      card: attackerUnit,
      sourceAnchor: [attackerUnit.instanceId, 'bot-trash', 'bot-pill']
    });
  }

  gameState.pendingReaction = null;
  updateCallback({ ...gameState });

  // Si el combate disparó un modal/elección interactiva del jugador (ej: The Relic, River Ward, Jackie Welles, Screw, Takemura),
  // detenemos aquí el hilo del bot para NO sobrescribir ni resucitar el modal con un estado antiguo;
  // al resolverse el modal, el useEffect del simulador reanudará el turno del bot con el estado actualizado.
  if (
    gameState.isGameOver ||
    gameState.pendingModalChoice ||
    gameState.pendingCardChoice ||
    gameState.pendingTargetSelection
  ) {
    return;
  }

  const combatLogs = (gameState.actionLog || [])
    .slice(0, Math.max(0, (gameState.actionLog || []).length - logLenBeforeCombat))
    .reverse();

  // Continuar con los siguientes ataques del bot si tiene más unidades listas que quieran atacar
  const remainingReadyUnits = (bot.field || []).filter((u) => canUnitAttack(u, bot, gameState));
  if (remainingReadyUnits.length > 0) {
    if (typeof pauseForAck === 'function') {
      const ack = await pauseForAck({
        actionType: 'COMBAT_RESULT',
        card: attackerUnit || null,
        targetName: reaction.targetName || '',
        subtitle: 'Combate resuelto. Revisa la mesa antes de la siguiente acción del rival.',
        logs: combatLogs
      });
      if (ack?.cancelled || gameState.isGameOver || gameState.activePlayer !== 'bot') return;
      if (ack?.autoSkipped) await wait(Math.max(1250, delayMs));
    } else {
      await wait(delayMs);
    }
    return runBotTurn(gameState, updateCallback, delayMs, pauseForAck);
  } else {
    if (typeof pauseForAck === 'function') {
      const ack = await pauseForAck({
        actionType: 'END_BOT_TURN',
        card: null,
        targetName: '',
        subtitle:
          'Combate resuelto y fin del turno rival. Revisa la mesa tranquilamente y pulsa «EMPEZAR MI TURNO» para robar y tirar tu dado de Gig.',
        logs: combatLogs
      });
      if (ack?.cancelled || gameState.isGameOver || gameState.activePlayer !== 'bot') return;
      if (ack?.autoSkipped) await wait(Math.max(1150, Math.round(delayMs * 0.85)));
    } else {
      await wait(delayMs);
    }
    passTurn(gameState, { deferStartPhase: true });
    updateCallback({ ...gameState });
  }
}
