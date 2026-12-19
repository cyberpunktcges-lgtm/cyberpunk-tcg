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
 * 1. EVALUADOR HOLÍSTICO DEL ESTADO DE LA MESA (perspectiva del Bot: + favorece Bot, - favorece Jugador)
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

  // Valor no lineal de Gigs (acercarse a 7 pesa exponencialmente más)
  const gigWeight = (n) => {
    if (n >= 7) return 420;
    if (n === 6) return 260;
    if (n === 5) return 175;
    if (n === 4) return 118;
    return n * 28;
  };
  score += gigWeight(botGigs) - gigWeight(playerGigs);

  // Street Cred (útil para triggers y desempates de cartas)
  const botCred = calculateStreetCred(bot.gigs || []);
  const playerCred = calculateStreetCred(player.gigs || []);
  score += (botCred - playerCred) * 1.4;

  // Presencia de mesa (Unidades, Poder, Gears, Blockers, Ready vs Spent)
  const evalField = (side, oppSide) => {
    let val = 0;
    const oppHasCorpo = (oppSide.field || []).some(isCorpo);
    for (const u of side.field || []) {
      const pow = Number(u.currentPower || 0);
      const gearCount = (u.gear || []).length;
      val += 18 + pow * 4.8 + gearCount * 8;
      if (pow >= 10) val += 16; // Umbral oficial de robo de 2 Gigs
      if (hasKeyword(u, 'Blocker')) val += u.isSpent ? 4 : 15;
      if (!u.isSpent && !u.isLagging) val += 7;
      if (isJohnny(u) && oppHasCorpo) val += 18;
      if ((u.gear || []).some((g) => ['CP-116', 'CP-151'].includes(resolveId(g)))) {
        val += 10; // Satori / Zetatech Faceplate generan cartas cada turno
      }
    }
    return val;
  };
  score += evalField(bot, player) - evalField(player, bot);

  // Mano y economía de Eddies
  score += ((bot.hand || []).length - (player.hand || []).length) * 11;
  score += ((bot.eddies || []).length - (player.eddies || []).length) * 9;

  // Leyendas boca arriba (habilidades + potencial Go Solo)
  const botUpLegends = (bot.legends || []).filter((l) => l.isFaceUp && !l.isRemovedFromGame && !l.isOnField).length;
  const playerUpLegends = (player.legends || []).filter((l) => l.isFaceUp && !l.isRemovedFromGame && !l.isOnField).length;
  score += (botUpLegends - playerUpLegends) * 8;

  // Bonus por tener Quick defensivo + Eddies abiertos cuando el jugador tiene mesa
  const botOpen = getOpenEddies(bot);
  const botHasQuick = (bot.hand || []).some(
    (c) => hasKeyword(c, 'Quick') && getEffectiveCardCost(c, bot, gameState) <= botOpen
  );
  if (botHasQuick && (player.field || []).length > 0) {
    score += 14;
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
  if (actions.length === 1 || botDifficulty < 2) {
    return [...actions].sort((a, b) => b.score - a.score)[0];
  }

  // Tomar los top 9 candidatos para búsqueda combinatoria rápida (<1ms)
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
  if (botDifficulty === 1 && Math.random() < 0.35) {
    return sortedAsc[0];
  }

  // ¿El jugador amenaza con robarnos un Gig en su próximo turno?
  const playerUnits = (player?.field || []).filter((u) => {
    const id = resolveId(u);
    return id !== 'CP-019' && id !== 'CP-077';
  });
  const botBlockers = (bot?.field || []).filter((u) => hasKeyword(u, 'Blocker'));
  const playerThreatensTheft = playerUnits.length > botBlockers.length;

  // Si el Bot controla a 6th Street Recruits (sinergia con D6) o está en peligro de robo -> rodar dado pequeño (D4/D6)
  if (playerThreatensTheft) {
    return sortedAsc[0];
  }

  // Si el Bot tiene ventaja de mesa o necesita subir Street Cred -> rodar dado grande (D12/D10)
  const botCred = calculateStreetCred(bot?.gigs || []);
  const playerCred = calculateStreetCred(player?.gigs || []);
  if ((bot?.field || []).length >= playerUnits.length || botCred < playerCred) {
    return sortedDesc[0];
  }

  // Por defecto: dado intermedio-alto para ir construyendo Street Cred sin exponerse demasiado
  return sortedDesc[Math.min(1, sortedDesc.length - 1)] || sortedAsc[0];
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

  // 1. Control Doble Azul con Alt Cunningham (BBG Ryan Miles / BBR Christian Calcano)
  if (legendIds.has('CP-008')) {
    return {
      id: 'ALT_CONTROL',
      callPriorityIds: ['CP-051', 'CP-045', 'CP-008', 'CP-143', 'CP-026'],
      protectFromSellIds: new Set(['CP-130', 'CP-062', 'CP-074', 'CP-085', 'CP-095', 'CP-129', 'CP-098']),
      preferHoldQuickGear: false,
      preferMinGigs: true,
      preferGigPairs: legendIds.has('CP-045'),
      gigAggressionBonus: -4
    };
  }

  // 2. Tempo / Ramp con River Ward (YYB Turbo Placide / YYR Smasher)
  if (legendIds.has('CP-104')) {
    return {
      id: 'RIVER_GEAR_TEMPO',
      callPriorityIds: ['CP-104', 'CP-082', 'CP-135', 'CP-003'],
      protectFromSellIds: new Set(['CP-096', 'CP-004', 'CP-151', 'CP-116', 'CP-069', 'CP-112', 'CP-014']),
      preferHoldQuickGear: true,
      preferMinGigs: false,
      preferGigPairs: false,
      gigAggressionBonus: 12
    };
  }

  // 3. Midrange Overwatch / Tempo (GGY Ricky Mullins / GGR Cer0 / RRG Hulk)
  if (legendIds.has('CP-050') || legendIds.has('CP-042') || legendIds.has('CP-091')) {
    return {
      id: 'OVERWATCH_MIDRANGE',
      callPriorityIds: ['CP-137', 'CP-050', 'CP-091', 'CP-042', 'CP-082', 'CP-003'],
      protectFromSellIds: new Set(['CP-089', 'CP-114', 'CP-074', 'CP-028', 'CP-095', 'CP-054', 'CP-116', 'CP-069']),
      preferHoldQuickGear: false,
      preferMinGigs: false,
      preferGigPairs: true,
      gigAggressionBonus: 6
    };
  }

  // 4. Control Judy Álvarez
  if (legendIds.has('CP-057')) {
    return {
      id: 'JUDY_PROGRAM',
      callPriorityIds: ['CP-051', 'CP-057', 'CP-045'],
      protectFromSellIds: new Set(['CP-130', 'CP-062', 'CP-074', 'CP-085', 'CP-129']),
      preferHoldQuickGear: false,
      preferMinGigs: true,
      preferGigPairs: legendIds.has('CP-045'),
      gigAggressionBonus: 0
    };
  }

  return {
    id: 'BALANCED_MIDRANGE',
    callPriorityIds: ['CP-137', 'CP-104', 'CP-008', 'CP-045', 'CP-091', 'CP-082', 'CP-050', 'CP-003'],
    protectFromSellIds: new Set(['CP-054', 'CP-089', 'CP-116', 'CP-039', 'CP-114', 'CP-096']),
    preferHoldQuickGear: false,
    preferMinGigs: false,
    preferGigPairs: false,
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
