/**
 * botTactics.js — Motor Táctico v4/v5 para la IA de Cyberpunk TCG
 *
 * Incluye:
 * 1. Evaluador holístico de tablero (`evaluateBoardState`)
 * 2. Detector de peligro mortal y retención de Blockers (`assessDangerAndSurvival`)
 * 3. Calculador de Letal / Cierre a 7 Gigs (`findBotLethalPlan`)
 * 4. Optimizador de curva completa del turno (Knapsack de combinaciones 1/2/3 cartas) + Lookahead 1-ply
 * 5. Selección táctica del dado del Fixer (`chooseSmartFixerDieForBot`)
 * 6. Decisión inteligente de Mulligan (`shouldBotMulligan`)
 * 7. Banquillo automático 1-a-1 en Ranked BO3 (`chooseBotSideboardAdjustments`)
 */

import {
  calculateStreetCred,
  calculateGigsToSteal,
  canUnitAttack,
  canUnitBeBlocked,
  getCardType,
  getEffectiveCardCost,
  getEffectiveFightPower,
  getAttackPowerBonus,
  getGoSoloEffectiveCost,
  hasKeyword,
  isCardVendible,
  parseCardPower
} from './cyberpunkEngine.js';

function resolveId(card) {
  return String(card?.id || card?.cardId || '').toUpperCase();
}

function isCorpo(card) {
  const txt = `${card?.faction || ''} ${card?.traits || ''} ${card?.subtypes || ''} ${card?.name || ''}`.toLowerCase();
  return txt.includes('corpo') || txt.includes('arasaka') || txt.includes('militech');
}

function isJohnny(card) {
  const id = resolveId(card);
  const name = String(card?.name || '').toLowerCase();
  return id === 'CP-054' || name.includes('johnny silverhand');
}

function getOpenEddies(side) {
  if (!side) return 0;
  const floating = Number(side.floatingEddies || 0);
  const readyEddies = (side.eddies || []).filter((e) => !e.isSpent).length;
  const readyLegends = (side.legends || []).filter(
    (l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame
  ).length;
  return floating + readyEddies + readyLegends;
}

function getMaxNextTurnEddies(side) {
  if (!side) return 0;
  const eddiesCount = (side.eddies || []).length;
  const legendsCount = (side.legends || []).filter(
    (l) => !l.isOnField && !l.isRemovedFromGame
  ).length;
  // +1 por la carta vendible probable en el siguiente turno
  return eddiesCount + legendsCount + 1;
}

/**
 * 1. EVALUADOR HOLÍSTICO DEL ESTADO DE LA MESA v7 (perspectiva del Bot: + favorece Bot, - favorece Jugador)
 * Evalúa Gigs (no lineal hacia 7), amenaza letal del próximo turno, presencia de mesa, motores de cartas/Gears,
 * Blockers activos frente a atacantes rivales, sinergias de Leyendas y reserva Quick.
 */
export function evaluateBoardState(gameState) {
  if (!gameState) return 0;
  const bot = gameState.bot;
  const player = gameState.player;
  if (!bot || !player) return 0;

  if (gameState.isGameOver) {
    if (gameState.winner === 'bot') return 10000;
    if (gameState.winner === 'player') return -10000;
  }

  const botGigs = (bot.gigs || []).length;
  const playerGigs = (player.gigs || []).length;

  // En Overtime 7+ Gigs es victoria/derrota inmediata
  if (gameState.overtime) {
    if (botGigs >= 7) return 9500;
    if (playerGigs >= 7) return -9500;
  }

  let score = 0;

  // Valor no lineal de Gigs (acercarse a 7 pesa exponencialmente más; dejar al jugador en 7+ es casi derrota)
  const gigWeight = (n) => {
    if (n >= 7) return 520;
    if (n === 6) return 285;
    if (n === 5) return 185;
    if (n === 4) return 122;
    return n * 29;
  };
  score += gigWeight(botGigs) - gigWeight(playerGigs);

  // Penalización severa si el jugador YA tiene 7+ Gigs (ganará al empezar su turno si no bajamos esa cifra!)
  if (playerGigs >= 7) {
    score -= 950;
  }
  // Bonus fuerte si el Bot alcanza 7+ Gigs (amenaza victoria al inicio de su próximo turno)
  if (botGigs >= 7) {
    score += 240;
  }

  // Street Cred (útil para triggers, Flathead imbloqueable, Towerfall y desempates)
  // En mazos Alt Control / Towerfall (BBG), mantener menor Street Cred que el rival es VENTAJOSO para doble Towerfall.
  const botCred = calculateStreetCred(bot.gigs || []);
  const playerCred = calculateStreetCred(player.gigs || []);
  const botIsAltControl = (bot.legends || []).some((l) => resolveId(l) === 'CP-008');
  const botHoldsTowerfall = (bot.hand || []).some((c) => resolveId(c) === 'CP-130');
  if (botIsAltControl || botHoldsTowerfall) {
    score += (botCred - playerCred) * 0.25;
    if (botCred < playerCred && (botHoldsTowerfall || botIsAltControl)) {
      score += botHoldsTowerfall ? 16 : 6;
    }
    if ((bot.gigs || []).some((g) => String(g.die || '').toLowerCase() === 'd4' && Number(g.value) === 1)) {
      score += 14; // d4=1 enciende Pyramid Song + Alt + Hanako
    }
  } else {
    score += (botCred - playerCred) * 1.45;
  }

  // Presencia de mesa (Unidades, Poder, Gears, Blockers, Ready vs Spent, motores de valor)
  const evalField = (side, oppSide) => {
    let val = 0;
    const oppHasCorpo = (oppSide.field || []).some(isCorpo);
    for (const u of side.field || []) {
      const cid = resolveId(u);
      const pow = Number(u.currentPower || 0);
      const gearCount = (u.gear || []).length;
      val += 20 + pow * 5.2 + gearCount * 9;
      if (pow >= 10) val += 22; // Umbral oficial de robo de 2 Gigs
      if (hasKeyword(u, 'Blocker')) val += u.isSpent ? 5 : 19;
      if (!u.isSpent && !u.isLagging && !u.cannotAttackUntilNextTurn) val += 8;
      if (u.cannotAttackUntilNextTurn) val -= 12;
      if (u.cannotReadyUntilNextTurn) val -= 14;
      if (isJohnny(u) && oppHasCorpo) val += 22;
      if (['CP-095', 'CP-077', 'CP-096', 'CP-064', 'CP-075'].includes(cid)) val += 10; // Pepe, Misty, Placide, Lizzy, Meredith
      if ((u.gear || []).some((g) => ['CP-116', 'CP-151', 'CP-089', 'CP-114'].includes(resolveId(g)))) {
        val += 14; // Satori / Zetatech Faceplate / Overwatch / Sandevistan
      }
    }
    return val;
  };
  score += evalField(bot, player) - evalField(player, bot);

  // Cobertura defensiva: si el jugador tiene atacantes que amenazan llegar a 7 Gigs, los Blockers listos del Bot valen oro
  const botReadyBlockers = (bot.field || []).filter((u) => !u.isSpent && hasKeyword(u, 'Blocker')).length;
  const playerFutureAttackers = (player.field || []).filter(
    (u) => !u.cannotAttackUntilNextTurn && !['CP-019', 'CP-077'].includes(resolveId(u))
  ).length;
  if (playerGigs >= 5 && playerFutureAttackers > botReadyBlockers) {
    score -= (playerFutureAttackers - botReadyBlockers) * 28;
  }

  // Mano y economía de Eddies (ponderación realista de ventaja de cartas y fuentes permanentes de Eddies, incluyendo Leyendas en zona)
  score += ((bot.hand || []).length - (player.hand || []).length) * 14;
  const botEddieSources =
    (bot.eddies || []).length +
    (bot.legends || []).filter((l) => !l.isOnField && !l.isRemovedFromGame).length;
  const playerEddieSources =
    (player.eddies || []).length +
    (player.legends || []).filter((l) => !l.isOnField && !l.isRemovedFromGame).length;
  score += (botEddieSources - playerEddieSources) * 13;

  // Leyendas boca arriba y sinergias activas (Hanako pares, Alt min-Gigs, River Ward, Overwatch en Leyenda)
  const evalLegends = (side) => {
    let val = 0;
    const gigs = side.gigs || [];
    const valCounts = new Map();
    let minGigs = 0;
    for (const g of gigs) {
      const v = Number(g.value || 0);
      valCounts.set(v, (valCounts.get(v) || 0) + 1);
      if (v === 1) minGigs += 1;
    }
    const pairCount = [...valCounts.values()].filter((c) => c >= 2).length;

    for (const l of side.legends || []) {
      if (!l.isFaceUp || l.isRemovedFromGame || l.isOnField) continue;
      const lid = resolveId(l);
      val += 10 + (l.gear || []).length * 10;
      if (lid === 'CP-045') val += pairCount * 12; // Hanako roba cada inicio de turno por par
      if (lid === 'CP-008') val += minGigs * 7; // Alt descuenta Programas
      if (lid === 'CP-104') val += 6; // River Ward equipa Gears gratis
    }
    return val;
  };
  score += evalLegends(bot) - evalLegends(player);

  // Bonus por tener Quick defensivo + Eddies abiertos cuando el jugador tiene mesa
  const botOpen = getOpenEddies(bot);
  const botHasQuick = (bot.hand || []).some(
    (c) => hasKeyword(c, 'Quick') && getEffectiveCardCost(c, bot, gameState) <= botOpen
  );
  if (botHasQuick && (player.field || []).length > 0) {
    score += 16;
  }

  return score;
}

/**
 * 2. DETECTOR DE PELIGRO MORTAL, RETENCIÓN DE BLOCKERS Y LECTURA DE LEYENDAS RIVALES
 */
export function assessDangerAndSurvival(gameState) {
  const bot = gameState?.bot;
  const player = gameState?.player;
  if (!bot || !player) {
    return {
      isDanger: false,
      isCriticalDanger: false,
      mustHoldBlockerIds: new Set(),
      maxPlayerStealNextTurn: 0,
      enemyHasSmasherThreat: false,
      enemyHasJohnnyThreat: false,
      enemyHasPairSynergy: false
    };
  }

  const playerGigs = (player.gigs || []).length;
  const botGigs = (bot.gigs || []).length;
  const playerFixerLeft = (player.fixerDice || []).length;
  // En el próximo turno el jugador rodará +1 dado si aún le quedan en el Fixer
  const playerProjectedBaseGigs = playerGigs + (playerFixerLeft > 0 ? 1 : 0);
  const playerNextEddies = getMaxNextTurnEddies(player);

  // Unidades del jugador que podrán atacar en su próximo turno (TODAS pierden Lag y se enderezan)
  const playerAttackersNextTurn = (player.field || []).filter((u) => {
    const id = resolveId(u);
    if (id === 'CP-019' || id === 'CP-077') return false; // Corpo Security / Misty no atacan
    if (u.cannotAttackUntilTurn && u.cannotAttackUntilTurn > (gameState.turnNumber || 1) + 1) return false;
    return true;
  });

  // Amenazas Go Solo boca arriba del jugador que podrá pagar el próximo turno
  const playerGoSoloThreats = (player.legends || []).filter((l) => {
    if (!l.isFaceUp || l.isOnField || l.isRemovedFromGame || !hasKeyword(l, 'Go Solo')) return false;
    const cost = getGoSoloEffectiveCost(gameState, 'player', l, true);
    return cost > 0 && cost <= playerNextEddies;
  });

  const potentialThreats = [
    ...playerAttackersNextTurn.map((u) => ({
      power: Math.max(0, Number(u.currentPower || 0) + getAttackPowerBonus(u, player).bonus),
      gigs: calculateGigsToSteal(Number(u.currentPower || 0) + getAttackPowerBonus(u, player).bonus)
    })),
    ...playerGoSoloThreats.map((l) => {
      const pow = l.parsedPower || parseCardPower(l.power) || 0;
      return { power: pow, gigs: calculateGigsToSteal(pow) };
    })
  ].sort((a, b) => b.gigs - a.gigs || b.power - a.power);

  const totalRawPlayerSteal = Math.min(
    botGigs,
    potentialThreats.reduce((sum, t) => sum + t.gigs, 0)
  );

  // ¿El jugador puede llegar a 7 Gigs en su próximo turno si no bloqueamos?
  const playerCanHit7NextTurn =
    playerProjectedBaseGigs + totalRawPlayerSteal >= 7 && (gameState.overtime || playerProjectedBaseGigs + totalRawPlayerSteal >= 7);
  const isCriticalDanger =
    botGigs > 0 &&
    ((gameState.overtime && playerProjectedBaseGigs + totalRawPlayerSteal >= 7) ||
      playerGigs >= 6 ||
      (playerProjectedBaseGigs >= 5 && totalRawPlayerSteal >= 2));
  const isDanger = isCriticalDanger || playerCanHit7NextTurn || (playerGigs >= 5 && totalRawPlayerSteal >= 1);

  // Determinar qué Blockers del Bot conviene mantener enderezados para frenar robos mortales
  const mustHoldBlockerIds = new Set();
  if (isDanger && potentialThreats.length > 0) {
    const botReadyBlockers = (bot.field || [])
      .filter((u) => !u.isSpent && hasKeyword(u, 'Blocker') && !u.mustAttackNextTurn)
      .sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0));

    // Cuántos atacantes rivales necesitamos parar para bajar al jugador por debajo de 7 Gigs
    let projectedGigs = playerProjectedBaseGigs + totalRawPlayerSteal;
    const minBlockersToHold = isCriticalDanger ? Math.min(botReadyBlockers.length, potentialThreats.length) : 1;
    let held = 0;
    for (let i = 0; i < botReadyBlockers.length; i += 1) {
      if (projectedGigs < 7 && held >= minBlockersToHold) break;
      const blocker = botReadyBlockers[i];
      mustHoldBlockerIds.add(blocker.instanceId);
      const stoppedThreat = potentialThreats[Math.min(i, potentialThreats.length - 1)];
      projectedGigs -= stoppedThreat?.gigs || 1;
      held += 1;
    }
  }

  // Lectura de Leyendas del jugador
  const enemyHasSmasherThreat = (player.legends || []).some((l) => {
    const id = resolveId(l);
    const name = String(l.name || '').toLowerCase();
    const isSmasher = id === 'CP-003' || name.includes('adam smasher');
    return isSmasher && l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && playerNextEddies >= 8;
  });

  const enemyHasJohnnyThreat =
    (player.field || []).some(isJohnny) ||
    (player.legends || []).some((l) => isJohnny(l) && l.isFaceUp && !l.isRemovedFromGame);

  const enemyHasPairSynergy = (player.legends || []).some((l) => {
    const id = resolveId(l);
    const name = String(l.name || '').toLowerCase();
    return (
      l.isFaceUp &&
      !l.isRemovedFromGame &&
      (['CP-042', 'CP-090', 'CP-082'].includes(id) ||
        name.includes('hanako') ||
        name.includes('padre') ||
        name.includes('muamar'))
    );
  });

  return {
    isDanger,
    isCriticalDanger,
    mustHoldBlockerIds,
    maxPlayerStealNextTurn: totalRawPlayerSteal,
    enemyHasSmasherThreat,
    enemyHasJohnnyThreat,
    enemyHasPairSynergy
  };
}

/**
 * 3. CALCULADOR DE LETAL (¿Puede el Bot alcanzar 7+ Gigs ESTE MISMO TURNO?)
 * Devuelve una lista priorizada de acciones clave (Gear a 10+ fuerza, Go Solo, Adrenaline, removal sobre Blocker)
 * si detecta una línea de cierre realista.
 */
export function findBotLethalPlan(gameState, bot, player) {
  if (!bot || !player) return { isLethalWindow: false, priorityIds: new Set(), gigsNeeded: 99 };
  const botGigs = (bot.gigs || []).length;
  const playerGigs = (player.gigs || []).length;
  const gigsNeeded = Math.max(0, 7 - botGigs);

  if (gigsNeeded <= 0 || playerGigs < gigsNeeded) {
    return { isLethalWindow: false, priorityIds: new Set(), gigsNeeded };
  }

  const rawEddies = getOpenEddies(bot);
  const readyAttackers = (bot.field || []).filter((u) => canUnitAttack(u, bot, gameState, 'GIGS'));
  const playerBlockers = (player.field || []).filter((u) => !u.isSpent && hasKeyword(u, 'Blocker'));

  // Gigs que ya robamos ahora mismo sin gastar nada (descontando blockers rivales)
  const baseStealList = readyAttackers
    .map((u) => {
      const pow = Math.max(0, (u.currentPower || 0) + getAttackPowerBonus(u, bot).bonus);
      const unblockable = !canUnitBeBlocked(u, 'bot', gameState);
      return { unit: u, pow, gigs: calculateGigsToSteal(pow), unblockable };
    })
    .sort((a, b) => (b.unblockable ? 1 : 0) - (a.unblockable ? 1 : 0) || b.gigs - a.gigs || b.pow - a.pow);

  const countUnblockedSteal = (list, blockerCount) => {
    let blockedLeft = blockerCount;
    let total = 0;
    for (const item of list) {
      if (!item.unblockable && blockedLeft > 0) {
        blockedLeft -= 1;
        continue;
      }
      total += item.gigs;
    }
    return total;
  };

  let bestSteal = countUnblockedSteal(baseStealList, playerBlockers.length);
  const priorityIds = new Set();

  if (bestSteal >= gigsNeeded) {
    return { isLethalWindow: true, priorityIds, gigsNeeded };
  }

  let eddiesLeft = rawEddies;
  let blockersLeft = playerBlockers.length;

  // A) Removal / Tap sobre Blocker rival si nos impide el letal
  if (blockersLeft > 0) {
    const antiBlockerPrograms = (bot.hand || [])
      .filter((c) => {
        if (getCardType(c) !== 'PROGRAM') return false;
        const cost = getEffectiveCardCost(c, bot, gameState);
        if (cost > eddiesLeft) return false;
        const id = resolveId(c);
        const rules = String(c.rulesText || c.ability || '').toLowerCase();
        return (
          ['CP-021', 'CP-018', 'CP-023', 'CP-028', 'CP-127'].includes(id) ||
          rules.includes('spend a rival unit') ||
          rules.includes('destroy a rival unit') ||
          rules.includes('bottom of its owner')
        );
      })
      .sort((a, b) => getEffectiveCardCost(a, bot, gameState) - getEffectiveCardCost(b, bot, gameState));

    for (const prog of antiBlockerPrograms) {
      if (blockersLeft <= 0) break;
      const cost = getEffectiveCardCost(prog, bot, gameState);
      if (cost <= eddiesLeft) {
        priorityIds.add(prog.instanceId);
        eddiesLeft -= cost;
        blockersLeft -= 1;
      }
    }
  }

  // B) Gears que empujan un atacante listo de <10 a >=10 (+1 Gig extra!)
  const attackGears = (bot.hand || [])
    .filter((c) => getCardType(c) === 'GEAR' && (parseCardPower(c.power) || 0) > 0)
    .sort((a, b) => (parseCardPower(b.power) || 0) - (parseCardPower(a.power) || 0));

  const simulatedList = baseStealList.map((x) => ({ ...x }));
  for (const g of attackGears) {
    const cost = getEffectiveCardCost(g, bot, gameState);
    if (cost > eddiesLeft) continue;
    const bonus = parseCardPower(g.power) || 0;
    const candidate = simulatedList.find((item) => item.pow < 10 && item.pow + bonus >= 10);
    if (candidate) {
      candidate.pow += bonus;
      candidate.gigs = calculateGigsToSteal(candidate.pow);
      priorityIds.add(g.instanceId);
      eddiesLeft -= cost;
    }
  }

  // C) Go Solo o Unidades con Adrenaline que atacan ESTE MISMO TURNO
  const hasteFinishers = [
    ...(bot.legends || [])
      .filter((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && hasKeyword(l, 'Go Solo'))
      .map((l) => ({
        card: l,
        cost: getGoSoloEffectiveCost(gameState, 'bot', l, true),
        pow: l.parsedPower || parseCardPower(l.power) || 0
      })),
    ...(bot.hand || [])
      .filter((c) => getCardType(c) === 'UNIT' && hasKeyword(c, 'Adrenaline'))
      .map((c) => ({
        card: c,
        cost: getEffectiveCardCost(c, bot, gameState),
        pow: c.parsedPower || parseCardPower(c.power) || 0
      }))
  ]
    .filter((f) => f.cost > 0 && f.cost <= eddiesLeft)
    .sort((a, b) => calculateGigsToSteal(b.pow) - calculateGigsToSteal(a.pow) || a.cost - b.cost);

  for (const fin of hasteFinishers) {
    if (countUnblockedSteal(simulatedList, blockersLeft) >= gigsNeeded) break;
    if (fin.cost <= eddiesLeft) {
      simulatedList.push({
        unit: fin.card,
        pow: fin.pow,
        gigs: calculateGigsToSteal(fin.pow),
        unblockable: false
      });
      priorityIds.add(fin.card.instanceId);
      eddiesLeft -= fin.cost;
    }
  }

  bestSteal = countUnblockedSteal(simulatedList, blockersLeft);
  const isLethalWindow = bestSteal >= gigsNeeded && (gameState.overtime || botGigs + bestSteal >= 7);
  return { isLethalWindow, priorityIds, gigsNeeded };
}

/**
 * 4. OPTIMIZADOR DE CURVA COMPLETA DEL TURNO (COMBINACIONES DE 1, 2 Y 3 JUGADAS)
 * En lugar de elegir ciegamente 1 sola carta con el score más alto y desperdiciar Eddies,
 * busca el conjunto de jugadas de mayor valor combinado y devuelve la mejor primera acción
 * (priorizando cartas de ROBO primero dentro del combo óptimo!).
 */
export function chooseBestActionFromCurvePlan(actions, maxEddies, rawMaxEddies, botDifficulty = 2) {
  if (!Array.isArray(actions) || actions.length === 0) return null;
  if (actions.length === 1) {
    return actions[0];
  }

  // Todos los niveles planifican curva coherente (el nivel solo ajusta profundidad de combos)
  const pool = [...actions].sort((a, b) => b.score - a.score).slice(0, 9);

  const isDrawAction = (act) => {
    if (!act?.card) return false;
    const id = resolveId(act.card);
    const rules = String(act.card.rulesText || act.card.ability || '').toLowerCase();
    return (
      ['CP-085', 'CP-037', 'CP-129', 'CP-014'].includes(id) ||
      (getCardType(act.card) === 'PROGRAM' && rules.includes('draw'))
    );
  };

  let bestBundle = [pool[0]];
  let bestBundleScore = -Infinity;

  const scoreBundle = (bundle) => {
    const totalCost = bundle.reduce((s, a) => s + (a.cost || 0), 0);
    const usesCritical = bundle.some((a) => a.allowBreakQuickReserve);
    const cap = usesCritical ? rawMaxEddies : maxEddies;
    if (totalCost > cap) return -Infinity;

    // Sinergia de usar bien todos los Eddies disponibles sin desperdiciar curva
    const wastedEddies = Math.max(0, cap - totalCost);
    const baseSum = bundle.reduce((s, a) => s + a.score, 0);
    const curveBonus = bundle.length >= 2 ? 12 : 0;
    const efficiencyPenalty = wastedEddies * (botDifficulty >= 3 ? 5.5 : 3.5);
    return baseSum + curveBonus - efficiencyPenalty;
  };

  // Combinaciones de 1 acción
  for (let i = 0; i < pool.length; i += 1) {
    const sc = scoreBundle([pool[i]]);
    if (sc > bestBundleScore) {
      bestBundleScore = sc;
      bestBundle = [pool[i]];
    }
  }

  // Combinaciones de 2 acciones distintas
  for (let i = 0; i < pool.length; i += 1) {
    for (let j = i + 1; j < pool.length; j += 1) {
      if (pool[i].card?.instanceId === pool[j].card?.instanceId) continue;
      const sc = scoreBundle([pool[i], pool[j]]);
      if (sc > bestBundleScore) {
        bestBundleScore = sc;
        bestBundle = [pool[i], pool[j]];
      }
    }
  }

  // Combinaciones de 3 acciones (Nivel 3 / Adam Smasher)
  if (botDifficulty >= 3 && pool.length >= 3) {
    const top7 = pool.slice(0, 7);
    for (let i = 0; i < top7.length; i += 1) {
      for (let j = i + 1; j < top7.length; j += 1) {
        if (top7[i].card?.instanceId === top7[j].card?.instanceId) continue;
        for (let k = j + 1; k < top7.length; k += 1) {
          if (
            top7[k].card?.instanceId === top7[i].card?.instanceId ||
            top7[k].card?.instanceId === top7[j].card?.instanceId
          ) {
            continue;
          }
          const sc = scoreBundle([top7[i], top7[j], top7[k]]);
          if (sc > bestBundleScore) {
            bestBundleScore = sc;
            bestBundle = [top7[i], top7[j], top7[k]];
          }
        }
      }
    }
  }

  // Orden óptimo dentro del combo elegido:
  // 1) Programas de ROBO primero (para obtener nueva información antes de gastar el resto)
  // 2) Removal / debilitadores antes de ataques o despliegues
  // 3) Mayor score individual
  const ordered = [...bestBundle].sort((a, b) => {
    const aDraw = isDrawAction(a) ? 1 : 0;
    const bDraw = isDrawAction(b) ? 1 : 0;
    if (aDraw !== bDraw) return bDraw - aDraw;
    return b.score - a.score;
  });

  return ordered[0] || pool[0];
}

/**
 * 5. SELECCIÓN TÁCTICA DEL DADO DEL FIXER PARA EL BOT
 * Evita regalar D12 al rival si tiene atacantes listos sin bloquear,
 * y prioriza D12/D10 cuando el Bot controla la mesa o busca ventaja de Street Cred.
 */
export function chooseSmartFixerDieForBot(bot, player, eligibleDice = [], gameState = null) {
  if (!Array.isArray(eligibleDice) || eligibleDice.length === 0) return null;
  if (eligibleDice.length === 1) return eligibleDice[0];

  const dieSize = (d) => Number(String(d || '').replace(/[^0-9]/g, '')) || 4;
  const sortedAsc = [...eligibleDice].sort((a, b) => dieSize(a) - dieSize(b));
  const sortedDesc = [...sortedAsc].reverse();

  const botDifficulty = Math.max(1, Math.min(3, Number(gameState?.botDifficulty || 1)));
  const oppHas6thStreet = (player?.field || []).some((u) => resolveId(u) === 'CP-001');
  const safeEligible =
    oppHas6thStreet && eligibleDice.length > 1
      ? eligibleDice.filter((d) => String(d).toLowerCase() !== 'd6')
      : eligibleDice;
  const safeAsc = [...safeEligible].sort((a, b) => dieSize(a) - dieSize(b));
  const safeDesc = [...safeAsc].reverse();

  // ¿El jugador amenaza con robarnos un Gig en su próximo turno?
  const playerUnits = (player?.field || []).filter((u) => {
    const id = resolveId(u);
    return id !== 'CP-019' && id !== 'CP-077';
  });
  const botBlockers = (bot?.field || []).filter((u) => hasKeyword(u, 'Blocker'));
  const playerThreatensTheft = playerUnits.length > botBlockers.length;

  // Sinergia de min-Gig / Control de baja Street Cred (BBG Alt Cunningham / Towerfall / Pyramid Song)
  // Estos mazos SIEMPRE ruedan d4 primero y luego dados pequeños seguros (d6/d8) para mantener Cred baja y pares [1,1].
  const botIsAltLowCred =
    (bot?.legends || []).some((l) => resolveId(l) === 'CP-008') ||
    [...(bot?.hand || []), ...(bot?.deck || []), ...(bot?.trash || [])].some((c) =>
      ['CP-130', 'CP-098'].includes(resolveId(c))
    );
  if (botIsAltLowCred) {
    return safeAsc.includes('d4') ? 'd4' : safeAsc[0];
  }

  const botHasTrustNoOne = (bot?.hand || []).some((c) => resolveId(c) === 'CP-132');
  const botHasIndustrial = (bot?.hand || []).some((c) => resolveId(c) === 'CP-048');
  const botWantsMinGig =
    !(bot?.gigs || []).some((g) => Number(g.value) === 1) &&
    (bot?.hand || []).some((c) => ['CP-129', 'CP-018', 'CP-098'].includes(resolveId(c)));
  if ((botWantsMinGig || botHasTrustNoOne) && safeAsc.includes('d4')) {
    return 'd4';
  }
  if (botHasIndustrial && safeDesc.includes('d12') && !playerThreatensTheft) {
    return 'd12';
  }

  // Si el jugador amenaza robo sin bloquear -> rodar dado pequeño seguro
  if (playerThreatensTheft) {
    return safeAsc[0];
  }

  // Si el Bot tiene ventaja de mesa o necesita subir Street Cred -> rodar dado grande (D12/D10)
  const botCred = calculateStreetCred(bot?.gigs || []);
  const playerCred = calculateStreetCred(player?.gigs || []);
  if ((bot?.field || []).length >= playerUnits.length || botCred < playerCred) {
    return botDifficulty >= 2 ? safeDesc[0] : (safeDesc[0] || sortedDesc[0]);
  }

  // Por defecto: dado intermedio-alto para ir construyendo Street Cred sin exponerse demasiado
  return safeDesc[Math.min(1, safeDesc.length - 1)] || safeAsc[0];
}

/**
 * 6. MULLIGAN INTELIGENTE PARA EL BOT
 * Hace mulligan si su mano inicial no tiene ninguna carta vendible (Sell Tag)
 * O no tiene ninguna carta jugable de coste <= 3 para los primeros turnos.
 */
export function shouldBotMulligan(hand = []) {
  if (!Array.isArray(hand) || hand.length === 0) return false;
  const hasVendible = hand.some((c) => isCardVendible(c));
  const hasEarlyPlay = hand.some((c) => {
    const cost = Number(c?.parsedCost ?? c?.cost ?? 99);
    const type = getCardType(c);
    return cost <= 3 && (type === 'UNIT' || type === 'PROGRAM');
  });
  const hasAnyUnitUnder5 = hand.some((c) => {
    const cost = Number(c?.parsedCost ?? c?.cost ?? 99);
    return getCardType(c) === 'UNIT' && cost <= 4;
  });

  if (!hasVendible) return true;
  if (!hasEarlyPlay && !hasAnyUnitUnder5) return true;
  return false;
}

/**
 * 7. BANQUILLO AUTOMÁTICO 1-A-1 DEL BOT EN RANKED BO3 (PARTIDAS 2 Y 3)
 * Adapta 1 a 3 cartas del banquillo de 7 cartas del Bot contra las Leyendas del jugador,
 * manteniendo exactamente la misma cantidad de cartas en Mazo Principal y Banquillo.
 */
export function chooseBotSideboardAdjustments(botDeck, playerLegends = [], allCards = []) {
  if (!botDeck) return { updatedDeck: botDeck, swapsCount: 0, summary: [] };
  const rawMain = Array.isArray(botDeck.deckList)
    ? botDeck.deckList
    : Array.isArray(botDeck.cards)
    ? botDeck.cards
    : [];
  const rawSide = Array.isArray(botDeck.sideboard) ? botDeck.sideboard : [];
  if (rawMain.length === 0 || rawSide.length === 0) {
    return { updatedDeck: botDeck, swapsCount: 0, summary: [] };
  }

  const cardLookup = new Map();
  (allCards || []).forEach((c) => {
    if (c?.id) cardLookup.set(String(c.id).toUpperCase(), c);
    if (c?.slug) cardLookup.set(String(c.slug).toUpperCase(), c);
    if (c?.name) cardLookup.set(String(c.name).toUpperCase(), c);
  });

  const enrich = (entry) => {
    const found =
      cardLookup.get(String(entry?.id || '').toUpperCase()) ||
      cardLookup.get(String(entry?.slug || '').toUpperCase()) ||
      cardLookup.get(String(entry?.name || '').toUpperCase());
    return found ? { ...found, qty: Number(entry?.qty || 1) } : { ...entry, qty: Number(entry?.qty || 1) };
  };

  // Perfil del rival según sus 3 Leyendas
  const playerLegendText = (playerLegends || [])
    .map((l) => `${l?.id || ''} ${l?.name || ''} ${l?.faction || ''} ${l?.rulesText || ''}`.toLowerCase())
    .join(' ');
  const vsCorpo =
    playerLegendText.includes('arasaka') ||
    playerLegendText.includes('saburo') ||
    playerLegendText.includes('goro') ||
    playerLegendText.includes('hanako') ||
    playerLegendText.includes('corporate') ||
    playerLegendText.includes('smasher');
  const vsGearHeavy =
    playerLegendText.includes('river ward') ||
    playerLegendText.includes('viktor') ||
    playerLegendText.includes('panam');
  const vsAggro =
    playerLegendText.includes('johnny') ||
    playerLegendText.includes('judy') ||
    playerLegendText.includes('streetkid') ||
    playerLegendText.includes('jackie');

  const scoreTechRelevance = (card) => {
    const id = resolveId(card);
    const rules = String(card?.rulesText || card?.ability || '').toLowerCase();
    const type = getCardType(card);
    let score = 0;

    if (vsCorpo && (isJohnny(card) || rules.includes('corpo'))) score += 35;
    if (vsGearHeavy && (rules.includes('gear') || id === 'CP-018' || id === 'CP-028')) score += 26;
    if (vsAggro && (hasKeyword(card, 'Blocker') || id === 'CP-112' || id === 'CP-036' || id === 'CP-021')) score += 28;
    if (id === 'CP-112') score += 16; // Safety Override siempre es excelente tech
    if (hasKeyword(card, 'Quick')) score += 10;
    if (type === 'PROGRAM' && (rules.includes('destroy') || rules.includes('bottom'))) score += 14;
    return score;
  };

  // Clonar entradas expandiendo por copia individual para swaps limpios 1 a 1
  const mainPool = rawMain.map((c) => ({ ...c, qty: Math.max(1, Number(c.qty || 1)) }));
  const sidePool = rawSide.map((c) => ({ ...c, qty: Math.max(1, Number(c.qty || 1)) }));

  const scoredSide = sidePool
    .map((c, idx) => ({ idx, entry: c, full: enrich(c), rel: scoreTechRelevance(enrich(c)) }))
    .filter((x) => x.rel >= 18)
    .sort((a, b) => b.rel - a.rel);

  if (scoredSide.length === 0) {
    return { updatedDeck: botDeck, swapsCount: 0, summary: [] };
  }

  let swapsCount = 0;
  const maxSwaps = Math.min(3, scoredSide.length);
  const summary = [];

  for (let s = 0; s < maxSwaps; s += 1) {
    const pickSide = scoredSide[s];
    const sideKey = String(pickSide.entry.id || pickSide.entry.slug || pickSide.entry.name).toUpperCase();
    const sideEntry = sidePool.find((c) => String(c.id || c.slug || c.name).toUpperCase() === sideKey && c.qty > 0);
    if (!sideEntry) continue;

    // Buscar la carta menos relevante del mismo rango/tipo en el Mazo Principal (con qty > 0 y no la misma carta)
    const cutCandidate = mainPool
      .filter((c) => c.qty > 0 && String(c.id || c.slug || c.name).toUpperCase() !== sideKey)
      .map((c) => ({ entry: c, full: enrich(c), rel: scoreTechRelevance(enrich(c)) }))
      .sort((a, b) => a.rel - b.rel)[0];

    if (!cutCandidate || cutCandidate.rel >= pickSide.rel) continue;

    // Intercambio exacto 1 a 1
    sideEntry.qty -= 1;
    const existingMain = mainPool.find((c) => String(c.id || c.slug || c.name).toUpperCase() === sideKey);
    if (existingMain) existingMain.qty += 1;
    else mainPool.push({ ...sideEntry, qty: 1 });

    cutCandidate.entry.qty -= 1;
    const cutKey = String(cutCandidate.entry.id || cutCandidate.entry.slug || cutCandidate.entry.name).toUpperCase();
    const existingSide = sidePool.find((c) => String(c.id || c.slug || c.name).toUpperCase() === cutKey);
    if (existingSide) existingSide.qty += 1;
    else sidePool.push({ ...cutCandidate.entry, qty: 1 });

    swapsCount += 1;
    summary.push(`+${pickSide.full.name} / -${cutCandidate.full.name}`);
  }

  const cleanMain = mainPool.filter((c) => c.qty > 0);
  const cleanSide = sidePool.filter((c) => c.qty > 0);

  return {
    updatedDeck: {
      ...botDeck,
      deckList: cleanMain,
      cards: cleanMain,
      sideboard: cleanSide
    },
    swapsCount,
    summary
  };
}

/**
 * 8. PLAYBOOKS DE ARQUETIPO (META EOR CHICAGO 2026)
 * Detecta automáticamente el plan de juego según las 3 Leyendas del Bot para guiar:
 * - Orden de Call de Leyendas
 * - Protección de cartas clave al vender a Eddies
 * - Conservación de Gears [Quick] para River Ward / min-Gigs para Alt / parejas para Pepe & Padre
 */
export function detectBotArchetypePlaybook(botState) {
  const legendIds = new Set((botState?.legends || []).map((l) => resolveId(l)));

  // 1a. Mono-Blue Judy (Alt + Jackie + Judy) — Jackie 1º > Judy 2ª > Alt 3ª, objetivo 8 €$ (Placide / Alt+Towerfall)
  if (legendIds.has('CP-008') && legendIds.has('CP-057')) {
    return {
      id: 'MONO_BLUE_JUDY',
      callPriorityIds: ['CP-051', 'CP-057', 'CP-008'],
      protectFromSellIds: new Set(['CP-056', 'CP-130', 'CP-098', 'CP-062', 'CP-096', 'CP-129', 'CP-018', 'CP-064']),
      preferHoldQuickGear: false,
      preferMinGigs: true,
      preferGigPairs: false,
      reserveReactiveCallEddie: false,
      targetEddieCap: 8,
      gigAggressionBonus: -4
    };
  }

  // 1b. Control Doble Azul con Alt Cunningham (BBG Ryan Miles / BBR Christian Calcano)
  if (legendIds.has('CP-008')) {
    return {
      id: 'ALT_CONTROL',
      callPriorityIds: ['CP-051', 'CP-045', 'CP-008', 'CP-143', 'CP-026'],
      protectFromSellIds: new Set(['CP-130', 'CP-062', 'CP-074', 'CP-085', 'CP-095', 'CP-129', 'CP-098']),
      preferHoldQuickGear: false,
      preferMinGigs: true,
      preferGigPairs: legendIds.has('CP-045'),
      reserveReactiveCallEddie: false,
      targetEddieCap: 8,
      gigAggressionBonus: -4
    };
  }

  // 2. Triple Fixers (Dexter + Muamar + Wakako — WeirdCo Bryan EOR Chicago)
  // Regla de oro ("Eddie Math"): reservar 1 €$ al final del turno para amenazar Call reactivo en el turno rival!
  if (legendIds.has('CP-026') && legendIds.has('CP-082') && legendIds.has('CP-143')) {
    return {
      id: 'TRIPLE_FIXERS',
      callPriorityIds: ['CP-082', 'CP-143', 'CP-026'],
      protectFromSellIds: new Set(['CP-054', 'CP-096', 'CP-085', 'CP-088', 'CP-116', 'CP-151', 'CP-036', 'CP-084']),
      preferHoldQuickGear: false,
      preferMinGigs: false,
      preferGigPairs: false,
      reserveReactiveCallEddie: true,
      targetEddieCap: 8,
      gigAggressionBonus: 4
    };
  }

  // 3a. YYR Gear Midrange (Viktor + River Ward + Adam Smasher — Takes the Crown)
  if (legendIds.has('CP-141') && legendIds.has('CP-104')) {
    return {
      id: 'YYR_VIKTOR',
      callPriorityIds: ['CP-141', 'CP-104', 'CP-002'],
      protectFromSellIds: new Set(['CP-054', 'CP-004', 'CP-151', 'CP-116', 'CP-068', 'CP-063', 'CP-014']),
      preferHoldQuickGear: true,
      preferMinGigs: false,
      preferGigPairs: false,
      reserveReactiveCallEddie: false,
      targetEddieCap: 9,
      gigAggressionBonus: 12
    };
  }

  // 3b. YYB Turbo Placide / Tempo River Ward (River Ward + Muamar + V Corporate Exile / Smasher)
  if (legendIds.has('CP-104')) {
    return {
      id: 'RIVER_GEAR_TEMPO',
      callPriorityIds: ['CP-104', 'CP-082', 'CP-135', 'CP-002'],
      protectFromSellIds: new Set(['CP-096', 'CP-014', 'CP-085', 'CP-004', 'CP-151', 'CP-116', 'CP-069', 'CP-112', 'CP-064']),
      preferHoldQuickGear: true,
      preferMinGigs: false,
      preferGigPairs: false,
      reserveReactiveCallEddie: false,
      targetEddieCap: legendIds.has('CP-002') ? 9 : 8,
      gigAggressionBonus: 12
    };
  }

  // 4. RRY Smasher, Dum Dum & V (Adam Smasher + V Streetkid + Dum Dum — Yorinobu T4 / Smasher T6)
  if (legendIds.has('CP-002') && legendIds.has('CP-137') && legendIds.has('CP-029')) {
    return {
      id: 'RRY_SMASHER',
      callPriorityIds: ['CP-137', 'CP-029', 'CP-002'],
      protectFromSellIds: new Set(['CP-149', 'CP-009', 'CP-001', 'CP-116', 'CP-151', 'CP-013', 'CP-016', 'CP-088']),
      preferHoldQuickGear: false,
      preferMinGigs: false,
      preferGigPairs: false,
      reserveReactiveCallEddie: false,
      targetEddieCap: 9,
      gigAggressionBonus: 10
    };
  }

  // 5. Midrange Overwatch / Tempo (GGY Ricky Mullins / GGR Cer0 / RRG Hulk)
  if (legendIds.has('CP-050') || legendIds.has('CP-042') || legendIds.has('CP-091')) {
    return {
      id: 'OVERWATCH_MIDRANGE',
      callPriorityIds: ['CP-137', 'CP-050', 'CP-091', 'CP-042', 'CP-082', 'CP-002'],
      protectFromSellIds: new Set(['CP-089', 'CP-114', 'CP-074', 'CP-028', 'CP-095', 'CP-054', 'CP-116', 'CP-069']),
      preferHoldQuickGear: false,
      preferMinGigs: false,
      preferGigPairs: true,
      reserveReactiveCallEddie: false,
      targetEddieCap: legendIds.has('CP-002') ? 9 : 7,
      gigAggressionBonus: 6
    };
  }

  // 6. Control Judy Álvarez
  if (legendIds.has('CP-057')) {
    return {
      id: 'JUDY_PROGRAM',
      callPriorityIds: ['CP-051', 'CP-057', 'CP-045'],
      protectFromSellIds: new Set(['CP-130', 'CP-062', 'CP-074', 'CP-085', 'CP-129']),
      preferHoldQuickGear: false,
      preferMinGigs: true,
      preferGigPairs: legendIds.has('CP-045'),
      reserveReactiveCallEddie: false,
      targetEddieCap: 8,
      gigAggressionBonus: 0
    };
  }

  return {
    id: 'BALANCED_MIDRANGE',
    callPriorityIds: ['CP-137', 'CP-104', 'CP-008', 'CP-045', 'CP-091', 'CP-082', 'CP-050', 'CP-002'],
    protectFromSellIds: new Set(['CP-054', 'CP-089', 'CP-116', 'CP-039', 'CP-114', 'CP-096']),
    preferHoldQuickGear: false,
    preferMinGigs: false,
    preferGigPairs: false,
    reserveReactiveCallEddie: false,
    targetEddieCap: legendIds.has('CP-002') ? 9 : 7,
    gigAggressionBonus: 0
  };
}

/**
 * 9. EVALUADOR UNIFICADO DE ATAQUE (UNIDAD GASTADA vs ASALTO A GIGS vs RETENER)
 * Puntúa cada objetivo legal de la unidad atacante en la misma escala matemática:
 * - Considera supervivencia (rival en 7+ Gigs), carrera a 7 Gigs, umbral 2-Gig (>=10 poder),
 *   motores de valor (Satori/Faceplate/Overwatch/Pepe/Johnny), y el doble turno de Johnny Silverhand.
 */
export function chooseBestAttackObjectiveForUnit(gameState, unit, readyUnits = [], ctx = {}) {
  const bot = gameState?.bot;
  const player = gameState?.player;
  if (!bot || !player || !unit) return { decision: 'HOLD', targetUnit: null, score: -999 };

  const {
    attackDanger = assessDangerAndSurvival(gameState),
    playerReadyBlockers = [],
    playerHasSafetyOverride = false,
    playbook = detectBotArchetypePlaybook(bot),
    getUnitStrategicValueFn = (u) => Number(u?.currentPower || 0)
  } = ctx;

  const effectiveAtkPower = Math.max(0, Number(unit.currentPower || 0) + getAttackPowerBonus(unit, bot).bonus);
  const gigsToSteal = calculateGigsToSteal(effectiveAtkPower);
  const playerGigsNow = (player.gigs || []).length;
  const botGigsNow = (bot.gigs || []).length;
  const willBeOvertimeNextTurn = Boolean(
    gameState.overtime || (gameState.consecutiveEmptyFixerTurns || 0) >= 1
  );
  const playerProjectedStartGigs = playerGigsNow + ((player.fixerDice || []).length > 0 ? 1 : 0);
  const mustStealToSurvive = playerGigsNow >= 7;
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
  const botCanReach7Gigs = botGigsNow + remainingBotStealPotential >= 7;
  const canOvertimeWin =
    Boolean(gameState.overtime) &&
    botGigsNow + gigsToSteal >= 7 &&
    playerGigsNow > 0 &&
    canUnitAttack(unit, bot, gameState, 'GIGS');

  const isBotJohnny = isJohnny(unit);
  const botUnitIsCorpo = isCorpo(unit);
  const unitIsUnblockable = !canUnitBeBlocked(unit, 'bot', gameState);
  const myUnitVal = getUnitStrategicValueFn(unit);
  const hasBackupAttackers = readyUnits.filter((u) => !u.isSpent && u.instanceId !== unit.instanceId).length > 0;
  const cid = resolveId(unit);

  // REGLA ABSOLUTA DE SUPERVIVENCIA (7+ Gigs del rival):
  // Si el jugador YA tiene 7+ Gigs, ganará INMEDIATAMENTE al comenzar su turno si no le robamos Gigs AHORA.
  // Por tanto, cualquier unidad capaz de robar Gigs DEBE atacar a los Gigs (jamás distraerse con unidades).
  const canHitGigs = playerGigsNow > 0 && canUnitAttack(unit, bot, gameState, 'GIGS');
  if (mustStealToSurvive && canHitGigs && gigsToSteal > 0) {
    return { decision: 'GIGS', targetUnit: null, score: 9999 };
  }

  // 1) Puntuar ASALTO A GIGS
  let gigScore = -999;
  if (canHitGigs && (gigsToSteal > 0 || ['CP-034', 'CP-121'].includes(cid) || unit.mustAttackNextTurn)) {
    gigScore = gigsToSteal >= 2 ? 96 : gigsToSteal === 1 ? 46 : 12;
    gigScore += playbook.gigAggressionBonus || 0;

    if (canOvertimeWin) gigScore += 900;
    if (mustStealToSurvive) gigScore += 520;
    else if (opponentThreatensWinNextTurn) gigScore += 165;
    if (botGigsNow + gigsToSteal >= 7) gigScore += 180;
    else if (botCanReach7Gigs) gigScore += 95;
    if (playerGigsNow === 6) gigScore += 55;
    if (botGigsNow === 5) gigScore += 22;

    // Sinergias al robar Gigs
    if (cid === 'CP-001' && (player.gigs || []).some((g) => String(g.die || '').toLowerCase() === 'd6')) {
      gigScore += 34; // 6th Street Recruits +6 al robar D6
    }
    if (cid === 'CP-136' || (unit.gear || []).some((g) => resolveId(g) === 'CP-039')) {
      gigScore += 24; // V Roamer / Gorilla Arms
    }
    if (cid === 'CP-023') gigScore += 18; // Delamain Cab endereza 1 Eddie
    if ((player.gigs || []).some((g) => (g.value || 0) >= 8)) gigScore += 12;

    // Evaluar riesgo de Blockers rivales
    const blockedByStronger =
      !unitIsUnblockable &&
      playerReadyBlockers.some((b) => {
        if (isBotJohnny && isCorpo(b)) return false;
        const bPow = getEffectiveFightPower(b, player, unit, false).power;
        const myPow = getEffectiveFightPower(unit, bot, b, true).power;
        return bPow > myPow;
      });
    const blockedByTie =
      !unitIsUnblockable &&
      !blockedByStronger &&
      playerReadyBlockers.some((b) => {
        if (isBotJohnny && isCorpo(b)) return false;
        const bPow = getEffectiveFightPower(b, player, unit, false).power;
        const myPow = getEffectiveFightPower(unit, bot, b, true).power;
        return bPow === myPow;
      });
    const blockedBySafetyTrap =
      playerHasSafetyOverride &&
      !unitIsUnblockable &&
      playerReadyBlockers.some((b) => myUnitVal > getUnitStrategicValueFn(b) + 2.5);

    if (unitIsUnblockable || playerReadyBlockers.length === 0) {
      gigScore += 22;
    } else if (blockedByStronger) {
      if (!mustStealToSurvive && !opponentThreatensWinNextTurn && !hasBackupAttackers && !unit.mustAttackNextTurn) {
        gigScore = -200; // No suicidarse contra un Blocker mayor sin respaldo ni emergencia
      } else {
        gigScore -= hasBackupAttackers ? 16 : 38;
      }
    } else if (blockedBySafetyTrap) {
      if (!mustStealToSurvive && !opponentThreatensWinNextTurn && !unit.mustAttackNextTurn) {
        gigScore -= 55;
      }
    } else if (blockedByTie) {
      gigScore -= 10;
    }
  }

  // 2) Puntuar ATAQUE A CADA UNIDAD RIVAL GASTADA (Spent)
  let bestUnitTarget = null;
  let bestUnitScore = -999;

  if (canUnitAttack(unit, bot, gameState, 'UNIT')) {
    for (const pu of player.field || []) {
      if (!pu.isSpent && !unit.canAttackReadyUnits) continue;
      if (pu.cannotBeDefeatedThisTurn) continue;
      if (isJohnny(pu) && botUnitIsCorpo) continue;

      const myFightPow = getEffectiveFightPower(unit, bot, pu, true).power;
      const enemyFightPow = getEffectiveFightPower(pu, player, unit, false).power;
      const cleanWin = (isBotJohnny && isCorpo(pu)) || myFightPow > enemyFightPow;
      const isTie = !cleanWin && myFightPow === enemyFightPow;

      if (!cleanWin && !(isTie && (enemyFightPow >= 5 || getUnitStrategicValueFn(pu) >= 9 || unit.mustAttackNextTurn))) {
        continue;
      }

      const enemyVal = getUnitStrategicValueFn(pu);
      let uScore = cleanWin ? enemyVal * 5.8 : enemyVal * 3.6 - myUnitVal * 2.4;

      // Motores de valor / Gears clave equipados en el rival (Satori, Zetatech Faceplate, Overwatch, Sandevistan)
      const enemyGears = (pu.gear || []).map((g) => resolveId(g));
      if (enemyGears.some((gid) => ['CP-116', 'CP-151', 'CP-089', 'CP-114'].includes(gid))) {
        uScore += 30;
      }
      if (hasKeyword(pu, 'Blocker')) uScore += 22;
      if (enemyFightPow >= 10) uScore += 28; // Eliminar un ladrón de 2 Gigs
      if (isJohnny(pu) && (bot.field || []).some(isCorpo)) uScore += 26;
      if (['CP-095', 'CP-077', 'CP-096'].includes(resolveId(pu))) uScore += 18; // Pepe / Misty / Placide

      // JUGADA PRO — Johnny Silverhand (Never Stop Fighting):
      // Si Johnny gana el combate y aún no se ha enderezado este turno, SE ENDEREZA gratis y puede robar Gigs después!
      const johnnyFreeReadyKill = cleanWin && isBotJohnny && !unit.hasReadiedThisTurn && !playerHasSafetyOverride;
      if (johnnyFreeReadyKill) {
        uScore += 55;
      }

      // Consciencia de Safety Override rival
      if (playerHasSafetyOverride && cleanWin && myUnitVal > enemyVal + 2) {
        uScore -= 65;
      }

      // Si el oponente YA va a ganar en su turno o debemos robar Gigs, penalizar distraerse con unidades
      // (salvo Johnny con enderezado gratis que luego sigue atacando Gigs!)
      if (mustStealToSurvive && !johnnyFreeReadyKill) {
        uScore -= 500;
      } else if (opponentThreatensWinNextTurn && !johnnyFreeReadyKill) {
        uScore -= 140;
      } else if (canOvertimeWin) {
        uScore -= 900;
      }

      if (uScore > bestUnitScore) {
        bestUnitScore = uScore;
        bestUnitTarget = pu;
      }
    }
  }

  // 3) Elegir la opción ganadora
  if (bestUnitTarget && bestUnitScore > gigScore && bestUnitScore > 12) {
    return { decision: 'UNIT', targetUnit: bestUnitTarget, score: bestUnitScore };
  }
  if (canHitGigs && gigScore > 0) {
    return { decision: 'GIGS', targetUnit: null, score: gigScore };
  }
  if (bestUnitTarget && bestUnitScore > 0) {
    return { decision: 'UNIT', targetUnit: bestUnitTarget, score: bestUnitScore };
  }

  return { decision: 'HOLD', targetUnit: null, score: 0 };
}

/**
 * 10. ESTIMADOR RÁPIDO DE COMBATE ESPERADO PARA SIMULACIÓN (IA v7)
 * Estima el valor real que los atacantes listos del Bot pueden generar ESTE MISMO TURNO
 * (Gigs robados limpios, Blockers derribados, unidades gastadas eliminadas y motores de valor)
 * para que el Beam Search entienda el impacto real de girar un Blocker, equipar un Gear a 10 fuerza
 * o desplegar un Go Solo / Adrenaline.
 */
export function simulateExpectedCombatDelta(simState) {
  if (!simState?.bot || !simState?.player || simState.isGameOver) return 0;
  const bot = simState.bot;
  const player = simState.player;
  const readyAttackers = (bot.field || []).filter((u) => canUnitAttack(u, bot, simState));
  if (readyAttackers.length === 0) return 0;

  const readyBlockers = (player.field || [])
    .filter((u) => !u.isSpent && hasKeyword(u, 'Blocker'))
    .map((b) => ({ unit: b, pow: Number(b.currentPower || 0), used: false }))
    .sort((a, b) => b.pow - a.pow);

  const spentEnemies = (player.field || [])
    .filter((u) => u.isSpent && !u.cannotBeDefeatedThisTurn)
    .map((e) => ({ unit: e, pow: Number(e.currentPower || 0), used: false }))
    .sort((a, b) => b.pow - a.pow);

  let playerGigsLeft = (player.gigs || []).length;
  let botGigsNow = (bot.gigs || []).length;
  const mustStealToSurvive = playerGigsLeft >= 7;
  let expectedGain = 0;

  // Ordenar atacantes: primero imbloqueables o más fuertes para medir presión real
  const sortedAtt = [...readyAttackers].sort((a, b) => {
    const aUnb = !canUnitBeBlocked(a, 'bot', simState) ? 1 : 0;
    const bUnb = !canUnitBeBlocked(b, 'bot', simState) ? 1 : 0;
    if (aUnb !== bUnb) return bUnb - aUnb;
    return (b.currentPower || 0) - (a.currentPower || 0);
  });

  for (const att of sortedAtt) {
    const atkPow = Math.max(0, Number(att.currentPower || 0) + getAttackPowerBonus(att, bot).bonus);
    const stealCount = calculateGigsToSteal(atkPow);
    const unblockable = !canUnitBeBlocked(att, 'bot', simState);
    const hasEngineGear = (att.gear || []).some((g) => ['CP-116', 'CP-151'].includes(resolveId(g)));

    if (playerGigsLeft > 0 && stealCount > 0 && canUnitAttack(att, bot, simState, 'GIGS')) {
      const blocker = !unblockable ? readyBlockers.find((b) => !b.used) : null;
      if (!blocker) {
        const actualSteal = Math.min(stealCount, playerGigsLeft);
        playerGigsLeft -= actualSteal;
        botGigsNow += actualSteal;
        expectedGain += actualSteal * (mustStealToSurvive ? 160 : 58);
        if (simState.overtime && botGigsNow >= 7) expectedGain += 1200;
        else if (botGigsNow >= 7) expectedGain += 180;
        if (hasEngineGear) expectedGain += 14;
        continue;
      } else {
        const myFight = getEffectiveFightPower(att, bot, blocker.unit, true).power;
        const bFight = getEffectiveFightPower(blocker.unit, player, att, false).power;
        const cleanKillBlocker = (isJohnny(att) && isCorpo(blocker.unit)) || myFight > bFight;
        if (cleanKillBlocker) {
          blocker.used = true;
          expectedGain += 36 + bFight * 3.5;
          if (hasEngineGear) expectedGain += 12;
          continue;
        }
      }
    }

    // Evaluar matar unidad rival gastada limpiamente
    if (canUnitAttack(att, bot, simState, 'UNIT')) {
      const killable = spentEnemies.find((e) => {
        if (e.used) return false;
        const myF = getEffectiveFightPower(att, bot, e.unit, true).power;
        const eF = getEffectiveFightPower(e.unit, player, att, false).power;
        return (isJohnny(att) && isCorpo(e.unit)) || myF > eF;
      });
      if (killable) {
        killable.used = true;
        expectedGain += 24 + killable.pow * 4.5 + (killable.unit.gear || []).length * 10;
        if (isJohnny(att) && playerGigsLeft > 0) {
          // Johnny se endereza gratis y además puede presionar Gigs!
          expectedGain += 45;
        }
      }
    }
  }

  return expectedGain;
}

/**
 * 11. PLANIFICADOR MULTI-PASO POR SIMULACIÓN (BEAM SEARCH DE TURNO — IA v7)
 * Simula secuencias reales de 1 a 3 acciones sobre clones del motor (Cartas, Gears, Go Solo)
 * y evalúa cada rama por su estado resultante real (`evaluateBoardState + simulateExpectedCombatDelta`),
 * garantizando coherencia táctica (robo primero, despejar Blockers antes de atacar, no desperdiciar removal).
 */
export function planBotTurnBeamSearch(gameState, initialActions, options = {}) {
  const {
    maxCapacity = 0,
    rawMaxCapacity = 0,
    botDifficulty = 2,
    applyActionOnSim = null,
    buildActionsForSim = null
  } = options;

  if (!Array.isArray(initialActions) || initialActions.length === 0) return null;
  const fallbackBest = chooseBestActionFromCurvePlan(initialActions, maxCapacity, rawMaxCapacity, botDifficulty);
  if (typeof applyActionOnSim !== 'function') return fallbackBest;

  const isDrawCard = (act) => {
    if (!act?.card) return false;
    const id = resolveId(act.card);
    return ['CP-085', 'CP-037', 'CP-129', 'CP-014', 'CP-006', 'CP-127'].includes(id);
  };

  const baseEval = evaluateBoardState(gameState) + simulateExpectedCombatDelta(gameState);
  const beamWidth = botDifficulty >= 3 ? 4 : botDifficulty >= 2 ? 3 : 2;
  const maxDepth = botDifficulty >= 3 ? 3 : 2;

  const topFirstCandidates = [];
  const seenFirst = new Set();
  for (const cand of [fallbackBest, ...[...initialActions].sort((a, b) => b.score - a.score)]) {
    if (!cand) continue;
    const key = `${cand.kind}:${cand.card?.instanceId}:${cand.targetId || ''}`;
    if (seenFirst.has(key)) continue;
    seenFirst.add(key);
    topFirstCandidates.push(cand);
    if (topFirstCandidates.length >= 6) break;
  }

  let beam = [];
  for (const act of topFirstCandidates) {
    try {
      const sim = JSON.parse(JSON.stringify(gameState));
      const res = applyActionOnSim(sim, act);
      if (!res?.success) continue;
      // Si la acción dispara un modal interactivo para el jugador (ej: Fool on the Hill / Live With Aftermath),
      // valorarla por su ganancia heurística controlada + impacto real ya aplicado
      const simScore =
        evaluateBoardState(sim) +
        simulateExpectedCombatDelta(sim) +
        (isDrawCard(act) ? 18 : 0) +
        (act === fallbackBest ? 6 : 0) +
        act.score * 0.22;
      beam.push({
        sim,
        firstAction: act,
        totalScore: simScore,
        depth: 1,
        actionsTaken: [act]
      });
    } catch {
      // Ignorar ramas inválidas
    }
  }

  if (beam.length === 0) return fallbackBest;

  // Evaluar también la opción de "NO jugar nada más todavía" (por si todos los removal son desperdicio real!)
  // Solo se rechaza jugar una carta si TODAS las opciones empeoran gravemente el tablero (ej: Live With the Aftermath suicida)
  let bestLeaf = [...beam].sort((a, b) => b.totalScore - a.totalScore)[0];

  // Expandir Beam Search a profundidad 2..maxDepth para descubrir sinergias de 2-3 jugadas (ej: tap Blocker + Gear a 10 poder)
  if (typeof buildActionsForSim === 'function' && maxDepth >= 2) {
    let currentLayer = [...beam].sort((a, b) => b.totalScore - a.totalScore).slice(0, beamWidth);
    for (let d = 2; d <= maxDepth; d += 1) {
      const nextLayer = [];
      for (const node of currentLayer) {
        if (node.sim.isGameOver || node.sim.pendingModalChoice || node.sim.pendingCardChoice || node.sim.pendingTargetSelection) {
          continue;
        }
        const followUps = buildActionsForSim(node.sim) || [];
        const topNext = [...followUps].sort((a, b) => b.score - a.score).slice(0, 3);
        for (const nextAct of topNext) {
          try {
            const nextSim = JSON.parse(JSON.stringify(node.sim));
            const res2 = applyActionOnSim(nextSim, nextAct);
            if (!res2?.success) continue;
            const leafScore =
              evaluateBoardState(nextSim) +
              simulateExpectedCombatDelta(nextSim) +
              (isDrawCard(node.firstAction) ? 20 : 0) +
              (node.firstAction === fallbackBest ? 6 : 0) +
              (node.actionsTaken.reduce((s, a) => s + a.score, 0) + nextAct.score) * 0.14 +
              d * 6;
            const child = {
              sim: nextSim,
              firstAction: node.firstAction,
              totalScore: leafScore,
              depth: d,
              actionsTaken: [...node.actionsTaken, nextAct]
            };
            nextLayer.push(child);
            if (leafScore > bestLeaf.totalScore) {
              bestLeaf = child;
            }
          } catch {}
        }
      }
      if (nextLayer.length === 0) break;
      currentLayer = nextLayer.sort((a, b) => b.totalScore - a.totalScore).slice(0, beamWidth);
    }
  }

  // Si la mejor acción empeora severamente el tablero respecto a no hacer nada (y no es robo ni pieza de letal/supervivencia), omitirla
  const chosenAct = bestLeaf?.firstAction || fallbackBest;
  if (
    bestLeaf &&
    bestLeaf.totalScore < baseEval - 28 &&
    !isDrawCard(chosenAct) &&
    !chosenAct.allowBreakQuickReserve &&
    getCardType(chosenAct.card) === 'PROGRAM'
  ) {
    return null;
  }

  return chosenAct;
}

/**
 * 12. DETECTOR DE SECUENCIA INTELIGENTE: ¿CONVIENE ATACAR ANTES DE DESPLEGAR UNIDADES LENTAS? (IA v7)
 * Igual que un jugador humano / Pixelborn:
 * Si el Bot tiene atacantes listos con motores de robo o enderezado de Eddies/Leyendas
 * (Satori, Zetatech Faceplate, Pepe Najarro, Delamain Cab, Evelyn Parker + CORPO/GANGER)
 * y NO necesita jugar primero un buff/removal/Go Solo para esos atacantes,
 * ataca PRIMERO para obtener la carta/Eddies extra y luego despliega en Post-Combate!
 */
export function shouldBotAttackBeforeDeploying(gameState) {
  if (!gameState?.bot || !gameState?.player || gameState.isGameOver) return false;
  if (gameState.turnNumber <= 2) return false; // En Turno 1 no suele haber atacantes listos
  const bot = gameState.bot;
  const player = gameState.player;

  const readyAttackers = (bot.field || []).filter((u) => canUnitAttack(u, bot, gameState));
  if (readyAttackers.length === 0) return false;

  // Si hay un atacante con motor de valor al atacar/robar (Satori, Faceplate, Pepe Najarro, Delamain, Evelyn+Corpo/Ganger)
  const hasEvelynUp = (bot.legends || []).some(
    (l) => l.isFaceUp && !l.isRemovedFromGame && resolveId(l) === 'CP-033'
  );
  const hasValueAttacker = readyAttackers.some((u) => {
    const cid = resolveId(u);
    const gears = (u.gear || []).map((g) => resolveId(g));
    if (gears.includes('CP-116') || gears.includes('CP-151')) return true; // Satori / Zetatech Faceplate
    if (cid === 'CP-095' || cid === 'CP-023') return true; // Pepe Najarro / Delamain Cab
    if (hasEvelynUp && /\b(CORPO|GANGER)\b/i.test(`${u.traits || ''} ${u.cardType || ''} ${u.faction || ''}`)) return true;
    return false;
  });

  if (!hasValueAttacker) return false;

  // Verificar que el jugador NO tenga un Blocker listo que mate gratis a nuestro atacante de valor
  // ni que tengamos en mano un removal barato para quitar ese Blocker antes de atacar
  const playerReadyBlockers = (player.field || []).filter((u) => !u.isSpent && hasKeyword(u, 'Blocker'));
  if (playerReadyBlockers.length > 0) {
    const botCap = getOpenEddies(bot);
    const hasAntiBlockerInHand = (bot.hand || []).some((c) => {
      if (getCardType(c) !== 'PROGRAM') return false;
      const cid = resolveId(c);
      return (
        ['CP-020', 'CP-074', 'CP-028', 'CP-062', 'CP-130', 'CP-013', 'CP-016'].includes(cid) &&
        getEffectiveCardCost(c, bot, gameState) <= botCap
      );
    });
    if (hasAntiBlockerInHand) return false; // Mejor quitar/girar el Blocker primero!
  }

  // Verificar que el atacante de valor tenga realmente un ataque rentable ahora mismo (Gigs o unidad gastada ganable)
  const playbook = detectBotArchetypePlaybook(bot);
  const danger = assessDangerAndSurvival(gameState);
  for (const u of readyAttackers) {
    const plan = chooseBestAttackObjectiveForUnit(gameState, u, readyAttackers, {
      attackDanger: danger,
      playerReadyBlockers,
      playerHasSafetyOverride: Boolean(player.safetyOverrideActive),
      playbook
    });
    if (plan.decision === 'GIGS' || plan.decision === 'UNIT') {
      return true;
    }
  }
  return false;
}

/**
 * 13. COORDINADOR DE ORDEN DE ATAQUE EN EQUIPO (IA v7)
 * Ordena todos los atacantes listos del Bot de forma coherente:
 * 1) Unidades provocadas (obligatorio)
 * 2) Johnny Silverhand cuando puede matar a una unidad gastada y enderezarse GRATIS
 * 3) Baiteo con atacante barato ante Safety Override rival activo
 * 4) Contra 1 Blocker rival: si un atacante vence limpiamente al Blocker, entra primero para forzar pérdida o paso libre
 * 5) Motores de robo/Eddies (Satori, Zetatech Faceplate, Pepe Najarro) antes que atacantes planos
 * 6) Mayor poder / 2-Gig attackers
 */
export function planCoordinatedBotAttackOrder(gameState, readyUnits = [], ctx = {}) {
  const bot = gameState?.bot;
  const player = gameState?.player;
  if (!Array.isArray(readyUnits) || readyUnits.length <= 1 || !bot || !player) return readyUnits;

  const {
    playerReadyBlockers = [],
    playerHasSafetyOverride = false,
    playerHasHiddenTrickThreat = false,
    attackDifficulty = 2,
    getUnitStrategicValueFn = (u) => Number(u?.currentPower || 0)
  } = ctx;

  const spentEnemies = (player.field || []).filter((u) => u.isSpent && !u.cannotBeDefeatedThisTurn);
  const hasValueEngine = (u) =>
    ['CP-095', 'CP-023'].includes(resolveId(u)) ||
    (u.gear || []).some((g) => ['CP-116', 'CP-151'].includes(resolveId(g)));

  const canCleanBeatAllBlockers = (u) => {
    if (playerReadyBlockers.length === 0) return false;
    if (!canUnitBeBlocked(u, 'bot', gameState)) return true;
    return playerReadyBlockers.every((b) => {
      if (isJohnny(u) && isCorpo(b)) return true;
      const myF = getEffectiveFightPower(u, bot, b, true).power;
      const bF = getEffectiveFightPower(b, player, u, false).power;
      return myF > bF;
    });
  };

  const isJohnnyFreeKill = (u) => {
    if (!isJohnny(u) || u.hasReadiedThisTurn || playerHasSafetyOverride) return false;
    return spentEnemies.some((e) => {
      if (isCorpo(e)) return true;
      return getEffectiveFightPower(u, bot, e, true).power > getEffectiveFightPower(e, player, u, false).power;
    });
  };

  return [...readyUnits].sort((a, b) => {
    // 1. Ataque obligatorio primero
    if (Boolean(a.mustAttackNextTurn) !== Boolean(b.mustAttackNextTurn)) {
      return a.mustAttackNextTurn ? -1 : 1;
    }
    // 2. Johnny Silverhand con kill + enderezado gratis
    const aJ = isJohnnyFreeKill(a) ? 1 : 0;
    const bJ = isJohnnyFreeKill(b) ? 1 : 0;
    if (aJ !== bJ) return bJ - aJ;

    // 3. Si el rival tiene Safety Override activo o Blocker + truco oculto: mandar primero el sacrificable más barato
    if ((playerHasSafetyOverride || (attackDifficulty >= 2 && playerReadyBlockers.length > 0 && playerHasHiddenTrickThreat)) && readyUnits.length >= 2) {
      return getUnitStrategicValueFn(a) - getUnitStrategicValueFn(b);
    }

    // 4. Contra Blockers rivales sin Safety Override: liderar con quien vence limpiamente al Blocker (fuerza el dilema real)
    if (playerReadyBlockers.length > 0) {
      const aBeats = canCleanBeatAllBlockers(a) ? 1 : 0;
      const bBeats = canCleanBeatAllBlockers(b) ? 1 : 0;
      if (aBeats !== bBeats) return bBeats - aBeats;
    }

    // 5. Motores de robo / enderezado (Satori / Zetatech Faceplate / Pepe / Delamain)
    const aVal = hasValueEngine(a) ? 1 : 0;
    const bVal = hasValueEngine(b) ? 1 : 0;
    if (aVal !== bVal) return bVal - aVal;

    // 6. Mayor poder efectivo primero
    return (b.currentPower || 0) - (a.currentPower || 0);
  });
}
