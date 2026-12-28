/**
 * MOTOR DE EFECTOS Y REGLAS DE CARTAS DE CYBERPUNK TCG (SET 01: WELCOME TO NIGHT CITY)
 * Contiene el catálogo oficial completo de las 151 cartas y los manejadores
 * de lógica para Programas, Unidades (On-Play, On-Attack, Combate, Derrota),
 * Leyendas (Call, ↷ Spend) y Gears.
 */

import allCardRules from '../data/allCardRules.json' with { type: 'json' };
import { executeCardActivatedAbility, getCardActivatedAbilities } from './activatedAbilities.js';

export const CARD_RULES_TEXT = allCardRules;

function getNumericUnitPower(unit) {
  if (!unit) return 0;
  if (typeof unit.currentPower === 'number' && !Number.isNaN(unit.currentPower)) return unit.currentPower;
  const raw = unit.currentPower ?? unit.powerVal ?? unit.power ?? 0;
  if (typeof raw === 'number') return Number.isNaN(raw) ? 0 : raw;
  const m = String(raw).match(/\d+/);
  return m ? parseInt(m[0], 10) : 0;
}

function isBotAltOrTowerfallDeck(side) {
  if (!side) return false;
  if ((side.legends || []).some((l) => resolveCardId(l) === 'CP-008')) return true;
  const known = [...(side.hand || []), ...(side.deck || []), ...(side.trash || [])];
  return known.some((c) => ['CP-130', 'CP-098'].includes(resolveCardId(c)));
}

/**
 * Evalúa el mejor intercambio de Gigs (Hanako Arasaka CP-045 / MaxTac AV CP-070) para el Bot.
 * - En mazos Alt / Towerfall (BBG Control): prioriza crear pares para Hanako, proteger d4=1,
 *   traer min-Gigs (valor 1) y BAJAR la Street Cred propia para activar el doble efecto de Towerfall.
 * - En mazos estándar: prioriza crear pares propios y maximizar ganancia de Street Cred.
 */
export function evaluateBestBotGigSwap(mySide, oppSide) {
  const myGigs = mySide?.gigs || [];
  const oppGigs = oppSide?.gigs || [];
  if (myGigs.length === 0 || oppGigs.length === 0) return null;

  const myLegends = mySide?.legends || [];
  const hasHanako = myLegends.some((l) => resolveCardId(l) === 'CP-045' && !l.isRemovedFromGame);
  const isLowCredMinGigDeck = isBotAltOrTowerfallDeck(mySide);
  const oppHasHanako = (oppSide?.legends || []).some((l) => resolveCardId(l) === 'CP-045' && !l.isRemovedFromGame);
  const oppHasMeredith = (oppSide?.field || []).some((u) => resolveCardId(u) === 'CP-075');

  const countPairs = (gigs) => {
    const counts = new Map();
    for (const g of gigs) {
      const v = Number(g.value || 0);
      counts.set(v, (counts.get(v) || 0) + 1);
    }
    let pairs = 0;
    for (const c of counts.values()) {
      if (c >= 2) pairs += 1;
    }
    return pairs;
  };

  const baseMyPairs = countPairs(myGigs);
  const baseOppPairs = countPairs(oppGigs);
  const baseMyCred = myGigs.reduce((s, g) => s + Number(g.value || 0), 0);
  const baseOppCred = oppGigs.reduce((s, g) => s + Number(g.value || 0), 0);

  let best = null;

  for (let i = 0; i < myGigs.length; i += 1) {
    const myG = myGigs[i];
    const myVal = Number(myG.value || 0);
    const myDie = String(myG.die || myG.dieType || '').toLowerCase();

    for (let j = 0; j < oppGigs.length; j += 1) {
      const oppG = oppGigs[j];
      const oppVal = Number(oppG.value || 0);
      const oppDie = String(oppG.die || oppG.dieType || '').toLowerCase();

      const nextMy = myGigs.map((g, idx) => (idx === i ? oppG : g));
      const nextOpp = oppGigs.map((g, idx) => (idx === j ? myG : g));

      const nextMyPairs = countPairs(nextMy);
      const nextOppPairs = countPairs(nextOpp);
      const pairDelta = nextMyPairs - baseMyPairs;
      const oppPairDelta = nextOppPairs - baseOppPairs;
      const nextMyCred = baseMyCred - myVal + oppVal;
      const nextOppCred = baseOppCred - oppVal + myVal;

      let score = 0;

      // 1. Pares de valor propios (motor de robo de Hanako)
      if (baseMyPairs === 0 && nextMyPairs > 0) {
        score += hasHanako ? 48 : 26;
      } else if (baseMyPairs > 0 && nextMyPairs === 0) {
        score -= hasHanako ? 52 : 24;
      } else if (pairDelta !== 0) {
        score += pairDelta * (hasHanako ? 22 : 12);
      }

      // Romper/regalar par al rival
      if (oppPairDelta < 0) score += oppHasHanako ? 22 : 8;
      if (oppPairDelta > 0) score -= oppHasHanako ? 24 : 6;

      if (isLowCredMinGigDeck) {
        // 2. Blindar d4=1 (Pyramid Song + Alt + Hanako)
        if (myDie === 'd4' && myVal === 1) score -= 75;
        if (oppDie === 'd4' && oppVal === 1) score += 45;
        // 3. Traer min-Gigs (valor 1) y no regalarlos
        if (oppVal === 1 && myVal > 1) score += 34;
        if (myVal === 1 && oppVal > 1) score -= 42;
        // 4. Preferir Street Cred BAJA para activar el doble efecto de Towerfall
        if (myVal > oppVal) {
          score += (myVal - oppVal) * 3.5;
          if (baseMyCred >= baseOppCred && nextMyCred < nextOppCred) {
            score += 24;
          }
        } else if (oppVal > myVal) {
          score -= (oppVal - myVal) * 2.5;
          if (baseMyCred < baseOppCred && nextMyCred >= nextOppCred) {
            score -= 22;
          }
        }
        if (oppDie === 'd4' && myDie !== 'd4' && oppVal <= 3) score += 12;
      } else {
        // Mazos estándar: priorizar Street Cred alta y romper Gigs 8+
        score += (oppVal - myVal) * 4.5;
        if (oppVal >= 8 && myVal < 8) score += 10;
        if (myVal >= 8 && oppVal < 8) score -= 12;
        if (baseMyCred <= baseOppCred && nextMyCred > nextOppCred) score += 12;
      }

      if (oppHasMeredith) score -= 18;

      if (!best || score > best.score) {
        best = { myIdx: i, oppIdx: j, myGig: myG, oppGig: oppG, score, isLowCredMinGigDeck };
      }
    }
  }

  return best;
}

/**
 * Helper táctico unificado para ajustes de Gig en ±1 del Bot
 * (Muamar Reyes CP-082, Dexter DeShawn CP-027, Afterparty at Lizzie's CP-005, Zetatech Faceplate CP-151).
 * Prioriza:
 * 1. Conseguir [PAR + IMPAR] si el Bot tiene Bootleg Black Sapphire Show (CP-014) en mano (+2 cartas!).
 * 2. Alcanzar el umbral de valores distintos (3 para Faceplate, 2 para Afterparty) para garantizar robo.
 * 3. Sinergias de mazo (d4=1 en Alt/Towerfall, pares Hanako, romper pares rivales, umbral 8+ Carnage/Industrial,
 *    y diferencia 10+ de Street Cred para Dexter DeShawn DEFEATED).
 */
export function executeSmartBotAdjustGigByOne(state, playerKey, sourceLabel, options = {}) {
  const { requireDistinctValues = 0, allowOpponent = true, icon = '🎲' } = options;
  const p = state[playerKey];
  const oppKey = playerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const ownGigs = p?.gigs || [];
  const oppGigs = allowOpponent ? opp?.gigs || [] : [];
  if (ownGigs.length === 0 && oppGigs.length === 0) return { adjusted: false };

  const hasBootlegInHand = (p.hand || []).some((c) => resolveCardId(c) === 'CP-014');
  const hasEvenNow = ownGigs.some((g) => Number(g.value) % 2 === 0);
  const hasOddNow = ownGigs.some((g) => Number(g.value) % 2 !== 0);
  const needsParityFix = hasBootlegInHand && ownGigs.length >= 2 && !(hasEvenNow && hasOddNow);

  const curDistinct = new Set(ownGigs.map((g) => Number(g.value))).size;
  const ownCounts = new Map();
  ownGigs.forEach((g) => ownCounts.set(Number(g.value), (ownCounts.get(Number(g.value)) || 0) + 1));
  const oppCounts = new Map();
  oppGigs.forEach((g) => oppCounts.set(Number(g.value), (oppCounts.get(Number(g.value)) || 0) + 1));

  const isAltDeck = isBotAltOrTowerfallDeck(p);
  const hasHanako = (p.legends || []).some((l) => resolveCardId(l) === 'CP-045' && !l.isRemovedFromGame);
  const oppHasHanako = (opp?.legends || []).some((l) => resolveCardId(l) === 'CP-045' && !l.isRemovedFromGame);
  const oppHasMeredith = (opp?.field || []).some((u) => resolveCardId(u) === 'CP-075');
  const hasDexterOnField = (p.field || []).some((u) => resolveCardId(u) === 'CP-027');
  const myCred = ownGigs.reduce((s, g) => s + Number(g.value || 0), 0);
  const oppCred = oppGigs.reduce((s, g) => s + Number(g.value || 0), 0);

  let bestMove = null;

  for (const g of ownGigs) {
    const curVal = Number(g.value || 1);
    const maxF = getGigMaxFace(g);
    const dieLower = String(g.die || g.dieType || '').toLowerCase();
    const deltas = [];
    if (curVal < maxF) deltas.push(1);
    if (curVal > 1) deltas.push(-1);

    for (const d of deltas) {
      const nv = curVal + d;
      const nextVals = ownGigs.map((x) => (x === g ? nv : Number(x.value)));
      const nextDistinct = new Set(nextVals).size;
      const nextHasEven = nextVals.some((v) => v % 2 === 0);
      const nextHasOdd = nextVals.some((v) => v % 2 !== 0);

      let sc = isAltDeck ? (d < 0 ? 6 : 1) : (d > 0 ? 6 : 2);

      // 1. Par/Impar para Bootleg Black Sapphire Show (+2 cartas!)
      if (needsParityFix && nextHasEven && nextHasOdd) sc += 85;
      else if (hasBootlegInHand && hasEvenNow && hasOddNow && !(nextHasEven && nextHasOdd)) sc -= 60;

      // 2. Valores distintos para Faceplate (3) o Afterparty (2)
      if (requireDistinctValues > 0) {
        if (curDistinct < requireDistinctValues && nextDistinct >= requireDistinctValues) sc += 75;
        else if (curDistinct >= requireDistinctValues && nextDistinct < requireDistinctValues) sc -= 65;
        else if (nextDistinct > curDistinct) sc += 18;
      }

      // 3. Alt / Towerfall / Pyramid Song (d4=1 y min-Gigs)
      if (isAltDeck) {
        if (dieLower === 'd4' && nv === 1) sc += 55;
        if (dieLower === 'd4' && curVal === 1 && nv > 1) sc -= 65;
        if (nv === 1 && curVal === 2) sc += 32;
      }

      // 4. Pares de Hanako (solo si no estamos buscando valores distintos)
      if (requireDistinctValues === 0) {
        if ((ownCounts.get(nv) || 0) >= 1 && (ownCounts.get(curVal) || 0) === 1) sc += hasHanako ? 38 : 16;
        if ((ownCounts.get(curVal) || 0) >= 2 && (ownCounts.get(nv) || 0) === 0 && hasHanako) sc -= 32;
      }

      // 5. Umbral 8+ (Carnage / Industrial Assembly) y Street Cred
      if (!isAltDeck && curVal === 7 && nv === 8) sc += 22;
      if (hasDexterOnField && Math.abs(myCred - oppCred) === 9 && Math.abs(myCred + d - oppCred) >= 10) sc += 16;

      if (!bestMove || sc > bestMove.score) {
        bestMove = { gig: g, isOwn: true, oldVal: curVal, newVal: nv, score: sc };
      }
    }
  }

  for (const g of oppGigs) {
    const curVal = Number(g.value || 1);
    const maxF = getGigMaxFace(g);
    const dieLower = String(g.die || g.dieType || '').toLowerCase();
    const deltas = [];
    if (curVal > 1) deltas.push(-1);
    if (curVal < maxF) deltas.push(1);

    for (const d of deltas) {
      const nv = curVal + d;
      let sc = d < 0 ? 5 : 1;

      // Romper par rival (especialmente contra Hanako)
      if ((oppCounts.get(curVal) || 0) >= 2 && (oppCounts.get(nv) || 0) === 0) sc += oppHasHanako ? 42 : 22;
      // Levantar un d4=1 rival de BBG para apagar Pyramid Song / Alt!
      if (dieLower === 'd4' && curVal === 1 && nv === 2) sc += 36;
      // Bajar un 8 rival a 7
      if (curVal === 8 && nv === 7) sc += 20;
      if (oppHasMeredith) sc -= 28;

      if (!bestMove || sc > bestMove.score) {
        bestMove = { gig: g, isOwn: false, oldVal: curVal, newVal: nv, score: sc };
      }
    }
  }

  if (!bestMove) return { adjusted: false };
  bestMove.gig.value = bestMove.newVal;
  const dieLabel = String(bestMove.gig.die || bestMove.gig.dieType || 'GIG').toUpperCase();
  state.actionLog.unshift(
    `${icon} [${sourceLabel}] Ajustó el Gig ${dieLabel} (${bestMove.isOwn ? 'propio' : 'tuyo'}) de ${bestMove.oldVal} a ${bestMove.newVal}.`
  );
  if (!bestMove.isOwn) {
    triggerMeredithStoutOnRivalGigModify(state, oppKey);
  }
  return { adjusted: true, ...bestMove };
}

/**
 * Elige los N Programas menos valiosos / duplicados para descartar (Placide / Maman Brigitte),
 * protegiendo copias únicas de cartas clave (Safety Override, Nocturne, Towerfall, Bootleg, Les Éléments).
 */
function pickLeastValuableProgramsToDiscard(handProgs, count = 1, side = null) {
  if (!Array.isArray(handProgs) || handProgs.length < count) return [];
  const progIdCounts = new Map();
  handProgs.forEach((c) => {
    const cid = resolveCardId(c);
    progIdCounts.set(cid, (progIdCounts.get(cid) || 0) + 1);
  });
  const cap = ((side?.eddies || []).length + (side?.legends || []).filter((l) => !l.isOnField && !l.isRemovedFromGame).length);
  const keepValue = (c) => {
    const cid = resolveCardId(c);
    const dupDiscount = (progIdCounts.get(cid) || 1) > 1 ? -26 : 0;
    const baseKeep = {
      'CP-130': 44, // Towerfall
      'CP-112': 40, // Safety Override
      'CP-085': 38, // Nocturne Op55N1
      'CP-014': cap < 8 ? 36 : 14, // Bootleg Black Sapphire (clave para rampear, prescindible a 8+ €$)
      'CP-129': 32, // Three Mouths
      'CP-062': 30, // Les Éléments
      'CP-125': 28, // Take Control
      'CP-063': 26, // Live With the Aftermath
      'CP-074': 24, // Memory Relapse
      'CP-098': 22, // Pyramid Song
      'CP-018': 20, // Chrome Reverie
      'CP-088': 20, // Over the Edge
      'CP-100': 14, // Reboot Optics
      'CP-005': 10, // Afterparty at Lizzie's
      'CP-036': 10  // Floor It!
    }[cid] ?? 12;
    return baseKeep + dupDiscount;
  };
  const chosen = [];
  const pool = [...handProgs];
  for (let i = 0; i < count; i += 1) {
    pool.sort((a, b) => keepValue(a) - keepValue(b));
    const pick = pool.shift();
    if (pick) {
      chosen.push(pick);
      const cid = resolveCardId(pick);
      progIdCounts.set(cid, Math.max(0, (progIdCounts.get(cid) || 1) - 1));
    }
  }
  return chosen;
}

/**
 * Retorna el texto de reglas oficial de una carta según su ID, slug o nombre.
 */
export function getCardRulesText(card) {
  if (!card) return '';
  if (card.rulesText) return card.rulesText;
  if (CARD_RULES_TEXT[card.id]?.rulesText) return CARD_RULES_TEXT[card.id].rulesText;

  // Búsqueda por coincidencia normalizada de nombre
  const clean = (s) =>
    (s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const cName = clean(card.name);
  const entry = Object.values(CARD_RULES_TEXT).find((item) => clean(item.name) === cName);
  return entry ? entry.rulesText : (card.ability || '');
}

/**
 * Resuelve de forma infalible el ID canónico (CP-XXX) de una carta por id, slug o nombre normalizado.
 */
export function resolveCardId(card) {
  if (!card) return '';
  const rawId = String(card.id || '').toUpperCase().trim();
  if (rawId && CARD_RULES_TEXT[rawId]) return rawId;

  const slug = String(card.slug || '').toLowerCase().trim();
  if (slug) {
    const bySlug = Object.values(CARD_RULES_TEXT).find((item) => item.slug === slug);
    if (bySlug) return bySlug.id;
  }

  const clean = (s) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');

  const cName = clean(card.name);
  if (cName) {
    const byName = Object.values(CARD_RULES_TEXT).find((item) => clean(item.name) === cName);
    if (byName) return byName.id;
  }

  return rawId;
}

/**
 * Obtiene el coste numérico exacto en Eddies de una carta (evita errores de comparación con strings como "2 EDDIES").
 */
export function getNumericCost(card) {
  if (!card) return 0;
  if (typeof card.parsedCost === 'number' && !Number.isNaN(card.parsedCost)) return card.parsedCost;
  if (typeof card.costNum === 'number' && !Number.isNaN(card.costNum)) return card.costNum;
  const match = String(card.cost || '').match(/\d+/);
  return match ? parseInt(match[0], 10) : 0;
}

function isProgramCard(c) {
  if (!c) return false;
  const ot = String(c.officialType || '').toUpperCase();
  const ct = String(c.cardType || c.type || '').toUpperCase();
  return ot === 'PROGRAM' || ct.includes('PROGRAM');
}

function isGearCard(c) {
  if (!c) return false;
  const ot = String(c.officialType || '').toUpperCase();
  const ct = String(c.cardType || c.type || '').toUpperCase();
  return ot === 'GEAR' || ct.includes('GEAR');
}

function isUnitCard(c) {
  if (!c) return false;
  if (c.isUnit || c.isLegendUnit) return true;
  const ot = String(c.officialType || '').toUpperCase();
  const ct = String(c.cardType || c.type || '').toUpperCase();
  return ot === 'UNIT' || (ct.includes('UNIT') && !ct.includes('LEGEND'));
}

let legendTriggerSeq = 1;

/**
 * Registra un evento visual de trigger de Leyenda (ej. Inicio de Turno: Hanako Arasaka, Royce, Kerry, Fin de Turno: Panam)
 * para mostrarlo de forma destacada en la UI del simulador y resaltar la carta disparadora.
 */
export function recordLegendTriggerBanner(state, entry) {
  if (!state || !entry) return;
  const turn = state.turnNumber || 1;
  const now = Date.now();
  const prev = state.lastLegendTriggerBatch;
  const sameTurnWindow =
    prev &&
    prev.turnNumber === turn &&
    prev.phaseLabel === entry.phaseLabel &&
    typeof prev.createdAt === 'number' &&
    now - prev.createdAt < 400;

  const item = {
    id: `lt-item-${legendTriggerSeq++}-${now}`,
    turnNumber: turn,
    ...entry
  };

  state.lastLegendTriggerBatch = {
    batchId: `lt-batch-${legendTriggerSeq++}-${now}`,
    turnNumber: turn,
    phaseLabel: entry.phaseLabel || 'INICIO DE TURNO',
    createdAt: now,
    items: sameTurnWindow ? [...(prev.items || []), item] : [item]
  };
}

function getGigValuePairDetails(gigs = []) {
  const counts = {};
  (gigs || []).forEach((g) => {
    const v = Number(g.value);
    if (!Number.isNaN(v)) counts[v] = (counts[v] || 0) + 1;
  });
  let pairCount = 0;
  const pairValues = [];
  Object.entries(counts).forEach(([val, cnt]) => {
    const pairsForVal = Math.floor(cnt / 2);
    if (pairsForVal > 0) {
      pairCount += pairsForVal;
      for (let i = 0; i < pairsForVal; i++) pairValues.push(Number(val));
    }
  });
  return { pairCount, pairValues };
}

function countGigValuePairs(gigs = []) {
  return getGigValuePairDetails(gigs).pairCount;
}

/**
 * En modo contra IA solo `'player'` es humano.
 * En modo Multijugador Online PvP (`state.isPvp === true`) ambos asientos (`'player'` y `'bot'`) son humanos.
 */
function isHumanSide(state, sideKey) {
  return sideKey === 'player' || Boolean(state?.isPvp);
}

/**
 * Helper para robar N cartas del mazo de un jugador
 */
function drawCards(player, count, state, sourceName) {
  if (!player.deck || player.deck.length === 0) return [];
  const drawn = player.deck.splice(0, Math.min(count, player.deck.length));
  if (!player.hand) player.hand = [];
  drawn.forEach((c) => {
    c.isJustDrawn = true;
    c.justDrawnKind = 'extra';
  });
  player.hand.push(...drawn);
  const hideDrawnNames = Boolean(state?.isPvp) || Boolean(state?.bot && player === state.bot);
  state.actionLog.unshift(
    hideDrawnNames
      ? `🃏 [${sourceName}] ${player.name} roba ${drawn.length} carta(s).`
      : `🃏 [${sourceName}] ${player.name} roba ${drawn.length} carta(s): ${drawn.map((c) => c.name).join(', ')}.`
  );
  return drawn;
}

/**
 * Helper para descartar N cartas de la mano.
 * Si afecta a un jugador humano, abre el selector interactivo (en PvP también para el rival humano).
 */
function discardCards(player, count, state, sourceName, sourceCardImage = null) {
  if (!player.hand || player.hand.length === 0 || count <= 0) return [];
  const actualCount = Math.min(count, player.hand.length);
  const targetSideKey = player === state?.player ? 'player' : player === state?.bot ? 'bot' : null;
  if (state && targetSideKey && isHumanSide(state, targetSideKey) && actualCount > 0) {
    queueCardChoice(state, {
      type: 'FORCED_DISCARD_HAND',
      playerKey: targetSideKey,
      sourceCardName: sourceName || 'Descarte',
      sourceCardImage,
      title: `🗑️ ${(sourceName || 'DESCARTE').toUpperCase()} // ELEGIR DESCARTE`,
      prompt: `Por efecto de "${sourceName}", debes elegir ${actualCount} carta(s) de tu mano para descartarla(s) a tu Basura (Trash):`,
      cards: [...player.hand],
      eligibleIds: player.hand.map((c) => c.instanceId),
      maxChoices: actualCount,
      minChoices: actualCount,
      selectedIds: [],
      filterDescription: `Elige exactamente ${actualCount} carta(s) de tu mano para descartar`
    });
    state.actionLog.unshift(
      `🗑️ [${sourceName}] ${player.name} debe elegir ${actualCount} carta(s) de su mano para descartar.`
    );
    return [];
  }
  const discarded = player.hand.splice(0, actualCount);
  if (!player.trash) player.trash = [];
  player.trash.push(...discarded);
  state.actionLog.unshift(
    `🗑️ [${sourceName}] ${player.name} descarta ${discarded.length} carta(s): ${discarded.map((c) => c.name).join(', ')}.`
  );
  return discarded;
}

/**
 * Helper para enviar las N cartas superiores del mazo al Trash (Trash N)
 */
function trashFromDeck(player, count, state, sourceName) {
  if (!player.deck || player.deck.length === 0) return [];
  const trashed = player.deck.splice(0, Math.min(count, player.deck.length));
  if (!player.trash) player.trash = [];
  player.trash.push(...trashed);
  state.actionLog.unshift(
    `☣️ [${sourceName}] ${player.name} envía ${trashed.length} carta(s) del mazo a la Basura: ${trashed.map((c) => c.name).join(', ')}.`
  );
  return trashed;
}

/**
 * Devuelve el valor máximo de caras de un dado de Gig (d4 -> 4, d6 -> 6, ..., d20 -> 20).
 */
export function getGigMaxFace(gig) {
  const dieStr = String(gig?.die || gig?.dieType || 'd20');
  return parseInt(dieStr.replace(/\D/g, ''), 10) || 20;
}

/**
 * Encola una selección interactiva de objetivos (Kiroshi Targeting System) para que múltiples
 * disparos de dados (ej: Dexter + Dying Night + Zetatech Faceplate) nunca se sobrescriban.
 */
export function queueTargetSelection(state, selection) {
  if (!state || !selection) return;
  if (!state.pendingTargetSelection) {
    state.pendingTargetSelection = selection;
  } else {
    if (!Array.isArray(state.pendingTargetSelectionQueue)) {
      state.pendingTargetSelectionQueue = [];
    }
    state.pendingTargetSelectionQueue.push(selection);
  }
}

/**
 * Encola una elección interactiva de cartas (ej: Augmented Negotiators descarte obligatorio,
 * River Ward, The Relic, Screw, Takemura) para que dos triggers en el mismo combate nunca se pisen.
 */
export function queueCardChoice(state, choice) {
  if (!state || !choice) return;
  if (!state.pendingCardChoice) {
    state.pendingCardChoice = choice;
  } else {
    if (!Array.isArray(state.pendingCardChoiceQueue)) {
      state.pendingCardChoiceQueue = [];
    }
    state.pendingCardChoiceQueue.push(choice);
  }
}

/**
 * Encola un modal interactivo de elección (ej: múltiples Tetratronic Rippler al girar varias Leyendas)
 * para que ningún trigger modal se pierda ni sobrescriba a otro.
 */
export function queueModalChoice(state, modalChoice) {
  if (!state || !modalChoice) return;
  if (!state.pendingModalChoice) {
    state.pendingModalChoice = modalChoice;
  } else {
    if (!Array.isArray(state.pendingModalChoiceQueue)) {
      state.pendingModalChoiceQueue = [];
    }
    state.pendingModalChoiceQueue.push(modalChoice);
  }
}

/**
 * Estampa automáticamente el `sourceUnitId` exacto (`instanceId`) en cualquier selección/modal
 * creada durante un disparador de carta, asegurando que las flechas partan únicamente desde
 * la instancia concreta que disparó el efecto (incluso si hay dos copias homónimas en mesa).
 */
function withTriggerSource(state, sourceInstanceId, fn) {
  if (!state || !sourceInstanceId) return fn();
  const prevTargetSel = state.pendingTargetSelection;
  const prevTargetQueueLen = Array.isArray(state.pendingTargetSelectionQueue)
    ? state.pendingTargetSelectionQueue.length
    : 0;
  const prevCardChoice = state.pendingCardChoice;
  const prevCardChoiceQueueLen = Array.isArray(state.pendingCardChoiceQueue)
    ? state.pendingCardChoiceQueue.length
    : 0;
  const prevModalChoice = state.pendingModalChoice;
  const prevModalQueueLen = Array.isArray(state.pendingModalChoiceQueue)
    ? state.pendingModalChoiceQueue.length
    : 0;

  const result = fn();

  if (state.pendingTargetSelection && state.pendingTargetSelection !== prevTargetSel && !state.pendingTargetSelection.sourceUnitId) {
    state.pendingTargetSelection.sourceUnitId = sourceInstanceId;
  }
  if (Array.isArray(state.pendingTargetSelectionQueue) && state.pendingTargetSelectionQueue.length > prevTargetQueueLen) {
    for (let i = prevTargetQueueLen; i < state.pendingTargetSelectionQueue.length; i++) {
      const item = state.pendingTargetSelectionQueue[i];
      if (item && !item.sourceUnitId) item.sourceUnitId = sourceInstanceId;
    }
  }
  if (state.pendingCardChoice && state.pendingCardChoice !== prevCardChoice && !state.pendingCardChoice.sourceUnitId) {
    state.pendingCardChoice.sourceUnitId = state.pendingCardChoice.hostUnitId || sourceInstanceId;
  }
  if (Array.isArray(state.pendingCardChoiceQueue) && state.pendingCardChoiceQueue.length > prevCardChoiceQueueLen) {
    for (let i = prevCardChoiceQueueLen; i < state.pendingCardChoiceQueue.length; i++) {
      const item = state.pendingCardChoiceQueue[i];
      if (item && !item.sourceUnitId) item.sourceUnitId = item.hostUnitId || sourceInstanceId;
    }
  }
  if (state.pendingModalChoice && state.pendingModalChoice !== prevModalChoice && !state.pendingModalChoice.sourceUnitId) {
    state.pendingModalChoice.sourceUnitId = sourceInstanceId;
  }
  if (Array.isArray(state.pendingModalChoiceQueue) && state.pendingModalChoiceQueue.length > prevModalQueueLen) {
    for (let i = prevModalQueueLen; i < state.pendingModalChoiceQueue.length; i++) {
      const item = state.pendingModalChoiceQueue[i];
      if (item && !item.sourceUnitId) item.sourceUnitId = sourceInstanceId;
    }
  }
  return result;
}

/**
 * CP-075 Meredith Stout // Stone-Cold Corpo:
 * "When a Rival adjusts or swaps 1 or more friendly Gigs, you may add a card from your trash to your hand."
 */
export function triggerMeredithStoutOnRivalGigModify(state, affectedOwnerKey) {
  if (!state || !affectedOwnerKey) return;
  const owner = state[affectedOwnerKey];
  if (!owner || !owner.trash || owner.trash.length === 0) return;
  const merediths = (owner.field || []).filter((u) => resolveCardId(u) === 'CP-075');
  if (merediths.length === 0) return;

  if (isHumanSide(state, affectedOwnerKey)) {
    queueCardChoice(state, {
      type: 'MEREDITH_TRASH_TO_HAND',
      playerKey: affectedOwnerKey,
      sourceCardId: 'CP-075',
      sourceCardName: 'Meredith Stout // Stone-Cold Corpo',
      sourceCardImage: merediths[0].image,
      title: '💼 MEREDITH STOUT // REACCIÓN A GIG MODIFICADO',
      prompt: '¡El rival ajustó o intercambió uno de tus Gigs! Puedes añadir 1 carta de tu Basura (Trash) a tu mano (o omitir):',
      cards: [...owner.trash],
      eligibleIds: owner.trash.map((c) => c.instanceId),
      maxChoices: 1,
      minChoices: 0,
      selectedIds: [],
      filterDescription: 'Cualquier carta de tu Basura (opcional)'
    });
  } else {
    const recovered = owner.trash.pop();
    if (recovered) {
      if (!owner.hand) owner.hand = [];
      owner.hand.push(recovered);
      state.actionLog.unshift(
        `💼 [Meredith Stout Rival] ¡Reacción! Al modificar su Gig, recupera "${recovered.name}" de su Basura a su mano.`
      );
    }
  }
}

/**
 * Comprueba si una Leyenda tiene clasificación ARASAKA o palabra clave GO SOLO
 * (para CP-011 Arasaka Emergency Radioport).
 */
export function isArasakaOrGoSoloLegend(leg) {
  if (!leg) return { isArasaka: false, hasGoSolo: false, eligible: false };
  const id = resolveCardId(leg);
  const rules = (id && allCardRules[id]) || {};
  const classList = Array.isArray(rules.classification) ? rules.classification : [];
  const isArasaka =
    classList.some((c) => /arasaka/i.test(String(c))) ||
    /arasaka/i.test(`${leg.name || ''} ${leg.traits || ''} ${leg.faction || ''}`);
  const hasGoSolo =
    (Array.isArray(rules.keywords) && rules.keywords.some((k) => String(k).toLowerCase() === 'go solo')) ||
    /\bGO\s+SOLO\b/i.test(`${leg.rulesText || ''} ${leg.text || ''}`);
  return { isArasaka, hasGoSolo, eligible: isArasaka || hasGoSolo };
}

/**
 * Disparadores cuando una Unidad o Leyenda aliada es girada (spent):
 * - CP-084 NetWatch Netdriver: "When this Unit or Legend is spent, draw 1."
 * - CP-126 Tetratronic Rippler: "When this Unit or Legend is spent, search the top card of your deck. You may trash it. (Otherwise, keep it on the top of your deck.)"
 * - CP-103 Rita Wheeler // No Stupid Questions: "The first time this Unit is spent each turn, draw 1, then discard 1."
 * - CP-011 Arasaka Emergency Radioport: "When this Unit or Legend is spent, you may look at a friendly face-down Legend. If that Legend is ARASAKA or has GO SOLO, you may Call it for free."
 * - CP-151 Zetatech Faceplate: "When this Unit or Legend is spent, adjust a Gig by up to 1. Then, if you control 3 or more Gigs with different values, draw 1."
 * - CP-007 Alt Cunningham // Mother of Daemons: "When a friendly equipped Unit or Legend is spent, draw 1."
 */
export function executeCardSpentTriggers(state, playerKey, spentCard) {
  return withTriggerSource(state, spentCard?.instanceId, () => _executeCardSpentTriggers(state, playerKey, spentCard));
}

function _executeCardSpentTriggers(state, playerKey, spentCard) {
  if (!state || !spentCard) return;
  const p = state[playerKey];
  const opp = state[playerKey === 'player' ? 'bot' : 'player'];
  if (!p) return;

  const equippedGears = spentCard.gear || [];
  // CP-007 Alt Cunningham // Mother of Daemons (en campo)
  if (equippedGears.length > 0) {
    const alts = (p.field || []).filter((u) => resolveCardId(u) === 'CP-007');
    alts.forEach(() => {
      drawCards(p, 1, state, 'Alt Cunningham // Mother of Daemons');
    });
  }

  // CP-084 NetWatch Netdriver (en los gears equipados a la Unidad o Leyenda girada)
  const netdrivers = equippedGears.filter(
    (g) => resolveCardId(g) === 'CP-084' || String(g.slug || '').toLowerCase().includes('netwatch-netdriver')
  );
  netdrivers.forEach(() => {
    drawCards(p, 1, state, 'NetWatch Netdriver');
  });

  // CP-103 Rita Wheeler // No Stupid Questions: primera vez que esta Unidad es girada cada turno, roba 1 y luego descarta 1
  if (resolveCardId(spentCard) === 'CP-103' && !spentCard.usedRitaSpentTriggerThisTurn) {
    spentCard.usedRitaSpentTriggerThisTurn = true;
    drawCards(p, 1, state, 'Rita Wheeler // No Stupid Questions');
    discardCards(p, 1, state, 'Rita Wheeler // No Stupid Questions', spentCard.image);
  }

  // CP-126 Tetratronic Rippler (en los gears equipados a la Unidad o Leyenda girada)
  const ripplers = equippedGears.filter(
    (g) => resolveCardId(g) === 'CP-126' || String(g.slug || '').toLowerCase().includes('tetratronic-rippler')
  );
  ripplers.forEach((gearCard) => {
    if (!p.deck || p.deck.length === 0) {
      state.actionLog.unshift(
        `💻 [Tetratronic Rippler] "${spentCard.name}" fue girada, pero tu mazo está vacío.`
      );
      return;
    }
    const topCard = p.deck[0];
    if (isHumanSide(state, playerKey)) {
      queueModalChoice(state, {
        playerKey,
        sourceCardId: 'CP-126',
        sourceCardName: 'Tetratronic Rippler',
        sourceCardImage: gearCard.image || spentCard.image,
        revealedCards: [topCard],
        title: '💻 TETRATRONIC RIPPLER // CIMA DEL MAZO',
        prompt: `"${spentCard.name}" fue girada. La carta superior de tu mazo es "${topCard.name}". ¿Quieres enviarla a la Basura (Trash) o dejarla en la cima de tu mazo?`,
        options: [
          {
            id: 'RIPPLER_TRASH_TOP',
            title: `🗑️ ENVIAR "${String(topCard.name || 'CARTA').split('//')[0].trim()}" AL TRASH`,
            description: 'Mueve la carta superior de tu mazo a tu Basura (Trash).',
            isEligible: true
          },
          {
            id: 'RIPPLER_KEEP_TOP',
            title: '📚 DEJAR EN LA CIMA DEL MAZO',
            description: 'Mantén esta carta en la parte superior de tu mazo para robarla después.',
            isEligible: true
          }
        ]
      });
    } else {
      const topCost = getNumericCost(topCard);
      const shouldTrash = (state.turnNumber || 1) >= 6 && topCost <= 2;
      if (shouldTrash) {
        const [trashed] = p.deck.splice(0, 1);
        if (!p.trash) p.trash = [];
        p.trash.push(trashed);
        state.actionLog.unshift(
          `💻 [Tetratronic Rippler Rival] Al girar "${spentCard.name}", revisa la cima de su mazo y envía "${trashed.name}" a la Basura.`
        );
      } else {
        state.actionLog.unshift(
          `💻 [Tetratronic Rippler Rival] Al girar "${spentCard.name}", revisa la cima de su mazo y la conserva arriba.`
        );
      }
    }
  });

  // CP-011 Arasaka Emergency Radioport (en los gears equipados a la carta girada)
  const radioports = equippedGears.filter((g) => resolveCardId(g) === 'CP-011');
  radioports.forEach((gearCard) => {
    const faceDownLegends = (p.legends || []).filter(
      (l) => !l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
    );
    if (faceDownLegends.length === 0) {
      state.actionLog.unshift(
        `📡 [Arasaka Emergency Radioport] "${spentCard.name}" fue girada, pero no hay Leyendas boca abajo para mirar.`
      );
      return;
    }
    if (isHumanSide(state, playerKey)) {
      queueTargetSelection(state, {
        playerKey,
        actionType: 'CALL_LEGEND_FREE',
        radioportMode: true,
        sourceCardId: 'CP-011',
        sourceCardName: 'Arasaka Emergency Radioport',
        sourceCardImage: gearCard.image || spentCard.image,
        title: '📡 ARASAKA EMERGENCY RADIOPORT // MIRAR LEYENDA',
        prompt: `"${spentCard.name}" fue girada. Elige 1 de tus Leyendas boca abajo para mirarla (si es ARASAKA o tiene GO SOLO podrás hacerle CALL gratis) u OMITIR:`,
        allowSkip: true
      });
    } else {
      // Bot AI: busca una Leyenda boca abajo ARASAKA o GO SOLO si aún no ha hecho Call este turno
      if (!p.hasCalledLegendThisTurn) {
        const eligibleLeg = faceDownLegends.find((l) => isArasakaOrGoSoloLegend(l).eligible);
        if (eligibleLeg) {
          eligibleLeg.isFaceUp = true;
          p.hasCalledLegendThisTurn = true;
          state.actionLog.unshift(
            `📡 [Arasaka Emergency Radioport Rival] Al girar "${spentCard.name}", mira una Leyenda boca abajo y llama GRATIS a "${eligibleLeg.name}" (ARASAKA / GO SOLO).`
          );
          executeCallLegendTrigger(state, playerKey, eligibleLeg);
          return;
        }
      }
      state.actionLog.unshift(
        `📡 [Arasaka Emergency Radioport Rival] Al girar "${spentCard.name}", mira 1 de sus Leyendas boca abajo y la deja boca abajo.`
      );
    }
  });

  // CP-151 Zetatech Faceplate (en los gears equipados a la carta girada)
  const faceplates = equippedGears.filter((g) => resolveCardId(g) === 'CP-151');
  if (faceplates.length === 0) return;

  const totalGigs = (p.gigs || []).length + (opp?.gigs || []).length;
  faceplates.forEach((gearCard) => {
    if (totalGigs === 0) {
      state.actionLog.unshift(
        `🎭 [Zetatech Faceplate] "${spentCard.name}" fue girada, pero no hay Gigs en juego para ajustar.`
      );
      return;
    }
    if (isHumanSide(state, playerKey)) {
      queueTargetSelection(state, {
        playerKey,
        actionType: 'ADJUST_GIG',
        sourceCardId: 'CP-151',
        sourceCardName: 'Zetatech Faceplate',
        sourceCardImage: gearCard.image || spentCard.image,
        title: '🎭 ZETATECH FACEPLATE // AL GIRAR PORTADOR',
        prompt: `"${spentCard.name}" ha sido girada. Elige cualquier Gig en juego para ajustarlo en +1, -1 o dejarlo igual (si controlas 3+ Gigs con valores distintos, robas 1 carta):`,
        canIncrease: true,
        canDecrease: true,
        maxDelta: 1,
        allowZero: true,
        secondaryEffect: 'ZETATECH_3_DIFF_DRAW'
      });
    } else {
      // Bot AI v7.2: usa el evaluador unificado ±1 (prioriza 3 valores distintos para robar + par/impar para Bootleg + romper pares BBG)
      executeSmartBotAdjustGigByOne(state, playerKey, 'Zetatech Faceplate Rival', {
        requireDistinctValues: 3,
        allowOpponent: true,
        icon: '🎭'
      });
      const distinct = new Set((p.gigs || []).map((g) => Number(g.value))).size;
      if (distinct >= 3) {
        drawCards(p, 1, state, 'Zetatech Faceplate Rival');
      }
    }
  });
}

/**
 * Disparadores cuando una Unidad roba 1 o más Gigs del rival:
 * - CP-001 6th Street Recruits: "When a friendly Unit steals a d6, increase a Gig by up to 6."
 * - CP-136 V // Roamer of the Badlands: "When this Unit steals a Gig, increase it by up to 5."
 * - CP-039 Gorilla Arms: "The first time this Unit steals 1 or more Gigs each turn, steal a rival Gig with a value not shared by a friendly Gig."
 */
export function executeOnGigsStolenTriggers(state, attackerPlayerKey, attackerUnit, stolenDice = [], options = {}) {
  if (!state || !attackerUnit || !Array.isArray(stolenDice) || stolenDice.length === 0) return;
  const attacker = state[attackerPlayerKey];
  const defenderKey = attackerPlayerKey === 'player' ? 'bot' : 'player';
  const defender = state[defenderKey];
  if (!attacker || !defender) return;

  const attackerId = resolveCardId(attackerUnit);

  // 1. CP-136 V // Roamer of the Badlands: "When this Unit steals a Gig, increase it by up to 5."
  if (attackerId === 'CP-136') {
    stolenDice.forEach((stolenDie) => {
      const gigIdx = (attacker.gigs || []).indexOf(stolenDie);
      if (gigIdx === -1) return;
      const maxFace = getGigMaxFace(stolenDie);
      if (isHumanSide(state, attackerPlayerKey)) {
        queueTargetSelection(state, {
          playerKey: attackerPlayerKey,
          actionType: 'ADJUST_GIG',
          sourceCardId: 'CP-136',
          sourceCardName: 'V // Roamer of the Badlands',
          sourceCardImage: attackerUnit.image,
          sourceUnitId: attackerUnit.instanceId,
          title: '🏜️ V // ROAMER OF THE BADLANDS — AUMENTAR GIG ROBADO',
          prompt: `¡V ha robado el dado ${String(stolenDie.die).toUpperCase()} (Valor actual: ${stolenDie.value}/${maxFace})! Elige cuánto aumentarlo (hasta +5, o déjalo igual):`,
          canIncrease: true,
          canDecrease: false,
          maxDelta: 5,
          allowZero: true,
          targetScope: 'SPECIFIC_GIG',
          onlyGig: { owner: attackerPlayerKey, gigIndex: gigIdx, die: String(stolenDie.die).toLowerCase() }
        });
      } else {
        const oldVal = stolenDie.value;
        stolenDie.value = Math.min(maxFace, (stolenDie.value || 1) + 5);
        state.actionLog.unshift(
          `🏜️ [V // Roamer Rival] Aumenta su Gig robado ${String(stolenDie.die).toUpperCase()} de ${oldVal} a ${stolenDie.value}.`
        );
      }
    });
  }

  // 2. CP-001 6th Street Recruits: "When a friendly Unit steals a d6, increase a Gig by up to 6."
  const stolenD6Count = stolenDice.filter((d) => String(d.die || d.dieType || '').toLowerCase() === 'd6').length;
  if (stolenD6Count > 0) {
    const recruits = (attacker.field || []).filter((u) => resolveCardId(u) === 'CP-001');
    recruits.forEach((recruit) => {
      for (let k = 0; k < stolenD6Count; k++) {
        const totalGigs = (attacker.gigs || []).length + (defender.gigs || []).length;
        if (totalGigs === 0) break;
        if (isHumanSide(state, attackerPlayerKey)) {
          queueTargetSelection(state, {
            playerKey: attackerPlayerKey,
            actionType: 'ADJUST_GIG',
            sourceCardId: 'CP-001',
            sourceCardName: '6th Street Recruits',
            sourceCardImage: recruit.image,
            sourceUnitId: recruit.instanceId,
            title: '🔫 6TH STREET RECRUITS // ROBO DE D6 (+HASTA 6)',
            prompt: '¡Una Unidad aliada robó un D6! Elige cualquier Gig en juego (tuyo o del rival) para aumentar su valor en hasta +6 (o déjalo igual):',
            canIncrease: true,
            canDecrease: false,
            maxDelta: 6,
            allowZero: true
          });
        } else {
          const targetGig = [...(attacker.gigs || [])]
            .sort((a, b) => (getGigMaxFace(b) - b.value) - (getGigMaxFace(a) - a.value))[0];
          if (targetGig) {
            const oldVal = targetGig.value;
            targetGig.value = Math.min(getGigMaxFace(targetGig), (targetGig.value || 1) + 6);
            state.actionLog.unshift(
              `🔫 [6th Street Recruits Rival] ¡Robo de D6! Aumenta su Gig ${String(targetGig.die).toUpperCase()} de ${oldVal} a ${targetGig.value}.`
            );
          }
        }
      }
    });
  }

  // 2b. CP-065 Maelstrom Goons: "When this Unit steals a Gig, if it's equipped, a Rival discards 1."
  if (attackerId === 'CP-065' && Array.isArray(attackerUnit.gear) && attackerUnit.gear.length > 0) {
    stolenDice.forEach(() => {
      discardCards(defender, 1, state, 'Maelstrom Goons', attackerUnit.image);
    });
  }

  // 3. CP-039 Gorilla Arms: "The first time this Unit steals 1 or more Gigs each turn, steal a rival Gig with a value not shared by a friendly Gig."
  if (!options.isGorillaBonus && !attackerUnit.usedGorillaArmsThisTurn) {
    const gorillaGear = (attackerUnit.gear || []).find((g) => resolveCardId(g) === 'CP-039');
    if (gorillaGear) {
      attackerUnit.usedGorillaArmsThisTurn = true;
      const friendlyVals = new Set((attacker.gigs || []).map((g) => Number(g.value)));
      const eligibleIndices = [];
      (defender.gigs || []).forEach((g, idx) => {
        if (!friendlyVals.has(Number(g.value))) eligibleIndices.push(idx);
      });

      if (eligibleIndices.length === 0) {
        state.actionLog.unshift(
          `🦾 [Gorilla Arms] "${attackerUnit.name}" robó Gig(s), pero el rival no tiene ningún Gig adicional cuyo valor no compartas ya.`
        );
      } else if (isHumanSide(state, attackerPlayerKey)) {
        queueTargetSelection(state, {
          playerKey: attackerPlayerKey,
          actionType: 'STEAL_RIVAL_GIG',
          sourceCardId: 'CP-039',
          sourceCardName: 'Gorilla Arms',
          sourceCardImage: gorillaGear.image || attackerUnit.image,
          sourceUnitId: attackerUnit.instanceId,
          title: '🦾 GORILLA ARMS // ROBO EXTRA DE GIG',
          prompt: `¡Primera vez este turno que "${attackerUnit.name}" roba un Gig! Elige 1 Gig del rival con un valor que NO compartas con tus Gigs para robarlo:`,
          eligibleGigIndices: eligibleIndices,
          attackerUnitId: attackerUnit.instanceId
        });
      } else {
        // Bot AI: roba el Gig elegible del jugador con mayor valor
        let bestIdx = eligibleIndices[0];
        eligibleIndices.forEach((idx) => {
          if ((defender.gigs[idx]?.value || 0) > (defender.gigs[bestIdx]?.value || 0)) bestIdx = idx;
        });
        const [bonusDie] = defender.gigs.splice(bestIdx, 1);
        if (bonusDie) {
          const origOwner = bonusDie.originalOwner || bonusDie.rolledBy || null;
          bonusDie.stolenFrom = origOwner && origOwner === attackerPlayerKey ? null : defenderKey;
          attacker.gigs.push(bonusDie);
          state.actionLog.unshift(
            `🦾 [Gorilla Arms Rival] ¡Robo extra! "${attackerUnit.name}" roba además tu Gig ${String(bonusDie.die).toUpperCase()} (Valor ${bonusDie.value}).`
          );
          if (state.overtime && attacker.gigs.length >= 7) {
            state.isGameOver = true;
            state.winner = attackerPlayerKey;
            state.actionLog.unshift(`🏆 ¡OVERTIME WIN! ${attacker.name} alcanza 7 Gigs y gana la partida.`);
          }
          executeOnGigsStolenTriggers(state, attackerPlayerKey, attackerUnit, [bonusDie], { isGorillaBonus: true });
        }
      }
    }
  }
}

/**
 * CP-051 Jackie Welles // Pour One Out for Me:
 * "The first time you play a Blue Unit or Blue Gear each turn, you may decrease a friendly Gig by up to 2. If it becomes a min Gig, draw 1."
 */
export function executeJackiePourOneOutTrigger(state, playerKey, playedCard) {
  if (!state || !playedCard) return;
  const p = state[playerKey];
  if (!p || p.usedJackiePourOneOutThisTurn) return;

  const isBlue = String(playedCard.aspect || '').toLowerCase() === 'blue';
  const cType = String(playedCard.officialType || playedCard.type || '').toUpperCase();
  const isUnitOrGear = cType.includes('UNIT') || cType.includes('GEAR');
  if (!isBlue || !isUnitOrGear) return;

  const jackie =
    (p.legends || []).find((l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-051') ||
    (p.field || []).find((u) => resolveCardId(u) === 'CP-051');
  if (!jackie) return;

  p.usedJackiePourOneOutThisTurn = true;
  if (!p.gigs || p.gigs.length === 0) {
    state.actionLog.unshift(
      `🥃 [Jackie Welles] Jugaste tu primera carta Azul del turno ("${playedCard.name}"), pero no controlas Gigs para reducir.`
    );
    return;
  }

  if (playerKey === 'player') {
    queueTargetSelection(state, {
      actionType: 'ADJUST_GIG',
      sourceCardId: 'CP-051',
      sourceCardName: 'Jackie Welles // Pour One Out for Me',
      sourceCardImage: jackie.image,
      sourceUnitId: jackie.instanceId,
      title: '🥃 JACKIE WELLES // POUR ONE OUT FOR ME',
      prompt: `¡Primera Unidad o Gear Azul del turno ("${playedCard.name}")! Puedes reducir 1 de TUS Gigs en -1 o -2 (si pasa a ser Gig mínimo [valor 1], robas 1 carta):`,
      targetScope: 'FRIENDLY_GIGS',
      canIncrease: false,
      canDecrease: true,
      maxDelta: 2,
      allowZero: true,
      secondaryEffect: 'JACKIE_MIN_GIG_DRAW'
    });
  } else {
    // Bot AI v7.1 (BBG Control):
    // 1. d4 con valor 2 o 3 -> 1 (roba 1 + activa Pyramid Song!)
    // 2. Cualquier Gig aliado con valor 2 o 3 -> 1 (roba 1 + min-Gig!)
    // 3. d4 con valor 4 -> 2 (prepara d4=1 en el siguiente turno!)
    // 4. Gig aliado no emparejado cuyo valor -1 o -2 forme un par de valores para Hanako!
    // 5. En mazos Alt/Towerfall si Street Cred propia >= rival, bajar el mayor Gig no emparejado en -2!
    const myGigs = p.gigs || [];
    const opp = state[playerKey === 'player' ? 'bot' : 'player'];
    const valCounts = new Map();
    myGigs.forEach((g) => valCounts.set(Number(g.value || 0), (valCounts.get(Number(g.value || 0)) || 0) + 1));
    const isPaired = (g) => (valCounts.get(Number(g.value || 0)) || 0) >= 2;

    let chosenGig = null;
    let targetVal = null;

    // Prioridad 1: d4 en 2..3 -> 1
    const d4NearMin = myGigs.find((g) => String(g.die || '').toLowerCase() === 'd4' && (g.value === 2 || g.value === 3));
    if (d4NearMin) {
      chosenGig = d4NearMin;
      targetVal = 1;
    }

    // Prioridad 2: cualquier Gig aliado en 2..3 -> 1 (prefiriendo no romper un par existente si hay opción)
    if (!chosenGig) {
      const nearMins = myGigs.filter((g) => g.value === 2 || g.value === 3);
      const nonPairNear = nearMins.find((g) => !isPaired(g));
      chosenGig = nonPairNear || nearMins[0] || null;
      if (chosenGig) targetVal = 1;
    }

    // Prioridad 3: d4 en 4 -> 2
    if (!chosenGig) {
      const d4Four = myGigs.find((g) => String(g.die || '').toLowerCase() === 'd4' && g.value === 4);
      if (d4Four) {
        chosenGig = d4Four;
        targetVal = 2;
      }
    }

    // Prioridad 4: crear par de valores para Hanako reduciendo -1 o -2 un Gig no emparejado
    if (!chosenGig && myGigs.length >= 2) {
      for (const g of myGigs) {
        if (isPaired(g) || g.value <= 1) continue;
        for (const delta of [2, 1]) {
          const nv = Math.max(1, g.value - delta);
          if (myGigs.some((other) => other !== g && Number(other.value) === nv)) {
            chosenGig = g;
            targetVal = nv;
            break;
          }
        }
        if (chosenGig) break;
      }
    }

    // Prioridad 5: mazo Alt/Towerfall -> bajar Street Cred por debajo del rival sin romper pares
    if (!chosenGig && isBotAltOrTowerfallDeck(p)) {
      const myCred = myGigs.reduce((s, g) => s + Number(g.value || 0), 0);
      const oppCred = (opp?.gigs || []).reduce((s, g) => s + Number(g.value || 0), 0);
      if (myCred >= oppCred) {
        const highUnpaired = [...myGigs]
          .filter((g) => g.value > 1 && !isPaired(g))
          .sort((a, b) => b.value - a.value)[0];
        if (highUnpaired) {
          chosenGig = highUnpaired;
          targetVal = Math.max(1, highUnpaired.value - 2);
        }
      }
    }

    if (chosenGig && targetVal !== null && targetVal < chosenGig.value) {
      const oldVal = chosenGig.value;
      chosenGig.value = targetVal;
      if (targetVal === 1) {
        state.actionLog.unshift(
          `🥃 [Jackie Welles Rival] Reduce su Gig ${String(chosenGig.die).toUpperCase()} de ${oldVal} a 1 (Gig mínimo) y roba 1 carta.`
        );
        drawCards(p, 1, state, 'Jackie Welles Rival');
      } else {
        state.actionLog.unshift(
          `🥃 [Jackie Welles Rival] Reduce su Gig ${String(chosenGig.die).toUpperCase()} de ${oldVal} a ${targetVal}.`
        );
      }
    }
  }
}

/**
 * CP-058 Kerry Eurodyne // Axe, Attitude, Audience:
 * "When you roll in a Gig from your fixer area, you may ignore the result and reroll it once.
 *  When you roll a min or max value on a Gig, draw 1. If it's a d20, draw 3 instead."
 */
export function executeKerryGigRollTrigger(state, playerKey, gigIndex, isAfterReroll = false) {
  if (!state) return;
  const p = state[playerKey];
  if (!p || !p.gigs || !p.gigs[gigIndex]) return;

  const kerry =
    (p.legends || []).find((l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-058') ||
    (p.field || []).find((u) => resolveCardId(u) === 'CP-058');
  if (!kerry) return;

  const gig = p.gigs[gigIndex];
  const dieStr = String(gig.die || 'd20').toLowerCase();
  const maxFace = getGigMaxFace(gig);

  // Paso 1 (antes de repetir tirada): ofrecer al jugador decidir si mantiene o repite tirada 1 vez
  if (!isAfterReroll) {
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'KERRY_REROLL',
        sourceCardId: 'CP-058',
        sourceCardName: 'Kerry Eurodyne // Axe, Attitude, Audience',
        sourceCardImage: kerry.image,
        title: '🎸 KERRY EURODYNE // REPETIR TIRADA DE GIG',
        prompt: `Has sacado un ${gig.value} en tu dado ${dieStr.toUpperCase()} (Mín: 1 / Máx: ${maxFace}). ¿Quieres mantener este resultado o ignorarlo y volver a tirarlo 1 vez? (Si sacas Mín o Máx robas ${dieStr === 'd20' ? '3 cartas' : '1 carta'}).`,
        gigIndex,
        die: dieStr,
        rolledValue: gig.value,
        maxFace
      });
      return;
    } else {
      // Bot AI: si no es mín ni máx y está por debajo de la mitad, repite 1 vez
      if (gig.value !== 1 && gig.value !== maxFace && gig.value < Math.ceil(maxFace / 2)) {
        const oldVal = gig.value;
        const newVal = Math.floor(Math.random() * maxFace) + 1;
        gig.value = newVal;
        state.actionLog.unshift(
          `🎸 [Kerry Eurodyne Rival] Ignora el ${oldVal} en su ${dieStr.toUpperCase()} y vuelve a tirar: ¡obtiene un ${newVal}!`
        );
      }
    }
  }

  // Paso 2 (resultado final): si es valor mínimo (1) o máximo (maxFace), robar 1 (o 3 si es d20)
  if (gig.value === 1 || gig.value === maxFace) {
    const drawCount = dieStr === 'd20' ? 3 : 1;
    const extremumLabel = gig.value === 1 ? 'MÍNIMO (1)' : `MÁXIMO (${maxFace})`;
    state.actionLog.unshift(
      `🎸 [Kerry Eurodyne] ¡Resultado ${extremumLabel} en ${dieStr.toUpperCase()}! ${p.name} roba ${drawCount} carta(s).`
    );
    drawCards(p, drawCount, state, 'Kerry Eurodyne // Axe, Attitude, Audience');
    recordLegendTriggerBanner(state, {
      playerKey,
      phaseLabel: 'FASE DE INICIO · GIG',
      cardId: 'CP-058',
      instanceId: kerry.instanceId,
      cardName: kerry.name || 'Kerry Eurodyne // Axe, Attitude, Audience',
      cardImage: kerry.image || '',
      icon: '🎸',
      summary: `¡Resultado ${extremumLabel} en ${dieStr.toUpperCase()}! ${p.name} roba ${drawCount} carta(s).`,
      accent: '#FCEE0A',
      didResolveEffect: true
    });
  }
}

// =========================================================================
// 1. MOTOR DE PROGRAMAS (34 CARTAS)
// =========================================================================

function isBraindanceProgramCard(card) {
  if (!card) return false;
  const cid = resolveCardId(card);
  const ruleEntry = cid ? CARD_RULES_TEXT[cid] : null;
  if (ruleEntry && Array.isArray(ruleEntry.classification)) {
    if (ruleEntry.classification.some((cls) => /braindance/i.test(String(cls)))) {
      return true;
    }
  }
  const combined = `${card.cardType || ''} ${card.traits || ''} ${Array.isArray(card.classification) ? card.classification.join(' ') : card.classification || ''}`;
  return /\bbraindance\b/i.test(combined);
}

/**
 * CP-057: Judy Álvarez // Braindance Maestro
 * "When you play a BRAINDANCE Program, give a friendly Unit +1 power this turn."
 */
function executeJudyBraindanceTriggers(state, playerKey, programCard) {
  if (!state || !programCard || !isBraindanceProgramCard(programCard)) return;
  const p = state[playerKey];
  if (!p || !(p.field || []).length) return;

  const activeJudys = [
    ...(p.legends || []).filter(
      (l) =>
        l.isFaceUp &&
        !l.isRemovedFromGame &&
        (resolveCardId(l) === 'CP-057' || String(l.slug || '').includes('judy-alvarez-braindance-maestro'))
    ),
    ...(p.field || []).filter(
      (u) => resolveCardId(u) === 'CP-057' || String(u.slug || '').includes('judy-alvarez-braindance-maestro')
    )
  ];

  for (const judy of activeJudys) {
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        effectType: 'BUFF',
        amount: 1,
        targetScope: 'FRIENDLY_UNITS',
        sourceCardId: 'CP-057',
        sourceCardName: 'Judy Álvarez // Braindance Maestro',
        sourceCardImage: judy.image,
        title: '🧠 JUDY ÁLVAREZ // BRAINDANCE (+1 PODER)',
        prompt: `Jugaste el Programa Braindance "${programCard.name}". Selecciona una Unidad amiga para darle +1 de poder este turno:`
      });
    } else {
      const bestUnit = [...(p.field || [])].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      if (bestUnit) {
        bestUnit.currentPower = (bestUnit.currentPower || 0) + 1;
        state.actionLog.unshift(
          `🧠 [Judy Álvarez Rival] Al jugar el Braindance "${programCard.name}", otorga +1 de poder a "${bestUnit.name}" (Poder actual: ${bestUnit.currentPower}).`
        );
      }
    }
  }
}

export function executeProgramEffect(state, playerKey, card) {
  if (!state || !card) return { executed: false };
  const p = state[playerKey];
  const oppKey = playerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const cardId = resolveCardId(card) || card.id || '';
  const cardName = card.name || 'Programa';

  // Disparador pasivo oficial de CP-057 Judy Álvarez // Braindance Maestro al jugar un Braindance
  executeJudyBraindanceTriggers(state, playerKey, card);

  // CP-005: Afterparty at Lizzie's
  // "Adjust a Gig by up to 1. If you control 2 or more Gigs with different values, draw 1."
  if (cardId === 'CP-005') {
    const totalGigs = (p.gigs || []).length + (opp.gigs || []).length;
    if (totalGigs === 0) {
      state.actionLog.unshift(`🎉 [Afterparty at Lizzie's] No hay Gigs en juego para ajustar.`);
      return { executed: true };
    }
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'ADJUST_GIG',
        sourceCardId: 'CP-005',
        sourceCardName: "Afterparty at Lizzie's",
        sourceCardImage: card.image,
        title: "🎉 AFTERPARTY AT LIZZIE'S // AJUSTAR GIG",
        prompt: 'Selecciona cualquier Gig (tuyo o del rival) y elige ajustarlo en +1, -1 o dejarlo igual:',
        maxDelta: 1,
        canIncrease: true,
        canDecrease: true,
        allowZero: true,
        secondaryEffect: 'AFTERPARTY_DRAW'
      });
    } else {
      executeSmartBotAdjustGigByOne(state, playerKey, "Afterparty at Lizzie's Rival", {
        requireDistinctValues: 2,
        allowOpponent: true,
        icon: '🎉'
      });
      const values = (p.gigs || []).map((g) => g.value);
      if (new Set(values).size >= 2) {
        drawCards(p, 1, state, cardName);
      }
    }
    return { executed: true };
  }

  // CP-006: All Is Lost
  // "Trash 3. Add a Unit from among them to your hand."
  if (cardId === 'CP-006') {
    const trashed = trashFromDeck(p, 3, state, cardName);
    const eligibleUnits = trashed.filter((c) => c.officialType === 'UNIT' || c.type?.includes('UNIT'));
    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'TRASH_AND_CHOOSE',
        sourceZone: 'TRASH_FROM_DECK',
        sourceCardId: 'CP-006',
        sourceCardName: 'All Is Lost',
        sourceCardImage: card.image,
        title: '☠️ ALL IS LOST // PROGRAMA',
        prompt: trashed.length > 0
          ? 'Has enviado cartas de tu mazo a la Basura. Selecciona 1 Unidad entre ellas para recuperarla a tu mano:'
          : 'Tu mazo está vacío. No hay cartas que enviar a la Basura.',
        cards: trashed,
        eligibleIds: eligibleUnits.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: eligibleUnits.length > 0 ? 1 : 0,
        filterDescription: 'Solo cartas de tipo Unidad',
        destination: 'HAND'
      };
    } else {
      if (eligibleUnits.length > 0) {
        const [unit] = eligibleUnits;
        const tIdx = p.trash.lastIndexOf(unit);
        if (tIdx !== -1) p.trash.splice(tIdx, 1);
        p.hand.push(unit);
        state.actionLog.unshift(`🔎 [All Is Lost Rival] Recupera la Unidad "${unit.name}" a la mano.`);
      }
    }
    return { executed: true };
  }

  // CP-010: Appetite for Destruction
  // "The next time a friendly Unit wins a fight by 3+ power this turn, it also steals a Gig."
  if (cardId === 'CP-010') {
    p.appetiteForDestructionActive = true;
    state.actionLog.unshift(`🔥 [Appetite for Destruction] Activado: la próxima vez que una unidad gane por 3+ de poder, también robará un Gig.`);
    return { executed: true };
  }

  // CP-013: Bonnie and Clyde
  // "Defeat a rival Unit with power 4 or less. You may defeat 2 instead if a Rival controls at least 2 Gigs more than you."
  if (cardId === 'CP-013') {
    const eligibleUnits = (opp.field || []).filter((u) => getNumericUnitPower(u) <= 4);
    const rivalGigLead = (opp.gigs || []).length - (p.gigs || []).length;
    const canDefeatTwo = rivalGigLead >= 2;
    if (eligibleUnits.length === 0) {
      state.actionLog.unshift(`ℹ️ [Bonnie and Clyde] El rival no tiene unidades con poder 4 o menos.`);
      return { executed: true };
    }
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-013',
        sourceCardName: 'Bonnie and Clyde',
        sourceCardImage: card.image,
        title: canDefeatTwo
          ? '🔫 BONNIE AND CLYDE // DESTRUIR HASTA 2 UNIDADES'
          : '🔫 BONNIE AND CLYDE // DESTRUIR UNIDAD',
        prompt: canDefeatTwo
          ? '¡El rival controla 2+ Gigs más que tú! Selecciona la 1ª unidad rival que deseas destruir (Poder ≤ 4 — podrás destruir hasta 2):'
          : 'Selecciona la unidad rival que deseas destruir (Poder ≤ 4):',
        effectType: 'DEFEAT',
        targetScope: 'RIVAL_UNITS',
        maxPower: 4,
        remainingDefeats: canDefeatTwo ? 1 : 0
      });
    } else {
      const defeatsCount = canDefeatTwo ? Math.min(2, eligibleUnits.length) : 1;
      const sorted = [...eligibleUnits].sort((a, b) => getNumericUnitPower(b) - getNumericUnitPower(a));
      const defeatedNames = [];
      for (let i = 0; i < defeatsCount; i++) {
        const target = sorted[i];
        if (!target) break;
        const idx = opp.field.indexOf(target);
        if (idx !== -1) {
          const [dead] = opp.field.splice(idx, 1);
          sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
          defeatedNames.push(dead.name);
        }
      }
      if (defeatedNames.length > 0) {
        state.actionLog.unshift(
          `💥 [Bonnie and Clyde Rival]${canDefeatTwo && defeatedNames.length > 1 ? ' (¡+2 Gigs de ventaja rival!)' : ''} Destruye a ${defeatedNames.map((n) => `"${n}"`).join(' y ')}.`
        );
      }
    }
    return { executed: true };
  }

  // CP-014: Bootleg Black Sapphire Show
  // "Sell the top card of your deck. If you control a Gig with an even value and a Gig with an odd value, draw 2."
  if (cardId === 'CP-014' || cardName.includes('Black Sapphire')) {
    if (p.deck && p.deck.length > 0) {
      const topCard = p.deck.shift();
      if (!p.eddies) p.eddies = [];
      p.eddies.push({ ...topCard, isSpent: false, soldAtTurn: state.turnNumber });
      state.actionLog.unshift(`💰 [${cardName}] Vende "${topCard.name}" a la Zona de Eddies (+1 €$).`);
    }
    const hasEven = (p.gigs || []).some((g) => typeof g.value === 'number' && g.value % 2 === 0);
    const hasOdd = (p.gigs || []).some((g) => typeof g.value === 'number' && g.value % 2 !== 0);
    if (hasEven && hasOdd) {
      drawCards(p, 2, state, cardName);
    } else {
      state.actionLog.unshift(`ℹ️ [${cardName}] No se cumplió la condición de tener un Gig par y un Gig impar.`);
    }
    return { executed: true };
  }

  // CP-016: Carnage at the Colosseum
  // "Defeat a rival Unit with less power than a friendly Unit."
  if (cardId === 'CP-016') {
    const maxFriendlyPower = Math.max(0, ...(p.field || []).map((u) => u.currentPower || 0));
    const eligible = (opp.field || []).filter((u) => (u.currentPower || 0) < maxFriendlyPower);
    if (eligible.length === 0) {
      state.actionLog.unshift(`ℹ️ [Carnage at the Colosseum] No hay unidades rivales con menor poder que tus unidades.`);
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-016',
        sourceCardName: 'Carnage at the Colosseum',
        sourceCardImage: card.image,
        title: '⚔️ CARNAGE AT THE COLOSSEUM // DESTRUIR UNIDAD',
        prompt: `Selecciona la unidad rival a destruir (Poder < ${maxFriendlyPower}):`,
        effectType: 'DEFEAT',
        targetScope: 'RIVAL_UNITS',
        maxPower: Math.max(0, maxFriendlyPower - 1)
      });
    } else {
      const target = [...eligible].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const idx = opp.field.indexOf(target);
      if (idx !== -1) {
        const [dead] = opp.field.splice(idx, 1);
        sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
        state.actionLog.unshift(`⚔️ [Carnage at the Colosseum Rival] Destruye a tu unidad "${dead.name}".`);
      }
    }
    return { executed: true };
  }

  // CP-018: Chrome Reverie
  // "A rival Unit can't attack until your next turn. If you control a min Gig, you may Call a Legend for free."
  if (cardId === 'CP-018') {
    const eligibleUnits = opp.field || [];
    if (eligibleUnits.length === 0) {
      state.actionLog.unshift(`🛑 [Chrome Reverie] El rival no tiene unidades en campo para congelar.`);
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-018',
        sourceCardName: 'Chrome Reverie',
        sourceCardImage: card.image,
        title: '🛑 CHROME REVERIE // BLOQUEAR ATAQUE',
        prompt: 'Selecciona una unidad rival: no podrá atacar hasta tu próximo turno:',
        effectType: 'FREEZE',
        targetScope: 'RIVAL_UNITS'
      });
    } else {
      const target = [...eligibleUnits].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const casterIsActive = state.activePlayer === playerKey;
      target.cannotAttackUntilNextTurn = true;
      target.frozenAtTurn = state.turnNumber;
      target.cannotAttackUntilTurn = state.turnNumber + (casterIsActive ? 2 : 1);
      target.frozenByPlayerKey = playerKey;
      state.actionLog.unshift(`🛑 [Chrome Reverie Rival] "${target.name}" no podrá atacar hasta su próximo turno.`);
    }

    const hasMinGig = (p.gigs || []).some((g) => Number(g.value) === 1);
    const faceDownLegends = (p.legends || []).filter(
      (l) => !l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
    );
    if (hasMinGig && !p.hasCalledLegendThisTurn && faceDownLegends.length > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'CALL_LEGEND_FREE',
          sourceCardId: 'CP-018',
          sourceCardName: 'Chrome Reverie',
          sourceCardImage: card.image,
          title: '👑 CHROME REVERIE // CALL GRATIS',
          prompt:
            '¡Controlas un Gig mínimo (valor 1)! Haz clic en la Leyenda boca abajo que quieras llamar GRATIS (o pulsa OMITIR):',
          allowSkip: true
        });
      } else {
        const faceDownLegend = faceDownLegends[0];
        faceDownLegend.isFaceUp = true;
        p.hasCalledLegendThisTurn = true;
        state.actionLog.unshift(
          `👑 [Chrome Reverie Rival] ¡Condición de Gig mínimo! Llama gratis a su Leyenda "${faceDownLegend.name}".`
        );
        executeCallLegendTrigger(state, 'bot', faceDownLegend);
      }
    } else if (hasMinGig && p.hasCalledLegendThisTurn && faceDownLegends.length > 0) {
      state.actionLog.unshift(
        `👑 [Chrome Reverie] Controlas un Gig mínimo, pero ya llamaste a 1 Leyenda este turno (límite: 1/turno).`
      );
    }
    return { executed: true };
  }

  // CP-020: Corporate Surveillance
  // "Spend a rival Unit with cost 4 or less."
  if (cardId === 'CP-020') {
    const eligible = (opp.field || []).filter((u) => !u.isSpent && getNumericCost(u) <= 4);
    if (eligible.length === 0) {
      state.actionLog.unshift(`👁️ [Corporate Surveillance] El rival no tiene unidades listas con coste ≤ 4.`);
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-020',
        sourceCardName: 'Corporate Surveillance',
        sourceCardImage: card.image,
        title: '👁️ CORPORATE SURVEILLANCE // GIRAR UNIDAD RIVAL',
        prompt: 'Selecciona una unidad rival lista (coste ≤ 4) para girarla (Spend):',
        effectType: 'SPEND',
        targetScope: 'RIVAL_UNITS',
        maxCost: 4,
        onlyReady: true
      });
    } else {
      // Bot AI v7: priorizar Blockers listos si el Bot tiene atacantes, y si no la mayor amenaza (poder + Gears)
      const botHasReadyAtt = (p.field || []).some((u) => !u.isSpent && !u.isLagging);
      const scoreTarget = (u) => {
        const isBlk = /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''} ${u.ability || ''} ${(u.gear || []).map((g) => g.keywords || g.rulesText || '').join(' ')}`);
        return (u.currentPower || 0) * 3 + (u.gear || []).length * 6 + (isBlk && botHasReadyAtt ? 40 : 0);
      };
      const target = [...eligible].sort((a, b) => scoreTarget(b) - scoreTarget(a))[0];
      target.isSpent = true;
      state.actionLog.unshift(`👁️ [Corporate Surveillance Rival] Gira (Spend) a tu unidad "${target.name}".`);
    }
    return { executed: true };
  }

  // CP-021: Cyberpsychosis
  // "QUICK Give an equipped Unit +3 power this turn for each of its equipped Gears."
  if (cardId === 'CP-021') {
    const eligible = (p.field || []).filter((u) => u.gear && u.gear.length > 0);
    if (eligible.length === 0) {
      state.actionLog.unshift(`⚡ [Cyberpsychosis] No controlas ninguna unidad equipada con Gear.`);
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-021',
        sourceCardName: 'Cyberpsychosis',
        sourceCardImage: card.image,
        title: '⚡ CYBERPSYCHOSIS // +3 POR GEAR',
        prompt: 'Selecciona una unidad equipada para otorgarle +3 de poder por cada Gear equipado:',
        effectType: 'BUFF_PER_GEAR',
        multiplier: 3,
        targetScope: 'FRIENDLY_UNITS',
        onlyEquipped: true
      });
    } else {
      const target = [...eligible].sort((a, b) => (b.gear?.length || 0) - (a.gear?.length || 0))[0];
      const bonus = target.gear.length * 3;
      target.currentPower = getNumericUnitPower(target) + bonus;
      state.actionLog.unshift(`⚡ [Cyberpsychosis Rival] "${target.name}" gana +${bonus} de poder este turno.`);
    }
    return { executed: true };
  }

  // CP-025: Detonate
  // "QUICK Defeat a rival Gear with power 2 or less."
  if (cardId === 'CP-025' || cardName.toLowerCase() === 'detonate') {
    const getGearPow = (g) => {
      if (!g) return 0;
      if (typeof g.powerBonus === 'number' && !Number.isNaN(g.powerBonus)) return g.powerBonus;
      if (typeof g.parsedPower === 'number' && !Number.isNaN(g.parsedPower)) return g.parsedPower;
      const m = String(g.powerVal ?? g.power ?? '0').match(/\d+/);
      return m ? parseInt(m[0], 10) : 0;
    };
    const eligibleRivalGears = [];
    (opp.field || []).forEach((u) => {
      (u.gear || []).forEach((g) => {
        if (getGearPow(g) <= 2) {
          eligibleRivalGears.push({ gear: g, host: u, isLegend: false, pow: getGearPow(g) });
        }
      });
    });
    (opp.legends || []).forEach((l) => {
      (l.gear || []).forEach((g) => {
        if (getGearPow(g) <= 2) {
          eligibleRivalGears.push({ gear: g, host: l, isLegend: true, pow: getGearPow(g) });
        }
      });
    });

    if (eligibleRivalGears.length === 0) {
      state.actionLog.unshift(`ℹ️ [Detonate] No se encontraron Gears rivales con poder 2 o menos.`);
      return { executed: true };
    }

    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_GEAR',
        targetScope: 'RIVAL_GEARS',
        maxGearPower: 2,
        sourceCardId: 'CP-025',
        sourceCardName: 'Detonate',
        sourceCardImage: card.image,
        title: '💥 DETONATE // DESTRUIR GEAR RIVAL (PODER ≤ 2)',
        prompt: 'Selecciona el Gear rival (poder 2 o menos) que deseas destruir:'
      });
    } else {
      // Bot AI: priorizar Gears de alto impacto (Overwatch, Satori, Zetatech Faceplate, Sandevistan) o equipados en la unidad atacante actual
      const attackerId = state.pendingReaction?.attackerUnitId || null;
      const scoreGearDanger = (entry) => {
        const gid = resolveCardId(entry.gear);
        let sc = (entry.pow || 0) * 12;
        if (attackerId && entry.host?.instanceId === attackerId) sc += 45; // Truco Quick en mitad del ataque!
        if (gid === 'CP-089') sc += 38; // Overwatch
        if (gid === 'CP-116') sc += 34; // Satori
        if (gid === 'CP-151') sc += 30; // Zetatech Faceplate
        if (gid === 'CP-114') sc += 28; // Sandevistan
        if (gid === 'CP-004') sc += 20; // Adrenaline Converter
        if (gid === 'CP-103') sc += 18; // Riot Shield (Blocker)
        if (!entry.isLegend && (entry.host?.currentPower || 0) >= 10 && (entry.host?.currentPower || 0) - (entry.pow || 0) < 10) {
          sc += 35; // Baja al rival de 2 Gigs a 1 Gig!
        }
        return sc;
      };
      eligibleRivalGears.sort((a, b) => scoreGearDanger(b) - scoreGearDanger(a));
      const chosen = eligibleRivalGears[0];
      const gIdx = (chosen.host.gear || []).indexOf(chosen.gear);
      if (gIdx !== -1) {
        const [deadGear] = chosen.host.gear.splice(gIdx, 1);
        if (!chosen.isLegend && chosen.pow > 0) {
          chosen.host.currentPower = Math.max(0, getNumericUnitPower(chosen.host) - chosen.pow);
        }
        if (!opp.trash) opp.trash = [];
        opp.trash.push(deadGear);
        state.actionLog.unshift(
          `💥 [Detonate Rival] Destruye tu Gear "${deadGear.name}" de "${chosen.host.name}"${!chosen.isLegend && chosen.pow > 0 ? ` (Fuerza actual: ${chosen.host.currentPower})` : ''}.`
        );
      }
    }
    return { executed: true };
  }

  // CP-028: (Don't Fear) The Reaper
  // "Spend all rival Units. Then, defeat a spent Unit."
  if (cardId === 'CP-028') {
    (opp.field || []).forEach((u) => (u.isSpent = true));
    state.actionLog.unshift(`💀 [(Don't Fear) The Reaper] Gira a todas las unidades rivales.`);
    const spentOpp = (opp.field || []).filter((u) => u.isSpent);
    if (spentOpp.length > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-028',
          sourceCardName: "(Don't Fear) The Reaper",
          sourceCardImage: card.image,
          title: "💀 (DON'T FEAR) THE REAPER // DESTRUIR GIRADA",
          prompt: 'Todas las unidades rivales están giradas. Elige la unidad girada que deseas destruir:',
          effectType: 'DEFEAT',
          targetScope: 'RIVAL_UNITS',
          onlySpent: true
        });
      } else {
        const target = [...spentOpp].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        const idx = opp.field.indexOf(target);
        if (idx !== -1) {
          const [dead] = opp.field.splice(idx, 1);
          sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
          state.actionLog.unshift(`💀 [(Don't Fear) The Reaper Rival] Destruye a tu unidad girada "${dead.name}".`);
        }
      }
    }
    return { executed: true };
  }

  // CP-036: Floor It!
  // "QUICK Give a rival Unit -1 power this turn. Draw 1."
  if (cardId === 'CP-036') {
    const oppUnits = opp.field || [];
    if (oppUnits.length > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-036',
          sourceCardName: 'Floor It!',
          sourceCardImage: card.image,
          title: '🏎️ FLOOR IT! // -1 PODER A UNIDAD RIVAL',
          prompt: 'Haz clic en la Unidad rival a la que deseas reducir -1 de poder este turno:',
          effectType: 'DEBUFF',
          amount: 1,
          targetScope: 'RIVAL_UNITS'
        });
      } else {
        // Bot AI v7: en Reacción apuntar SIEMPRE al atacante actual; en turno propio, a quien cambia combate con -1
        const reactAttId = state.pendingReaction?.attackerUnitId || null;
        const reactAtt = reactAttId ? oppUnits.find((u) => u.instanceId === reactAttId) : null;
        let target = reactAtt || null;
        if (!target) {
          const myReady = (p.field || []).filter((u) => !u.isSpent && !u.isLagging);
          const flipCandidate = oppUnits.find((eu) =>
            myReady.some((mu) => (eu.currentPower || 0) === (mu.currentPower || 0) || (eu.currentPower || 0) === (mu.currentPower || 0) + 1)
          );
          target =
            flipCandidate ||
            oppUnits.find((eu) => (eu.currentPower || 0) === 10) ||
            [...oppUnits].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        }
        target.currentPower = Math.max(0, (target.currentPower || 1) - 1);
        state.actionLog.unshift(`🏎️ [Floor It! Rival] Reduce el poder de tu unidad "${target.name}" en 1.`);
      }
    }
    drawCards(p, 1, state, cardName);
    return { executed: true };
  }

  // CP-037: Fool on the Hill
  // "Reveal the top 2 cards of your deck. A Rival chooses whether you add them to your hand or trash them. If you trash them, draw 2."
  if (cardId === 'CP-037') {
    const top2 = (p.deck || []).splice(0, Math.min(2, p.deck?.length || 0));
    if (top2.length === 0) {
      state.actionLog.unshift(`🃏 [Fool on the Hill] El mazo está vacío; no hay cartas que revelar.`);
      return { executed: true };
    }

    const revealedNames = top2.map((c) => c.name).join(', ');

    const rivalKey = playerKey === 'player' ? 'bot' : 'player';
    if (isHumanSide(state, rivalKey)) {
      // El Rival es humano (en IA cuando lanza el bot, o en PvP para ambos jugadores): abrimos el selector modal al rival
      state.actionLog.unshift(
        `🃏 [Fool on the Hill] ${p.name} revela las ${top2.length} primeras cartas de su mazo: ${revealedNames}. ¡${opp.name} debe elegir si se las queda o las envía al Trash!`
      );
      state.pendingModalChoice = {
        playerKey: rivalKey,
        sourceCardId: 'CP-037',
        sourceCardName: 'Fool on the Hill',
        sourceCardImage: card.image,
        title: '🃏 FOOL ON THE HILL // ELIGE COMO RIVAL',
        prompt:
          `${p.name} reveló las 2 primeras cartas de su mazo. Elige si las añade a su mano o las envía a su Basura (si las descartas, robará 2 cartas ocultas):`,
        revealedCards: top2,
        options: [
          {
            id: 'FOOL_BOT_ADD_HAND',
            title: `AÑADIR A SU MANO (${top2.map((c) => String(c.name || '').split('//')[0].trim()).join(', ')})`,
            description: 'El rival añade estas cartas reveladas directamente a su mano.',
            isEligible: true
          },
          {
            id: 'FOOL_BOT_TRASH',
            title: 'ENVIAR A LA BASURA (TRASH THEM)',
            description: 'Descarta estas cartas reveladas al Trash del rival y luego el rival roba 2 cartas nuevas.',
            isEligible: true
          }
        ]
      };
      return { executed: true };
    } else {
      // Tú jugaste Fool on the Hill: revelas las 2 cartas y el Bot (tu Rival) decide estratégicamente
      state.actionLog.unshift(
        `🃏 [Fool on the Hill] Revelas las ${top2.length} primeras cartas de tu mazo: ${revealedNames}.`
      );
      const threatScore = top2.reduce((sum, c) => {
        const cost = Number(c.parsedCost ?? c.costNum ?? 2);
        const pow = Number(c.parsedPower ?? 0);
        const isHighImpact = cost >= 4 || pow >= 5 || /destroy|bottom-deck|steal|defeat/i.test(getCardRulesText(c));
        return sum + cost + (isHighImpact ? 3 : 0);
      }, 0);
      const botPrefersTrash = threatScore >= 9;

      if (botPrefersTrash) {
        if (!p.trash) p.trash = [];
        p.trash.push(...top2);
        state.actionLog.unshift(
          `🤖 [Fool on the Hill] El rival decide ENVIAR AL TRASH las cartas reveladas (${revealedNames}). Robas 2 cartas nuevas.`
        );
        drawCards(p, 2, state, cardName);
      } else {
        if (!p.hand) p.hand = [];
        top2.forEach((c) => {
          c.isJustDrawn = true;
          c.justDrawnKind = 'extra';
        });
        p.hand.push(...top2);
        state.actionLog.unshift(
          `🤖 [Fool on the Hill] El rival decide AÑADIR A TU MANO las cartas reveladas: ${revealedNames}.`
        );
      }
      return { executed: true };
    }
  }

  // CP-043: Gunpoint Diplomacy
  // "Give a friendly Unit +3 power this turn and may attack ready Units."
  if (cardId === 'CP-043') {
    if ((p.field || []).length > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-043',
          sourceCardName: 'Gunpoint Diplomacy',
          sourceCardImage: card.image,
          title: '🔫 GUNPOINT DIPLOMACY // +3 Y ATACA LISTAS',
          prompt: 'Selecciona una unidad amiga para darle +3 de poder este turno y poder atacar unidades enderezadas:',
          effectType: 'GUNPOINT_BUFF',
          amount: 3,
          targetScope: 'FRIENDLY_UNITS'
        });
      } else {
        const target = [...p.field].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        target.currentPower = (target.currentPower || 0) + 3;
        target.canAttackReadyUnits = true;
        state.actionLog.unshift(`🔫 [Gunpoint Diplomacy Rival] "${target.name}" gana +3 de poder y puede atacar unidades enderezadas.`);
      }
    }
    return { executed: true };
  }

  // CP-048: Industrial Assembly
  // "Increase a Gig by up to 4. If you control a Gig with 8+ value, draw 1."
  if (cardId === 'CP-048') {
    const totalGigs = (p.gigs || []).length + (opp.gigs || []).length;
    if (totalGigs === 0) {
      state.actionLog.unshift(`🏭 [Industrial Assembly] No hay Gigs en juego.`);
      return { executed: true };
    }
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'ADJUST_GIG',
        sourceCardId: 'CP-048',
        sourceCardName: 'Industrial Assembly',
        sourceCardImage: card.image,
        title: '🏭 INDUSTRIAL ASSEMBLY // AUMENTAR GIG',
        prompt: 'Selecciona cualquier Gig (tuyo o del rival) para aumentar su valor en hasta +4 (o déjalo igual):',
        maxDelta: 4,
        canIncrease: true,
        canDecrease: false,
        allowZero: true,
        secondaryEffect: 'INDUSTRIAL_DRAW'
      });
    } else {
      if (p.gigs && p.gigs.length > 0) {
        const bestGig = [...p.gigs].sort((a, b) => (getGigMaxFace(b) - b.value) - (getGigMaxFace(a) - a.value))[0];
        const oldVal = bestGig.value;
        bestGig.value = Math.min(getGigMaxFace(bestGig), (bestGig.value || 1) + 4);
        state.actionLog.unshift(`🏭 [Industrial Assembly Rival] Aumenta el Gig ${String(bestGig.die).toUpperCase()} de ${oldVal} a ${bestGig.value}.`);
      }
      if ((p.gigs || []).some((g) => g.value >= 8)) {
        drawCards(p, 1, state, cardName);
      }
    }
    return { executed: true };
  }

  // CP-062: Les Éléments
  // "Bottom-deck a Rival's lowest-power Unit."
  if (cardId === 'CP-062') {
    if ((opp.field || []).length > 0) {
      const minPow = Math.min(...opp.field.map((u) => u.currentPower || 0));
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-062',
          sourceCardName: 'Les Éléments',
          sourceCardImage: card.image,
          title: '🌊 LES ÉLÉMENTS // FONDO DEL MAZO',
          prompt: `Selecciona la unidad rival con menor poder (Poder ${minPow}) para enviarla al fondo de su mazo:`,
          effectType: 'BOTTOM_DECK',
          targetScope: 'RIVAL_UNITS',
          maxPower: minPow
        });
      } else {
        const idx = opp.field.findIndex((u) => (u.currentPower || 0) === minPow);
        if (idx !== -1) {
          const [lowest] = opp.field.splice(idx, 1);
          sendUnitToBottomDeck(opp, lowest, state);
          state.actionLog.unshift(`🌊 [Les Éléments Rival] Envía a tu unidad "${lowest.name}" (menor poder) al fondo de tu mazo.`);
        }
      }
    }
    return { executed: true };
  }

  // CP-063: Live With the Aftermath
  // "Each player defeats one of their Units."
  if (cardId === 'CP-063' || cardName.includes('Aftermath')) {
    if (playerKey === 'player') {
      if ((p.field || []).length > 0) {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-063',
          sourceCardName: 'Live With the Aftermath',
          sourceCardImage: card.image,
          title: '💀 LIVE WITH THE AFTERMATH // SACRIFICIO',
          prompt: 'Elige una de TUS unidades para destruirla (el rival destruirá una de las suyas):',
          effectType: 'DEFEAT',
          targetScope: 'FRIENDLY_UNITS'
        });
      }
      if ((opp.field || []).length > 0) {
        const weakest = [...opp.field].sort((a, b) => (a.currentPower || 0) - (b.currentPower || 0))[0];
        const idx = opp.field.indexOf(weakest);
        if (idx !== -1) {
          const [deadRival] = opp.field.splice(idx, 1);
          sendDefeatedUnitToGraveyardOrExile(opp, deadRival, state);
          state.actionLog.unshift(`💀 [Live With the Aftermath] El rival destruye a su unidad "${deadRival.name}".`);
        }
      }
    } else {
      if ((p.field || []).length > 0) {
        const weakest = [...p.field].sort((a, b) => (a.currentPower || 0) - (b.currentPower || 0))[0];
        const idx = p.field.indexOf(weakest);
        if (idx !== -1) {
          const [deadBot] = p.field.splice(idx, 1);
          sendDefeatedUnitToGraveyardOrExile(p, deadBot, state);
          state.actionLog.unshift(`💀 [Live With the Aftermath Rival] El rival destruye a su unidad "${deadBot.name}".`);
        }
      }
      if ((opp.field || []).length > 0) {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-063',
          sourceCardName: 'Live With the Aftermath',
          sourceCardImage: card.image,
          title: '💀 LIVE WITH THE AFTERMATH // ELIGE TU UNIDAD',
          prompt: 'El rival jugó Live With the Aftermath. Elige una de TUS unidades para destruirla:',
          effectType: 'DEFEAT',
          targetScope: 'FRIENDLY_UNITS'
        });
      }
    }
    return { executed: true };
  }

  // CP-074: Memory Relapse
  // "Spend a rival Unit. It can't ready until your next turn. If your Street Cred is an even number, draw 1."
  if (cardId === 'CP-074') {
    const oppUnits = opp.field || [];
    if (oppUnits.length === 0) {
      state.actionLog.unshift(`🧠 [Memory Relapse] El rival no tiene unidades en el campo.`);
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-074',
        sourceCardName: 'Memory Relapse',
        sourceCardImage: card.image,
        title: '🧠 MEMORY RELAPSE // GIRAR Y BLOQUEAR UNIDAD RIVAL',
        prompt: 'Selecciona una Unidad rival para girarla (no podrá enderezarse hasta tu próximo turno):',
        effectType: 'SPEND',
        cannotReady: true,
        targetScope: 'RIVAL_UNITS'
      });
    } else {
      // Bot AI v7: priorizar Blockers listos cuando vamos a atacar, o la mayor amenaza con Gears
      const botHasReadyAtt = (p.field || []).some((u) => !u.isSpent && !u.isLagging);
      const scoreTarget = (u) => {
        const isBlk = /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''} ${u.ability || ''} ${(u.gear || []).map((g) => g.keywords || g.rulesText || '').join(' ')}`);
        return (u.currentPower || 0) * 3.5 + (u.gear || []).length * 7 + (!u.isSpent ? 10 : 0) + (!u.isSpent && isBlk && botHasReadyAtt ? 38 : 0);
      };
      const target = [...oppUnits].sort((a, b) => scoreTarget(b) - scoreTarget(a))[0];
      const casterIsActive = state.activePlayer === playerKey;
      target.isSpent = true;
      target.cannotReadyUntilNextTurn = true;
      target.cannotReadyUntilTurn = state.turnNumber + (casterIsActive ? 2 : 1);
      target.cannotReadyByPlayerKey = playerKey;
      state.actionLog.unshift(`🧠 [Memory Relapse Rival] Gira a "${target.name}" (no podrá enderezarse hasta su próximo turno).`);
    }
    const streetCred = (p.gigs || []).reduce((sum, g) => sum + (g.value || 0), 0);
    if (streetCred % 2 === 0) {
      drawCards(p, 1, state, cardName);
    }
    return { executed: true };
  }

  // CP-085: Nocturne Op55N1
  // "Choose one effect. Draw 2. // A Unit can't attack until your next turn."
  if (cardId === 'CP-085') {
    const hasRivalUnits = (opp.field || []).length > 0;
    if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-085',
        sourceCardName: 'Nocturne Op55N1',
        sourceCardImage: card.image,
        title: '🎶 NOCTURNE OP55N1 // PROGRAMA: ELIGE UN EFECTO',
        prompt: 'Elige uno de los efectos oficiales del Programa Nocturne Op55N1:',
        options: [
          {
            id: 'NOCTURNE_DRAW_2',
            title: 'ROBAR 2 CARTAS',
            description: 'Roba 2 cartas de tu mazo a tu mano.',
            isEligible: (p.deck || []).length > 0,
            ineligibleReason: 'Tu mazo está vacío.'
          },
          {
            id: 'NOCTURNE_FREEZE_RIVAL',
            title: 'CONGELAR UNIDAD RIVAL',
            description: 'Una unidad rival no puede atacar hasta tu próximo turno.',
            isEligible: hasRivalUnits,
            ineligibleReason: 'El rival no tiene unidades en su campo de batalla.'
          }
        ]
      };
    } else {
      // Bot AI v7.2:
      // 1. Modo GO SOLO -2 €$ (ej. bajar V // Corporate Exile por 3 €$ o Smasher por 7 €$) si habilita un Go Solo decisivo este turno!
      // 2. Modo Congelar si una amenaza gigante amenaza victoria próxima y faltan Blockers.
      // 3. Por defecto: Robar 2 cartas.
      const unfrozenOpp = (opp.field || []).filter((u) => !u.cannotAttackUntilNextTurn);
      const biggestThreat = [...unfrozenOpp].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const botReadyBlockers = (p.field || []).filter((u) => !u.isSpent && /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`)).length;
      const openNow =
        Number(p.floatingEddies || 0) +
        (p.eddies || []).filter((e) => !e.isSpent).length +
        (p.legends || []).filter((l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame).length;
      const goSoloCandidate = (p.legends || []).find((l) => {
        if (!l.isFaceUp || l.isOnField || l.isRemovedFromGame) return false;
        const kw = `${l.keywords || ''} ${l.rulesText || ''} ${l.ability || ''}`.toLowerCase();
        if (!kw.includes('go solo')) return false;
        const baseC = Number(l.parsedCost ?? l.costNum ?? parseInt(String(l.cost || '').replace(/\D/g, ''), 10)) || 0;
        if (baseC <= 0) return false;
        const discounted = Math.max(1, baseC - 2);
        return openNow < baseC && openNow >= discounted;
      });
      const shouldDiscountGoSolo =
        Boolean(goSoloCandidate) &&
        ((opp.gigs || []).length >= 5 || (p.gigs || []).length >= 5 || (opp.field || []).some((u) => u.isSpent && (u.currentPower || 0) >= 5));

      const urgentFreeze =
        (biggestThreat && (opp.gigs || []).length >= 5 && (biggestThreat.currentPower || 0) >= 6 && botReadyBlockers === 0) ||
        ((p.deck || []).length < 2 && Boolean(biggestThreat));

      if (shouldDiscountGoSolo && !urgentFreeze) {
        p.goSoloDiscountThisTurn = (p.goSoloDiscountThisTurn || 0) + 2;
        state.actionLog.unshift(
          `🎶 [Nocturne Op55N1 Rival] Reduce en -2 €$ el coste de GO SOLO este turno (listo para "${goSoloCandidate.name}").`
        );
      } else if (urgentFreeze && biggestThreat) {
        const casterIsActive = state.activePlayer === playerKey;
        biggestThreat.cannotAttackUntilNextTurn = true;
        biggestThreat.frozenAtTurn = state.turnNumber;
        biggestThreat.cannotAttackUntilTurn = state.turnNumber + (casterIsActive ? 2 : 1);
        biggestThreat.frozenByPlayerKey = playerKey;
        state.actionLog.unshift(`🎶 [Nocturne Op55N1 Rival] Congela a "${biggestThreat.name}": no podrá atacar hasta su próximo turno.`);
      } else {
        drawCards(p, 2, state, cardName);
      }
    }
    return { executed: true };
  }

  // CP-088: Over the Edge
  // "Defeat a Unit with power equal to or less than the value of a friendly d20."
  if (cardId === 'CP-088') {
    const d20 = (p.gigs || []).find((g) => g.die.toLowerCase() === 'd20') || p.gigs?.[0];
    const maxVal = d20 ? d20.value || 0 : 0;
    const eligibleUnits = (opp.field || []).filter((u) => (u.currentPower || 0) <= maxVal);

    if (eligibleUnits.length === 0) {
      state.actionLog.unshift(`ℹ️ [Over the Edge] No hay unidades rivales con poder <= ${maxVal} (d20).`);
      return { executed: true };
    }

    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-088',
        sourceCardName: 'Over the Edge',
        sourceCardImage: card.image,
        title: '💥 OVER THE EDGE // DESTRUIR UNIDAD',
        prompt: `Selecciona la unidad rival que deseas destruir (Poder ≤ ${maxVal}):`,
        effectType: 'DEFEAT',
        targetScope: 'RIVAL_UNITS',
        maxPower: maxVal
      });
    } else {
      const target = [...eligibleUnits].sort((a,b) => b.currentPower - a.currentPower)[0];
      const idx = opp.field.indexOf(target);
      const [dead] = opp.field.splice(idx, 1);
      if (!opp.trash) opp.trash = [];
      opp.trash.push(dead);
      state.actionLog.unshift(`💥 [Over the Edge Rival] Destruye a tu unidad "${dead.name}".`);
    }
    return { executed: true };
  }

  // CP-094: Peace Offering
  // "You may set a Gig's value to the value of another Gig. Then, if you control a value-pair, draw 1."
  if (cardId === 'CP-094') {
    const totalGigs = (p.gigs || []).length + (opp.gigs || []).length;
    if (totalGigs < 2) {
      state.actionLog.unshift(`🕊️ [Peace Offering] No hay suficientes Gigs en juego (se requieren al menos 2 Gigs en total entre ambos jugadores).`);
      return { executed: true };
    }

    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'PEACE_OFFERING',
        sourceCardId: 'CP-094',
        sourceCardName: 'Peace Offering',
        sourceCardImage: card.image,
        title: '🕊️ PEACE OFFERING // PROGRAMA: COPIAR VALOR DE GIG',
        prompt: 'PASO 1 DE 2: Haz clic en el Gig (dado) cuyo valor deseas MODIFICAR (puede ser tu Gig o del rival):',
        step: 1,
        targetScope: 'ALL_GIGS',
        selectedTargetGig: null
      });
    } else {
      // Bot AI v7.1:
      // - En mazos Alt/Towerfall (BBG Control): si existe un Gig con valor 1 en mesa, copiar ese 1 sobre
      //   su d4 (>1) o sobre su Gig más alto no emparejado -> crea par [1,1], roba 1, activa Alt/Hanako/Pyramid y baja Street Cred!
      // - En mazos estándar: priorizar crear un par propio maximizando Street Cred para robar 1 carta.
      const allFriendly = p.gigs || [];
      const allRival = opp.gigs || [];
      let targetGig = null;
      let sourceGig = null;

      const allGigs = [...allFriendly, ...allRival];
      const valCounts = new Map();
      allFriendly.forEach((g) => valCounts.set(Number(g.value || 0), (valCounts.get(Number(g.value || 0)) || 0) + 1));
      const isPaired = (g) => (valCounts.get(Number(g.value || 0)) || 0) >= 2;
      const alreadyHasPair = new Set(allFriendly.map((g) => Number(g.value))).size < allFriendly.length;
      const isAltDeck = isBotAltOrTowerfallDeck(p);

      if (isAltDeck) {
        const anyOneSource = allFriendly.find((g) => Number(g.value) === 1) || allRival.find((g) => Number(g.value) === 1);
        if (anyOneSource) {
          // 1. Priorizar copiar 1 sobre propio d4 > 1 (enciende Pyramid Song + Alt + posible par [1,1]!)
          const d4Above1 = allFriendly.find(
            (g) => g !== anyOneSource && String(g.die || '').toLowerCase() === 'd4' && Number(g.value) > 1
          );
          if (d4Above1) {
            targetGig = d4Above1;
            sourceGig = anyOneSource;
          } else {
            // 2. Copiar 1 sobre el Gig aliado más alto no emparejado (crea par [1,1] + hunde Street Cred para Towerfall!)
            const highNonPair = [...allFriendly]
              .filter((g) => g !== anyOneSource && Number(g.value) > 1 && !isPaired(g))
              .sort((a, b) => (b.value || 0) - (a.value || 0))[0];
            const fallbackHigh = [...allFriendly]
              .filter((g) => g !== anyOneSource && Number(g.value) > 1)
              .sort((a, b) => (b.value || 0) - (a.value || 0))[0];
            if (highNonPair || fallbackHigh) {
              targetGig = highNonPair || fallbackHigh;
              sourceGig = anyOneSource;
            }
          }
        } else if (!alreadyHasPair && allFriendly.length >= 2) {
          // Si no hay ningún 1 aún, crear el par MÁS BAJO posible (copia el menor valor sobre el mayor Gig aliado!)
          const sortedLow = [...allFriendly].sort((a, b) => (a.value || 0) - (b.value || 0));
          sourceGig = sortedLow[0];
          targetGig = sortedLow[sortedLow.length - 1];
        }
      }

      if (!targetGig && !alreadyHasPair && allFriendly.length >= 2) {
        // Buscar la pareja más rentable (mayor ganancia de Street Cred que cree par propio)
        let bestPairGain = -999;
        for (const ownT of allFriendly) {
          const maxF = getGigMaxFace(ownT);
          for (const ownS of allFriendly) {
            if (ownS === ownT) continue;
            const sv = Number(ownS.value || 1);
            if (sv <= maxF) {
              const gain = sv - Number(ownT.value || 1);
              if (gain > bestPairGain) {
                bestPairGain = gain;
                targetGig = ownT;
                sourceGig = ownS;
              }
            }
          }
        }
      }

      if (!targetGig || !sourceGig) {
        const highestVal = Math.max(...allGigs.map((g) => g.value || 0));
        const sourceObj = allGigs.find((g) => (g.value || 0) === highestVal);
        const upgradableFriendly = [...allFriendly]
          .filter((g) => (g.value || 1) < getGigMaxFace(g))
          .sort((a, b) => (Math.min(getGigMaxFace(b), highestVal) - (b.value || 1)) - (Math.min(getGigMaxFace(a), highestVal) - (a.value || 1)));
        const bestFriendly = upgradableFriendly[0] || [...allFriendly].sort((a, b) => (a.value || 0) - (b.value || 0))[0];
        if (bestFriendly && sourceObj && (bestFriendly.value || 0) < Math.min(getGigMaxFace(bestFriendly), highestVal)) {
          targetGig = bestFriendly;
          sourceGig = sourceObj;
        } else if (allFriendly.length >= 2) {
          targetGig = allFriendly[1];
          sourceGig = allFriendly[0];
        }
      }

      if (targetGig && sourceGig) {
        const maxFace = getGigMaxFace(targetGig);
        const newVal = Math.max(1, Math.min(maxFace, Number(sourceGig.value) || 1));
        targetGig.value = newVal;
        state.actionLog.unshift(
          `🕊️ [Peace Offering Rival] El rival igualó su Gig ${targetGig.die.toUpperCase()} al valor ${newVal}${newVal !== sourceGig.value ? ` (tope máximo de ${targetGig.die.toUpperCase()})` : ''} del ${sourceGig.die.toUpperCase()}.`
        );
      }

      // Comprobar par de valores del rival
      const botVals = (p.gigs || []).map((g) => g.value);
      if (new Set(botVals).size < botVals.length) {
        drawCards(p, 1, state, cardName);
        state.actionLog.unshift(`🕊️ [Peace Offering Rival] ¡El rival controla un par de Gigs con el mismo valor y roba 1 carta!`);
      }
    }
    return { executed: true };
  }

  // CP-098: Pyramid Song
  // "Choose one effect. If a friendly d4 is a min Gig, choose both instead. Give a rival Unit -4 power this turn. // Bottom-deck a rival Unit with power 0."
  if (cardId === 'CP-098') {
    const hasMinD4 = (p.gigs || []).some((g) => g.die.toLowerCase() === 'd4' && g.value === 1);
    const hasRivalUnits = (opp.field || []).length > 0;
    const hasZeroPowerRival = (opp.field || []).some((u) => (u.currentPower || 0) === 0);

    if (hasMinD4) {
      state.actionLog.unshift(`🌊 [Pyramid Song] ¡Condición de dado d4 mínimo activa! Se ejecutan AMBOS efectos.`);
      if (playerKey === 'player') {
        if (hasRivalUnits) {
          queueTargetSelection(state, {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-098',
            sourceCardName: 'Pyramid Song',
            sourceCardImage: card.image,
            title: '🌊 PYRAMID SONG // -4 PODER (AMBOS EFECTOS)',
            prompt: 'Selecciona la unidad rival a la que reducir -4 de poder (luego podrás mandar una unidad de poder 0 al fondo):',
            effectType: 'DEBUFF',
            amount: 4,
            targetScope: 'RIVAL_UNITS',
            chainBottomDeckZero: true
          });
        }
      } else {
        if (hasRivalUnits) {
          // Bot AI v7: con d4 mínimo (ambos efectos), priorizar la unidad rival más valiosa con poder <= 4
          // para dejarla a 0 y enviarla al FONDO DEL MAZO!
          const killableZero = opp.field
            .filter((u) => (u.currentPower || 0) > 0 && (u.currentPower || 0) <= 4)
            .sort((a, b) => ((b.currentPower || 0) + (b.gear || []).length * 2.5) - ((a.currentPower || 0) + (a.gear || []).length * 2.5));
          const target = killableZero[0] || [...opp.field].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
          const before = target.currentPower || 0;
          target.currentPower = Math.max(0, before - 4);
          state.actionLog.unshift(
            `🌊 [Pyramid Song Rival] Reduce el poder de "${target.name}" en -4 este turno (${before} ➔ ${target.currentPower}).`
          );
        }
        for (let i = (opp.field?.length || 0) - 1; i >= 0; i--) {
          if ((opp.field[i].currentPower || 0) === 0) {
            const [dead] = opp.field.splice(i, 1);
            sendUnitToBottomDeck(opp, dead, state);
            state.actionLog.unshift(`🌊 [Pyramid Song Rival] Al tener 0 de poder, "${dead.name}" va al fondo del mazo.`);
            break;
          }
        }
      }
    } else if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-098',
        sourceCardName: 'Pyramid Song',
        sourceCardImage: card.image,
        title: '🌊 PYRAMID SONG // PROGRAMA: ELIGE UN EFECTO',
        prompt: 'Elige uno de los dos efectos oficiales de Pyramid Song:',
        options: [
          {
            id: 'PYRAMID_DEBUFF',
            title: 'DEBILITAR UNIDAD RIVAL (-4 PODER)',
            description: 'Reduce el poder de una unidad rival en 4 este turno.',
            isEligible: hasRivalUnits,
            ineligibleReason: 'El rival no tiene unidades en su campo de batalla.'
          },
          {
            id: 'PYRAMID_BOTTOM_ZERO',
            title: 'BOTTOM-DECK A UNIDAD CON 0 DE PODER',
            description: 'Envía una unidad rival con poder 0 al fondo de su mazo.',
            isEligible: hasZeroPowerRival,
            ineligibleReason: 'El rival no tiene ninguna unidad con poder 0.'
          }
        ]
      };
    } else {
      if (hasZeroPowerRival) {
        const zIdx = opp.field.findIndex((u) => (u.currentPower || 0) === 0);
        if (zIdx !== -1) {
          const [dead] = opp.field.splice(zIdx, 1);
          sendUnitToBottomDeck(opp, dead, state);
          state.actionLog.unshift(
            `🌊 [Pyramid Song Rival] Envía a tu unidad con 0 de poder "${dead.name}" al fondo del mazo.`
          );
        }
      } else if (hasRivalUnits) {
        const target = [...opp.field].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        const before = target.currentPower || 0;
        target.currentPower = Math.max(0, before - 4);
        state.actionLog.unshift(
          `🌊 [Pyramid Song Rival] Reduce el poder de tu "${target.name}" en -4 este turno (${before} ➔ ${target.currentPower}).`
        );
      }
    }
    return { executed: true };
  }

  // CP-100: Reboot Optics
  // "The next time a rival Unit fights this turn, it doesn't defeat the opposing friendly Unit."
  if (cardId === 'CP-100') {
    p.rebootOpticsActive = true;
    state.actionLog.unshift(`👁️ [Reboot Optics] Activado: la próxima vez que una unidad rival luche este turno, no podrá derrotar a tu unidad.`);
    return { executed: true };
  }

  // CP-112: Safety Override
  // "QUICK The next time a friendly Unit loses a fight this turn, defeat the opposing rival Unit."
  if (cardId === 'CP-112' || cardName.includes('Safety Override')) {
    p.safetyOverrideActive = true;
    state.actionLog.unshift(`🛡️ [Safety Override] Activado: la próxima vez que una unidad tuya pierda un combate este turno, destruirá también a la rival.`);
    return { executed: true };
  }

  // CP-120: Shattered Memories
  // "Each player discards their hand and may draw 5."
  if (cardId === 'CP-120') {
    discardCards(p, p.hand?.length || 0, state, cardName);
    drawCards(p, 5, state, cardName);
    discardCards(opp, opp.hand?.length || 0, state, cardName);
    drawCards(opp, 5, state, cardName);
    return { executed: true };
  }

  // CP-123: Synapse Burnout
  // "QUICK A friendly Unit has +1 power for each friendly face-up Legend while fighting rival Units this turn."
  if (cardId === 'CP-123') {
    const faceUpLegends = (p.legends || []).filter((l) => l.isFaceUp).length;
    if ((p.field || []).length > 0 && faceUpLegends > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-123',
          sourceCardName: 'Synapse Burnout',
          sourceCardImage: card.image,
          title: `⚡ SYNAPSE BURNOUT // +${faceUpLegends} PODER`,
          prompt: `Selecciona una unidad amiga para darle +${faceUpLegends} de poder este turno (${faceUpLegends} Leyenda(s) boca arriba):`,
          effectType: 'BUFF',
          amount: faceUpLegends,
          targetScope: 'FRIENDLY_UNITS'
        });
      } else {
        const target = [...p.field].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        target.currentPower = (target.currentPower || 0) + faceUpLegends;
        state.actionLog.unshift(`⚡ [Synapse Burnout Rival] "${target.name}" gana +${faceUpLegends} de poder por sus Leyendas activas.`);
      }
    }
    return { executed: true };
  }

  // CP-125: Take Control
  // "QUICK A rival Unit steals 1 fewer Gig this turn. If that Unit is an AI, DRONE, or VEHICLE, draw 1."
  if (cardId === 'CP-125') {
    if ((opp.field || []).length > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-125',
          sourceCardName: 'Take Control',
          sourceCardImage: card.image,
          title: '🎮 TAKE CONTROL // -1 GIG ROBADO',
          prompt: 'Selecciona una unidad rival: robará 1 Gig menos este turno (robas 1 si es AI, DRONE o VEHICLE):',
          effectType: 'REDUCE_STEAL',
          amount: 1,
          targetScope: 'RIVAL_UNITS'
        });
      } else {
        const target = [...opp.field].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
        target.stolenReduction = (target.stolenReduction || 0) + 1;
        state.actionLog.unshift(`🎮 [Take Control Rival] Tu unidad "${target.name}" robará 1 Gig menos este turno.`);
        if (/\b(AI|DRONE|VEHICLE)\b/i.test(`${target.traits || ''} ${target.cardType || ''}`)) {
          drawCards(p, 1, state, cardName);
        }
      }
    }
    return { executed: true };
  }

  // CP-127: The Heist
  // "Trash 4. Add a Gear from among them to your hand."
  if (cardId === 'CP-127') {
    const trashed = trashFromDeck(p, 4, state, cardName);
    const eligibleGears = trashed.filter((c) => c.officialType === 'GEAR' || c.type?.includes('GEAR'));
    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'TRASH_AND_CHOOSE',
        sourceZone: 'TRASH_FROM_DECK',
        sourceCardId: 'CP-127',
        sourceCardName: 'The Heist',
        sourceCardImage: card.image,
        title: '💎 THE HEIST // PROGRAMA',
        prompt: trashed.length > 0
          ? 'Has enviado 4 cartas de tu mazo a la Basura. Selecciona 1 Gear entre ellas para añadirlo a tu mano:'
          : 'Tu mazo está vacío. No hay cartas que enviar a la Basura.',
        cards: trashed,
        eligibleIds: eligibleGears.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: eligibleGears.length > 0 ? 1 : 0,
        filterDescription: 'Solo cartas de tipo Gear',
        destination: 'HAND'
      };
    } else {
      if (eligibleGears.length > 0) {
        const [gear] = eligibleGears;
        const tIdx = p.trash.lastIndexOf(gear);
        if (tIdx !== -1) p.trash.splice(tIdx, 1);
        p.hand.push(gear);
        state.actionLog.unshift(`💎 [The Heist Rival] ¡Encontró el Gear "${gear.name}"! Añadido a su mano.`);
      }
    }
    return { executed: true };
  }

  // CP-129: Three Mouths, One Desire
  // "Search the top 3 cards of your deck. Add 1 to your hand. You may add 1 more for each friendly min Gig. Bottom-deck the rest."
  if (cardId === 'CP-129') {
    const top3 = (p.deck || []).splice(0, Math.min(3, p.deck?.length || 0));
    const minGigCount = (p.gigs || []).filter((g) => Number(g.value) === 1).length;
    const maxPick = Math.min(top3.length, 1 + minGigCount);

    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'SEARCH_AND_CHOOSE',
        sourceZone: 'DECK',
        sourceCardId: 'CP-129',
        sourceCardName: 'Three Mouths, One Desire',
        sourceCardImage: card.image,
        title: '🎭 THREE MOUTHS, ONE DESIRE // PROGRAMA',
        prompt: top3.length > 0
          ? minGigCount > 0
            ? `Examinas las ${top3.length} primeras cartas de tu mazo. Puedes añadir hasta ${maxPick} carta(s) a tu mano (1 base + ${minGigCount} por Gig mínimo) y el resto irá al fondo del mazo:`
            : `Examinas las ${top3.length} primeras cartas de tu mazo. Selecciona 1 carta para añadir a tu mano (el resto irá al fondo del mazo):`
          : 'Tu mazo está vacío. No hay cartas que examinar.',
        cards: top3,
        eligibleIds: top3.map((c) => c.instanceId),
        maxChoices: maxPick,
        minChoices: top3.length > 0 ? 1 : 0,
        filterDescription: 'Cualquier carta',
        remainingDestination: 'BOTTOM_DECK',
        destination: 'HAND',
        hideSelectionInLog: true
      };
    } else {
      if (top3.length > 0) {
        // Bot AI v7: puntuar por utilidad real en la curva actual (removal/robo/unidades jugables) sin revelar nombres
        const totalCap = (p.eddies || []).length + (p.legends || []).filter((l) => !l.isOnField && !l.isRemovedFromGame).length;
        const scorePick = (c) => {
          const cid = resolveCardId(c);
          const cost = Number(c.parsedCost ?? c.costNum ?? 3);
          let sc = 20;
          if (cost <= totalCap + 1) sc += 25;
          else if (cost >= totalCap + 3) sc -= 12;
          if (['CP-130', 'CP-062', 'CP-074', 'CP-085', 'CP-028', 'CP-112', 'CP-089', 'CP-116', 'CP-151'].includes(cid)) sc += 22;
          if (String(c.officialType || '').toUpperCase() === 'UNIT' && (p.field || []).length < 2) sc += 14;
          return sc;
        };
        const sorted = [...top3].sort((a, b) => scorePick(b) - scorePick(a));
        const taken = sorted.slice(0, maxPick);
        const rest = sorted.slice(maxPick);
        p.hand.push(...taken);
        p.deck.push(...rest);
        state.actionLog.unshift(
          `🎭 [Three Mouths, One Desire Rival] Examina las ${top3.length} primeras cartas de su mazo, añade ${taken.length} carta(s) a su mano${
            rest.length > 0 ? ` y envía ${rest.length} al fondo de su mazo` : ''
          }.`
        );
      }
    }
    return { executed: true };
  }

  // CP-130: Towerfall
  // "Choose one effect. If you have less ☆ (Street Cred) than a Rival, choose both instead. Give all rival Units -5 power this turn. // Bottom-deck all rival Units with power 0."
  if (cardId === 'CP-130') {
    const myCred = (p.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    const oppCred = (opp.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    const hasLessCred = myCred < oppCred;
    const hasRivalUnits = (opp.field || []).length > 0;
    const hasZeroUnits = (opp.field || []).some((u) => (u.currentPower || 0) === 0);

    if (hasLessCred) {
      state.actionLog.unshift(`🏢 [Towerfall] ¡Tienes menor Credibilidad en la Calle que el rival! Se ejecutan AMBOS efectos.`);
      (opp.field || []).forEach((u) => {
        u.currentPower = Math.max(0, (u.currentPower || 0) - 5);
      });
      state.actionLog.unshift(`🏢 [Towerfall] Reduce el poder de todas las unidades rivales en 5.`);
      for (let i = (opp.field?.length || 0) - 1; i >= 0; i--) {
        if ((opp.field[i].currentPower || 0) === 0) {
          const [dead] = opp.field.splice(i, 1);
          sendUnitToBottomDeck(opp, dead, state);
          state.actionLog.unshift(`🏢 [Towerfall] "${dead.name}" cae a 0 de poder y va al fondo del mazo.`);
        }
      }
    } else if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-130',
        sourceCardName: 'Towerfall',
        sourceCardImage: card.image,
        title: '🏢 TOWERFALL // PROGRAMA: ELIGE UN EFECTO',
        prompt: 'Elige uno de los dos efectos oficiales de Towerfall:',
        options: [
          {
            id: 'TOWERFALL_DEBUFF_ALL',
            title: 'DEBILITAR A TODAS LAS UNIDADES RIVALES (-5 PODER)',
            description: 'Reduce el poder de todas las unidades rivales en 5 este turno.',
            isEligible: hasRivalUnits,
            ineligibleReason: 'El rival no tiene unidades en su campo de batalla.'
          },
          {
            id: 'TOWERFALL_BOTTOM_ZEROS',
            title: 'BOTTOM-DECK A UNIDADES CON 0 DE PODER',
            description: 'Envía todas las unidades rivales con poder 0 al fondo de su mazo.',
            isEligible: hasZeroUnits,
            ineligibleReason: 'El rival no tiene ninguna unidad con poder 0.'
          }
        ]
      };
    } else {
      if (hasZeroUnits) {
        for (let i = (opp.field?.length || 0) - 1; i >= 0; i--) {
          if ((opp.field[i].currentPower || 0) === 0) {
            const [dead] = opp.field.splice(i, 1);
            sendUnitToBottomDeck(opp, dead, state);
            state.actionLog.unshift(`🏢 [Towerfall Rival] "${dead.name}" (poder 0) es enviada al fondo del mazo.`);
          }
        }
      } else if (hasRivalUnits) {
        const changes = [];
        (opp.field || []).forEach((u) => {
          const before = u.currentPower || 0;
          u.currentPower = Math.max(0, before - 5);
          changes.push(`${u.name} (${before} ➔ ${u.currentPower})`);
        });
        state.actionLog.unshift(
          `🏢 [Towerfall Rival] Reduce el poder de todas tus unidades en -5 este turno: ${changes.join(', ')}.`
        );
      }
    }
    return { executed: true };
  }

  // CP-132: Trust No One
  // "Decrease a Gig by up to 3. Then, if you control a min Gig, draw 1."
  if (cardId === 'CP-132') {
    const totalGigs = (p.gigs || []).length + (opp.gigs || []).length;
    if (totalGigs === 0) {
      state.actionLog.unshift(`🗡️ [Trust No One] No hay Gigs en juego para reducir.`);
      return { executed: true };
    }
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'ADJUST_GIG',
        sourceCardId: 'CP-132',
        sourceCardName: 'Trust No One',
        sourceCardImage: card.image,
        title: '🗡️ TRUST NO ONE // REDUCIR GIG (-HASTA 3)',
        prompt: 'Selecciona cualquier Gig en juego (tuyo o del rival) para reducir su valor en -1, -2 o -3 (si controlas un Gig mínimo tras esto, robas 1):',
        canIncrease: false,
        canDecrease: true,
        maxDelta: 3,
        allowZero: true,
        secondaryEffect: 'TRUST_NO_ONE_DRAW'
      });
    } else {
      // Bot AI v7.1 (BBG Control):
      // 1. Propio d4 en 2..4 -> 1 (roba 1 + Pyramid Song!)
      // 2. Cualquier Gig aliado en 2..4 -> 1 (prefiriendo no emparejado; roba 1 + min-Gig!)
      // 3. Si YA tenemos un min-Gig (1), el robo está garantizado -> buscar crear par de Hanako o bajar Street Cred (Towerfall)
      // 4. Si no, reducir el mayor Gig rival en -3 (evitando regalar trigger gratuito a Meredith si ya teníamos un 1).
      const myGigs = p.gigs || [];
      const oppGigs = opp.gigs || [];
      const valCounts = new Map();
      myGigs.forEach((g) => valCounts.set(Number(g.value || 0), (valCounts.get(Number(g.value || 0)) || 0) + 1));
      const isPaired = (g) => (valCounts.get(Number(g.value || 0)) || 0) >= 2;
      const alreadyHasMin = myGigs.some((g) => Number(g.value) === 1);
      const isAltDeck = isBotAltOrTowerfallDeck(p);
      const oppHasMeredith = (opp.field || []).some((u) => resolveCardId(u) === 'CP-075');

      const d4NearMin = myGigs.find((g) => String(g.die || '').toLowerCase() === 'd4' && g.value >= 2 && g.value <= 4);
      const nonPairNearMin = myGigs.find((g) => !isPaired(g) && g.value >= 2 && g.value <= 4);
      const anyNearMin = myGigs.find((g) => g.value >= 2 && g.value <= 4);

      if (d4NearMin) {
        const oldVal = d4NearMin.value;
        d4NearMin.value = 1;
        state.actionLog.unshift(`🗡️ [Trust No One Rival] Reduce su Gig D4 de ${oldVal} a 1.`);
      } else if (nonPairNearMin || anyNearMin) {
        const chosen = nonPairNearMin || anyNearMin;
        const oldVal = chosen.value;
        chosen.value = 1;
        state.actionLog.unshift(`🗡️ [Trust No One Rival] Reduce su Gig ${String(chosen.die).toUpperCase()} de ${oldVal} a 1.`);
      } else {
        // Buscar jugada de par propio o bajada de Street Cred si ya controlamos un 1
        let handledOwn = false;
        if (alreadyHasMin) {
          // 3a. Crear par de valores propio con reducción -1..-3
          for (const g of myGigs) {
            if (isPaired(g) || g.value <= 1) continue;
            for (const delta of [3, 2, 1]) {
              const nv = Math.max(1, g.value - delta);
              if (myGigs.some((other) => other !== g && Number(other.value) === nv)) {
                const oldVal = g.value;
                g.value = nv;
                state.actionLog.unshift(`🗡️ [Trust No One Rival] Reduce su Gig ${String(g.die).toUpperCase()} de ${oldVal} a ${nv} (creando par).`);
                handledOwn = true;
                break;
              }
            }
            if (handledOwn) break;
          }
          // 3b. En mazo Alt/Towerfall, bajar Street Cred propia si >= rival (o evitar trigger Meredith)
          if (!handledOwn && (isAltDeck || oppHasMeredith)) {
            const myCred = myGigs.reduce((s, g) => s + Number(g.value || 0), 0);
            const oppCred = oppGigs.reduce((s, g) => s + Number(g.value || 0), 0);
            if ((isAltDeck && myCred >= oppCred) || oppHasMeredith) {
              const highUnpaired = [...myGigs]
                .filter((g) => g.value > 1 && !isPaired(g))
                .sort((a, b) => b.value - a.value)[0];
              if (highUnpaired) {
                const oldVal = highUnpaired.value;
                highUnpaired.value = Math.max(1, oldVal - 3);
                state.actionLog.unshift(`🗡️ [Trust No One Rival] Reduce su Gig ${String(highUnpaired.die).toUpperCase()} de ${oldVal} a ${highUnpaired.value}.`);
                handledOwn = true;
              }
            }
          }
        }

        if (!handledOwn) {
          if (oppGigs.length > 0) {
            const highestOpp = [...oppGigs].sort((a, b) => b.value - a.value)[0];
            const oldVal = highestOpp.value;
            highestOpp.value = Math.max(1, (highestOpp.value || 1) - 3);
            state.actionLog.unshift(`🗡️ [Trust No One Rival] Reduce tu Gig ${String(highestOpp.die).toUpperCase()} de ${oldVal} a ${highestOpp.value}.`);
            triggerMeredithStoutOnRivalGigModify(state, oppKey);
          } else if (myGigs.length > 0) {
            const g = [...myGigs].sort((a, b) => b.value - a.value)[0];
            g.value = Math.max(1, (g.value || 1) - 3);
            state.actionLog.unshift(`🗡️ [Trust No One Rival] Reduce su Gig ${String(g.die).toUpperCase()} a ${g.value}.`);
          }
        }
      }
      if ((p.gigs || []).some((g) => g.value === 1)) {
        drawCards(p, 1, state, cardName);
      }
    }
    return { executed: true };
  }

  // CP-134: Unlikely Bond
  // "Bottom-deck a ready friendly Unit. If you do, bottom-deck a spent rival Unit."
  if (cardId === 'CP-134') {
    const readyFriendly = (p.field || []).filter((u) => !u.isSpent);
    const spentRival = (opp.field || []).filter((u) => u.isSpent);
    if (readyFriendly.length === 0) {
      state.actionLog.unshift(`ℹ️ [Unlikely Bond] No tienes ninguna Unidad enderezada (Ready) para enviar al fondo del mazo.`);
      return { executed: true };
    }
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-134',
        sourceCardName: 'Unlikely Bond',
        sourceCardImage: card.image,
        title: '🤝 UNLIKELY BOND // PASO 1: TU UNIDAD READY',
        prompt: 'Selecciona 1 de TUS Unidades enderezadas (Ready) para enviarla al fondo de tu mazo:',
        effectType: 'BOTTOM_DECK',
        targetScope: 'FRIENDLY_UNITS',
        onlyReady: true,
        _chosenToResolveNow: true
      });
      if (spentRival.length > 0) {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-134',
          sourceCardName: 'Unlikely Bond',
          sourceCardImage: card.image,
          title: '🤝 UNLIKELY BOND // PASO 2: UNIDAD RIVAL SPENT',
          prompt: 'Ahora selecciona 1 Unidad rival girada (Spent) para enviarla al fondo de su mazo:',
          effectType: 'BOTTOM_DECK',
          targetScope: 'RIVAL_UNITS',
          onlySpent: true
        });
      }
    } else if (spentRival.length > 0) {
      const fTarget = [...readyFriendly].sort((a, b) => (a.currentPower || 0) - (b.currentPower || 0))[0];
      const rTarget = [...spentRival].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const fIdx = p.field.indexOf(fTarget);
      const rIdx = opp.field.indexOf(rTarget);
      if (fIdx !== -1 && rIdx !== -1) {
        const [fUnit] = p.field.splice(fIdx, 1);
        sendUnitToBottomDeck(p, fUnit, state);
        const [rUnit] = opp.field.splice(rIdx, 1);
        sendUnitToBottomDeck(opp, rUnit, state);
        state.actionLog.unshift(`🤝 [Unlikely Bond Rival] Envía a "${fUnit.name}" y a tu unidad "${rUnit.name}" al fondo de sus mazos.`);
      }
    }
    return { executed: true };
  }

  // CP-144: We Gotta Live Together
  // "Play up to 2 Units with cost 3 or less from your trash for free."
  if (cardId === 'CP-144') {
    const allTrash = p.trash || [];
    const eligibleUnits = allTrash.filter(
      (c) => (c.officialType === 'UNIT' || c.type?.includes('UNIT')) && (c.costNum || c.cost || 0) <= 3
    );
    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'CHOOSE_FROM_TRASH',
        sourceZone: 'TRASH',
        sourceCardId: 'CP-144',
        sourceCardName: 'We Gotta Live Together',
        sourceCardImage: card.image,
        title: '⛺ WE GOTTA LIVE TOGETHER // PROGRAMA',
        prompt: allTrash.length > 0
          ? 'Selecciona hasta 2 Unidades con coste ≤ 3 €$ de tu Basura para desplegarlas gratis:'
          : 'Tu Basura está vacía.',
        cards: allTrash,
        eligibleIds: eligibleUnits.map((c) => c.instanceId),
        maxChoices: 2,
        minChoices: 0,
        filterDescription: 'Unidades en Basura con coste ≤ 3 €$',
        destination: 'FIELD'
      };
    } else {
      let revived = 0;
      for (let i = (p.trash?.length || 0) - 1; i >= 0 && revived < 2; i--) {
        const c = p.trash[i];
        if ((c.officialType === 'UNIT' || c.type?.includes('UNIT')) && (c.costNum || c.cost || 0) <= 3) {
          const [unit] = p.trash.splice(i, 1);
          p.field.push({ ...unit, isSpent: false, isLagging: true, currentPower: unit.parsedPower || 1, gear: [] });
          revived++;
          state.actionLog.unshift(`⛺ [We Gotta Live Together Rival] Despliega a "${unit.name}" gratis desde la Basura.`);
        }
      }
    }
    return { executed: true };
  }

  // CP-146: Wild in the Streets
  // "Defeat a spent Unit."
  if (cardId === 'CP-146') {
    const spentOppUnits = (opp.field || []).filter((u) => u.isSpent);
    const spentAllUnits = [...spentOppUnits, ...(p.field || []).filter((u) => u.isSpent)];
    if (spentAllUnits.length === 0) {
      state.actionLog.unshift(`ℹ️ [Wild in the Streets] No hay unidades giradas (Spent) en juego.`);
      return { executed: true };
    }
    if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-146',
        sourceCardName: 'Wild in the Streets',
        sourceCardImage: card.image,
        title: '🔥 WILD IN THE STREETS // DESTRUIR UNIDAD GIRADA',
        prompt: 'Selecciona la Unidad girada (Spent) que deseas destruir:',
        effectType: 'DEFEAT',
        targetScope: 'ALL',
        onlySpent: true
      });
    } else if (spentOppUnits.length > 0) {
      const target = [...spentOppUnits].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const idx = opp.field.indexOf(target);
      if (idx !== -1) {
        const [dead] = opp.field.splice(idx, 1);
        const outcome = sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
        if (!outcome?.intercepted) {
          executeUnitDefeatedTrigger(state, oppKey, dead);
        }
        state.actionLog.unshift(`🔥 [Wild in the Streets Rival] Destruye a tu unidad girada "${dead.name}".`);
      }
    }
    return { executed: true };
  }

  return { executed: false };
}

// =========================================================================
// 2. MOTOR DE UNIDADES AL ENTRAR AL CAMPO (ON-PLAY TRIGGERS)
// =========================================================================

/**
 * CP-050 Jackie Welles // Mama's Favorite:
 * "If a friendly Unit would be defeated, you may pay 1 €$ to defeat this Legend instead. (Remove it from the game.)"
 * Comprueba si el controlador de `unit` tiene a Jackie CP-050 boca arriba (en Leyendas o en Campo)
 * y al menos 1 €$ disponible para ofrecer/ejecutar la sustitución de derrota.
 */
export function tryJackieMamaSaveReplacement(playerState, unit, state, options = {}) {
  if (!state || !playerState || !unit || options?.skipJackieReplacement) return null;

  const unitLegendId = unit.legendInstanceId || (unit.instanceId ? String(unit.instanceId).replace(/_unit$/, '') : null);

  // Buscar un Jackie Welles // Mama's Favorite (CP-050) boca arriba y no eliminado que NO sea la propia unidad derrotada
  const jackieFieldUnit = (playerState.field || []).find(
    (u) => resolveCardId(u) === 'CP-050' && u.instanceId !== unit.instanceId
  );
  const jackieLegend = (playerState.legends || []).find((l) => {
    if (!l.isFaceUp || l.isRemovedFromGame || resolveCardId(l) !== 'CP-050') return false;
    if (l.instanceId === unitLegendId || l.instanceId === unit.instanceId) return false;
    return true;
  });

  const jackieSource = jackieFieldUnit || jackieLegend;
  if (!jackieSource) return null;

  // Comprobar si dispone de al menos 1 €$ (en reserva, Eddies listos o Leyendas listas)
  const floating = playerState.floatingEddies || 0;
  const readyEddies = (playerState.eddies || []).filter((e) => !e.isSpent).length;
  const readyLegends = (playerState.legends || []).filter(
    (l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame
  ).length;
  if (floating + readyEddies + readyLegends < 1) return null;

  // Jugador humano (en PvP ambos asientos son humanos): abrir modal de elección si no hay otro modal bloqueante abierto
  const jackieOwnerKey = playerState === state.player ? 'player' : 'bot';
  if (isHumanSide(state, jackieOwnerKey)) {
    if (state.pendingModalChoice) return null;
    state.pendingModalChoice = {
      type: 'JACKIE_MAMA_SAVE_UNIT',
      playerKey: jackieOwnerKey,
      sourceCardId: 'CP-050',
      sourceCardName: "Jackie Welles // Mama's Favorite",
      sourceCardImage: jackieSource.image,
      title: "💔 JACKIE WELLES // MAMA'S FAVORITE — SALVAR UNIDAD",
      prompt: `Tu unidad "${unit.name}" [Fuerza ${unit.currentPower ?? unit.parsedPower ?? 0}] va a ser derrotada. ¿Quieres pagar 1 €$ y sacrificar a Jackie Welles (se elimina de la partida) en su lugar?`,
      unitToSave: unit,
      jackieLegendInstanceId: jackieLegend?.instanceId || jackieFieldUnit?.legendInstanceId || null,
      jackieFieldInstanceId: jackieFieldUnit?.instanceId || null,
      options: [
        {
          id: 'JACKIE_MAMA_SACRIFICE',
          title: `💔 PAGAR 1 €$ Y SACRIFICAR A JACKIE (SALVAR A "${unit.name}")`,
          description: `Pagas 1 €$, Jackie Welles // Mama's Favorite queda derrotado y eliminado de la partida, y "${unit.name}" sobrevive en el campo con todos sus Gears intactos.`,
          isEligible: true
        },
        {
          id: 'JACKIE_MAMA_DECLINE',
          title: `💀 DEJAR QUE "${unit.name}" SEA DERROTADA (CONSERVAR A JACKIE)`,
          description: `No pagas nada. "${unit.name}" es derrotada normalmente y Jackie Welles permanece activo.`,
          isEligible: true
        }
      ]
    };
    if (state.actionLog) {
      state.actionLog.unshift(
        `💔 [Jackie Welles // Mama's Favorite] "${unit.name}" iba a ser derrotada: puedes pagar 1 €$ y sacrificar a Jackie para salvarla.`
      );
    }
    return { intercepted: true, pending: true };
  }

  // Bot AI: sacrificar a Jackie si la unidad salvada es valiosa (fuerza >= 5, tiene Gears o es Leyenda)
  const isValuable =
    (unit.currentPower || unit.parsedPower || 0) >= 5 ||
    (Array.isArray(unit.gear) && unit.gear.length > 0) ||
    Boolean(unit.isLegendUnit || unit.hasGoSolo);
  if (!isValuable) return null;

  // Pagar 1 Eddie del bot (priorizando reserva -> Eddie -> otra Leyenda -> el propio Jackie)
  if ((playerState.floatingEddies || 0) >= 1) {
    playerState.floatingEddies -= 1;
  } else {
    const ed = (playerState.eddies || []).find((e) => !e.isSpent);
    if (ed) {
      ed.isSpent = true;
    } else {
      const otherLeg = (playerState.legends || []).find(
        (l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame && l.instanceId !== jackieLegend?.instanceId
      );
      if (otherLeg) otherLeg.isSpent = true;
      else if (jackieLegend) jackieLegend.isSpent = true;
    }
  }

  // Derrotar y eliminar de la partida a Jackie (CP-050) + enviar sus Gears al Trash
  if (!playerState.trash) playerState.trash = [];
  if (!playerState.removedFromGame) playerState.removedFromGame = [];
  if (jackieFieldUnit) {
    const fIdx = (playerState.field || []).findIndex((u) => u.instanceId === jackieFieldUnit.instanceId);
    if (fIdx !== -1) playerState.field.splice(fIdx, 1);
    (jackieFieldUnit.gear || []).forEach((g) => playerState.trash.push(g));
    jackieFieldUnit.gear = [];
  }
  if (jackieLegend) {
    (jackieLegend.gear || []).forEach((g) => playerState.trash.push(g));
    jackieLegend.gear = [];
    jackieLegend.isOnField = false;
    jackieLegend.isRemovedFromGame = true;
    jackieLegend.isSpent = true;
  }
  playerState.removedFromGame.push(jackieSource);

  // Devolver la unidad salvada al campo con todos sus Gears intactos
  if (!playerState.field) playerState.field = [];
  playerState.field.push(unit);

  if (state.actionLog) {
    state.actionLog.unshift(
      `💔 [Jackie Welles Rival // Mama's Favorite] El rival paga 1 €$ y sacrifica a Jackie (eliminado de la partida) para SALVAR a "${unit.name}"!`
    );
  }
  return { intercepted: true, saved: true };
}

/**
 * Envía una unidad derrotada al descarte (Trash) o al exilio (Removed from the game):
 * REGLA OFICIAL DE GO SOLO / LEYENDAS:
 * "If it leaves the field, remove it from the game."
 */
export function sendDefeatedUnitToGraveyardOrExile(playerState, unit, state = null, options = {}) {
  if (!unit || !playerState) return { intercepted: false };

  const jackieCheck = tryJackieMamaSaveReplacement(playerState, unit, state, options);
  if (jackieCheck?.intercepted) return jackieCheck;

  const equippedGears = Array.isArray(unit.gear) ? [...unit.gear] : [];
  unit.lastEquippedGear = equippedGears;
  unit.gear = [];

  const isGoSoloOrLegend = Boolean(unit.hasGoSolo || unit.isLegendUnit);

  if (isGoSoloOrLegend) {
    const legendId = unit.legendInstanceId || (unit.instanceId ? unit.instanceId.replace(/_unit$/, '') : null);
    if (legendId && playerState.legends) {
      const leg = playerState.legends.find((l) => l.instanceId === legendId);
      if (leg) {
        leg.isOnField = false;
        leg.isRemovedFromGame = true;
        leg.gear = [];
      }
    }

    if (!playerState.removedFromGame) playerState.removedFromGame = [];
    playerState.removedFromGame.push(unit);

    if (state && state.actionLog) {
      state.actionLog.unshift(
        `🚫 [GO SOLO / LEYENDA] "${unit.name}" abandona el campo de batalla y queda ELIMINADA DE LA PARTIDA (Remove from the game).`
      );
    }
  } else {
    if (!playerState.trash) playerState.trash = [];
    playerState.trash.push(unit);
  }

  // Los Gears equipados a la unidad derrotada van al Trash normalmente
  if (equippedGears.length > 0) {
    if (!playerState.trash) playerState.trash = [];
    equippedGears.forEach((g) => playerState.trash.push(g));
  }
  return { intercepted: false };
}

/**
 * Envía una unidad (o Leyenda en campo) al fondo del mazo según las reglas oficiales:
 * - Si es Leyenda / Go Solo: la Leyenda se remueve del juego y sus Gears equipados van al fondo del mazo.
 * - Si es Unidad normal: la Unidad y sus Gears equipados van al fondo del mazo.
 */
export function sendUnitToBottomDeck(playerState, unit, state = null) {
  if (!unit || !playerState) return;
  if (!playerState.deck) playerState.deck = [];

  const equippedGears = Array.isArray(unit.gear) ? [...unit.gear] : [];
  unit.lastEquippedGear = equippedGears;
  unit.gear = [];

  const isGoSoloOrLegend = Boolean(unit.hasGoSolo || unit.isLegendUnit);

  if (isGoSoloOrLegend) {
    const legendId = unit.legendInstanceId || (unit.instanceId ? unit.instanceId.replace(/_unit$/, '') : null);
    if (legendId && playerState.legends) {
      const leg = playerState.legends.find((l) => l.instanceId === legendId);
      if (leg) {
        leg.isOnField = false;
        leg.isRemovedFromGame = true;
        leg.gear = [];
      }
    }
    if (!playerState.removedFromGame) playerState.removedFromGame = [];
    playerState.removedFromGame.push(unit);
    equippedGears.forEach((g) => playerState.deck.push(g));

    if (state && state.actionLog) {
      state.actionLog.unshift(
        `🚫 [GO SOLO / BOTTOM-DECK] "${unit.name}" queda ELIMINADA DE LA PARTIDA${
          equippedGears.length > 0
            ? ` y sus ${equippedGears.length} Gear(s) equipado(s) (${equippedGears.map((g) => g.name).join(', ')}) van al fondo del mazo.`
            : '.'
        }`
      );
    }
  } else {
    playerState.deck.push(unit);
    equippedGears.forEach((g) => playerState.deck.push(g));

    if (state && state.actionLog) {
      state.actionLog.unshift(
        `🌊 [BOTTOM-DECK] "${unit.name}" fue enviada al fondo del mazo${
          equippedGears.length > 0
            ? ` junto con sus ${equippedGears.length} Gear(s) equipado(s) (${equippedGears.map((g) => g.name).join(', ')})`
            : ''
        }.`
      );
    }
  }
}

export function executeUnitPlayTrigger(state, playerKey, unitInstance) {
  return withTriggerSource(state, unitInstance?.instanceId, () => _executeUnitPlayTrigger(state, playerKey, unitInstance));
}

function _executeUnitPlayTrigger(state, playerKey, unitInstance) {
  if (!state || !unitInstance) return;
  const p = state[playerKey];
  const oppKey = playerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const cardId = resolveCardId(unitInstance);
  const cardName = unitInstance.name || 'Unidad';

  // Limpiar notificación previa de trigger
  delete state.lastTriggerNotification;

  const notifyTrigger = (title, message, type = 'info') => {
    if (playerKey === 'player') {
      state.lastTriggerNotification = { title, message, type, cardName };
    }
  };

  // -------------------------------------------------------------------------
  // CP-002: Adam Smasher // Ender of Legends
  // "GO SOLO // PLAY Defeat a rival Unit."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-002') {
    const oppUnits = opp.field || [];
    if (oppUnits.length === 0) {
      state.actionLog.unshift(
        `💥 [Adam Smasher // Ender of Legends] ¡PLAY activado! Pero el rival no controla ninguna Unidad en el campo de batalla.`
      );
      notifyTrigger('💥 ADAM SMASHER // PLAY', 'Habilidad PLAY activada, pero el rival no tiene unidades en el campo de batalla.', 'info');
    } else {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'TARGET_UNIT',
          sourceCardId: 'CP-002',
          sourceCardName: 'Adam Smasher // Ender of Legends',
          sourceCardImage: unitInstance.image,
          title: '💥 ADAM SMASHER // HABILIDAD PLAY',
          prompt: 'Elige una Unidad del rival para DESTRUIRLA inmediatamente:',
          effectType: 'DEFEAT',
          targetScope: 'RIVAL_UNITS'
        });
      } else {
        let highestIdx = 0;
        for (let i = 1; i < oppUnits.length; i++) {
          if ((oppUnits[i].currentPower || 0) > (oppUnits[highestIdx].currentPower || 0)) highestIdx = i;
        }
        const [dead] = opp.field.splice(highestIdx, 1);
        sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
        state.actionLog.unshift(`💥 [Adam Smasher Rival] ¡PLAY! Destruye a tu unidad "${dead.name}".`);
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-003: Adam Smasher // Metal Over Meat
  // "PLAY Defeat all other Units."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-003') {
    const allOthersFriendly = (p.field || []).filter((u) => u.instanceId !== unitInstance.instanceId);
    p.field = [unitInstance];
    allOthersFriendly.forEach((u) => sendDefeatedUnitToGraveyardOrExile(p, u, state));

    const allRival = opp.field || [];
    opp.field = [];
    allRival.forEach((u) => sendDefeatedUnitToGraveyardOrExile(opp, u, state));

    const totalDestroyed = allOthersFriendly.length + allRival.length;
    state.actionLog.unshift(
      `💥 [Adam Smasher // Metal Over Meat] ¡PLAY! Destruye a TODAS las demás unidades en el campo (${totalDestroyed} unidades destruidas).`
    );
    notifyTrigger('💥 METAL OVER MEAT // PLAY', `Todas las demás unidades en juego (${totalDestroyed}) han sido destruidas.`, 'success');
    return;
  }

  // -------------------------------------------------------------------------
  // CP-015: Caliber // Totentanz's Top Dog
  // "PLAY Defeat a rival Unit with cost 2 or less."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-015') {
    const eligible = (opp.field || []).filter((u) => getNumericCost(u) <= 2);
    if (eligible.length === 0) {
      state.actionLog.unshift(`🐕 [Caliber] ¡PLAY activado! El rival no tiene unidades con coste ≤ 2 €$.`);
      notifyTrigger('🐕 CALIBER // PLAY', 'Habilidad PLAY activada, pero el rival no controla unidades con coste ≤ 2 €$.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-015',
        sourceCardName: 'Caliber',
        sourceCardImage: unitInstance.image,
        title: '🐕 CALIBER // HABILIDAD PLAY',
        prompt: 'Selecciona una Unidad rival con coste ≤ 2 €$ para destruirla:',
        effectType: 'DEFEAT',
        targetScope: 'RIVAL_UNITS',
        maxCost: 2
      });
    } else {
      const target = [...eligible].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const idx = opp.field.indexOf(target);
      const [dead] = opp.field.splice(idx, 1);
      sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
      state.actionLog.unshift(`🐕 [Caliber Rival] ¡PLAY! Destruye a tu unidad "${dead.name}" (Coste ≤ 2).`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-017: Chrome Fang
  // "PLAY Until your next turn, rival Units can't steal friendly Gigs with value higher than their power."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-017') {
    p.chromeFangProtectionActive = true;
    state.actionLog.unshift(
      `🦷 [Chrome Fang] ¡PLAY! Hasta tu próximo turno, las Unidades rivales no pueden robar tus Gigs cuyo valor sea superior a su Fuerza.`
    );
    notifyTrigger('🦷 CHROME FANG // PLAY', 'Protección activa hasta tu próximo turno: el rival no podrá robar tus Gigs con valor superior a la fuerza de su atacante.', 'success');
    return;
  }

  // -------------------------------------------------------------------------
  // CP-024: Delamain // Rideshare AI
  // "PLAY Draw 2."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-024') {
    const drawn = drawCards(p, 2, state, cardName);
    if (playerKey === 'player') {
      notifyTrigger('🚕 DELAMAIN // PLAY', `Robaste ${drawn.length} carta(s): ${drawn.map((c) => c.name).join(', ') || 'Mazo vacío'}.`, 'success');
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-027: Dexter DeShawn // One Last Chance
  // "PLAY ATTACK Adjust a Gig by up to 1."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-027') {
    const allGigs = [...(p.gigs || []), ...(opp.gigs || [])];
    if (allGigs.length === 0) {
      state.actionLog.unshift(`🎲 [Dexter DeShawn] ¡PLAY activado! No hay Gigs en juego para ajustar.`);
      notifyTrigger('🎲 DEXTER DESHAWN // PLAY', 'No hay dados de Gig en juego para ajustar.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'ADJUST_GIG',
        sourceCardId: 'CP-027',
        sourceCardName: 'Dexter DeShawn // One Last Chance',
        sourceCardImage: unitInstance.image,
        title: '🎲 DEXTER DESHAWN // HABILIDAD PLAY',
        prompt: 'Elige cualquier Gig en juego (tuyo o del rival) para ajustarlo en +1, -1 o dejarlo igual:',
        canIncrease: true,
        canDecrease: true,
        maxDelta: 1,
        allowZero: true
      });
    } else {
      executeSmartBotAdjustGigByOne(state, playerKey, 'Dexter DeShawn Rival', {
        requireDistinctValues: 0,
        allowOpponent: true,
        icon: '🎲'
      });
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-035: Field Operator
  // "PLAY If your Street Cred is an even number, draw 1."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-035') {
    const cred = (p.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    if (cred % 2 === 0) {
      const drawn = drawCards(p, 1, state, cardName);
      notifyTrigger('📡 FIELD OPERATOR // PLAY', `Tu Street Cred (${cred}) es par: robas 1 carta (${drawn[0]?.name || ''}).`, 'success');
    } else {
      state.actionLog.unshift(`📡 [Field Operator] ¡PLAY! Tu Street Cred es ${cred} (impar): no se roba carta.`);
      notifyTrigger('📡 FIELD OPERATOR // PLAY', `Tu Street Cred es ${cred} (impar). Solo roba carta si es par.`, 'info');
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-038: Gilded Matón
  // "PLAY You may defeat a friendly Gear. If you do, defeat a rival Unit with cost 3 or less."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-038') {
    const friendlyGears = [];
    (p.field || []).forEach((u) => (u.gear || []).forEach((g) => friendlyGears.push({ gear: g, unit: u, isLegend: false })));
    (p.legends || []).forEach((l) => {
      if (l.isFaceUp && !l.isOnField && !l.isRemovedFromGame) {
        (l.gear || []).forEach((g) => friendlyGears.push({ gear: g, unit: l, isLegend: true }));
      }
    });
    if (friendlyGears.length === 0) {
      state.actionLog.unshift(`🔫 [Gilded Matón] ¡PLAY activado! No controlas ningún Gear aliado para sacrificar.`);
      notifyTrigger('🔫 GILDED MATÓN // PLAY', 'Habilidad PLAY activada, pero no tienes ningún Gear equipado para sacrificar.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_GEAR',
        gearAction: 'GILDED_MATON_REWARD',
        targetScope: 'FRIENDLY_GEARS',
        sourceCardId: 'CP-038',
        sourceCardName: 'Gilded Matón',
        sourceCardImage: unitInstance.image,
        title: '🔫 GILDED MATÓN // HABILIDAD PLAY',
        prompt: 'Puedes destruir 1 Gear aliado. Si lo haces, podrás destruir una Unidad rival con coste ≤ 3 €$. (Pulsa Cancelar para omitir)'
      });
    } else {
      const targetOpp = (opp.field || []).find((u) => getNumericCost(u) <= 3);
      if (targetOpp) {
        const sacItem = friendlyGears[0];
        const gIdx = sacItem.unit.gear.indexOf(sacItem.gear);
        if (gIdx !== -1) {
          const [sac] = sacItem.unit.gear.splice(gIdx, 1);
          if (!p.trash) p.trash = [];
          p.trash.push(sac);
        }
        const oIdx = opp.field.indexOf(targetOpp);
        if (oIdx !== -1) {
          const [dead] = opp.field.splice(oIdx, 1);
          sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
          state.actionLog.unshift(`🔫 [Gilded Matón Rival] ¡PLAY! Sacrifica "${sacItem.gear.name}" y destruye a "${dead.name}".`);
        }
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-044: Hacked Corpo
  // "PLAY Trash 3. Add a Program from among them to your hand."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-044') {
    const trashed = trashFromDeck(p, 3, state, cardName);
    const eligibleProgs = trashed.filter((c) => isProgramCard(c));
    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'TRASH_AND_CHOOSE',
        sourceZone: 'TRASH_FROM_DECK',
        sourceCardId: 'CP-044',
        sourceCardName: 'Hacked Corpo',
        sourceCardImage: unitInstance.image,
        title: '💻 HACKED CORPO // HABILIDAD PLAY',
        prompt: trashed.length > 0
          ? 'Has enviado 3 cartas de tu mazo a la Basura. Selecciona 1 Programa entre ellas para añadir a tu mano:'
          : 'Tu mazo está vacío. No hay cartas que enviar a la Basura.',
        cards: trashed,
        eligibleIds: eligibleProgs.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: eligibleProgs.length > 0 ? 1 : 0,
        filterDescription: 'Solo cartas de tipo Programa',
        destination: 'HAND'
      };
    } else if (eligibleProgs.length > 0) {
      const [prog] = eligibleProgs;
      const tIdx = p.trash.lastIndexOf(prog);
      if (tIdx !== -1) p.trash.splice(tIdx, 1);
      p.hand.push(prog);
      state.actionLog.unshift(`💻 [Hacked Corpo Rival] ¡PLAY! Añade el Programa "${prog.name}" a su mano.`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-046: Hanako Arasaka // In a Gilded Cage
  // "PLAY Search the top 4 cards of your deck. Reveal any number of cards with cost equal to any friendly Gig values and add them to your hand. Bottom-deck the rest."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-046') {
    const top4 = (p.deck || []).splice(0, Math.min(4, (p.deck || []).length));
    const gigVals = new Set((p.gigs || []).map((g) => Number(g.value)));
    const eligible = top4.filter((c) => gigVals.has(getNumericCost(c)));

    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'SEARCH_AND_CHOOSE',
        sourceZone: 'DECK',
        sourceCardId: 'CP-046',
        sourceCardName: 'Hanako Arasaka // In a Gilded Cage',
        sourceCardImage: unitInstance.image,
        title: '🏯 HANAKO ARASAKA // HABILIDAD PLAY',
        prompt: `Cartas reveladas del tope de tu mazo. Puedes añadir a tu mano cualquier carta cuyo coste coincida con tus Gigs (${[...gigVals].join(', ') || 'ninguno'}). El resto irá al fondo del mazo.`,
        cards: top4,
        eligibleIds: eligible.map((c) => c.instanceId),
        maxChoices: Math.max(eligible.length, 0),
        minChoices: 0,
        filterDescription: `Coste igual a tus Gigs (${[...gigVals].join(', ') || 'ninguno'})`,
        destination: 'HAND',
        remainingDestination: 'BOTTOM_DECK'
      };
    } else {
      eligible.forEach((c) => p.hand.push(c));
      const rest = top4.filter((c) => !eligible.includes(c));
      p.deck.push(...rest);
      state.actionLog.unshift(`🏯 [Hanako Arasaka Rival] ¡PLAY! Revela 4 cartas y añade ${eligible.length} a su mano.`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-047: Heywood Ripperdoc
  // "PLAY You may defeat a Gear. If its cost equals the value of a friendly Gig, draw 1."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-047') {
    const allGears = [];
    (p.field || []).forEach((u) => (u.gear || []).forEach((g) => allGears.push({ gear: g, unit: u, ownerKey: playerKey, isLegend: false })));
    (p.legends || []).forEach((l) => {
      if (l.isFaceUp && !l.isOnField && !l.isRemovedFromGame) {
        (l.gear || []).forEach((g) => allGears.push({ gear: g, unit: l, ownerKey: playerKey, isLegend: true }));
      }
    });
    (opp.field || []).forEach((u) => (u.gear || []).forEach((g) => allGears.push({ gear: g, unit: u, ownerKey: oppKey, isLegend: false })));
    (opp.legends || []).forEach((l) => {
      if (l.isFaceUp && !l.isOnField && !l.isRemovedFromGame) {
        (l.gear || []).forEach((g) => allGears.push({ gear: g, unit: l, ownerKey: oppKey, isLegend: true }));
      }
    });

    if (allGears.length === 0) {
      state.actionLog.unshift(`🩺 [Heywood Ripperdoc] ¡PLAY activado! No hay ningún Gear equipado en juego.`);
      notifyTrigger('🩺 HEYWOOD RIPPERDOC // PLAY', 'Habilidad PLAY activada, pero no hay ningún Gear equipado en el campo de batalla.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_GEAR',
        gearAction: 'HEYWOOD_RIPPERDOC_REWARD',
        targetScope: 'ALL',
        sourceCardId: 'CP-047',
        sourceCardName: 'Heywood Ripperdoc',
        sourceCardImage: unitInstance.image,
        title: '🩺 HEYWOOD RIPPERDOC // HABILIDAD PLAY',
        prompt: 'Puedes destruir cualquier Gear en juego (tuyo o del rival). Si su coste coincide con el valor de uno de tus Gigs, robas 1 carta.'
      });
    } else {
      const rivalGear = allGears.find((item) => item.ownerKey === oppKey);
      if (rivalGear) {
        const gIdx = rivalGear.unit.gear.indexOf(rivalGear.gear);
        if (gIdx !== -1) {
          const [deadGear] = rivalGear.unit.gear.splice(gIdx, 1);
          if (!opp.trash) opp.trash = [];
          opp.trash.push(deadGear);
          const gigVals = new Set((p.gigs || []).map((g) => Number(g.value)));
          if (gigVals.has(getNumericCost(deadGear))) drawCards(p, 1, state, cardName);
          state.actionLog.unshift(`🩺 [Heywood Ripperdoc Rival] ¡PLAY! Destruye tu Gear "${deadGear.name}".`);
        }
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-053: Japantown Jonin
  // "PLAY Give a friendly Unit +2 power this turn."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-053') {
    const friendlyUnits = p.field || [];
    if (playerKey === 'player' && friendlyUnits.length > 1) {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-053',
        sourceCardName: 'Japantown Jonin',
        sourceCardImage: unitInstance.image,
        title: '🥷 JAPANTOWN JONIN // HABILIDAD PLAY',
        prompt: 'Selecciona una Unidad aliada para otorgarle +2 de Fuerza este turno:',
        effectType: 'BUFF',
        amount: 2,
        targetScope: 'FRIENDLY_UNITS'
      });
    } else {
      const target = friendlyUnits[0] || unitInstance;
      target.currentPower = (target.currentPower || 0) + 2;
      state.actionLog.unshift(`🥷 [Japantown Jonin] ¡PLAY! Otorga +2 de Fuerza a "${target.name}" este turno (Poder actual: ${target.currentPower}).`);
      notifyTrigger('🥷 JAPANTOWN JONIN // PLAY', `"${target.name}" recibe +2 de Fuerza este turno (Total: ${target.currentPower}).`, 'success');
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-064: Lizzy Wizzy // Delicate Weapon
  // "PLAY You may play a Program with cost 3 or less from your hand or trash for free. Bottom-deck it after you play it. // BLOCKER"
  // -------------------------------------------------------------------------
  if (cardId === 'CP-064') {
    const handProgs = (p.hand || [])
      .filter((c) => isProgramCard(c) && getNumericCost(c) <= 3)
      .map((c) => ({ ...c, _lizzyZone: 'HAND' }));
    const trashProgs = (p.trash || [])
      .filter((c) => isProgramCard(c) && getNumericCost(c) <= 3)
      .map((c) => ({ ...c, _lizzyZone: 'TRASH' }));
    const eligibleProgs = [...handProgs, ...trashProgs];

    if (playerKey === 'player') {
      if (eligibleProgs.length === 0) {
        state.actionLog.unshift(
          `🎤 [Lizzy Wizzy // Delicate Weapon] ¡PLAY activado! No tienes Programas de coste ≤ 3 €$ en tu Mano ni en tu Basura.`
        );
        notifyTrigger(
          '🎤 LIZZY WIZZY // HABILIDAD PLAY',
          'Habilidad PLAY disparada: puedes jugar gratis un Programa de coste ≤ 3 €$ de tu Mano o Basura (y enviarlo al fondo del mazo), pero actualmente no tienes ninguno elegible.',
          'info'
        );
      } else {
        state.pendingCardChoice = {
          type: 'LIZZY_WIZZY_PLAY_FREE_PROGRAM',
          playerKey: 'player',
          sourceCardId: 'CP-064',
          sourceCardName: 'Lizzy Wizzy // Delicate Weapon',
          sourceCardImage: unitInstance.image,
          title: '🎤 LIZZY WIZZY // HABILIDAD PLAY',
          prompt: `Tienes ${eligibleProgs.length} Programa(s) de coste ≤ 3 €$ en Mano/Basura. Elige 1 para jugarlo GRATIS ahora mismo (irá al fondo de tu mazo tras resolverse), o omite:`,
          cards: eligibleProgs,
          eligibleIds: eligibleProgs.map((c) => c.instanceId),
          maxChoices: 1,
          minChoices: 0,
          selectedIds: [],
          filterDescription: 'Programas de Mano o Basura con coste ≤ 3 €$'
        };
      }
    } else if (eligibleProgs.length > 0) {
      // Bot AI v7.2 (YYB / Mono-Blue Judy): priorizar reciclar desde la BASURA (+1 carta gratis!) y elegir el Programa de mayor impacto real;
      // NUNCA malgastar Safety Override o Reboot Optics desde la mano ni suicidar a Placide con Live With the Aftermath!
      const oppUnits = opp.field || [];
      const myUnits = p.field || [];
      const hasMinD4 = (p.gigs || []).some((g) => String(g.die || '').toLowerCase() === 'd4' && Number(g.value) === 1);
      const scoreLizzyProg = (prog) => {
        const pid = resolveCardId(prog);
        const zoneBonus = prog._lizzyZone === 'TRASH' ? 28 : 0;
        if (pid === 'CP-112' || pid === 'CP-100' || pid === 'CP-125') return -50; // Nunca gastar Quick defensivos en turno propio!
        if (pid === 'CP-085') return 95 + zoneBonus; // Nocturne Op55N1 -> Roba 2 gratis!
        if (pid === 'CP-098') return (oppUnits.length > 0 ? (hasMinD4 ? 92 : 70) : 0) + zoneBonus; // Pyramid Song
        if (pid === 'CP-129') return 86 + zoneBonus; // Three Mouths, One Desire
        if (pid === 'CP-018') return (oppUnits.length > 0 ? 80 : 0) + zoneBonus; // Chrome Reverie
        if (pid === 'CP-063') {
          // Live With the Aftermath: solo si el rival tiene amenaza claramente superior a nuestra unidad más débil (y no sacrificamos Placide!)
          if (oppUnits.length === 0) return -50;
          const maxOpp = Math.max(...oppUnits.map((u) => getNumericUnitPower(u) + (u.gear?.length || 0) * 2));
          const minMy = myUnits.length > 0 ? Math.min(...myUnits.map((u) => getNumericUnitPower(u) + (u.gear?.length || 0) * 2)) : 0;
          return maxOpp >= minMy + 4 ? 76 + zoneBonus : -40;
        }
        if (pid === 'CP-005') return ((p.gigs || []).length >= 2 ? 64 : 18) + zoneBonus; // Afterparty
        if (pid === 'CP-036') return (oppUnits.length > 0 ? 58 : 35) + zoneBonus; // Floor It!
        if (pid === 'CP-132') return 56 + zoneBonus; // Trust No One
        if (pid === 'CP-013') return (oppUnits.some((u) => getNumericUnitPower(u) <= 4) ? 74 : -20) + zoneBonus; // Bonnie and Clyde
        return 30 + zoneBonus;
      };
      const ranked = eligibleProgs
        .map((prog) => ({ prog, sc: scoreLizzyProg(prog) }))
        .filter((x) => x.sc > 0)
        .sort((a, b) => b.sc - a.sc);
      if (ranked.length > 0) {
        const chosen = ranked[0].prog;
        if (chosen._lizzyZone === 'HAND') {
          const hIdx = (p.hand || []).findIndex((c) => c.instanceId === chosen.instanceId);
          if (hIdx !== -1) p.hand.splice(hIdx, 1);
        } else {
          const tIdx = (p.trash || []).findIndex((c) => c.instanceId === chosen.instanceId);
          if (tIdx !== -1) p.trash.splice(tIdx, 1);
        }
        p.programsPlayedThisTurn = (p.programsPlayedThisTurn || 0) + 1;
        executeProgramEffect(state, 'bot', chosen);
        if (!p.deck) p.deck = [];
        p.deck.push(chosen);
        state.actionLog.unshift(`🎤 [Lizzy Wizzy Rival] ¡PLAY! Juega gratis el Programa "${chosen.name}" (${chosen._lizzyZone === 'TRASH' ? 'desde Basura' : 'desde Mano'}) y lo envía al fondo de su mazo.`);
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-067: Maman Brigitte // Spirit of Death
  // "PLAY You may discard 2 Programs. If you do, bottom-deck a rival unequipped Unit."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-067') {
    const handProgs = (p.hand || []).filter((c) => isProgramCard(c));
    const rivalUnequipped = (opp.field || []).filter((u) => !u.gear || u.gear.length === 0);

    if (playerKey === 'player') {
      if (handProgs.length < 2 || rivalUnequipped.length === 0) {
        const why = handProgs.length < 2
          ? 'necesitas al menos 2 Programas en tu mano para descartar'
          : 'el rival no tiene unidades sin Gear equipado';
        state.actionLog.unshift(`🕯️ [Maman Brigitte] ¡PLAY activado! No se puede ejecutar (${why}).`);
        notifyTrigger('🕯️ MAMAN BRIGITTE // PLAY', `Habilidad PLAY disparada, pero ${why}.`, 'info');
      } else {
        state.pendingCardChoice = {
          type: 'MAMAN_BRIGITTE_DISCARD_2',
          playerKey: 'player',
          sourceCardId: 'CP-067',
          sourceCardName: 'Maman Brigitte // Spirit of Death',
          sourceCardImage: unitInstance.image,
          title: '🕯️ MAMAN BRIGITTE // HABILIDAD PLAY',
          prompt: 'Puedes descartar 2 Programas de tu mano. Si lo haces, enviarás al fondo del mazo una Unidad rival sin Gear equipado:',
          cards: handProgs,
          eligibleIds: handProgs.map((c) => c.instanceId),
          maxChoices: 2,
          minChoices: 0,
          selectedIds: [],
          filterDescription: 'Selecciona exactamente 2 Programas (o ninguno para omitir)'
        };
      }
    } else if (handProgs.length >= 2 && rivalUnequipped.length > 0) {
      // Bot AI v7.1: solo descartar 2 Programas si el objetivo rival sin Gear justifica pagar 2 cartas,
      // y elegir los 2 Programas MENOS valiosos / duplicados (protegiendo copias únicas de Towerfall/Nocturne/Three Mouths/Les Éléments).
      const engineUnitIds = new Set(['CP-095', 'CP-077', 'CP-096', 'CP-064', 'CP-075', 'CP-054', 'CP-003']);
      const isUnitBlocker = (u) =>
        `${u.keywords || ''} ${u.rulesText || ''} ${u.ability || ''}`.toLowerCase().includes('blocker');
      const scoreRivalTarget = (u) =>
        Number(u.currentPower || 0) * 10 +
        (isUnitBlocker(u) ? 20 : 0) +
        (engineUnitIds.has(resolveCardId(u)) ? 18 : 0);

      const target = [...rivalUnequipped].sort((a, b) => scoreRivalTarget(b) - scoreRivalTarget(a))[0];
      const worthTwoPrograms =
        (target.currentPower || 0) >= 4 ||
        isUnitBlocker(target) ||
        engineUnitIds.has(resolveCardId(target)) ||
        (opp.gigs || []).length >= 6;

      if (worthTwoPrograms) {
        const progIdCounts = new Map();
        handProgs.forEach((c) => {
          const cid = resolveCardId(c);
          progIdCounts.set(cid, (progIdCounts.get(cid) || 0) + 1);
        });
        const keepValue = (c) => {
          const cid = resolveCardId(c);
          const dupDiscount = (progIdCounts.get(cid) || 1) > 1 ? -25 : 0;
          const baseKeep = {
            'CP-130': 42, // Towerfall
            'CP-085': 36, // Nocturne Op55N1
            'CP-129': 32, // Three Mouths, One Desire
            'CP-062': 30, // Les Éléments
            'CP-125': 28, // Take Control
            'CP-074': 24, // Memory Relapse
            'CP-098': 22  // Pyramid Song
          }[cid] ?? 12;
          return baseKeep + dupDiscount;
        };
        const toDiscard = [];
        const remainingProgs = [...handProgs];
        for (let i = 0; i < 2; i += 1) {
          remainingProgs.sort((a, b) => keepValue(a) - keepValue(b));
          const chosen = remainingProgs.shift();
          if (chosen) {
            toDiscard.push(chosen);
            const cid = resolveCardId(chosen);
            progIdCounts.set(cid, Math.max(0, (progIdCounts.get(cid) || 1) - 1));
          }
        }
        toDiscard.forEach((disc) => {
          const idx = p.hand.indexOf(disc);
          if (idx !== -1) p.trash.push(p.hand.splice(idx, 1)[0]);
        });
        const oIdx = opp.field.indexOf(target);
        if (oIdx !== -1) {
          const [removed] = opp.field.splice(oIdx, 1);
          sendUnitToBottomDeck(opp, removed, state);
          state.actionLog.unshift(
            `🕯️ [Maman Brigitte Rival] ¡PLAY! Descarta 2 Programas (${toDiscard.map((c) => c.name).join(', ')}) y envía a "${removed.name}" al fondo de tu mazo.`
          );
        }
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-070: MaxTac AV
  // "PLAY You may swap a friendly Gig with a rival Gig."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-070') {
    const friendlyGigs = p.gigs || [];
    const rivalGigs = opp.gigs || [];
    if (friendlyGigs.length === 0 || rivalGigs.length === 0) {
      state.actionLog.unshift(`🚁 [MaxTac AV] ¡PLAY activado! Se requieren al menos 1 Gig aliado y 1 Gig rival para intercambiar.`);
      notifyTrigger('🚁 MAXTAC AV // PLAY', 'Se necesita al menos 1 Gig tuyo y 1 del rival para poder intercambiar.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'SWAP_GIGS',
        sourceCardId: 'CP-070',
        sourceCardName: 'MaxTac AV',
        sourceCardImage: unitInstance.image,
        title: '🚁 MAXTAC AV // HABILIDAD PLAY',
        prompt: 'PASO 1 DE 2: Selecciona TU Gig que deseas intercambiar por completo con un Gig del rival (o ESC para omitir):',
        step: 1
      });
    } else {
      const bestSwap = evaluateBestBotGigSwap(p, opp);
      const minThreshold = bestSwap?.isLowCredMinGigDeck ? 15 : 8;
      if (bestSwap && bestSwap.score >= minThreshold) {
        const [myDie] = p.gigs.splice(bestSwap.myIdx, 1);
        const [oppDie] = opp.gigs.splice(bestSwap.oppIdx, 1);
        p.gigs.push(oppDie);
        opp.gigs.push(myDie);
        state.actionLog.unshift(
          `🚁 [MaxTac AV Rival] ¡PLAY! Intercambió su ${String(myDie.die).toUpperCase()} (${myDie.value}) por tu ${String(oppDie.die).toUpperCase()} (${oppDie.value}).`
        );
        triggerMeredithStoutOnRivalGigModify(state, oppKey);
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-076: Minotaur
  // "PLAY If you have more Street Cred than a Rival, defeat a rival Unit with power 5 or less."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-076') {
    const myCred = (p.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    const oppCred = (opp.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    if (myCred <= oppCred) {
      state.actionLog.unshift(`🤖 [Minotaur] ¡PLAY activado! Tu Street Cred (${myCred}) no supera al del rival (${oppCred}).`);
      notifyTrigger('🤖 MINOTAUR // PLAY', `Tu Street Cred (${myCred}) no es mayor que el del rival (${oppCred}).`, 'info');
      return;
    }
    const eligibleUnits = (opp.field || []).filter((u) => (u.currentPower || 0) <= 5);
    if (eligibleUnits.length === 0) {
      state.actionLog.unshift(`🤖 [Minotaur] ¡PLAY activado! El rival no tiene unidades con Fuerza ≤ 5.`);
      notifyTrigger('🤖 MINOTAUR // PLAY', 'El rival no controla unidades con Fuerza ≤ 5.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-076',
        sourceCardName: 'Minotaur',
        sourceCardImage: unitInstance.image,
        title: '🤖 MINOTAUR // HABILIDAD PLAY',
        prompt: 'Selecciona la unidad rival que deseas destruir (Fuerza ≤ 5):',
        effectType: 'DEFEAT',
        targetScope: 'RIVAL_UNITS',
        maxPower: 5
      });
    } else {
      const target = [...eligibleUnits].sort((a, b) => b.currentPower - a.currentPower)[0];
      const [dead] = opp.field.splice(opp.field.indexOf(target), 1);
      sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
      state.actionLog.unshift(`🤖 [Minotaur Rival] ¡PLAY! Destruye a tu unidad "${dead.name}".`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-080: Mox Inciters
  // "PLAY A rival Unit must attack next turn if it can. // BLOCKER"
  // -------------------------------------------------------------------------
  if (cardId === 'CP-080') {
    const oppUnits = opp.field || [];
    if (oppUnits.length === 0) {
      state.actionLog.unshift(`⚡ [Mox Inciters] ¡PLAY activado! El rival no tiene unidades en el campo.`);
      notifyTrigger('⚡ MOX INCITERS // PLAY', 'El rival no controla unidades para provocar.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-080',
        sourceCardName: 'Mox Inciters',
        sourceCardImage: unitInstance.image,
        title: '⚡ MOX INCITERS // HABILIDAD PLAY',
        prompt: 'Selecciona una Unidad rival: deberá atacar en su próximo turno si puede:',
        effectType: 'MUST_ATTACK',
        targetScope: 'RIVAL_UNITS'
      });
    } else {
      // Bot AI v7.2: priorizar forzar a atacar a un Blocker rival (para girarlo/exponerlo) o a una unidad que podamos bloquear/cazar limpiamente
      const maxBotBlocker = Math.max(
        0,
        ...(p.field || [])
          .filter((u) => !u.isSpent && /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`))
          .map((u) => getNumericUnitPower(u))
      );
      const scoreMoxTarget = (u) => {
        if (u.cannotAttackUntilNextTurn) return -50;
        const isBlocker = /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`);
        const pow = getNumericUnitPower(u);
        let sc = 0;
        if (isBlocker && !u.isSpent) sc += 40; // Forzar a girarse un Blocker rival!
        if (maxBotBlocker > 0 && pow < maxBotBlocker) sc += 30 + pow * 3; // Cazarlo con Rita/Meredith!
        else if (pow <= 4) sc += 20;
        else sc += 10 - pow; // Evitar forzar monstruos que prefiramos que no ataquen salvo si no hay otra opción
        return sc;
      };
      const bestMoxTarget = [...oppUnits].sort((a, b) => scoreMoxTarget(b) - scoreMoxTarget(a))[0];
      if (bestMoxTarget) {
        bestMoxTarget.mustAttackNextTurn = true;
        state.actionLog.unshift(`⚡ [Mox Inciters Rival] ¡PLAY! Tu unidad "${bestMoxTarget.name}" debe atacar el próximo turno.`);
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-087: Off-Duty Malfini
  // "PLAY Spend this Unit and a rival Unit."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-087') {
    unitInstance.isSpent = true;
    const eligibleUnits = (opp.field || []).filter((u) => !u.isSpent);
    if (eligibleUnits.length === 0) {
      state.actionLog.unshift(`🦅 [Off-Duty Malfini] ¡PLAY! Se gira a sí mismo (el rival no tiene unidades listas para girar).`);
      notifyTrigger('🦅 OFF-DUTY MALFINI // PLAY', 'Se gira a sí mismo. El rival no tiene unidades enderezadas para girar.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-087',
        sourceCardName: 'Off-Duty Malfini',
        sourceCardImage: unitInstance.image,
        title: '🦅 OFF-DUTY MALFINI // HABILIDAD PLAY',
        prompt: 'Selecciona la unidad rival que deseas girar (Spend):',
        effectType: 'SPEND',
        onlyReady: true,
        targetScope: 'RIVAL_UNITS'
      });
    } else {
      eligibleUnits[0].isSpent = true;
      state.actionLog.unshift(`🦅 [Off-Duty Malfini Rival] ¡PLAY! Gira a tu unidad "${eligibleUnits[0].name}".`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-090: Pacifica Netrunner
  // "PLAY If your Street Cred is an even number, a rival Unit can't ready until your next turn."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-090') {
    const myCred = (p.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    if (myCred % 2 !== 0) {
      state.actionLog.unshift(`💻 [Pacifica Netrunner] ¡PLAY! Tu Street Cred (${myCred}) es impar; requiere número par.`);
      notifyTrigger('💻 PACIFICA NETRUNNER // PLAY', `Tu Street Cred es ${myCred} (impar). Solo bloquea enderezado si es par.`, 'info');
      return;
    }
    const oppUnits = opp.field || [];
    if (oppUnits.length === 0) {
      state.actionLog.unshift(`💻 [Pacifica Netrunner] ¡PLAY! Street Cred par (${myCred}), pero el rival no tiene unidades.`);
      notifyTrigger('💻 PACIFICA NETRUNNER // PLAY', 'Street Cred par, pero el rival no tiene unidades en el campo.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-090',
        sourceCardName: 'Pacifica Netrunner',
        sourceCardImage: unitInstance.image,
        title: '💻 PACIFICA NETRUNNER // HABILIDAD PLAY',
        prompt: `Tu Street Cred (${myCred}) es par. Selecciona una Unidad rival que NO podrá enderezarse hasta tu próximo turno:`,
        effectType: 'CANNOT_READY',
        targetScope: 'RIVAL_UNITS'
      });
    } else {
      const casterIsActive = state.activePlayer === playerKey;
      oppUnits[0].cannotReadyUntilNextTurn = true;
      oppUnits[0].cannotReadyUntilTurn = state.turnNumber + (casterIsActive ? 2 : 1);
      oppUnits[0].cannotReadyByPlayerKey = playerKey;
      state.actionLog.unshift(`💻 [Pacifica Netrunner Rival] ¡PLAY! Tu unidad "${oppUnits[0].name}" no podrá enderezarse.`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-096: Placide // Voodoo Sentinel
  // "PLAY ATTACK You may discard 1 Program. If you do, bottom-deck a rival Unit."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-096') {
    const handProgs = (p.hand || []).filter((c) => isProgramCard(c));
    const oppUnits = opp.field || [];
    if (playerKey === 'player') {
      if (handProgs.length === 0 || oppUnits.length === 0) {
        const why = handProgs.length === 0 ? 'no tienes Programas en mano para descartar' : 'el rival no tiene unidades en el campo';
        state.actionLog.unshift(`📡 [Placide] ¡PLAY activado! No se puede ejecutar (${why}).`);
        notifyTrigger('📡 PLACIDE // PLAY', `Habilidad PLAY disparada, pero ${why}.`, 'info');
      } else {
        state.pendingCardChoice = {
          type: 'PLACIDE_DISCARD_1',
          playerKey: 'player',
          sourceCardId: 'CP-096',
          sourceCardName: 'Placide // Voodoo Sentinel',
          sourceCardImage: unitInstance.image,
          title: '📡 PLACIDE // HABILIDAD PLAY',
          prompt: 'Puedes descartar 1 Programa de tu mano. Si lo haces, enviarás una Unidad rival al fondo de su mazo:',
          cards: handProgs,
          eligibleIds: handProgs.map((c) => c.instanceId),
          maxChoices: 1,
          minChoices: 0,
          selectedIds: [],
          filterDescription: 'Elige 1 Programa para descartar (o ninguno para omitir)'
        };
      }
    } else if (handProgs.length > 0 && oppUnits.length > 0) {
      const engineIds = new Set(['CP-095', 'CP-077', 'CP-096', 'CP-064', 'CP-075', 'CP-054', 'CP-056', 'CP-149']);
      const scorePlacideTarget = (u) =>
        getNumericUnitPower(u) * 10 +
        (u.gear?.length || 0) * 24 +
        (/blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`) ? 18 : 0) +
        (engineIds.has(resolveCardId(u)) ? 16 : 0);
      const target = [...oppUnits].sort((a, b) => scorePlacideTarget(b) - scorePlacideTarget(a))[0];
      const [toDiscard] = pickLeastValuableProgramsToDiscard(handProgs, 1, p);
      const isTinyChump =
        getNumericUnitPower(target) <= 2 &&
        (target.gear?.length || 0) === 0 &&
        !/blocker/i.test(`${target.keywords || ''} ${target.rulesText || ''}`) &&
        (opp.gigs || []).length < 6;
      const onlyHasPremium = handProgs.length === 1 && ['CP-112', 'CP-130', 'CP-085'].includes(resolveCardId(toDiscard));
      if (toDiscard && !(isTinyChump && onlyHasPremium)) {
        const idx = p.hand.indexOf(toDiscard);
        if (idx !== -1) p.trash.push(p.hand.splice(idx, 1)[0]);
        const oIdx = opp.field.indexOf(target);
        if (oIdx !== -1) {
          const [removed] = opp.field.splice(oIdx, 1);
          sendUnitToBottomDeck(opp, removed, state);
          state.actionLog.unshift(`📡 [Placide Rival] ¡PLAY! Descarta "${toDiscard.name}" y envía a "${removed.name}" al fondo de tu mazo.`);
        }
      }
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-108: Royce // Don't Call Me Simon
  // "PLAY Defeat a rival Unit with power 2 or less. If you have more Street Cred than a Rival, defeat a rival Unit with power 3 or less instead."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-108') {
    const myCred = (p.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    const oppCred = (opp.gigs || []).reduce((s, g) => s + (g.value || 0), 0);
    const maxPower = myCred > oppCred ? 3 : 2;
    const eligible = (opp.field || []).filter((u) => (u.currentPower || 0) <= maxPower);

    if (eligible.length === 0) {
      state.actionLog.unshift(`🦾 [Royce] ¡PLAY activado! El rival no tiene unidades con Fuerza ≤ ${maxPower}.`);
      notifyTrigger('🦾 ROYCE // PLAY', `El rival no tiene unidades con Fuerza ≤ ${maxPower}.`, 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-108',
        sourceCardName: "Royce // Don't Call Me Simon",
        sourceCardImage: unitInstance.image,
        title: '🦾 ROYCE // HABILIDAD PLAY',
        prompt: `Selecciona una Unidad rival con Fuerza ≤ ${maxPower} para destruirla:`,
        effectType: 'DEFEAT',
        targetScope: 'RIVAL_UNITS',
        maxPower
      });
    } else {
      const target = [...eligible].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const [dead] = opp.field.splice(opp.field.indexOf(target), 1);
      sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
      state.actionLog.unshift(`🦾 [Royce Rival] ¡PLAY! Destruye a tu unidad "${dead.name}" (Fuerza ≤ ${maxPower}).`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-113: Sandayu Oda // Hanako's Guardian
  // "PLAY Spend a rival Unit for each friendly value-pair of Gigs. // This Unit can attack rival Units the turn it's played."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-113') {
    unitInstance.canAttackSpentUnitsTurnPlayed = true;
    const pairs = countGigValuePairs(p.gigs || []);
    const readyOppUnits = (opp.field || []).filter((u) => !u.isSpent);
    if (pairs === 0 || readyOppUnits.length === 0) {
      state.actionLog.unshift(
        `⚔️ [Sandayu Oda] ¡PLAY! Puede atacar a unidades rivales este turno. (Parejas de Gigs: ${pairs}, rivales listas: ${readyOppUnits.length}).`
      );
      notifyTrigger(
        '⚔️ SANDAYU ODA // PLAY',
        pairs === 0
          ? 'Sandayu Oda entra listo para atacar a unidades rivales este turno (no controlas parejas de Gigs para girar rivales).'
          : 'Sandayu Oda entra listo para atacar a unidades rivales este turno (el rival no tiene unidades listas para girar).',
        'info'
      );
    } else if (playerKey === 'player' && pairs < readyOppUnits.length) {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-113',
        sourceCardName: 'Sandayu Oda // Hanako\'s Guardian',
        sourceCardImage: unitInstance.image,
        title: '⚔️ SANDAYU ODA // HABILIDAD PLAY',
        prompt: `Tienes ${pairs} pareja(s) de Gigs de igual valor. Selecciona una Unidad rival para girarla (Spend):`,
        effectType: 'SPEND',
        targetScope: 'RIVAL_UNITS',
        remainingSpends: pairs - 1
      });
    } else {
      const toSpend = readyOppUnits.slice(0, pairs);
      toSpend.forEach((u) => { u.isSpent = true; });
      state.actionLog.unshift(
        `⚔️ [Sandayu Oda] ¡PLAY! Por tus ${pairs} pareja(s) de Gigs, gira a: ${toSpend.map((u) => u.name).join(', ')}.`
      );
      notifyTrigger('⚔️ SANDAYU ODA // PLAY', `Giradas ${toSpend.length} unidad(es) rival(es): ${toSpend.map((u) => u.name).join(', ')}.`, 'success');
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-133: Tyger's Whisper
  // "PLAY You may Call a Legend for free. (You can only Call a Legend once per turn.)"
  // -------------------------------------------------------------------------
  if (cardId === 'CP-133') {
    if (p.hasCalledLegendThisTurn) {
      state.actionLog.unshift(`🐯 [Tyger's Whisper] ¡PLAY activado! Pero ya llamaste a una Leyenda este turno (máximo 1/turno).`);
      notifyTrigger("🐯 TYGER'S WHISPER // PLAY", 'Ya has llamado a una Leyenda este turno (límite oficial: 1 vez por turno).', 'info');
      return;
    }
    const faceDownLegends = (p.legends || []).filter(
      (l) => !l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
    );
    if (faceDownLegends.length === 0) {
      state.actionLog.unshift(`🐯 [Tyger's Whisper] ¡PLAY activado! Todas tus Leyendas ya están boca arriba.`);
      notifyTrigger("🐯 TYGER'S WHISPER // PLAY", 'Todas tus Leyendas ya están boca arriba.', 'info');
    } else if (playerKey === 'player') {
      queueTargetSelection(state, {
        actionType: 'CALL_LEGEND_FREE',
        sourceCardId: 'CP-133',
        sourceCardName: "Tyger's Whisper",
        sourceCardImage: unitInstance.image,
        sourceUnitId: unitInstance.instanceId,
        title: "🐯 TYGER'S WHISPER // CALL LEYENDA GRATIS",
        prompt:
          'Haz clic en la Leyenda boca abajo que deseas llamar GRATIS (y confirma) o pulsa OMITIR:',
        allowSkip: true
      });
    } else {
      // Bot AI: elige una de sus Leyendas boca abajo (priorizando las ya giradas para no gastar una lista, y si hay empate al azar entre ellas)
      const spentFaceDown = faceDownLegends.filter((l) => l.isSpent);
      const pool = spentFaceDown.length > 0 ? spentFaceDown : faceDownLegends;
      const targetLeg = pool[Math.floor(Math.random() * pool.length)];
      targetLeg.isFaceUp = true;
      p.hasCalledLegendThisTurn = true;
      state.actionLog.unshift(`🐯 [Tyger's Whisper Rival] ¡PLAY! Llama GRATIS a su Leyenda "${targetLeg.name}" boca arriba.`);
      executeCallLegendTrigger(state, playerKey, targetLeg);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-139: Valentino Street Racer
  // "PLAY Give another friendly Unit with cost 5 or less ADRENALINE this turn."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-139') {
    const eligible = (p.field || []).filter(
      (u) => u.instanceId !== unitInstance.instanceId && getNumericCost(u) <= 5
    );
    if (eligible.length === 0) {
      state.actionLog.unshift(`🏎️ [Valentino Street Racer] ¡PLAY activado! No tienes otra Unidad aliada con coste ≤ 5 €$.`);
      notifyTrigger('🏎️ VALENTINO STREET RACER // PLAY', 'No controlas otra unidad aliada con coste ≤ 5 €$.', 'info');
    } else if (playerKey === 'player' && eligible.length > 1) {
      queueTargetSelection(state, {
        actionType: 'TARGET_UNIT',
        sourceCardId: 'CP-139',
        sourceCardName: 'Valentino Street Racer',
        sourceCardImage: unitInstance.image,
        title: '🏎️ VALENTINO STREET RACER // HABILIDAD PLAY',
        prompt: 'Selecciona otra Unidad aliada con coste ≤ 5 €$ para otorgarle ADRENALINE este turno:',
        effectType: 'ADRENALINE',
        targetScope: 'FRIENDLY_UNITS',
        maxCost: 5,
        excludeInstanceId: unitInstance.instanceId
      });
    } else {
      // Bot AI (o 1 solo objetivo): priorizar siempre unidades con Lag listas para atacar (Dexter DeShawn, Pepe Najarro, MaxTac Squadron, mayor poder)
      const sortedEligible = [...eligible].sort((a, b) => {
        const scoreTarget = (u) => {
          const uid = resolveCardId(u);
          let sc = (u.isLagging && !u.isSpent ? 100 : 0) + (Number(u.currentPower || 0) * 8);
          if (uid === 'CP-027') sc += 22; // Dexter DeShawn // One Last Chance (combo GGY Chicago)
          if (uid === 'CP-095') sc += 24; // Pepe Najarro // Working Doubles
          if (uid === 'CP-072') sc += 14; // MaxTac Squadron
          if (uid === 'CP-019' || uid === 'CP-077') sc -= 200; // Nunca dar Adrenaline a Corpo Security / Misty
          return sc;
        };
        return scoreTarget(b) - scoreTarget(a);
      });
      const otherUnit = sortedEligible[0];
      otherUnit.isLagging = false;
      otherUnit.hasAdrenaline = true;
      otherUnit.hasTemporaryAdrenalineThisTurn = true;
      state.actionLog.unshift(`🏎️ [Valentino Street Racer] ¡PLAY! Otorga ADRENALINE a "${otherUnit.name}" (puede atacar ya).`);
      notifyTrigger('🏎️ VALENTINO STREET RACER // PLAY', `"${otherUnit.name}" gana ADRENALINE y puede atacar este turno.`, 'success');
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-142: Viktor Vektor // You Might Feel a Little Pinch
  // "PLAY Play a CYBERWARE Gear with cost 2 or less from your trash for free. Equip it only to another friendly Unit."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-142') {
    const otherUnits = (p.field || []).filter((u) => u.instanceId !== unitInstance.instanceId);
    const eligibleGears = (p.trash || []).filter((c) => {
      if (!isGearCard(c) || getNumericCost(c) > 2) return false;
      const meta = String(c.traits || c.cardType || '').toUpperCase();
      return meta.includes('CYBERWARE') || !meta;
    });

    if (otherUnits.length === 0 || eligibleGears.length === 0) {
      const why = otherUnits.length === 0
        ? 'no tienes otra Unidad aliada a la que equipar el Gear'
        : 'no tienes ningún Gear CYBERWARE de coste ≤ 2 €$ en tu Basura';
      state.actionLog.unshift(`💉 [Viktor Vektor] ¡PLAY activado! No se puede ejecutar (${why}).`);
      notifyTrigger('💉 VIKTOR VEKTOR // PLAY', `Habilidad PLAY disparada, pero ${why}.`, 'info');
    } else if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'VIKTOR_PLAY_TRASH_GEAR',
        playerKey: 'player',
        sourceCardId: 'CP-142',
        sourceCardName: 'Viktor Vektor // You Might Feel a Little Pinch',
        sourceCardImage: unitInstance.image,
        excludeUnitId: unitInstance.instanceId,
        title: '💉 VIKTOR VEKTOR // HABILIDAD PLAY',
        prompt: 'Elige 1 Gear CYBERWARE de coste ≤ 2 €$ de tu Basura para equiparlo GRATIS a otra Unidad aliada:',
        cards: eligibleGears,
        eligibleIds: eligibleGears.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: 0,
        selectedIds: [],
        filterDescription: 'Gear CYBERWARE con coste ≤ 2 €$'
      };
    } else {
      const unitAlreadyBlocker = (u) => {
        const uid = resolveCardId(u);
        if (uid === 'CP-138' || uid === 'CP-042') return false;
        if (u?.isTemporaryBlockerThisTurn) return true;
        if (Array.isArray(u?.gear) && u.gear.some((g) => ['CP-068', 'CP-102'].includes(resolveCardId(g)))) return true;
        const kw = Array.isArray(u?.keywords) ? u.keywords.join(' ') : String(u?.keywords || '');
        if (/\bblocker\b/i.test(kw)) return true;
        return /(?:^|\n|\.\s+)BLOCKER\b/.test(String(u?.rulesText || u?.ability || ''));
      };
      const nonBlockerOthers = otherUnits.filter((u) => !unitAlreadyBlocker(u));
      const usefulGears = eligibleGears.filter((g) => resolveCardId(g) !== 'CP-068' || nonBlockerOthers.length > 0);
      if (usefulGears.length === 0) {
        state.actionLog.unshift(`💉 [Viktor Vektor Rival] ¡PLAY! Decide no equipar Mandibular Upgrade sobre unidades que ya tienen Blocker.`);
        return;
      }
      const getGearPow = (g) => {
        if (typeof g?.powerBonus === 'number') return g.powerBonus;
        if (typeof g?.parsedPower === 'number') return g.parsedPower;
        const m = String(g?.powerVal ?? g?.power ?? '').match(/-?\d+/);
        return m ? parseInt(m[0], 10) : 0;
      };
      const gear = [...usefulGears].sort((a, b) => getGearPow(b) - getGearPow(a))[0];
      const isMandibular = resolveCardId(gear) === 'CP-068';
      const candidateHosts = isMandibular ? nonBlockerOthers : otherUnits;
      const targetUnit = [...candidateHosts].sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const gIdx = p.trash.indexOf(gear);
      if (gIdx !== -1) p.trash.splice(gIdx, 1);
      targetUnit.gear = targetUnit.gear || [];
      targetUnit.gear.push(gear);
      const bonus = getGearPow(gear);
      if (bonus !== 0) {
        targetUnit.currentPower = Math.max(0, (targetUnit.currentPower || 0) + bonus);
      }
      state.actionLog.unshift(`💉 [Viktor Vektor Rival] ¡PLAY! Equipa gratis "${gear.name}" desde la Basura a "${targetUnit.name}".`);
    }
    return;
  }

  // -------------------------------------------------------------------------
  // CP-145: Westbrook Netrunner
  // "PLAY Until your next turn, rival Legends can't steal friendly Gigs with value less than their power."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-145') {
    p.westbrookProtectionActive = true;
    state.actionLog.unshift(
      `🌐 [Westbrook Netrunner] ¡PLAY! Hasta tu próximo turno, las Leyendas rivales no pueden robar tus Gigs con valor inferior a su Fuerza.`
    );
    notifyTrigger('🌐 WESTBROOK NETRUNNER // PLAY', 'Protección activa hasta tu próximo turno contra robo de Gigs por Leyendas rivales.', 'success');
    return;
  }

  // -------------------------------------------------------------------------
  // CP-149: Yorinobu Arasaka // Steel Dragon
  // "PLAY You may play a Unit with cost 4 or less from your hand or trash for free. It can attack rival Units this turn."
  // -------------------------------------------------------------------------
  if (cardId === 'CP-149') {
    const handUnits = (p.hand || [])
      .filter((c) => isUnitCard(c) && getNumericCost(c) <= 4)
      .map((c) => ({ ...c, _yorinobuZone: 'HAND' }));
    const trashUnits = (p.trash || [])
      .filter((c) => isUnitCard(c) && getNumericCost(c) <= 4)
      .map((c) => ({ ...c, _yorinobuZone: 'TRASH' }));
    const eligibleUnits = [...handUnits, ...trashUnits];

    if (playerKey === 'player') {
      if (eligibleUnits.length === 0) {
        state.actionLog.unshift(`🐉 [Yorinobu Arasaka] ¡PLAY activado! No tienes Unidades con coste ≤ 4 €$ en Mano ni en Basura.`);
        notifyTrigger('🐉 YORINOBU ARASAKA // PLAY', 'No tienes Unidades de coste ≤ 4 €$ en tu Mano ni en tu Basura.', 'info');
      } else {
        state.pendingCardChoice = {
          type: 'YORINOBU_PLAY_FREE_UNIT',
          playerKey: 'player',
          sourceCardId: 'CP-149',
          sourceCardName: 'Yorinobu Arasaka // Steel Dragon',
          sourceCardImage: unitInstance.image,
          title: '🐉 YORINOBU ARASAKA // HABILIDAD PLAY',
          prompt: `Elige 1 Unidad con coste ≤ 4 €$ de tu Mano o Basura para jugarla GRATIS (podrá atacar a Unidades rivales este turno):`,
          cards: eligibleUnits,
          eligibleIds: eligibleUnits.map((c) => c.instanceId),
          maxChoices: 1,
          minChoices: 0,
          selectedIds: [],
          filterDescription: 'Unidades de Mano o Basura con coste ≤ 4 €$'
        };
      }
    } else if (eligibleUnits.length > 0) {
      // Bot AI v7.2 (RRY Smasher): priorizar SIEMPRE sacar la Unidad de la BASURA (+1 carta gratis!) y usar fuerza numérica real
      const chosen = [...eligibleUnits].sort((a, b) => {
        const aScore = getNumericUnitPower(a) * 10 + (a._yorinobuZone === 'TRASH' ? 15 : 0);
        const bScore = getNumericUnitPower(b) * 10 + (b._yorinobuZone === 'TRASH' ? 15 : 0);
        return bScore - aScore;
      })[0];
      if (chosen._yorinobuZone === 'HAND') {
        const idx = p.hand.findIndex((c) => c.instanceId === chosen.instanceId);
        if (idx !== -1) p.hand.splice(idx, 1);
      } else {
        const idx = p.trash.findIndex((c) => c.instanceId === chosen.instanceId);
        if (idx !== -1) p.trash.splice(idx, 1);
      }
      const chosenId = resolveCardId(chosen);
      const hasInnateAdrenaline = chosenId === 'CP-078' || chosenId === 'CP-101';
      const deployed = {
        ...chosen,
        isSpent: false,
        isLagging: !hasInnateAdrenaline,
        hasAdrenaline: hasInnateAdrenaline,
        canAttackSpentUnitsTurnPlayed: true,
        turnEntered: state.turnNumber,
        currentPower: getNumericUnitPower(chosen) || 1,
        gear: []
      };
      p.field.push(deployed);
      state.actionLog.unshift(`🐉 [Yorinobu Arasaka Rival] ¡PLAY! Despliega gratis a "${deployed.name}" (${chosen._yorinobuZone === 'TRASH' ? 'desde Basura' : 'desde Mano'}).`);
      executeUnitPlayTrigger(state, 'bot', deployed);
    }
    return;
  }
}

// =========================================================================
// 3. MOTOR DE DISPARADORES DE ATAQUE (ON-ATTACK TRIGGERS)
// =========================================================================

export function executeUnitAttackTrigger(state, playerKey, attackerUnit) {
  return withTriggerSource(state, attackerUnit?.instanceId, () => _executeUnitAttackTrigger(state, playerKey, attackerUnit));
}

function _executeUnitAttackTrigger(state, playerKey, attackerUnit) {
  if (!state || !attackerUnit) return;
  const p = state[playerKey];
  const oppKey = playerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const cardId = resolveCardId(attackerUnit);
  const cardName = attackerUnit.name || 'Unidad';

  // CP-095: Pepe Najarro // Working Doubles
  // "ATTACK If you control a value-pair of Gigs, ready up to 2 MERC Legends in your Legends area."
  if (cardId === 'CP-095') {
    const pairs = countGigValuePairs(p.gigs || []);
    if (pairs <= 0) {
      state.actionLog.unshift(
        `🍸 [Pepe Najarro] ¡ATTACK activado! No controlas ninguna pareja de Gigs con el mismo valor.`
      );
      return;
    }
    const spentMercLegends = (p.legends || []).filter((l) => {
      if (!l.isFaceUp || !l.isSpent || l.isOnField || l.isRemovedFromGame) return false;
      const meta = `${l.traits || ''} ${l.cardType || ''}`;
      return /\bMERC\b/i.test(meta);
    });
    if (spentMercLegends.length === 0) {
      state.actionLog.unshift(
        `🍸 [Pepe Najarro] ¡ATTACK! Controlas pareja de Gigs, pero no tienes Leyendas MERC boca arriba y giradas en tu Zona de Leyendas.`
      );
      return;
    }
    if (playerKey === 'player' && spentMercLegends.length > 2) {
      state.pendingCardChoice = {
        type: 'PEPE_READY_MERC_LEGENDS',
        playerKey: 'player',
        sourceCardId: 'CP-095',
        sourceCardName: 'Pepe Najarro // Working Doubles',
        sourceCardImage: attackerUnit.image,
        title: '🍸 PEPE NAJARRO // HABILIDAD ATTACK',
        prompt: '¡Controlas una pareja de Gigs! Elige hasta 2 Leyendas MERC giradas en tu Zona de Leyendas para enderezarlas:',
        cards: spentMercLegends,
        eligibleIds: spentMercLegends.map((l) => l.instanceId),
        maxChoices: 2,
        minChoices: 0,
        selectedIds: [],
        filterDescription: 'Hasta 2 Leyendas MERC giradas en tu Zona de Leyendas'
      };
      return;
    }
    const toReady = spentMercLegends.slice(0, 2);
    toReady.forEach((l) => {
      l.isSpent = false;
    });
    state.actionLog.unshift(
      `🍸 [Pepe Najarro] ¡ATTACK! ¡Pareja de Gigs confirmada! Endereza ${toReady.length} Leyenda(s) MERC: ${toReady.map((l) => l.name).join(', ')}.`
    );
    return;
  }

  // CP-096: Placide // Voodoo Sentinel ("PLAY ATTACK You may discard 1 Program. If you do, bottom-deck a rival Unit.")
  if (cardId === 'CP-096') {
    const handProgs = (p.hand || []).filter((c) => isProgramCard(c));
    const oppUnits = opp.field || [];
    if (playerKey === 'player' && handProgs.length > 0 && oppUnits.length > 0) {
      state.pendingCardChoice = {
        type: 'PLACIDE_DISCARD_1',
        playerKey: 'player',
        sourceCardId: 'CP-096',
        sourceCardName: 'Placide // Voodoo Sentinel',
        sourceCardImage: attackerUnit.image,
        title: '📡 PLACIDE // HABILIDAD ATTACK',
        prompt: 'Puedes descartar 1 Programa de tu mano. Si lo haces, enviarás una Unidad rival al fondo de su mazo:',
        cards: handProgs,
        eligibleIds: handProgs.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: 0,
        selectedIds: [],
        filterDescription: 'Elige 1 Programa para descartar (o ninguno para omitir)'
      };
    } else if (playerKey === 'bot' && handProgs.length > 0 && oppUnits.length > 0) {
      const engineIds = new Set(['CP-095', 'CP-077', 'CP-096', 'CP-064', 'CP-075', 'CP-054', 'CP-056', 'CP-149']);
      const scorePlacideTarget = (u) => {
        const isReadyBlocker = !u.isSpent && /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`);
        return (
          getNumericUnitPower(u) * 10 +
          (u.gear?.length || 0) * 24 +
          (isReadyBlocker ? 32 : 0) + // Al atacar, despejar el Blocker listo asegura 2 Gigs!
          (engineIds.has(resolveCardId(u)) ? 16 : 0)
        );
      };
      const target = [...oppUnits].sort((a, b) => scorePlacideTarget(b) - scorePlacideTarget(a))[0];
      const [toDiscard] = pickLeastValuableProgramsToDiscard(handProgs, 1, p);
      if (toDiscard && target) {
        const idx = p.hand.indexOf(toDiscard);
        if (idx !== -1) p.trash.push(p.hand.splice(idx, 1)[0]);
        const oIdx = opp.field.indexOf(target);
        if (oIdx !== -1) {
          const [removed] = opp.field.splice(oIdx, 1);
          sendUnitToBottomDeck(opp, removed, state);
          state.actionLog.unshift(`📡 [Placide Rival] ¡ATTACK! Descarta "${toDiscard.name}" y envía a "${removed.name}" al fondo de tu mazo.`);
        }
      }
    }
  }

  // CP-031: El Sombrerón
  if (cardId === 'CP-031') {
    const maxGig = Math.max(1, ...(p.gigs || []).map((g) => g.value || 1));
    attackerUnit.currentPower = (attackerUnit.currentPower || 0) + maxGig;
    state.actionLog.unshift(`🤠 [El Sombrerón] Suma el valor de tu mayor Gig (+${maxGig} poder) al ataque.`);
  }

  // CP-034: Evelyn Parker // Scheming Siren
  if (cardId === 'CP-034') {
    drawCards(p, 1, state, cardName);
    discardCards(p, 1, state, cardName);
  }

  // CP-041: Goro Takemura // Losing His Way
  if (cardId === 'CP-041') {
    const allFaceUp = (p.legends || []).every((l) => l.isFaceUp);
    if (allFaceUp && p.legends?.length > 0) {
      attackerUnit.currentPower = (attackerUnit.currentPower || 0) + 5;
      state.actionLog.unshift(`⚔️ [Goro Takemura] ¡Todas las leyendas activas! +5 de poder al ataque.`);
    }
  }

  // CP-052: Jackie Welles // Ride or Die Choom
  if (cardId === 'CP-052') {
    const evenGigs = (p.gigs || []).filter((g) => (g.value || 0) % 2 === 0).length;
    if (evenGigs > 0) {
      const bonus = evenGigs * 2;
      attackerUnit.currentPower = (attackerUnit.currentPower || 0) + bonus;
      state.actionLog.unshift(`🏍️ [Jackie Welles] +${bonus} de poder por tus ${evenGigs} Gig(s) pares.`);
    }
  }

  // CP-115: Sasha Yakovleva // Won't Let You Down
  if (cardId === 'CP-115') {
    if (p.deck && p.deck.length > 0) {
      const revealed = p.deck.shift();
      p.hand.push(revealed);
      const bonus = revealed.costNum || 1;
      attackerUnit.currentPower = (attackerUnit.currentPower || 0) + bonus;
      state.actionLog.unshift(`🐱 [Sasha Yakovleva] Revela "${revealed.name}" (+${bonus} poder al ataque).`);
    }
  }

  // CP-121: Sketchy Ripper
  if (cardId === 'CP-121' || attackerUnit.name.includes('Sketchy Ripper')) {
    const examined = (p.deck || []).splice(0, Math.min(3, p.deck?.length || 0));
    const gears = examined.filter((c) => c.officialType === 'GEAR' || c.type?.includes('GEAR'));

    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'SEARCH_AND_CHOOSE',
        sourceZone: 'DECK',
        sourceCardId: 'CP-121',
        sourceCardName: attackerUnit.name,
        sourceCardImage: attackerUnit.image,
        title: '🔧 SKETCHY RIPPER // HABILIDAD ATTACK',
        prompt: examined.length > 0
          ? 'Se han examinado las 3 cartas superiores de tu mazo. Selecciona 1 Gear para añadir a tu mano (el resto irá al fondo de tu mazo):'
          : 'Tu mazo está vacío. No hay cartas que examinar.',
        cards: examined,
        eligibleIds: gears.map((g) => g.instanceId),
        maxChoices: 1,
        minChoices: gears.length > 0 ? 1 : 0,
        filterDescription: 'Solo cartas de tipo Gear',
        remainingDestination: 'BOTTOM_DECK',
        destination: 'HAND'
      };
    } else {
      // Bot auto-resolves
      if (gears.length > 0) {
        const found = gears[0];
        const remaining = examined.filter((c) => c.instanceId !== found.instanceId);
        p.hand.push(found);
        p.deck.push(...remaining);
        state.actionLog.unshift(`🔧 [Sketchy Ripper] ¡El rival encontró "${found.name}"! Añadido a su mano.`);
      } else {
        p.deck.push(...examined);
        state.actionLog.unshift(`🔍 [Sketchy Ripper] El rival revisó 3 cartas pero no encontró ningún Gear.`);
      }
    }
  }

  // CP-122: Swordwise Huscle
  if (cardId === 'CP-122') {
    if ((attackerUnit.currentPower || 0) >= 5) {
      drawCards(p, 1, state, cardName);
    }
  }

  // CP-027: Dexter DeShawn // One Last Chance ("PLAY ATTACK Adjust a Gig by up to 1.")
  if (cardId === 'CP-027') {
    const allGigs = [...(p.gigs || []), ...(opp.gigs || [])];
    if (allGigs.length > 0) {
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'ADJUST_GIG',
          sourceCardId: 'CP-027',
          sourceCardName: 'Dexter DeShawn // One Last Chance',
          sourceCardImage: attackerUnit.image,
          title: '🎲 DEXTER DESHAWN // HABILIDAD ATTACK',
          prompt: '¡Dexter ataca! Elige cualquier Gig en juego (tuyo o del rival) para ajustarlo en +1, -1 o dejarlo igual:',
          canIncrease: true,
          canDecrease: true,
          maxDelta: 1,
          allowZero: true
        });
      } else {
        executeSmartBotAdjustGigByOne(state, playerKey, 'Dexter DeShawn Rival', {
          requireDistinctValues: 0,
          allowOpponent: true,
          icon: '🎲'
        });
      }
    }
  }

  // GEARS EQUIPADOS CON TRIGGER ATTACK:
  // CP-030: Dying Night // V's Pistol ("ATTACK Decrease a Gig by up to 2.")
  const dyingNights = (attackerUnit.gear || []).filter((g) => resolveCardId(g) === 'CP-030');
  if (dyingNights.length > 0) {
    const allGigs = [...(p.gigs || []), ...(opp.gigs || [])];
    dyingNights.forEach((pistol) => {
      if (allGigs.length === 0) return;
      if (playerKey === 'player') {
        queueTargetSelection(state, {
          actionType: 'ADJUST_GIG',
          sourceCardId: 'CP-030',
          sourceCardName: "Dying Night // V's Pistol",
          sourceCardImage: pistol.image || attackerUnit.image,
          title: "🔫 DYING NIGHT // HABILIDAD ATTACK (-HASTA 2)",
          prompt: `"${attackerUnit.name}" ataca con Dying Night. Elige cualquier Gig en juego (tuyo o del rival) para reducirlo en -1, -2 o dejarlo igual:`,
          canIncrease: false,
          canDecrease: true,
          maxDelta: 2,
          allowZero: true
        });
      } else {
        const targetGig =
          (opp.gigs && opp.gigs.length > 0 ? [...opp.gigs].sort((a, b) => b.value - a.value)[0] : null) ||
          (p.gigs || [])[0];
        if (targetGig) {
          const isOpp = (opp.gigs || []).includes(targetGig);
          const oldVal = targetGig.value;
          targetGig.value = Math.max(1, (targetGig.value || 1) - 2);
          state.actionLog.unshift(
            `🔫 [Dying Night Rival] ¡ATTACK! Reduce el Gig ${String(targetGig.die).toUpperCase()} de ${oldVal} a ${targetGig.value}.`
          );
          if (isOpp) triggerMeredithStoutOnRivalGigModify(state, oppKey);
        }
      }
    });
  }
}

// =========================================================================
// 4. MOTOR DE VICTORIA EN COMBATE (ON COMBAT WIN TRIGGERS)
// =========================================================================

export function executeCombatWinTrigger(state, winnerPlayerKey, winningUnit, defeatedUnit) {
  if (!state || !winningUnit) return;
  const p = state[winnerPlayerKey];
  const cardId = winningUnit.id || '';

  // CP-054: Johnny Silverhand // Never Stop Fighting
  if (cardId === 'CP-054' || winningUnit.name.includes('Never Stop Fighting')) {
    const readyBlocked =
      typeof winningUnit.cannotReadyUntilTurn === 'number'
        ? state.turnNumber < winningUnit.cannotReadyUntilTurn
        : Boolean(winningUnit.cannotReadyUntilNextTurn);
    if (!winningUnit.hasReadiedThisTurn && !readyBlocked) {
      winningUnit.isSpent = false;
      winningUnit.hasReadiedThisTurn = true;
      state.actionLog.unshift(`🎸 [Johnny Silverhand] "Never Stop Fighting": ¡Gana el combate y se ENDEREZA!`);
    } else if (!winningUnit.hasReadiedThisTurn && readyBlocked) {
      state.actionLog.unshift(`🔒 [Johnny Silverhand] No puede enderezarse (bloqueado por Memory Relapse / Pacifica Netrunner).`);
    }
  }

  // CP-116: Satori // Sword of Saburo (Gear)
  const hasSatori = (winningUnit.gear || []).some((g) => g.id === 'CP-116' || g.name.includes('Satori'));
  if (hasSatori) {
    drawCards(p, 1, state, 'Satori // Sword of Saburo');
  }

  // CP-010: Appetite for Destruction ("The next time a friendly Unit wins a fight by 3+ power this turn, it also steals a Gig.")
  if (p.appetiteForDestructionActive) {
    const winPow = Number(winningUnit?.currentPower) || 0;
    const defPow = Number(defeatedUnit?.currentPower) || 0;
    if (winPow - defPow >= 3) {
      p.appetiteForDestructionActive = false;
      const oppKey = winnerPlayerKey === 'player' ? 'bot' : 'player';
      const opp = state[oppKey];
      if (opp.gigs && opp.gigs.length > 0) {
        const [stolen] = opp.gigs.splice(0, 1);
        const origOwner = stolen.originalOwner || stolen.rolledBy || null;
        stolen.stolenFrom = origOwner && origOwner === winnerPlayerKey ? null : oppKey;
        p.gigs.push(stolen);
        state.actionLog.unshift(
          `💎 [Appetite for Destruction] ¡Victoria por 3+ de fuerza! ${p.name} roba el Gig ${String(stolen.die || '').toUpperCase()} (Valor: ${stolen.value}) de ${opp.name}.`
        );
      }
    }
  }
}

// =========================================================================
// 5. MOTOR DE DERROTA EN COMBATE (ON COMBAT LOSS TRIGGERS)
// =========================================================================

export function executeCombatLossTrigger(state, losingPlayerKey, losingUnit, winningRivalUnit) {
  if (!state) return;
  const p = state[losingPlayerKey];
  const oppKey = losingPlayerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];

  // CP-066: Maelstrom Zealots
  if (losingUnit.id === 'CP-066' && winningRivalUnit) {
    const idx = (opp.field || []).findIndex((u) => u.instanceId === winningRivalUnit.instanceId);
    if (idx !== -1) {
      if (opp.field[idx].cannotBeDefeatedThisTurn) {
        state.actionLog.unshift(`🛡️ [Maelstrom Zealots] "${opp.field[idx].name}" no puede ser derrotada este turno.`);
      } else {
        const [dead] = opp.field.splice(idx, 1);
        sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
        state.actionLog.unshift(`💀 [Maelstrom Zealots] Al ser derrotado, destruye a la unidad rival victoriosa "${dead.name}".`);
        executeUnitDefeatedTrigger(state, oppKey, dead);
      }
    }
  }

  // CP-112: Safety Override
  if (p.safetyOverrideActive && winningRivalUnit) {
    p.safetyOverrideActive = false;
    const idx = (opp.field || []).findIndex((u) => u.instanceId === winningRivalUnit.instanceId);
    if (idx !== -1) {
      if (opp.field[idx].cannotBeDefeatedThisTurn) {
        state.actionLog.unshift(`🛡️ [Safety Override] "${opp.field[idx].name}" no puede ser derrotada este turno.`);
      } else {
        const [dead] = opp.field.splice(idx, 1);
        sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
        state.actionLog.unshift(`💥 [Safety Override] ¡Venganza automática! Destruye a "${dead.name}".`);
        executeUnitDefeatedTrigger(state, oppKey, dead);
      }
    }
  }
}

// =========================================================================
// 6. MOTOR DE DERROTA DE UNIDAD (DEFEATED TRIGGERS)
// =========================================================================

/**
 * Comprueba si una Unidad tiene clasificación ARASAKA (según allCardRules o metadatos de la carta).
 */
export function isArasakaUnit(unit) {
  if (!unit) return false;
  const id = resolveCardId(unit);
  const rules = (id && allCardRules[id]) || {};
  const rulesClass = Array.isArray(rules.classification) ? rules.classification : [];
  if (rulesClass.some((c) => /arasaka/i.test(String(c)))) return true;
  if (Array.isArray(unit.classification) && unit.classification.some((c) => /arasaka/i.test(String(c)))) return true;
  const meta = `${unit.traits || ''} ${unit.cardType || ''} ${unit.type || ''} ${unit.faction || ''}`;
  return /\barasaka\b/i.test(meta);
}

export function executeUnitDefeatedTrigger(state, ownerKey, defeatedUnit) {
  if (!state || !defeatedUnit) return;
  const p = state[ownerKey];
  const oppKey = ownerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const cardId = defeatedUnit.id || '';

  // CP-015: Caliber
  if (cardId === 'CP-015') {
    discardCards(opp, 1, state, 'Caliber');
  }

  // CP-052: Jackie Welles
  if (cardId === 'CP-052') {
    const oddGigs = (p.gigs || []).filter((g) => (g.value || 0) % 2 !== 0).length;
    if (oddGigs > 0) {
      drawCards(p, oddGigs, state, 'Jackie Welles // Ride or Die Choom');
    }
  }

  // CP-115: Sasha Yakovleva
  if (cardId === 'CP-115') {
    discardCards(opp, 1, state, 'Sasha Yakovleva');
  }

  // CP-118: Screw // Lovelorn Fool
  if (cardId === 'CP-118') {
    const allTrash = p.trash || [];
    const eligibleUnits = allTrash.filter(
      (c) => (c.officialType === 'UNIT' || c.type?.includes('UNIT')) && c.instanceId !== defeatedUnit.instanceId
    );
    if (isHumanSide(state, ownerKey)) {
      queueCardChoice(state, {
        type: 'CHOOSE_FROM_TRASH',
        playerKey: ownerKey,
        sourceZone: 'TRASH',
        sourceCardId: 'CP-118',
        sourceCardName: 'Screw // Lovelorn Fool',
        sourceCardImage: defeatedUnit.image,
        title: '💔 SCREW // HABILIDAD DEFEATED',
        prompt: allTrash.length > 0
          ? 'Screw ha sido derrotado. Selecciona otra Unidad de tu Basura para añadirla a tu mano:'
          : 'Tu Basura está vacía.',
        cards: [...allTrash],
        eligibleIds: eligibleUnits.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: eligibleUnits.length > 0 ? 1 : 0,
        filterDescription: 'Solo Unidades de tu Basura (distintas de Screw)',
        destination: 'HAND'
      });
    } else {
      if (eligibleUnits.length > 0) {
        const [recovered] = eligibleUnits;
        const idx = p.trash.findIndex((c) => c.instanceId === recovered.instanceId);
        if (idx !== -1) p.trash.splice(idx, 1);
        p.hand.push(recovered);
        state.actionLog.unshift(`💔 [Screw Rival] Recupera a "${recovered.name}" del Trash a la mano.`);
      }
    }
  }

  // CP-124: T-Bug // Amateur Philosopher
  if (cardId === 'CP-124') {
    const faceDownLegend = (p.legends || []).find((l) => !l.isFaceUp);
    if (faceDownLegend) {
      faceDownLegend.isFaceUp = true;
      state.actionLog.unshift(`🐛 [T-Bug] Llama gratis a la Leyenda "${faceDownLegend.name}".`);
    }
  }

  // Gears que estaban equipados a la unidad en el momento de ser derrotada
  const priorGears =
    Array.isArray(defeatedUnit.gear) && defeatedUnit.gear.length > 0
      ? [...defeatedUnit.gear]
      : Array.isArray(defeatedUnit.lastEquippedGear)
      ? [...defeatedUnit.lastEquippedGear]
      : [];
  // Consumir lastEquippedGear para garantizar que The Relic / River Ward nunca puedan dispararse dos veces por la misma muerte
  delete defeatedUnit.lastEquippedGear;

  // CP-128: The Relic // Experimental Biochip (Gear)
  // "DEFEATED Play another Unit with cost 9 or less from your trash for free. Then, bottom-deck this Unit."
  const relicGear = priorGears.find(
    (g) => resolveCardId(g) === 'CP-128' || String(g.slug || '').includes('the-relic')
  );
  if (relicGear) {
    const isLegendOrGoSolo = Boolean(defeatedUnit.hasGoSolo || defeatedUnit.isLegendUnit);
    if (!isLegendOrGoSolo && Array.isArray(p.trash)) {
      const tIdx = p.trash.findIndex((c) => c.instanceId === defeatedUnit.instanceId);
      if (tIdx !== -1) {
        const [moved] = p.trash.splice(tIdx, 1);
        if (!p.deck) p.deck = [];
        p.deck.push(moved);
      }
    }

    const allTrash = p.trash || [];
    const eligibleUnits = allTrash.filter((c) => {
      const isUnit =
        c.officialType === 'UNIT' ||
        String(c.type || c.cardType || '').toUpperCase().includes('UNIT');
      const cost = getNumericCost(c);
      return isUnit && cost <= 9 && c.instanceId !== defeatedUnit.instanceId;
    });

    if (isHumanSide(state, ownerKey)) {
      if (eligibleUnits.length > 0) {
        queueCardChoice(state, {
          type: 'CHOOSE_FROM_TRASH',
          playerKey: ownerKey,
          sourceZone: 'TRASH',
          sourceCardId: 'CP-128',
          sourceCardName: 'The Relic // Experimental Biochip',
          sourceCardImage: relicGear.image || '',
          title: '🧬 THE RELIC // BIOCHIP EXPERIMENTAL (DEFEATED)',
          prompt: `Tu unidad "${defeatedUnit.name}" (equipada con The Relic) ha sido derrotada y enviada al fondo del mazo. Elige otra Unidad de coste 9 o menos de tu Basura para jugarla GRATIS:`,
          cards: [...allTrash],
          eligibleIds: eligibleUnits.map((c) => c.instanceId),
          maxChoices: 1,
          minChoices: 1,
          filterDescription: 'Solo Unidades en tu Basura con coste ≤ 9 €$',
          destination: 'FIELD',
          triggerPlayEffect: true
        });
      }
      state.actionLog.unshift(
        `🧬 [The Relic // Experimental Biochip] "${defeatedUnit.name}" va al fondo del mazo${
          eligibleUnits.length > 0
            ? ' — elige otra Unidad (coste ≤ 9) de tu Basura para jugarla gratis.'
            : ' (no hay otras Unidades de coste ≤ 9 en tu Basura).'
        }`
      );
    } else if (eligibleUnits.length > 0) {
      const best = [...eligibleUnits].sort(
        (a, b) => (b.parsedPower || 0) - (a.parsedPower || 0)
      )[0];
      const bIdx = p.trash.findIndex((c) => c.instanceId === best.instanceId);
      if (bIdx !== -1) p.trash.splice(bIdx, 1);
      const revived = {
        ...best,
        isSpent: false,
        isLagging: true,
        currentPower: best.parsedPower || best.power || 1,
        gear: []
      };
      if (!p.field) p.field = [];
      p.field.push(revived);
      executeUnitPlayTrigger(state, ownerKey, revived);
      state.actionLog.unshift(
        `🧬 [The Relic Rival] "${defeatedUnit.name}" va al fondo del mazo y despliega gratis a "${revived.name}" desde la Basura.`
      );
    } else {
      state.actionLog.unshift(
        `🧬 [The Relic Rival] "${defeatedUnit.name}" va al fondo del mazo (sin Unidades elegibles en Basura).`
      );
    }
  }

  // CP-104: River Ward // Detective on the Hunt (Habilidad Pasiva)
  // "When a friendly equipped Unit is defeated, search the top 2 cards of your deck and trash 1."
  const hasEquippedGear = priorGears.length > 0;
  if (hasEquippedGear) {
    const riverWard = (p.legends || []).find((l) => l.isFaceUp && (l.id === 'CP-104' || l.slug?.includes('river-ward')));
    if (riverWard) {
      const top2 = (p.deck || []).splice(0, Math.min(2, p.deck?.length || 0));
      if (isHumanSide(state, ownerKey)) {
        queueCardChoice(state, {
          type: 'SEARCH_AND_CHOOSE',
          playerKey: ownerKey,
          sourceZone: 'DECK',
          sourceCardId: 'CP-104',
          sourceCardName: 'River Ward',
          sourceCardImage: riverWard.image || '',
          title: '🔫 RIVER WARD // INVESTIGACIÓN NCPD',
          prompt: top2.length > 0
            ? 'Tu unidad equipada ha sido derrotada. Selecciona 1 de las 2 cartas superiores de tu mazo para añadir a tu mano (la otra irá al Trash):'
            : 'Tu mazo está vacío. No hay cartas que examinar.',
          cards: top2,
          eligibleIds: top2.map((c) => c.instanceId),
          filterDescription: 'Cualquier carta (1 a la mano, 1 al Trash)',
          maxChoices: 1,
          minChoices: top2.length > 0 ? 1 : 0,
          destination: 'HAND',
          remainingDestination: 'TRASH'
        });
      } else {
        const [toHand, toTrash] = top2;
        if (toHand) p.hand.push(toHand);
        if (toTrash) p.trash.push(toTrash);
        state.actionLog.unshift(`🔫 [River Ward Rival] Investiga las 2 primeras cartas: 1 a la mano y 1 al Trash.`);
      }
    }
  }

  // CP-149: Yorinobu Arasaka // Steel Dragon (Habilidad Pasiva)
  // "The first time an ARASAKA Unit is defeated each turn, draw 1."
  if (isArasakaUnit(defeatedUnit)) {
    ['player', 'bot'].forEach((sideKey) => {
      const side = state[sideKey];
      if (!side) return;
      const yorinobus = (side.field || []).filter((u) => resolveCardId(u) === 'CP-149');
      // Si el propio Yorinobu (ARASAKA) es la unidad derrotada, también dispara su habilidad si aún no la usó este turno
      if (
        sideKey === ownerKey &&
        resolveCardId(defeatedUnit) === 'CP-149' &&
        !yorinobus.some((y) => y.instanceId === defeatedUnit.instanceId)
      ) {
        yorinobus.push(defeatedUnit);
      }
      yorinobus.forEach((yorinobu) => {
        if (yorinobu.usedYorinobuArasakaDrawThisTurn) return;
        yorinobu.usedYorinobuArasakaDrawThisTurn = true;
        drawCards(side, 1, state, 'Yorinobu Arasaka // Steel Dragon');
      });
    });
  }
}

// =========================================================================
// 7. MOTOR DE LLAMADA DE LEYENDAS (CALL TRIGGERS)
// =========================================================================

export function executeCallLegendTrigger(state, playerKey, legendCard) {
  return withTriggerSource(state, legendCard?.instanceId, () => _executeCallLegendTrigger(state, playerKey, legendCard));
}

function _executeCallLegendTrigger(state, playerKey, legendCard) {
  if (!state || !legendCard) return;
  const p = state[playerKey];
  const oppKey = playerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const cardId = resolveCardId(legendCard);
  const cardName = legendCard.name || 'Leyenda';

  // CP-026: Dexter DeShawn // Off the Grid
  // "CALL Choose one effect. Give a friendly Unit +2 power this turn. // Draw 1."
  if (cardId === 'CP-026' || legendCard.slug?.includes('dexter-deshawn')) {
    const hasFriendlyUnit = (p.field || []).length > 0;
    if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-026',
        sourceCardName: 'Dexter DeShawn // Off the Grid',
        sourceCardImage: legendCard.image,
        title: '💼 DEXTER DESHAWN // CALL: ELIGE UN EFECTO',
        prompt: 'Elige uno de los dos efectos oficiales de la habilidad CALL de Dexter DeShawn:',
        options: [
          {
            id: 'DEXTER_BUFF',
            title: 'POTENCIAR UNIDAD (+2 PODER)',
            description: 'Otorga +2 de poder a una unidad amiga este turno.',
            isEligible: hasFriendlyUnit,
            ineligibleReason: 'No controlas ninguna unidad en tu campo de batalla.'
          },
          {
            id: 'DEXTER_DRAW',
            title: 'ROBAR 1 CARTA',
            description: 'Roba 1 carta de tu mazo a tu mano.',
            isEligible: (p.deck || []).length > 0,
            ineligibleReason: 'Tu mazo está vacío.'
          }
        ]
      };
    } else {
      // Bot AI v7.2 (Triple Fixers React Call + Proactivo):
      // - En Reacción durante ataque rival: dar +2 al defensor si voltea una derrota/empate (gap 0..2)!
      // - En turno propio: dar +2 si sube a un atacante de 8-9 a 10+ (2 Gigs) o voltea combate real; si no, ROBAR 1!
      let chosenBuffUnit = null;
      const rCtx = state._botReactionContext || null;
      if (state.activePlayer !== 'bot' && rCtx?.defenderUnitId && rCtx?.attackerUnitId) {
        const defU = (p.field || []).find((u) => u.instanceId === rCtx.defenderUnitId);
        const attU = (opp.field || []).find((u) => u.instanceId === rCtx.attackerUnitId);
        if (defU && attU) {
          const gap = (attU.currentPower || 0) - (defU.currentPower || 0);
          if (gap >= 0 && gap <= 2) chosenBuffUnit = defU;
        }
      } else if (state.activePlayer === 'bot') {
        const readyAttackers = (p.field || []).filter((u) => !u.isSpent && !u.isLagging);
        const hits10 = readyAttackers.find((u) => (u.currentPower || 0) >= 8 && (u.currentPower || 0) < 10);
        const oppTargets = (opp.field || []).filter((u) => u.isSpent || /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`));
        const flipsCombat =
          !hits10 &&
          readyAttackers.find((u) =>
            oppTargets.some((e) => (u.currentPower || 0) <= (e.currentPower || 0) && (u.currentPower || 0) + 2 > (e.currentPower || 0))
          );
        chosenBuffUnit = hits10 || flipsCombat || null;
      }
      if (chosenBuffUnit) {
        chosenBuffUnit.currentPower = (chosenBuffUnit.currentPower || 0) + 2;
        state.actionLog.unshift(`💼 [Dexter DeShawn Rival] Otorga +2 de poder a "${chosenBuffUnit.name}".`);
      } else {
        drawCards(p, 1, state, cardName);
      }
    }
  }

  // CP-029: Dum Dum // Maelstrom Triggerman
  // "CALL You may defeat a friendly Gear. If you do, draw 2. Otherwise, draw 1."
  if (cardId === 'CP-029' || legendCard.slug?.includes('dum-dum')) {
    const hasUnitGear = (p.field || []).some((u) => u.gear && u.gear.length > 0);
    const hasLegendGear = (p.legends || []).some((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && l.gear && l.gear.length > 0);
    const hasGear = hasUnitGear || hasLegendGear;
    if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-029',
        sourceCardName: 'Dum Dum // Maelstrom Triggerman',
        sourceCardImage: legendCard.image,
        title: '💉 DUM DUM // CALL: ELIGE UN EFECTO',
        prompt: 'Puedes destruir un Gear equipado para robar 2 cartas, o bien robar 1 carta directamente:',
        options: [
          {
            id: 'DUMDUM_SAC_GEAR',
            title: 'DESTRUIR UN GEAR AMIGO Y ROBAR 2 CARTAS',
            description: 'Envía 1 Gear equipado a una unidad amiga a la Basura y roba 2 cartas.',
            isEligible: hasGear,
            ineligibleReason: 'No tienes ninguna unidad con un Gear equipado.'
          },
          {
            id: 'DUMDUM_DRAW',
            title: 'ROBAR 1 CARTA',
            description: 'Roba 1 carta de tu mazo directamente.',
            isEligible: (p.deck || []).length > 0,
            ineligibleReason: 'Tu mazo está vacío.'
          }
        ]
      };
    } else {
      // Bot AI: priorizar sacrificar un Gear en Leyenda o unidad agotada/con lag; evitar sabotear
      // un atacante listo (especialmente Royce CP-109) si perder el Gear le baja de 10 de fuerza (2 Gigs)
      const gearCandidates = [];
      (p.legends || []).forEach((l) => {
        if (l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && l.gear?.length) {
          l.gear.forEach((g, idx) => gearCandidates.push({ host: l, isLegend: true, gear: g, idx, priority: 1 }));
        }
      });
      (p.field || []).forEach((u) => {
        if (!u.gear?.length) return;
        const isRoyce = resolveCardId(u) === 'CP-109';
        const isReadyAttacker = !u.isSpent && !u.isLagging;
        u.gear.forEach((g, idx) => {
          const gPow = Number(g.powerBonus ?? g.parsedPower ?? parseInt(g.powerVal || g.power || '0', 10)) || 0;
          const totalLoss = gPow + (isRoyce && state.activePlayer === playerKey ? 2 : 0);
          const curPow = Number(u.currentPower || 0);
          const dropsBelow10 = isReadyAttacker && curPow >= 10 && curPow - totalLoss < 10;
          if (!dropsBelow10) {
            gearCandidates.push({
              host: u,
              isLegend: false,
              gear: g,
              idx,
              priority: isReadyAttacker ? 3 + totalLoss : 2 + totalLoss
            });
          }
        });
      });

      gearCandidates.sort((a, b) => a.priority - b.priority);
      const chosenSac = gearCandidates[0];
      if (chosenSac) {
        const [sacGear] = chosenSac.host.gear.splice(chosenSac.idx, 1);
        if (!p.trash) p.trash = [];
        p.trash.push(sacGear);
        if (!chosenSac.isLegend) {
          const gPow = Number(sacGear.powerBonus ?? sacGear.parsedPower ?? parseInt(sacGear.powerVal || sacGear.power || '0', 10)) || 0;
          if (gPow > 0) chosenSac.host.currentPower = Math.max(0, (chosenSac.host.currentPower || 0) - gPow);
          if (resolveCardId(chosenSac.host) === 'CP-109' && Number(chosenSac.host._royceTurnGearBonus || 0) > 0) {
            const desired = state.activePlayer === playerKey ? chosenSac.host.gear.length * 2 : 0;
            const prevApplied = Number(chosenSac.host._royceTurnGearBonus || 0);
            chosenSac.host.currentPower = Math.max(0, (chosenSac.host.currentPower || 0) - prevApplied + desired);
            chosenSac.host._royceTurnGearBonus = desired;
          }
        }
        state.actionLog.unshift(
          `💉 [Dum Dum Rival] Destruye su Gear "${sacGear.name}" de "${chosenSac.host.name}" para robar 2 cartas.`
        );
        drawCards(p, 2, state, cardName);
      } else {
        drawCards(p, 1, state, cardName);
      }
    }
  }

  // CP-082: Muamar Reyes // El Capitán
  // "CALL Choose one effect. A friendly Unit can't be defeated in a fight this turn. // Draw 1."
  if (cardId === 'CP-082' || legendCard.slug?.includes('muamar-reyes')) {
    const hasFriendlyUnit = (p.field || []).length > 0;
    if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-082',
        sourceCardName: 'Muamar Reyes // El Capitán',
        sourceCardImage: legendCard.image,
        title: '🚗 MUAMAR REYES // CALL: ELIGE UN EFECTO',
        prompt: 'Elige uno de los dos efectos oficiales de la habilidad CALL de El Capitán:',
        options: [
          {
            id: 'MUAMAR_PROTECT',
            title: 'INMUNIDAD EN COMBATE',
            description: 'Una unidad amiga no puede ser derrotada en un combate este turno.',
            isEligible: hasFriendlyUnit,
            ineligibleReason: 'No controlas ninguna unidad en tu campo de batalla.'
          },
          {
            id: 'MUAMAR_DRAW',
            title: 'ROBAR 1 CARTA',
            description: 'Roba 1 carta de tu mazo a la mano.',
            isEligible: (p.deck || []).length > 0,
            ineligibleReason: 'Tu mazo está vacío.'
          }
        ]
      };
    } else {
      // Bot AI v7.2 (Triple Fixers React Call + Proactivo):
      // - En Reacción: dar inmunidad al defensor si va a perder o empatar el combate!
      // - En turno propio: dar inmunidad si un atacante listo chocará contra un Blocker/unidad igual o mayor; si no, ROBAR 1!
      let needsProtect = null;
      const rCtx = state._botReactionContext || null;
      if (state.activePlayer !== 'bot' && rCtx?.defenderUnitId && rCtx?.attackerUnitId) {
        const defU = (p.field || []).find((u) => u.instanceId === rCtx.defenderUnitId);
        const attU = (opp.field || []).find((u) => u.instanceId === rCtx.attackerUnitId);
        if (defU && attU && (attU.currentPower || 0) >= (defU.currentPower || 0)) {
          needsProtect = defU;
        }
      } else if (state.activePlayer === 'bot') {
        const readyAttackers = (p.field || []).filter((u) => !u.isSpent && !u.isLagging);
        const oppBlockers = (opp.field || []).filter((u) => !u.isSpent && /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''}`));
        needsProtect =
          readyAttackers.length > 0 && oppBlockers.length > 0
            ? [...readyAttackers]
                .filter((u) => oppBlockers.some((b) => (b.currentPower || 0) >= (u.currentPower || 0)))
                .sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0]
            : null;
      }
      if (needsProtect) {
        needsProtect.cannotBeDefeatedThisTurn = true;
        state.actionLog.unshift(`🚗 [Muamar Reyes Rival] Inmuniza a "${needsProtect.name}" en combate este turno.`);
      } else {
        drawCards(p, 1, state, cardName);
      }
    }
  }

  // CP-091: Padre // Man of the Cross
  // "CALL Choose one effect. Spend a rival Unit. // Draw 1."
  if (cardId === 'CP-091' || legendCard.slug?.includes('padre')) {
    const hasRivalUnits = (opp.field || []).length > 0;
    const hasReadyRival = (opp.field || []).some((u) => !u.isSpent);
    if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-091',
        sourceCardName: 'Padre // Man of the Cross',
        sourceCardImage: legendCard.image,
        title: '✝️ PADRE // CALL: ELIGE UN EFECTO',
        prompt: 'Elige uno de los dos efectos oficiales de la habilidad CALL del Padre:',
        options: [
          {
            id: 'PADRE_SPEND_RIVAL',
            title: 'GIRAR UNIDAD RIVAL (SPEND)',
            description: 'Gira (Spend) una unidad del rival para agotarla.',
            isEligible: hasReadyRival,
            ineligibleReason: hasRivalUnits ? 'Todas las unidades rivales ya están giradas.' : 'El rival no tiene unidades en campo.'
          },
          {
            id: 'PADRE_DRAW',
            title: 'ROBAR 1 CARTA',
            description: 'Roba 1 carta de tu mazo a la mano.',
            isEligible: (p.deck || []).length > 0,
            ineligibleReason: 'Tu mazo está vacío.'
          }
        ]
      };
    } else {
      // Bot AI v7: solo girar una unidad rival si es turno del Bot, tenemos atacantes listos y despeja un Blocker (o un objetivo matable); si no, ROBAR 1!
      const botReadyAttackers = state.activePlayer === 'bot' ? (p.field || []).filter((u) => !u.isSpent && !u.isLagging) : [];
      const maxBotAtk = Math.max(0, ...botReadyAttackers.map((u) => u.currentPower || 0));
      const readyRivals = (opp.field || []).filter((u) => !u.isSpent);
      const readyBlocker = readyRivals
        .filter((u) => /blocker/i.test(`${u.keywords || ''} ${u.rulesText || ''} ${(u.gear || []).map((g) => g.keywords || '').join(' ')}`))
        .sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0];
      const killableThreat =
        !readyBlocker && maxBotAtk > 0
          ? readyRivals
              .filter((u) => (u.currentPower || 0) < maxBotAtk && ((u.currentPower || 0) >= 4 || (u.gear || []).length > 0))
              .sort((a, b) => (b.currentPower || 0) - (a.currentPower || 0))[0]
          : null;
      const tapTarget = botReadyAttackers.length > 0 ? (readyBlocker || killableThreat) : null;
      if (tapTarget) {
        tapTarget.isSpent = true;
        state.actionLog.unshift(`✝️ [Padre Rival] Gira (Spend) a tu unidad "${tapTarget.name}".`);
      } else {
        drawCards(p, 1, state, cardName);
      }
    }
  }

  // CP-137: V // Streetkid
  if (cardId === 'CP-137' || legendCard.slug?.includes('streetkid')) {
    trashFromDeck(p, 3, state, cardName);
    const allTrash = p.trash || [];
    const eligibleProgs = allTrash.filter((c) => c.officialType === 'PROGRAM' || c.type?.includes('PROGRAM'));
    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'CHOOSE_FROM_TRASH',
        sourceZone: 'TRASH',
        sourceCardId: 'CP-137',
        sourceCardName: 'V // Streetkid',
        sourceCardImage: legendCard.image,
        title: '🌆 V // STREETKID // HABILIDAD CALL',
        prompt: allTrash.length > 0
          ? 'Has enviado 3 cartas al Trash. Selecciona 1 Programa de tu Basura para añadirlo a tu mano:'
          : 'Tu Basura está vacía.',
        cards: allTrash,
        eligibleIds: eligibleProgs.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: eligibleProgs.length > 0 ? 1 : 0,
        filterDescription: 'Solo Programas de tu Basura',
        destination: 'HAND'
      };
    } else {
      if (eligibleProgs.length > 0) {
        // Bot AI v7: elegir el Programa de MAYOR impacto en Trash en lugar del primero al azar
        const priorityMap = {
          'CP-130': 98, // Towerfall
          'CP-028': 95, // (Don't Fear) The Reaper
          'CP-062': 90, // Les Éléments
          'CP-085': 88, // Nocturne Op55N1
          'CP-074': 85, // Memory Relapse
          'CP-112': 84, // Safety Override
          'CP-129': 82, // Three Mouths
          'CP-146': 80, // Wild in the Streets
          'CP-013': 78, // Bonnie and Clyde
          'CP-098': 76, // Pyramid Song
          'CP-036': 74, // Floor It!
          'CP-125': 72  // Take Control
        };
        const sortedProgs = [...eligibleProgs].sort(
          (a, b) => (priorityMap[resolveCardId(b)] || 50) - (priorityMap[resolveCardId(a)] || 50)
        );
        const prog = sortedProgs[0];
        const idx = p.trash.findIndex((c) => c.instanceId === prog.instanceId);
        if (idx !== -1) p.trash.splice(idx, 1);
        p.hand.push(prog);
        state.actionLog.unshift(`🌆 [V // Streetkid Rival] Recupera el Programa "${prog.name}" a la mano.`);
      }
    }
  }

  // CP-141: Viktor Vektor // Sit Down and Relax
  if (cardId === 'CP-141' || legendCard.slug?.includes('sit-down')) {
    const top5 = (p.deck || []).splice(0, Math.min(5, p.deck?.length || 0));
    const eligibleGears = top5.filter(
      (c) => (c.officialType === 'GEAR' || c.type?.includes('GEAR')) && (c.costNum || 0) <= 2
    );
    if (playerKey === 'player') {
      state.pendingCardChoice = {
        type: 'SEARCH_AND_CHOOSE',
        sourceZone: 'DECK',
        sourceCardId: 'CP-141',
        sourceCardName: 'Viktor Vektor',
        sourceCardImage: legendCard?.image || '',
        title: '👓 VIKTOR VEKTOR // HABILIDAD CALL',
        prompt: top5.length > 0
          ? 'Se han examinado las cartas superiores de tu mazo. Selecciona hasta 2 Gears con coste ≤ 2 €$ para añadir a tu mano (el resto irá al fondo del mazo):'
          : 'Tu mazo está vacío. No hay cartas que examinar.',
        cards: top5,
        eligibleIds: eligibleGears.map((g) => g.instanceId),
        maxChoices: 2,
        minChoices: 0,
        filterDescription: 'Gears con coste ≤ 2 €$',
        remainingDestination: 'BOTTOM_DECK',
        destination: 'HAND'
      };
    } else {
      // Bot AI v7.2 (YYR Takes the Crown): priorizar Adrenaline Converter, Zetatech Faceplate, Satori y Mandibular Upgrade!
      const rivalAheadGigs = (opp?.gigs?.length || 0) >= (p.gigs?.length || 0) + 1;
      const hasJohnny = (p.hand || []).some((c) => resolveCardId(c) === 'CP-054') || (p.field || []).some((u) => resolveCardId(u) === 'CP-054');
      const rankViktorGear = (g) => {
        const gid = resolveCardId(g);
        if (gid === 'CP-004') return rivalAheadGigs || hasJohnny ? 100 : 84; // Adrenaline Converter
        if (gid === 'CP-151') return 92; // Zetatech Faceplate (motor en Leyenda)
        if (gid === 'CP-116') return 86; // Satori
        if (gid === 'CP-068') return hasJohnny ? 82 : 68; // Mandibular Upgrade (Blocker en Johnny!)
        if (gid === 'CP-069') return 74; // Mantis Blades
        if (gid === 'CP-102') return 72; // Riot Shield
        return 50;
      };
      const chosen = [...eligibleGears].sort((a, b) => rankViktorGear(b) - rankViktorGear(a)).slice(0, 2);
      const remaining = top5.filter((c) => !chosen.some((g) => g.instanceId === c.instanceId));
      p.hand.push(...chosen);
      p.deck.push(...remaining);
      if (chosen.length > 0) {
        state.actionLog.unshift(`👓 [Viktor Vektor] El rival añadió ${chosen.length} Gear(s) a su mano.`);
      }
    }
  }

  // CP-143: Wakako Okada // Peace and Harmony
  if (cardId === 'CP-143' || legendCard.slug?.includes('wakako-okada')) {
    const hasRivalUnits = (opp.field || []).length > 0;
    if (playerKey === 'player') {
      state.pendingModalChoice = {
        sourceCardId: 'CP-143',
        sourceCardName: 'Wakako Okada // Peace and Harmony',
        sourceCardImage: legendCard.image,
        title: '🌸 WAKAKO OKADA // CALL: ELIGE UN EFECTO',
        prompt: 'Elige uno de los dos efectos oficiales de la habilidad CALL de Wakako Okada:',
        options: [
          {
            id: 'WAKAKO_DEBUFF_RIVAL',
            title: 'DEBILITAR UNIDAD RIVAL (-2 PODER)',
            description: 'Reduce el poder de una unidad rival en 2 este turno.',
            isEligible: hasRivalUnits,
            ineligibleReason: 'El rival no tiene unidades en su campo de batalla.'
          },
          {
            id: 'WAKAKO_DRAW',
            title: 'ROBAR 1 CARTA',
            description: 'Roba 1 carta de tu mazo a la mano.',
            isEligible: (p.deck || []).length > 0,
            ineligibleReason: 'Tu mazo está vacío.'
          }
        ]
      };
    } else {
      // Bot AI v7: solo aplicar -2 si cambia combate real o baja umbral de un atacante rival en Reacción; si no, ROBAR 1!
      let debuffTarget = null;
      const reactAttId = state.pendingReaction?.attackerUnitId || state._botReactionContext?.attackerUnitId;
      const reactDefId = state._botReactionContext?.defenderUnitId;
      if (reactAttId && state.activePlayer !== 'bot') {
        const att = (opp.field || []).find((u) => u.instanceId === reactAttId);
        if (att && (att.currentPower || 0) >= 2) {
          const dropsTier = (att.currentPower || 0) >= 10 && (att.currentPower || 0) - 2 < 10;
          const defUnit = reactDefId ? (p.field || []).find((u) => u.instanceId === reactDefId) : null;
          const flipsDirectDef =
            defUnit && (att.currentPower || 0) >= (defUnit.currentPower || 0) && (att.currentPower || 0) - 2 <= (defUnit.currentPower || 0);
          const flipsBlocker = (p.field || []).some(
            (b) => !b.isSpent && /blocker/i.test(`${b.keywords || ''} ${b.rulesText || ''}`) && (b.currentPower || 0) <= (att.currentPower || 0) && (b.currentPower || 0) > (att.currentPower || 0) - 2
          );
          if (dropsTier || flipsDirectDef || flipsBlocker) debuffTarget = att;
        }
      } else if (state.activePlayer === 'bot') {
        const readyBotAtt = (p.field || []).filter((u) => !u.isSpent && !u.isLagging);
        if (readyBotAtt.length > 0) {
          debuffTarget = (opp.field || []).find((eu) =>
            readyBotAtt.some((mu) => (eu.currentPower || 0) >= (mu.currentPower || 0) && (eu.currentPower || 0) - 2 < (mu.currentPower || 0))
          );
        }
      }
      if (debuffTarget) {
        debuffTarget.currentPower = Math.max(0, (debuffTarget.currentPower || 0) - 2);
        state.actionLog.unshift(`🌸 [Wakako Okada Rival] Reduce el poder de "${debuffTarget.name}" en 2.`);
      } else {
        drawCards(p, 1, state, cardName);
      }
    }
  }
}

// =========================================================================
// 8. MOTOR DE INICIO Y FIN DE TURNO (START & END OF TURN TRIGGERS)
// =========================================================================

export function executeStartOfTurnTriggers(state, playerKey) {
  if (!state) return;
  const p = state[playerKey];
  if (!p) return;

  // CP-045: Hanako Arasaka // Daughter of the Emperor
  // "At the start of your turn, draw 1 for each friendly value-pair of Gigs."
  const hanakos = (p.legends || []).filter(
    (l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-045'
  );
  if (hanakos.length > 0) {
    const { pairCount, pairValues } = getGigValuePairDetails(p.gigs || []);
    if (pairCount > 0) {
      const totalDraw = pairCount * hanakos.length;
      const valuesText = pairValues.map((v) => `valor ${v}`).join(', ');
      state.actionLog.unshift(
        `🏯 [Hanako Arasaka // Inicio de Turno] ${p.name} controla ${pairCount} par(es) previo(s) al dado (${valuesText}): roba ${totalDraw} carta(s).`
      );
      drawCards(p, totalDraw, state, 'Hanako Arasaka // Daughter of the Emperor');
      hanakos.forEach((hanako) => {
        recordLegendTriggerBanner(state, {
          playerKey,
          phaseLabel: 'INICIO DE TURNO',
          cardId: 'CP-045',
          instanceId: hanako.instanceId,
          cardName: hanako.name || 'Hanako Arasaka // Daughter of the Emperor',
          cardImage: hanako.image || '',
          icon: '🏯',
          summary: `¡Controlas ${pairCount} par(es) de Gigs (${valuesText})! ${p.name} roba ${pairCount} carta(s).`,
          accent: '#FCEE0A',
          didResolveEffect: true
        });
      });
    } else {
      state.actionLog.unshift(
        `🏯 [Hanako Arasaka // Inicio de Turno] Trigger comprobado para ${p.name}: 0 pares de Gigs con el mismo valor (sin robo).`
      );
      hanakos.forEach((hanako) => {
        recordLegendTriggerBanner(state, {
          playerKey,
          phaseLabel: 'INICIO DE TURNO',
          cardId: 'CP-045',
          instanceId: hanako.instanceId,
          cardName: hanako.name || 'Hanako Arasaka // Daughter of the Emperor',
          cardImage: hanako.image || '',
          icon: '🏯',
          summary: 'Trigger de inicio de turno: 0 pares de Gigs con el mismo valor (sin robo).',
          accent: '#0dfceb',
          didResolveEffect: false
        });
      });
    }
  }

  // CP-109: Royce // Psycho on the Edge (Leyenda en campo con Gear equipado)
  // "During your turn, this Legend has +2 power for each of its equipped Gear."
  const equippedRoyces = (p.field || []).filter(
    (u) => resolveCardId(u) === 'CP-109' && Array.isArray(u.gear) && u.gear.length > 0
  );
  equippedRoyces.forEach((royceUnit) => {
    const gearCount = royceUnit.gear.length;
    const bonus = gearCount * 2;
    state.actionLog.unshift(
      `🔥 [Royce // Inicio de Turno] "${royceUnit.name}" activa +${bonus} Fuerza durante el turno de ${p.name} (${gearCount} Gear equipado${gearCount > 1 ? 's' : ''}).`
    );
    recordLegendTriggerBanner(state, {
      playerKey,
      phaseLabel: 'INICIO DE TURNO',
      cardId: 'CP-109',
      instanceId: royceUnit.instanceId,
      cardName: royceUnit.name || 'Royce // Psycho on the Edge',
      cardImage: royceUnit.image || '',
      icon: '🔥',
      summary: `Bono de tu turno activo: +${bonus} Fuerza por ${gearCount} Gear equipado${gearCount > 1 ? 's' : ''}.`,
      accent: '#FCEE0A',
      didResolveEffect: true
    });
  });
}

export function executeEndOfTurnTriggers(state, playerKey) {
  if (!state) return;
  const p = state[playerKey];
  const oppKey = playerKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];

  const isUnitReadyBlocked = (u) =>
    typeof u.cannotReadyUntilTurn === 'number'
      ? state.turnNumber < u.cannotReadyUntilTurn
      : Boolean(u.cannotReadyUntilNextTurn);

  // CP-072: MaxTac Squadron
  // "At the end of your turn, if this Unit is spent, ready a friendly face-up Legend."
  // (Se evalúa antes de Sandevistan para que si MaxTac Squadron estaba girada con Sandevistan también dispare.)
  const spentMaxTacSquadrons = (p.field || []).filter(
    (u) =>
      u.isSpent &&
      (resolveCardId(u) === 'CP-072' ||
        String(u.slug || '').toLowerCase() === 'maxtac-squadron' ||
        String(u.name || '').toLowerCase() === 'maxtac squadron')
  );
  if (spentMaxTacSquadrons.length > 0) {
    const spentFaceUpLegends = [
      ...(p.legends || []).filter((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && l.isSpent),
      ...(p.field || []).filter(
        (u) =>
          (u.isLegendUnit || u.officialType === 'LEGEND' || u.isLegend) &&
          u.isSpent &&
          !isUnitReadyBlocked(u)
      )
    ];

    if (spentFaceUpLegends.length > 0) {
      const countToReady = Math.min(spentMaxTacSquadrons.length, spentFaceUpLegends.length);
      if (isHumanSide(state, playerKey) && spentFaceUpLegends.length > countToReady) {
        queueCardChoice(state, {
          type: 'MAXTAC_SQUADRON_READY_LEGEND',
          playerKey,
          sourceCardId: 'CP-072',
          sourceCardName: 'MaxTac Squadron',
          sourceCardImage: spentMaxTacSquadrons[0].image || '',
          title: '🚓 MAXTAC SQUADRON // FIN DE TURNO',
          prompt:
            countToReady === 1
              ? 'MaxTac Squadron está girada al final de tu turno. Elige 1 Leyenda aliada boca arriba para enderezarla:'
              : `Tienes ${countToReady} MaxTac Squadron giradas al final de tu turno. Elige ${countToReady} Leyendas aliadas boca arriba para enderezarlas:`,
          cards: spentFaceUpLegends,
          eligibleIds: spentFaceUpLegends.map((l) => l.instanceId),
          maxChoices: countToReady,
          minChoices: countToReady,
          selectedIds: [],
          filterDescription: `Elige ${countToReady} Leyenda(s) boca arriba girada(s) para enderezar`
        });
        state.actionLog.unshift(
          `🚓 [MaxTac Squadron] Fin de turno: al estar girada, elige ${countToReady} Leyenda(s) boca arriba para enderezar.`
        );
      } else {
        const chosenLegends = spentFaceUpLegends.slice(0, countToReady);
        chosenLegends.forEach((leg) => {
          leg.isSpent = false;
          (leg.gear || []).forEach((g) => (g.isSpent = false));
        });
        const names = chosenLegends.map((l) => `"${l.name}"`).join(', ');
        state.actionLog.unshift(
          `🚓 [MaxTac Squadron] Fin de turno: al estar girada, endereza ${names}.`
        );
        recordLegendTriggerBanner(state, {
          playerKey,
          phaseLabel: 'FIN DE TURNO',
          cardId: 'CP-072',
          instanceId: spentMaxTacSquadrons[0].instanceId,
          cardName: 'MaxTac Squadron',
          cardImage: spentMaxTacSquadrons[0].image || '',
          icon: '🚓',
          summary: `Endereza ${names} al final del turno.`,
          accent: '#0dfceb',
          didResolveEffect: true
        });
      }
    }
  }

  // CP-023: Delamain Cab ("At the end of your turn, if this Unit stole a Gig this turn, ready 1 Eddie.")
  const delamains = (p.field || []).filter(
    (u) => u.stoleGigThisTurn && (resolveCardId(u) === 'CP-023' || String(u.slug || '').toLowerCase() === 'delamain-cab')
  );
  if (delamains.length > 0) {
    let readied = 0;
    for (const ed of p.eddies || []) {
      if (ed.isSpent && readied < delamains.length) {
        ed.isSpent = false;
        readied++;
      }
    }
    if (readied > 0) {
      state.actionLog.unshift(
        `🚕 [Delamain Cab] Fin de turno: robó Gig este turno y endereza ${readied} Eddie(s).`
      );
    }
  }

  // CP-079: Modded Muramasa ("At the end of your turn, if you have less ☆ (Street Cred) than a Rival, ready this Unit.")
  const myCred = (p.gigs || []).reduce((s, g) => s + (Number(g.value) || 0), 0);
  const oppCred = (opp?.gigs || []).reduce((s, g) => s + (Number(g.value) || 0), 0);
  if (myCred < oppCred) {
    (p.field || []).forEach((u) => {
      if (
        u.isSpent &&
        !isUnitReadyBlocked(u) &&
        (resolveCardId(u) === 'CP-079' || String(u.slug || '').toLowerCase() === 'modded-muramasa')
      ) {
        u.isSpent = false;
        (u.gear || []).forEach((g) => (g.isSpent = false));
        state.actionLog.unshift(
          `🏍️ [Modded Muramasa] Fin de turno: tienes menos Street Cred (${myCred} < ${oppCred}) y se endereza.`
        );
      }
    });
  }

  // CP-078: Modded Kusanagi (devuelve a la mano al final del turno)
  const kusanagiIdx = (p.field || []).findIndex((u) => u.id === 'CP-078');
  if (kusanagiIdx !== -1) {
    const [kusanagi] = p.field.splice(kusanagiIdx, 1);
    p.hand.push(kusanagi);
    state.actionLog.unshift(`🏍️ [Modded Kusanagi] Vuelve a la mano de ${p.name} al final del turno.`);
  }

  // CP-114: Sandevistan (endereza al portador: Unidad o Leyenda boca arriba) y CP-030: Dying Night (si la Unidad portadora se llama "V", endereza 2 Eddies)
  for (const unit of p.field || []) {
    if ((unit.gear || []).some((g) => resolveCardId(g) === 'CP-114')) {
      const readyBlocked =
        typeof unit.cannotReadyUntilTurn === 'number'
          ? state.turnNumber < unit.cannotReadyUntilTurn
          : Boolean(unit.cannotReadyUntilNextTurn);
      if (readyBlocked) {
        state.actionLog.unshift(`🔒 [Sandevistan] "${unit.name}" no puede enderezarse al final del turno (bloqueada por Memory Relapse / Pacifica Netrunner).`);
      } else {
        unit.isSpent = false;
        (unit.gear || []).forEach((g) => (g.isSpent = false));
        state.actionLog.unshift(`⚡ [Sandevistan] Endereza a "${unit.name}" al final del turno.`);
      }
    }
    const dyingNights = (unit.gear || []).filter((g) => resolveCardId(g) === 'CP-030');
    const isNamedV = /^V(\s|$|\/\/)/i.test(String(unit.name || '').trim());
    if (dyingNights.length > 0 && isNamedV) {
      let readied = 0;
      const toReady = 2 * dyingNights.length;
      for (const ed of p.eddies || []) {
        if (ed.isSpent && readied < toReady) {
          ed.isSpent = false;
          readied++;
        }
      }
      if (readied > 0) {
        state.actionLog.unshift(
          `🔫 [Dying Night] Fin de turno: "${unit.name}" es V, se enderezan ${readied} Eddie(s).`
        );
      }
    }
  }

  // CP-114: Sandevistan equipado en Leyendas boca arriba en la Zona de Leyendas
  // "At the end of your turn, ready this Unit or Legend."
  for (const leg of p.legends || []) {
    if (!leg.isFaceUp || leg.isOnField || leg.isRemovedFromGame) continue;
    const sandevistanGear = (leg.gear || []).find((g) => resolveCardId(g) === 'CP-114');
    if (sandevistanGear) {
      const wasSpent = Boolean(leg.isSpent);
      leg.isSpent = false;
      (leg.gear || []).forEach((g) => (g.isSpent = false));
      state.actionLog.unshift(`⚡ [Sandevistan] Endereza a tu Leyenda "${leg.name}" al final del turno.`);
      if (wasSpent) {
        recordLegendTriggerBanner(state, {
          playerKey,
          phaseLabel: 'FIN DE TURNO',
          cardId: 'CP-114',
          instanceId: leg.instanceId,
          cardName: sandevistanGear.name || 'Sandevistan',
          cardImage: sandevistanGear.image || leg.image || '',
          icon: '⚡',
          summary: `Endereza a "${leg.name}" en la Zona de Leyendas al final del turno.`,
          accent: '#0dfceb',
          didResolveEffect: true
        });
      }
    }
  }

  // CP-092: Panam Palmer // Nomad Cavalry
  // "At the end of your turn, if 5 or more friendly Units and/or Legends are equipped, ready them."
  const panams = (p.legends || []).filter(
    (l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-092'
  );
  if (panams.length > 0) {
    const equippedUnits = (p.field || []).filter((u) => Array.isArray(u.gear) && u.gear.length > 0);
    const equippedLegends = (p.legends || []).filter(
      (l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame && Array.isArray(l.gear) && l.gear.length > 0
    );
    const totalEquipped = equippedUnits.length + equippedLegends.length;
    if (totalEquipped >= 5) {
      let readiedCount = 0;
      equippedUnits.forEach((u) => {
        const readyBlocked =
          typeof u.cannotReadyUntilTurn === 'number'
            ? state.turnNumber < u.cannotReadyUntilTurn
            : Boolean(u.cannotReadyUntilNextTurn);
        if (u.isSpent && !readyBlocked) {
          u.isSpent = false;
          (u.gear || []).forEach((g) => (g.isSpent = false));
          readiedCount++;
        }
      });
      equippedLegends.forEach((l) => {
        if (l.isSpent) {
          l.isSpent = false;
          (l.gear || []).forEach((g) => (g.isSpent = false));
          readiedCount++;
        }
      });
      state.actionLog.unshift(
        `🏜️ [Panam Palmer // Fin de Turno] Controlas ${totalEquipped} Unidades/Leyendas equipadas (≥ 5): se enderezan ${readiedCount} carta(s).`
      );
      recordLegendTriggerBanner(state, {
        playerKey,
        phaseLabel: 'FIN DE TURNO',
        cardId: 'CP-092',
        instanceId: panams[0].instanceId,
        cardName: panams[0].name || 'Panam Palmer // Nomad Cavalry',
        cardImage: panams[0].image || '',
        icon: '🏜️',
        summary: `¡${totalEquipped} Unidades/Leyendas equipadas! Se enderezan ${readiedCount} carta(s) equipadas.`,
        accent: '#FCEE0A',
        didResolveEffect: true
      });
    }
  }

  // CP-117: Saul Bright // Stormrider ("At the end of your turn, ready up to 3 friendly Units.")
  const sauls = (p.field || []).filter(
    (u) => resolveCardId(u) === 'CP-117' || String(u.slug || '').toLowerCase().includes('saul-bright')
  );
  if (sauls.length > 0) {
    const spentUnits = (p.field || []).filter((u) => u.isSpent && !isUnitReadyBlocked(u));
    const maxToReady = Math.min(3 * sauls.length, spentUnits.length);
    if (maxToReady > 0) {
      if (isHumanSide(state, playerKey) && spentUnits.length > maxToReady) {
        queueCardChoice(state, {
          type: 'SAUL_BRIGHT_READY_UNITS',
          playerKey,
          sourceCardId: 'CP-117',
          sourceCardName: 'Saul Bright // Stormrider',
          sourceCardImage: sauls[0].image || '',
          title: '🏜️ SAUL BRIGHT // FIN DE TURNO',
          prompt: `Selecciona hasta ${maxToReady} Unidad(es) aliadas giradas para enderezarlas al final de tu turno:`,
          cards: spentUnits,
          eligibleIds: spentUnits.map((u) => u.instanceId),
          maxChoices: maxToReady,
          minChoices: 0,
          selectedIds: [],
          filterDescription: `Elige hasta ${maxToReady} Unidad(es) para enderezar`
        });
      } else {
        const chosen = [...spentUnits]
          .sort((a, b) => getNumericUnitPower(b) - getNumericUnitPower(a))
          .slice(0, maxToReady);
        chosen.forEach((u) => {
          u.isSpent = false;
          (u.gear || []).forEach((g) => (g.isSpent = false));
        });
        state.actionLog.unshift(
          `🏜️ [Saul Bright] Fin de turno: endereza ${chosen.length} Unidad(es): ${chosen.map((u) => u.name).join(', ')}.`
        );
      }
    }
  }

  // CP-077: Misty Olszewski // Mender of Broken Spirits
  // "At the end of your turn, choose a card type. Then, reveal the top card of your deck. If it's the chosen type, add it to your hand and ready 1 Eddie. Otherwise, trash it."
  const mistys = (p.field || []).filter(
    (u) => resolveCardId(u) === 'CP-077' || String(u.slug || '').toLowerCase().includes('misty-olszewski')
  );
  for (const misty of mistys) {
    if (!p.deck || p.deck.length === 0) break;
    if (isHumanSide(state, playerKey)) {
      queueModalChoice(state, {
        playerKey,
        sourceCardId: 'CP-077',
        sourceCardName: 'Misty Olszewski // Mender of Broken Spirits',
        sourceCardImage: misty.image || '',
        title: '🔮 MISTY OLSZEWSKI // FIN DE TURNO (ELIGE TIPO)',
        prompt:
          'Elige un tipo de carta. Revelarás la carta superior de tu mazo: si coincide, va a tu mano y enderezas 1 Eddie; si no, va a la Basura (Trash).',
        options: [
          {
            id: 'MISTY_TYPE_UNIT',
            title: '👤 UNIDAD (UNIT)',
            description: 'Acierta si la carta superior de tu mazo es una Unidad.',
            isEligible: true
          },
          {
            id: 'MISTY_TYPE_GEAR',
            title: '🔧 EQUIPO (GEAR)',
            description: 'Acierta si la carta superior de tu mazo es un Gear.',
            isEligible: true
          },
          {
            id: 'MISTY_TYPE_PROGRAM',
            title: '💾 PROGRAMA (PROGRAM)',
            description: 'Acierta si la carta superior de tu mazo es un Programa.',
            isEligible: true
          }
        ]
      });
    } else {
      // Bot AI: declara el tipo más abundante en su mazo restante
      const counts = { UNIT: 0, GEAR: 0, PROGRAM: 0 };
      p.deck.forEach((c) => {
        const t = String(c.officialType || '').toUpperCase();
        if (counts[t] !== undefined) counts[t]++;
      });
      const guessed = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || 'UNIT';
      const top = p.deck.shift();
      if (top) {
        const topType = String(top.officialType || top.type || '').toUpperCase();
        const isMatch = topType.includes(guessed);
        if (isMatch) {
          top.isJustDrawn = true;
          if (!p.hand) p.hand = [];
          p.hand.push(top);
          const spentEd = (p.eddies || []).find((e) => e.isSpent);
          if (spentEd) spentEd.isSpent = false;
          state.actionLog.unshift(
            `🔮 [Misty Olszewski Rival] Fin de turno: declaró ${guessed} y reveló "${top.name}" (¡acierto! Va a su mano${spentEd ? ' y endereza 1 Eddie' : ''}).`
          );
        } else {
          if (!p.trash) p.trash = [];
          p.trash.push(top);
          state.actionLog.unshift(
            `🔮 [Misty Olszewski Rival] Fin de turno: declaró ${guessed} y reveló "${top.name}" (fallo → Basura).`
          );
        }
      }
    }
  }

  // CP-136: V // Roamer of the Badlands (si 2+ Gigs con 8+ valor, roba 1)
  const hasBadlandsV = (p.field || []).some((u) => resolveCardId(u) === 'CP-136');
  if (hasBadlandsV) {
    const highGigs = (p.gigs || []).filter((g) => (g.value || 0) >= 8).length;
    if (highGigs >= 2) {
      drawCards(p, 1, state, 'V // Roamer of the Badlands');
    }
  }
}

// =========================================================================
// 9. MOTOR DE ACTIVACIÓN DE LEYENDAS (ACTIVATED ABILITIES: ↷ / QUICK)
// =========================================================================

/**
 * Dispara habilidades pasivas cuando una unidad aliada usa BLOCKER para interceptar un ataque:
 * - CP-042 Goro Takemura // Vengeful Bodyguard: "When a friendly Unit uses BLOCKER, you may discard 1. If you do, draw 1."
 * - CP-012 Augmented Negotiators: "When this Unit uses BLOCKER, a Rival discards 1."
 */
export function executeBlockerUsedTrigger(state, defenderKey, blockerUnit) {
  return withTriggerSource(state, blockerUnit?.instanceId, () => _executeBlockerUsedTrigger(state, defenderKey, blockerUnit));
}

function _executeBlockerUsedTrigger(state, defenderKey, blockerUnit) {
  if (!state || !blockerUnit) return;
  const def = state[defenderKey];
  const oppKey = defenderKey === 'player' ? 'bot' : 'player';
  const opp = state[oppKey];
  const blockerId = resolveCardId(blockerUnit);

  // CP-012 Augmented Negotiators: "When this Unit uses BLOCKER, a Rival discards 1."
  const isAugmentedNegotiators =
    blockerId === 'CP-012' ||
    String(blockerUnit.slug || '').toLowerCase().includes('augmented-negotiators') ||
    String(blockerUnit.name || '').toLowerCase().includes('augmented negotiators');

  if (isAugmentedNegotiators) {
    if (opp.hand && opp.hand.length > 0) {
      if (isHumanSide(state, oppKey)) {
        queueCardChoice(state, {
          type: 'FORCED_DISCARD_HAND',
          playerKey: oppKey,
          sourceCardId: 'CP-012',
          sourceCardName: 'Augmented Negotiators',
          sourceCardImage: blockerUnit.image,
          title: '🛡️ AUGMENTED NEGOTIATORS // DESCARTE OBLIGATORIO',
          prompt: '¡El rival ha bloqueado con Augmented Negotiators! Debes elegir 1 carta de tu mano para descartarla a tu Basura (Trash):',
          cards: [...opp.hand],
          eligibleIds: opp.hand.map((c) => c.instanceId),
          maxChoices: 1,
          minChoices: 1,
          selectedIds: [],
          filterDescription: 'Elige 1 carta de tu mano para descartar'
        });
        state.actionLog.unshift(
          `🛡️ [Augmented Negotiators Rival] ¡Al bloquear! Debes elegir 1 carta de tu mano para descartar.`
        );
      } else {
        const [disc] = opp.hand.splice(0, 1);
        if (!opp.trash) opp.trash = [];
        opp.trash.push(disc);
        state.actionLog.unshift(
          `🛡️ [Augmented Negotiators] ¡Al bloquear! El rival descarta "${disc.name}".`
        );
      }
    } else {
      state.actionLog.unshift(
        `🛡️ [Augmented Negotiators] ¡Al bloquear! ${opp.name} no tiene cartas en mano para descartar.`
      );
    }
  }

  // CP-061 La Llorona // Ghost of the Past: "When this Unit uses BLOCKER, increase a Gig by up to 3."
  if (blockerId === 'CP-061') {
    const totalGigs = (def.gigs || []).length + (opp.gigs || []).length;
    if (totalGigs > 0) {
      if (isHumanSide(state, defenderKey)) {
        queueTargetSelection(state, {
          playerKey: defenderKey,
          actionType: 'ADJUST_GIG',
          sourceCardId: 'CP-061',
          sourceCardName: 'La Llorona // Ghost of the Past',
          sourceCardImage: blockerUnit.image,
          title: '👻 LA LLORONA // BLOCKER (+HASTA 3 A UN GIG)',
          prompt: '¡La Llorona usó BLOCKER! Elige cualquier Gig en juego (tuyo o del rival) para aumentar su valor en hasta +3 (o déjalo igual):',
          canIncrease: true,
          canDecrease: false,
          maxDelta: 3,
          allowZero: true
        });
      } else {
        const bestGig = [...(def.gigs || [])].sort((a, b) => (getGigMaxFace(b) - b.value) - (getGigMaxFace(a) - a.value))[0];
        if (bestGig) {
          const oldVal = bestGig.value;
          bestGig.value = Math.min(getGigMaxFace(bestGig), (bestGig.value || 1) + 3);
          state.actionLog.unshift(
            `👻 [La Llorona Rival] ¡Al bloquear! Aumenta su Gig ${String(bestGig.die).toUpperCase()} de ${oldVal} a ${bestGig.value}.`
          );
        }
      }
    }
  }

  // CP-042 Goro Takemura // Vengeful Bodyguard (Leyenda boca arriba):
  // "When a friendly Unit uses BLOCKER, you may discard 1. If you do, draw 1."
  const takemura = (def.legends || []).find(
    (l) => l.isFaceUp && !l.isRemovedFromGame && resolveCardId(l) === 'CP-042'
  );
  if (takemura && (def.hand || []).length > 0 && (def.deck || []).length > 0) {
    if (isHumanSide(state, defenderKey)) {
      queueCardChoice(state, {
        type: 'TAKEMURA_BLOCKER_LOOT',
        playerKey: defenderKey,
        sourceCardId: 'CP-042',
        sourceCardName: 'Goro Takemura // Vengeful Bodyguard',
        sourceCardImage: takemura.image,
        title: '🛡️ GORO TAKEMURA // TRIGGER AL BLOQUEAR',
        prompt: `Tu unidad "${blockerUnit.name}" ha usado BLOCKER. Puedes descartar 1 carta de tu mano para robar 1 carta (o omitir):`,
        cards: [...def.hand],
        eligibleIds: def.hand.map((c) => c.instanceId),
        maxChoices: 1,
        minChoices: 0,
        selectedIds: [],
        filterDescription: 'Elige 1 carta de tu mano para descartar y robar 1 (opcional)'
      });
    } else {
      // Bot AI: descarta 1 carta de mano y roba 1
      const [disc] = def.hand.splice(0, 1);
      if (!def.trash) def.trash = [];
      def.trash.push(disc);
      drawCards(def, 1, state, 'Goro Takemura Rival');
    }
  }
}

export function executeLegendAbility(state, playerKey, legendCard, abilityId = null) {
  if (!state || !legendCard) return { success: false, reason: 'Leyenda no válida' };
  return executeCardActivatedAbility(state, playerKey, legendCard.instanceId, abilityId);
}
