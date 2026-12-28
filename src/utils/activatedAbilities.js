/**
 * activatedAbilities.js
 * Motor universal de habilidades activadas con giro (↷) para Cyberpunk TCG.
 * Set 01 - Welcome to Night City (17 cartas con símbolo ↷).
 */

import {
  getAvailableEddies,
  getTotalAvailableEddies,
  getSpendableEddiesExcludingCard,
  payEddieCostWithAutoTap,
  payEddieCostIncludingLegends,
  getEffectiveCardCost,
  spendEddies,
  hasKeyword,
  getNumericUnitPower,
  parseCardPower,
  syncRoyceTurnPassiveBonus
} from './cyberpunkEngine.js';

import {
  executeProgramEffect,
  executeUnitPlayTrigger,
  executeJackiePourOneOutTrigger,
  sendDefeatedUnitToGraveyardOrExile,
  queueTargetSelection,
  queueCardChoice,
  executeCardSpentTriggers,
  triggerMeredithStoutOnRivalGigModify,
  getGigMaxFace,
  evaluateBestBotGigSwap,
  executeSmartBotAdjustGigByOne
} from './cardEffects.js';

/**
 * Busca la Unidad o Leyenda aliada que lleva equipado un Gear concreto.
 */
function findEquippedGearHost(playerState, gearInstanceId) {
  if (!playerState || !gearInstanceId) return { host: null, isLegend: false };
  for (const u of playerState.field || []) {
    if ((u.gear || []).some((g) => g.instanceId === gearInstanceId)) {
      return { host: u, isLegend: false };
    }
  }
  for (const l of playerState.legends || []) {
    if ((l.gear || []).some((g) => g.instanceId === gearInstanceId)) {
      return { host: l, isLegend: true };
    }
  }
  return { host: null, isLegend: false };
}

/**
 * Paga 1 €$ para una habilidad activada (1 €$, ↷) usando primero Eddies flotantes y Zona de Eddies;
 * si no quedan Eddies pero existe otra Leyenda lista (distinta de excludeId), la gira y dispara sus triggers.
 */
function payOneEddieForActivatedAbility(state, playerKey, excludeId = null) {
  const p = state?.[playerKey];
  if (!p) return false;
  if (payEddieCostWithAutoTap(p, 1, excludeId)) return true;

  const otherReadyLegends = (p.legends || []).filter(
    (l) => !l.isSpent && !l.isOnField && !l.isRemovedFromGame && l.instanceId !== excludeId
  );
  if (otherReadyLegends.length === 0) return false;

  // Priorizar Leyendas boca abajo sin Gear, luego boca abajo, luego boca arriba sin Gear
  otherReadyLegends.sort((a, b) => {
    const scoreA = (a.isFaceUp ? 2 : 0) + ((a.gear || []).length > 0 ? 1 : 0);
    const scoreB = (b.isFaceUp ? 2 : 0) + ((b.gear || []).length > 0 ? 1 : 0);
    return scoreA - scoreB;
  });

  const chosen = otherReadyLegends[0];
  chosen.isSpent = true;
  const slotNum = (p.legends || []).findIndex((l) => l.instanceId === chosen.instanceId) + 1;
  const legLabel = chosen.isFaceUp ? `"${chosen.name}"` : `Leyenda #${slotNum} (boca abajo)`;
  (state.actionLog = state.actionLog || []).unshift(
    `👑 ${p.name} gira su ${legLabel} para pagar 1 €$.`
  );
  executeCardSpentTriggers(state, playerKey, chosen);
  return true;
}

/**
 * Diccionario de configuración de todas las habilidades activadas oficiales (↷)
 */
export const ACTIVATED_ABILITIES_CONFIG = {
  // CP-008: Alt Cunningham // Soulkiller Architect (LEGEND) - 2 HABILIDADES
  'CP-008': [
    {
      id: 'CP-008-DISCOUNT',
      abilityIndex: 0,
      title: '↷ Descuento en Programa (-1 €$ por min Gig)',
      shortTitle: '↷ Descuento Prog.',
      badgeText: '↷ PROG -1€$',
      description: 'Gira a Alt: Tu próximo Programa este turno cuesta -1 €$ por cada Gig mínimo (valor 1) que controles (mínimo 1 €$).',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Alt Cunningham debe estar boca arriba para activar su habilidad.' };
        if (card.isSpent) return { can: false, reason: 'Alt Cunningham ya está girada en este turno.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        card.isSpent = true;
        p.altCunninghamDiscountStacks = (p.altCunninghamDiscountStacks || 0) + 1;
        const minGigs = (p.gigs || []).filter((g) => Number(g.value) === 1).length;
        state.actionLog.unshift(
          `🌐 [Alt Cunningham] Activa (↷): Tu próximo Programa este turno cuesta -1 €$ por cada Gig mínimo aliado (actualmente ${minGigs} Gig(s) mínimo(s) = -${minGigs * p.altCunninghamDiscountStacks} €$, mínimo 1 €$).`
        );
        return {
          success: true,
          message: `Descuento activado: Tu próximo Programa este turno costará -1 €$ por cada Gig mínimo que controles (actualmente -${minGigs * p.altCunninghamDiscountStacks} €$, mínimo 1 €$).`
        };
      }
    },
    {
      id: 'CP-008-RECURSION',
      abilityIndex: 1,
      title: '1 €$, ↷ Jugar Programa de Basura (al fondo del mazo)',
      shortTitle: '1 €$, ↷ Prog. de Basura',
      badgeText: '1 €$, ↷ TRASH',
      description: 'Paga 1 €$ y gira a Alt: Juega un Programa de tu Basura pagando su coste en Eddies. Tras jugarlo, irá al fondo de tu mazo.',
      costEddie: 1,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Alt Cunningham debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Alt Cunningham ya está girada en este turno.' };
        const p = state[playerKey];
        // Excluir a Alt de los Eddies disponibles ya que Alt se gira para pagar (↷)
        const otherEddies = getSpendableEddiesExcludingCard(p, card.instanceId);
        if (otherEddies < 1) {
          return { can: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Alt) para activar esta habilidad.' };
        }
        const trashProgs = (p.trash || []).filter(
          (c) => c.officialType === 'PROGRAM' || (c.type || '').toUpperCase().includes('PROGRAM')
        );
        if (trashProgs.length === 0) {
          return { can: false, reason: 'No tienes cartas de tipo Programa en tu Basura (Trash).' };
        }
        const remainingAfterActivation = otherEddies - 1;
        const affordableProgs = trashProgs.filter(
          (prog) => getEffectiveCardCost(prog, p, state) <= remainingAfterActivation
        );
        if (affordableProgs.length === 0) {
          return {
            can: false,
            reason: `Tienes Programas en Basura, pero tras pagar 1 €$ de activación solo te quedarían ${remainingAfterActivation} €$ (insuficiente para pagar su coste).`
          };
        }
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        // Pagar 1 Eddie de activación sin girar a Alt (usando Eddies u otra Leyenda lista), luego girar a Alt
        const paid = payOneEddieForActivatedAbility(state, playerKey, card.instanceId);
        if (!paid) return { success: false, reason: 'No tienes 1 €$ adicional para activar a Alt Cunningham.' };
        card.isSpent = true;

        const remainingCap = getSpendableEddiesExcludingCard(p, null);
        const trashProgs = (p.trash || []).filter(
          (c) => c.officialType === 'PROGRAM' || (c.type || '').toUpperCase().includes('PROGRAM')
        );
        const affordableProgs = trashProgs.filter(
          (prog) => getEffectiveCardCost(prog, p, state) <= remainingCap
        );
        const affordableIds = affordableProgs.map((c) => c.instanceId);

        if (playerKey !== 'player') {
          // Bot AI: priorizar Programas de alto impacto del meta (Towerfall, Les Éléments, Memory Relapse, Nocturne, Three Mouths, Pyramid Song, Floor It!)
          const oppUnits = opp?.field || [];
          const scoreTrashProg = (prog) => {
            const cid = String(prog.id || '').toUpperCase();
            if (cid === 'CP-130') return oppUnits.length >= 2 ? 98 : oppUnits.length === 1 ? 74 : 0; // Towerfall
            if (cid === 'CP-062') return oppUnits.length > 0 ? 92 : 0; // Les Éléments
            if (cid === 'CP-074') return oppUnits.some((u) => !u.isSpent) ? 86 : oppUnits.length > 0 ? 58 : 0; // Memory Relapse
            if (cid === 'CP-085') return 80; // Nocturne Op55N1
            if (cid === 'CP-129') return 76; // Three Mouths, One Desire
            if (cid === 'CP-098') return 70; // Pyramid Song
            if (cid === 'CP-025') {
              const hasOppGear = oppUnits.some((u) => (u.gear || []).length > 0);
              return hasOppGear ? 75 : 0; // Detonate
            }
            if (cid === 'CP-094') return 64; // Peace Offering
            if (cid === 'CP-036') return oppUnits.length > 0 ? 60 : 35; // Floor It!
            if (cid === 'CP-018') return oppUnits.some((u) => !u.isSpent) ? 62 : 0; // Chrome Reverie
            return 42;
          };
          const chosen = [...affordableProgs]
            .map((prog) => ({ prog, score: scoreTrashProg(prog) }))
            .filter((x) => x.score > 0)
            .sort((a, b) => b.score - a.score)[0]?.prog;

          if (!chosen) {
            return { success: false, reason: 'Ningún Programa rentable en Basura para el Bot.' };
          }

          const finalCost = getEffectiveCardCost(chosen, p, state);
          const paidProg = payEddieCostIncludingLegends(state, playerKey, finalCost, null);
          if (!paidProg) {
            return { success: false, reason: 'Sin Eddies suficientes para el Programa reciclado.' };
          }
          const tIdx = (p.trash || []).findIndex((tc) => tc.instanceId === chosen.instanceId);
          if (tIdx !== -1) p.trash.splice(tIdx, 1);

          if (p.altCunninghamDiscountStacks || p.altCunninghamProgramDiscount) {
            delete p.altCunninghamDiscountStacks;
            delete p.altCunninghamProgramDiscount;
          }

          p.programsPlayedThisTurn = (p.programsPlayedThisTurn || 0) + 1;
          executeProgramEffect(state, playerKey, chosen);
          if (!p.deck) p.deck = [];
          p.deck.push(chosen);

          state.actionLog.unshift(
            `🌐 [Alt Cunningham Rival] Paga 1 €$, gira a Alt y juega "${chosen.name}" desde la Basura (pagando ${finalCost} €$) enviándolo al fondo de su mazo.`
          );
          return { success: true, message: `Reciclado "${chosen.name}" desde la Basura.`, playedCard: chosen };
        }

        state.pendingCardChoice = {
          type: 'ALT_CUNNINGHAM_PLAY_TRASH_PROGRAM',
          playerKey,
          sourceCardId: 'CP-008',
          sourceCardName: 'Alt Cunningham // Soulkiller Architect',
          sourceCardImage: card.image,
          title: '🌐 ALT CUNNINGHAM // RECUPERAR PROGRAMA DE BASURA',
          prompt: `Selecciona 1 Programa de tu Basura para jugarlo (pagarás su coste con tus ${remainingCap} €$ disponibles y al resolverse irá al fondo de tu mazo):`,
          cards: trashProgs,
          eligibleIds: affordableIds,
          maxChoices: 1,
          minChoices: affordableIds.length > 0 ? 1 : 0,
          selectedIds: [],
          filterDescription: `Programas en Basura con coste ≤ ${remainingCap} €$`
        };

        state.actionLog.unshift(
          `🌐 [Alt Cunningham] Paga 1 €$, gira a Alt y abre la Basura para jugar un Programa (Eddies restantes: ${remainingCap} €$).`
        );
        return { success: true, requiresModal: true, message: 'Selecciona el Programa de tu Basura.' };
      }
    }
  ],

  // CP-026: Dexter DeShawn // Off the Grid (LEGEND)
  'CP-026': [
    {
      id: 'CP-026-TAP',
      abilityIndex: 0,
      title: '↷ Aumentar Gig hasta +2',
      shortTitle: '↷ Gig +1/+2',
      badgeText: '↷ GIG +2',
      description: 'Gira a Dexter: Elige cualquier Gig en juego (tuyo o del rival) y aumenta su valor en +1 o +2 (sin superar el máximo de ese dado).',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Dexter DeShawn debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Dexter ya está girado en este turno.' };
        const allGigs = [...(state.player?.gigs || []), ...(state.bot?.gigs || [])];
        if (allGigs.length === 0) return { can: false, reason: 'No hay Gigs en juego para aumentar.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        card.isSpent = true;
        const p = state[playerKey];
        if (playerKey === 'player') {
          queueTargetSelection(state, {
            actionType: 'ADJUST_GIG',
            sourceCardId: 'CP-026',
            sourceCardName: 'Dexter DeShawn // Off the Grid',
            sourceCardImage: card.image,
            title: '💼 DEXTER DESHAWN // ↷ AUMENTAR GIG',
            prompt: 'Selecciona cualquier Gig en juego (tuyo o del rival) para aumentar su valor en +1, +2 o dejarlo igual:',
            canIncrease: true,
            canDecrease: false,
            maxDelta: 2,
            allowZero: true
          });
          state.actionLog.unshift(
            `💼 [Dexter DeShawn] Gira a Dexter (↷) para aumentar un Gig en hasta +2.`
          );
          return { success: true, requiresModal: true, message: 'Selecciona el Gig a aumentar (+1 o +2).' };
        }
        // Bot AI: aumenta el Gig propio que mejor ventaja genere (pareja, cruzar 8+ o máximo margen)
        const ownUpgradable = (p.gigs || []).filter((g) => (g.value || 1) < getGigMaxFace(g));
        const valCounts = new Map();
        (p.gigs || []).forEach((g) => valCounts.set(g.value, (valCounts.get(g.value) || 0) + 1));
        const targetGig = ownUpgradable.sort((a, b) => {
          const scoreGig = (g) => {
            const maxF = getGigMaxFace(g);
            const delta = Math.min(2, maxF - (g.value || 1));
            const newV = (g.value || 1) + delta;
            let s = delta * 10;
            if ((valCounts.get(newV) || 0) >= 1 && (valCounts.get(g.value) || 0) === 1) s += 18;
            if ((g.value || 1) < 8 && newV >= 8) s += 15;
            return s;
          };
          return scoreGig(b) - scoreGig(a);
        })[0];
        if (targetGig) {
          const dieStr = String(targetGig.die || targetGig.dieType || 'd20');
          const maxFace = getGigMaxFace(targetGig);
          const oldVal = targetGig.value;
          targetGig.value = Math.min(maxFace, (targetGig.value || 1) + 2);
          state.actionLog.unshift(
            `💼 [Dexter DeShawn Rival] Activa (↷): Aumenta el Gig ${dieStr.toUpperCase()} de ${oldVal} a ${targetGig.value}.`
          );
          return { success: true, message: `Gig ${dieStr.toUpperCase()} aumentado a ${targetGig.value}.` };
        }
        return { success: false, reason: 'No se encontró un Gig válido.' };
      }
    }
  ],

  // CP-029: Dum Dum // Maelstrom Triggerman (LEGEND)
  'CP-029': [
    {
      id: 'CP-029-TAP',
      abilityIndex: 0,
      isQuick: true,
      title: 'QUICK 1 €$, ↷ Bono por Gear (+1 por cada Gear equipado)',
      shortTitle: '1 €$, ↷ +Fuerza Gear',
      badgeText: 'QUICK 1€$, ↷',
      description: 'QUICK (también en Fase de Reacción): Paga 1 €$ y gira a Dum Dum para dar a una Unidad aliada +1 de Fuerza este turno por cada Gear que tenga equipado.',
      costEddie: 1,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Dum Dum debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Dum Dum ya está girado en este turno.' };
        const p = state[playerKey];
        if (getSpendableEddiesExcludingCard(p, card.instanceId) < 1) {
          return { can: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Dum Dum) para activar esta habilidad.' };
        }
        if ((p.field || []).length === 0) return { can: false, reason: 'No tienes unidades en el campo de batalla.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const paid = payOneEddieForActivatedAbility(state, playerKey, card.instanceId);
        if (!paid) {
          return { success: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Dum Dum) para activar a Dum Dum.' };
        }
        card.isSpent = true;

        if (playerKey === 'player' && (p.field || []).length > 1) {
          queueTargetSelection(state, {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-029',
            sourceCardName: 'Dum Dum // Maelstrom Triggerman',
            sourceCardImage: card.image,
            title: '💉 DUM DUM // QUICK 1 €$, ↷ BONO POR GEAR',
            prompt: 'Selecciona una Unidad aliada: ganará +1 de Fuerza este turno por cada Gear que tenga equipado:',
            effectType: 'BUFF_PER_GEAR',
            targetScope: 'FRIENDLY_UNITS'
          });
          state.actionLog.unshift(`💉 [Dum Dum] Paga 1 €$ y gira a Dum Dum (QUICK ↷) para potenciar una unidad aliada según sus Gears.`);
          return { success: true, requiresModal: true, message: 'Selecciona la unidad aliada a potenciar.' };
        }

        // 1 unidad (o Bot AI: elige la que más Gears tiene)
        const target = [...(p.field || [])].sort((a, b) => (b.gear?.length || 0) - (a.gear?.length || 0))[0];
        const gearCount = target?.gear ? target.gear.length : 0;
        if (target) {
          target.currentPower = getNumericUnitPower(target) + gearCount;
          state.actionLog.unshift(
            `💉 [Dum Dum] Paga 1 €$ y gira a Dum Dum: Otorga +${gearCount} de Fuerza este turno a "${target.name}" (${gearCount} Gear(s) equipado(s)). Fuerza actual: ${target.currentPower}.`
          );
          return { success: true, message: `+${gearCount} de Fuerza este turno otorgado a "${target.name}" (${gearCount} Gear(s)).` };
        }
        return { success: false, reason: 'No hay unidad válida.' };
      }
    }
  ],

  // CP-033: Evelyn Parker // Beautiful Enigma (LEGEND)
  'CP-033': [
    {
      id: 'CP-033-TAP',
      abilityIndex: 0,
      title: '1 €$, ↷ Provocación Forzada (Rival debe atacar)',
      shortTitle: '1 €$, ↷ Provocar',
      badgeText: '1 €$, ↷ PROVOCA',
      description: 'Paga 1 €$ y gira a Evelyn: Elige una Unidad rival; deberá atacar en su próximo turno si puede hacerlo.',
      costEddie: 1,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Evelyn Parker debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Evelyn ya está girada en este turno.' };
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        if (getSpendableEddiesExcludingCard(p, card.instanceId) < 1) {
          return { can: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Evelyn) para activar esta habilidad.' };
        }
        if ((opp.field || []).length === 0) return { can: false, reason: 'El rival no tiene unidades en el campo.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        const paid = payOneEddieForActivatedAbility(state, playerKey, card.instanceId);
        if (!paid) {
          return { success: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Evelyn) para activar a Evelyn.' };
        }
        card.isSpent = true;

        if (playerKey === 'player' && (opp.field || []).length > 0) {
          queueTargetSelection(state, {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-033',
            sourceCardName: 'Evelyn Parker // Beautiful Enigma',
            sourceCardImage: card.image,
            title: '💋 EVELYN PARKER // 1 €$, ↷ PROVOCACIÓN',
            prompt: 'Selecciona una Unidad rival: deberá atacar en su próximo turno si puede hacerlo:',
            effectType: 'MUST_ATTACK',
            targetScope: 'RIVAL_UNITS'
          });
          state.actionLog.unshift(`💋 [Evelyn Parker] Paga 1 €$ y gira a Evelyn para obligar a una unidad rival a atacar.`);
          return { success: true, requiresModal: true, message: 'Selecciona la unidad rival objetivo.' };
        }

        const target = opp.field[0];
        target.mustAttackNextTurn = true;
        state.actionLog.unshift(
          `💋 [Evelyn Parker] Paga 1 €$ y gira a Evelyn: "${target.name}" del rival está forzada a atacar en su próximo turno si puede.`
        );
        return { success: true, message: `"${target.name}" obligada a atacar en su próximo turno.` };
      }
    }
  ],

  // CP-042: Goro Takemura // Vengeful Bodyguard (LEGEND)
  'CP-042': [
    {
      id: 'CP-042-TAP',
      abilityIndex: 0,
      isQuick: true,
      title: 'QUICK 1 €$, ↷ Conceder Blocker (Coste ≤ 4)',
      shortTitle: '1 €$, ↷ Blocker',
      badgeText: 'QUICK 1€$, ↷',
      description: 'QUICK (también en Fase de Reacción): Paga 1 €$ y gira a Takemura para dar BLOCKER este turno a una Unidad aliada de coste ≤ 4 (+1 Fuerza este turno si controlas pareja de Gigs).',
      costEddie: 1,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Takemura debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Takemura ya está girado en este turno.' };
        const p = state[playerKey];
        if (getSpendableEddiesExcludingCard(p, card.instanceId) < 1) {
          return { can: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Takemura) para activar esta habilidad.' };
        }
        const eligibleUnits = (p.field || []).filter((u) => {
          const c = typeof u.parsedCost === 'number' ? u.parsedCost : (typeof u.costNum === 'number' ? u.costNum : parseInt(String(u.cost || '').replace(/\D/g, ''), 10) || 0);
          return c <= 4;
        });
        if (eligibleUnits.length === 0) return { can: false, reason: 'No tienes unidades aliadas con coste ≤ 4.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const paid = payOneEddieForActivatedAbility(state, playerKey, card.instanceId);
        if (!paid) {
          return { success: false, reason: 'Necesitas al menos 1 €$ adicional (sin contar a Takemura) para activar a Takemura.' };
        }
        card.isSpent = true;

        const eligibleUnits = (p.field || []).filter((u) => {
          const c = typeof u.parsedCost === 'number' ? u.parsedCost : (typeof u.costNum === 'number' ? u.costNum : parseInt(String(u.cost || '').replace(/\D/g, ''), 10) || 0);
          return c <= 4;
        });

        if (playerKey === 'player' && eligibleUnits.length > 0) {
          queueTargetSelection(state, {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-042',
            sourceCardName: 'Goro Takemura // Vengeful Bodyguard',
            sourceCardImage: card.image,
            title: '🛡️ GORO TAKEMURA // QUICK 1 €$, ↷ BLOCKER',
            prompt: 'Selecciona una Unidad aliada con coste ≤ 4 para otorgarle BLOCKER este turno (+1 Fuerza si controlas pareja de Gigs):',
            effectType: 'GRANT_BLOCKER_TAKEMURA',
            targetScope: 'FRIENDLY_UNITS',
            maxCost: 4
          });
          state.actionLog.unshift(`🛡️ [Goro Takemura] Paga 1 €$ y gira a Takemura (QUICK ↷) para conceder BLOCKER a una unidad aliada.`);
          return { success: true, requiresModal: true, message: 'Selecciona la unidad aliada (coste ≤ 4).' };
        }

        const target = eligibleUnits[0];
        target.isTemporaryBlockerThisTurn = true;
        const values = (p.gigs || []).map((g) => Number(g.value));
        const hasPair = new Set(values).size < values.length;
        if (hasPair) {
          target.currentPower = getNumericUnitPower(target) + 1;
        }
        state.actionLog.unshift(
          `🛡️ [Goro Takemura] Paga 1 €$ y gira a Takemura: Otorga BLOCKER este turno a "${target.name}"${hasPair ? ' y +1 de Fuerza (por pareja de Gigs)' : ''}.`
        );
        return { success: true, message: `BLOCKER concedido este turno a "${target.name}"${hasPair ? ' (+1 Fuerza por pareja de Gigs)' : ''}.` };
      }
    }
  ],

  // CP-045: Hanako Arasaka // Daughter of the Emperor (LEGEND)
  'CP-045': [
    {
      id: 'CP-045-TAP',
      abilityIndex: 0,
      title: '↷ Intercambiar Gig con el Rival',
      shortTitle: '↷ Swap Gigs',
      badgeText: '↷ SWAP GIG',
      description: 'Gira a Hanako: Intercambia un Gig aliado por un Gig del rival.',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Hanako Arasaka debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Hanako ya está girada en este turno.' };
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        if ((p.gigs || []).length === 0) return { can: false, reason: 'No controlas ningún Gig para intercambiar.' };
        if ((opp.gigs || []).length === 0) return { can: false, reason: 'El rival no controla ningún Gig para intercambiar.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const oppKey = playerKey === 'player' ? 'bot' : 'player';
        const opp = state[oppKey];
        card.isSpent = true;

        if (playerKey === 'player') {
          queueTargetSelection(state, {
            actionType: 'SWAP_GIGS',
            sourceCardId: 'CP-045',
            sourceCardName: 'Hanako Arasaka // Daughter of the Emperor',
            sourceCardImage: card.image,
            title: '🏯 HANAKO ARASAKA // ↷ INTERCAMBIAR GIG',
            prompt: 'PASO 1 DE 2: Selecciona TU Gig que deseas intercambiar con un Gig del rival:',
            step: 1
          });
          state.actionLog.unshift(
            `🏯 [Hanako Arasaka] Gira a Hanako (↷) para intercambiar un Gig aliado por un Gig del rival.`
          );
          return { success: true, requiresModal: true, message: 'Selecciona tu Gig y el Gig del rival a intercambiar.' };
        }

        // Bot AI v7.1: intercambio táctico inteligente (prioriza pares de Hanako, d4=1 / min-Gigs y baja Street Cred en Alt/Towerfall)
        const bestSwap = evaluateBestBotGigSwap(p, opp);
        const myIdx = bestSwap ? bestSwap.myIdx : p.gigs.reduce((minIdx, g, idx, arr) => (g.value < arr[minIdx].value ? idx : minIdx), 0);
        const oppIdx = bestSwap ? bestSwap.oppIdx : opp.gigs.reduce((maxIdx, g, idx, arr) => (g.value > arr[maxIdx].value ? idx : maxIdx), 0);

        const [myGig] = p.gigs.splice(myIdx, 1);
        const [oppGig] = opp.gigs.splice(oppIdx, 1);

        p.gigs.push(oppGig);
        opp.gigs.push(myGig);

        const myDieLabel = String(myGig.die || myGig.dieType || 'GIG').toUpperCase();
        const oppDieLabel = String(oppGig.die || oppGig.dieType || 'GIG').toUpperCase();
        state.actionLog.unshift(
          `🏯 [Hanako Arasaka Rival] Activa (↷): Intercambió su Gig ${myDieLabel} (valor ${myGig.value}) por tu Gig ${oppDieLabel} (valor ${oppGig.value}).`
        );
        triggerMeredithStoutOnRivalGigModify(state, oppKey);
        return {
          success: true,
          message: `Hanako Rival intercambió ${myDieLabel} (${myGig.value}) por ${oppDieLabel} (${oppGig.value}).`
        };
      }
    }
  ],

  // CP-055: Johnny Silverhand // Rocking Renegade (LEGEND)
  'CP-055': [
    {
      id: 'CP-055-TAP',
      abilityIndex: 0,
      title: '↷ Asalto Rebelde (2 €$, -1 €$ si Gig ≥ 8)',
      shortTitle: '↷ Asalto Rebelde',
      badgeText: '↷ ROCKER',
      description: 'Gira a Johnny: Una Unidad aliada puede atacar a unidades gastadas el turno en que entra (+2 Fuerza si es Rocker). Descuento de -1 €$ por cada Gig ≥ 8.',
      costEddie: 2,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Johnny Silverhand debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Johnny ya está girado en este turno.' };
        const p = state[playerKey];
        const highGigs = (p.gigs || []).filter((g) => g.value >= 8).length;
        const finalCost = Math.max(0, 2 - highGigs);
        if (getTotalAvailableEddies(p) < finalCost) {
          return { can: false, reason: `Necesitas ${finalCost} €$ para activar a Johnny.` };
        }
        if ((p.field || []).length === 0) return { can: false, reason: 'No tienes unidades en el campo.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const highGigs = (p.gigs || []).filter((g) => g.value >= 8).length;
        const finalCost = Math.max(0, 2 - highGigs);
        if (finalCost > 0) spendEddies(p, finalCost);
        card.isSpent = true;

        const target = p.field[p.field.length - 1]; // Última unidad jugada o desplegada
        // REGLA OFICIAL: "A friendly Unit can attack spent rival Units the turn it's played." (NO Gigs)
        target.canAttackSpentUnitsTurnPlayed = true;

        const isRocker = (target.traits || target.cardType || '').toUpperCase().includes('ROCKER');
        if (isRocker) {
          target.currentPower = getNumericUnitPower(target) + 2;
        }

        state.actionLog.unshift(
          `🎸 [Johnny Silverhand] Paga ${finalCost} €$ y gira a Johnny: "${target.name}" puede atacar a unidades rivales este turno${isRocker ? ' y gana +2 de Fuerza (es ROCKER)' : ''}.`
        );
        return { success: true, message: `"${target.name}" habilitada para atacar.` };
      }
    }
  ],

  // CP-056: Judy Álvarez // Nothing to Doubt (UNIT)
  'CP-056': [
    {
      id: 'CP-056-TAP',
      abilityIndex: 0,
      title: '1 €$, ↷ Revelar Mazo (Jugar gratis o a la mano)',
      shortTitle: '1 €$, ↷ Revelar Mazo',
      badgeText: '1 €$, ↷ TOP DECK',
      description: 'Paga 1 €$ y gira a Judy: Revela la carta superior de tu mazo. Puedes jugarla gratis; si no, añádela a tu mano.',
      costEddie: 1,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (card.isSpent) return { can: false, reason: 'Judy Álvarez ya está girada este turno.' };
        if (card.isLagging) return { can: false, reason: 'Judy Álvarez tiene Lag este turno.' };
        const p = state[playerKey];
        if (getTotalAvailableEddies(p) < 1) return { can: false, reason: 'Necesitas 1 €$ para activar a Judy.' };
        if (!p.deck || p.deck.length === 0) return { can: false, reason: 'Tu mazo está vacío.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        spendEddies(p, 1);
        card.isSpent = true;

        const [revealed] = p.deck.splice(0, 1);

        // Bot AI v7.2 (Mono-Blue Judy): jugar GRATIS la carta revelada si es Unidad o Programa con objetivo útil; si no, añadirla a la mano!
        if (playerKey === 'bot') {
          const rType = String(revealed.officialType || revealed.type || '').toUpperCase();
          const rId = String(revealed.id || '').toUpperCase();
          const isUnit = rType.includes('UNIT');
          const isProg = rType.includes('PROGRAM');
          const oppHasUnits = (opp?.field || []).length > 0;
          const usefulFreeProg =
            isProg &&
            (['CP-129', 'CP-085', 'CP-094', 'CP-132'].includes(rId) ||
              (['CP-130', 'CP-098', 'CP-062', 'CP-018', 'CP-074'].includes(rId) && oppHasUnits));

          if (isUnit) {
            const basePow = parseCardPower(revealed.powerVal || revealed.power) || 0;
            const hasAdr = hasKeyword(revealed, 'Adrenaline');
            const deployed = {
              ...revealed,
              isSpent: false,
              isLagging: !hasAdr,
              hasAdrenaline: hasAdr,
              turnEntered: state.turnNumber,
              currentPower: basePow,
              gear: []
            };
            p.field.push(deployed);
            state.actionLog.unshift(
              `📹 [Judy Álvarez Rival] Paga 1 €$, gira a Judy y ¡JUEGA GRATIS "${deployed.name}" desde el tope del mazo!`
            );
            executeUnitPlayTrigger(state, 'bot', deployed);
            executeJackiePourOneOutTrigger(state, 'bot', deployed);
            return { success: true, message: `Judy Rival jugó gratis "${deployed.name}".` };
          }

          if (usefulFreeProg) {
            p.programsPlayedThisTurn = (p.programsPlayedThisTurn || 0) + 1;
            state.actionLog.unshift(
              `📹 [Judy Álvarez Rival] Paga 1 €$, gira a Judy y ¡LANZA GRATIS el Programa "${revealed.name}" desde el tope del mazo!`
            );
            executeProgramEffect(state, 'bot', revealed);
            if (!p.trash) p.trash = [];
            p.trash.push(revealed);
            return { success: true, message: `Judy Rival lanzó gratis "${revealed.name}".` };
          }

          p.hand.push(revealed);
          state.actionLog.unshift(
            `📹 [Judy Álvarez Rival] Paga 1 €$, gira a Judy y añade la carta revelada del mazo a su mano.`
          );
          return { success: true, message: `Judy Rival añadió "${revealed.name}" a su mano.` };
        }

        revealed.isJustDrawn = true;
        p.hand.push(revealed);

        state.actionLog.unshift(
          `📹 [Judy Álvarez] Paga 1 €$ y gira a Judy: Revela "${revealed.name}" del mazo y la añade a tu mano.`
        );
        return { success: true, message: `Revelada y añadida a mano: "${revealed.name}".` };
      }
    }
  ],

  // CP-057: Judy Álvarez // Braindance Maestro (LEGEND)
  'CP-057': [
    {
      id: 'CP-057-TAP',
      abilityIndex: 0,
      title: '↷ Descartar Top Deck (Recuperar si es Programa)',
      shortTitle: '↷ Filtrar Prog.',
      badgeText: '↷ BD FILTRO',
      description: 'Gira a Judy: Descarta la carta superior de tu mazo. Si es un Programa, añádela a tu mano.',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Judy Álvarez debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Judy ya está girada en este turno.' };
        const p = state[playerKey];
        if (!p.deck || p.deck.length === 0) return { can: false, reason: 'Tu mazo está vacío.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        card.isSpent = true;

        const [trashed] = p.deck.splice(0, 1);
        const isProg = trashed.officialType === 'PROGRAM' || (trashed.type || '').toUpperCase().includes('PROGRAM');
        if (isProg) {
          trashed.isJustDrawn = true;
          p.hand.push(trashed);
          state.actionLog.unshift(
            `🧠 [Judy Álvarez] Descarta "${trashed.name}" del mazo: ¡Es un PROGRAMA y se añade a tu mano!`
          );
          return { success: true, message: `¡Programa recuperado a mano: "${trashed.name}"!` };
        } else {
          if (!p.trash) p.trash = [];
          p.trash.push(trashed);
          state.actionLog.unshift(
            `🧠 [Judy Álvarez] Descarta "${trashed.name}" del mazo al Trash (no es Programa).`
          );
          return { success: true, message: `"${trashed.name}" descartada al Trash (no era Programa).` };
        }
      }
    }
  ],

  // CP-059: Kerry Eurodyne // The Last Rockerboy (UNIT)
  'CP-059': [
    {
      id: 'CP-059-TAP',
      abilityIndex: 0,
      title: '↷ Solo de Guitarra (Robar 2 si Gig ≥ 8)',
      shortTitle: '↷ Robar 2',
      badgeText: '↷ ROBA 2',
      description: 'Gira a Kerry: Si controlas un Gig con valor ≥ 8, roba 2 cartas.',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (card.isSpent) return { can: false, reason: 'Kerry Eurodyne ya está girado este turno.' };
        if (card.isLagging) return { can: false, reason: 'Kerry Eurodyne tiene Lag este turno.' };
        const p = state[playerKey];
        const hasHighGig = (p.gigs || []).some((g) => g.value >= 8);
        if (!hasHighGig) return { can: false, reason: 'Necesitas controlar al menos un Gig con valor ≥ 8.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        card.isSpent = true;
        const drawn = [];
        for (let i = 0; i < 2 && p.deck && p.deck.length > 0; i++) {
          const d = p.deck.shift();
          d.isJustDrawn = true;
          p.hand.push(d);
          drawn.push(d.name);
        }
        state.actionLog.unshift(
          playerKey === 'bot' || state.isPvp
            ? `🎸 [Kerry Eurodyne] ${p.name} activa (↷): ¡Condición de Gig ≥ 8 cumplida! Roba ${drawn.length} carta(s).`
            : `🎸 [Kerry Eurodyne] Activa (↷): ¡Condición de Gig ≥ 8 cumplida! Roba ${drawn.length} carta(s): ${drawn.join(', ')}.`
        );
        return {
          success: true,
          message: playerKey === 'bot' ? `El rival robó ${drawn.length} carta(s).` : `Robadas ${drawn.length} cartas: ${drawn.join(', ')}.`
        };
      }
    }
  ],

  // CP-082: Muamar Reyes // El Capitán (LEGEND)
  'CP-082': [
    {
      id: 'CP-082-TAP',
      abilityIndex: 0,
      title: '↷ Ajustar Gig en ±1',
      shortTitle: '↷ Gig ±1',
      badgeText: '↷ GIG ±1',
      description: 'Gira a El Capitán: Ajusta el valor de un Gig (propio o rival) en +1 o -1.',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'El Capitán debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'El Capitán ya está girado este turno.' };
        const allGigs = [...(state.player?.gigs || []), ...(state.bot?.gigs || [])];
        if (allGigs.length === 0) return { can: false, reason: 'No hay Gigs en juego.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        card.isSpent = true;
        if (playerKey === 'player') {
          queueTargetSelection(state, {
            actionType: 'ADJUST_GIG',
            sourceCardId: 'CP-082',
            sourceCardName: 'Muamar Reyes // El Capitán',
            sourceCardImage: card.image,
            title: '🚗 MUAMAR REYES // ↷ AJUSTAR GIG EN ±1',
            prompt: 'Selecciona cualquier Gig en juego (tuyo o del rival) para ajustarlo en +1 o -1:',
            canIncrease: true,
            canDecrease: true,
            maxDelta: 1,
            allowZero: false
          });
          state.actionLog.unshift(
            `🚗 [Muamar Reyes] Gira a El Capitán (↷) para ajustar un Gig en +1 o -1.`
          );
          return { success: true, requiresModal: true, message: 'Selecciona el Gig a ajustar en +1 o -1.' };
        }
        // Bot AI v7.2: usa el evaluador unificado ±1 (par/impar para Bootleg, pares Hanako, romper pares BBG, 8+ Carnage)
        const res = executeSmartBotAdjustGigByOne(state, 'bot', 'Muamar Reyes Rival', {
          requireDistinctValues: 0,
          allowOpponent: true,
          icon: '🚗'
        });
        if (res.adjusted) {
          return { success: true, message: `Gig ajustado a ${res.newVal}.` };
        }
        return { success: false, reason: 'No se encontró un Gig válido para mejorar.' };
      }
    }
  ],

  // CP-089: Overwatch // Panam's Gift (GEAR)
  'CP-089': [
    {
      id: 'CP-089-TAP',
      abilityIndex: 0,
      isQuick: true,
      title: 'QUICK 1 €$, ↷ Overwatch (Girar portador + descartar 1)',
      shortTitle: '1 €$, ↷ Overwatch',
      badgeText: '1 €$, ↷ OVERWATCH',
      description: 'QUICK: Paga 1 €$, gira la Unidad/Leyenda equipada y descarta 1 carta de tu mano: Destruye una Unidad rival gastada con coste ≤ al de la carta descartada.',
      costEddie: 1,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        const { host, isLegend } = findEquippedGearHost(p, card.instanceId);
        if (host) {
          if (isLegend && !host.isFaceUp) {
            return { can: false, reason: 'La Leyenda equipada debe estar boca arriba.' };
          }
          if (host.isSpent) {
            return { can: false, reason: `"${host.name}" ya está girada (Spent) en este turno.` };
          }
          if (!isLegend && host.isLagging) {
            return { can: false, reason: `"${host.name}" tiene Lag este turno y no puede girarse para Overwatch.` };
          }
        } else if (card.isSpent) {
          return { can: false, reason: 'Overwatch ya está girado en este turno.' };
        }
        const excludeId = host ? host.instanceId : card.instanceId;
        if (getSpendableEddiesExcludingCard(p, excludeId) < 1) {
          return { can: false, reason: 'Necesitas al menos 1 €$ adicional para disparar Overwatch.' };
        }
        if ((p.hand || []).length === 0) return { can: false, reason: 'Necesitas al menos 1 carta en mano para descartar.' };
        const spentOppUnits = (opp.field || []).filter((u) => u.isSpent);
        if (spentOppUnits.length === 0) return { can: false, reason: 'El rival no tiene unidades gastadas (Spent) en el campo.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        const { host } = findEquippedGearHost(p, card.instanceId);
        const excludeId = host ? host.instanceId : card.instanceId;
        const paid = payOneEddieForActivatedAbility(state, playerKey, excludeId);
        if (!paid) {
          return {
            success: false,
            reason: 'Gira primero 1 Eddie o Leyenda para tener 1 €$ en reserva antes de disparar Overwatch.'
          };
        }
        // REGLA OFICIAL: La habilidad ↷ del Gear gira a la Unidad o Leyenda portadora
        if (host) {
          host.isSpent = true;
        }
        card.isSpent = true;

        if (playerKey === 'player') {
          queueCardChoice(state, {
            type: 'OVERWATCH_DISCARD_1',
            playerKey: 'player',
            sourceCardId: 'CP-089',
            sourceCardName: "Overwatch // Panam's Gift",
            sourceCardImage: card.image,
            hostUnitId: host?.instanceId || null,
            title: "🎯 OVERWATCH // DESCARTA 1 CARTA DE TU MANO",
            prompt:
              'Elige qué carta de tu mano descartar al Trash. Después harás objetivo sobre el tablero a una Unidad rival gastada (Spent) con coste igual o menor al de la carta descartada para destruirla:',
            filterDescription: 'Cualquier carta de tu mano (cuanto mayor sea su coste, mayor coste podrás destruir)',
            cards: [...(p.hand || [])],
            eligibleIds: (p.hand || []).map((c) => c.instanceId),
            maxChoices: 1,
            minChoices: 1,
            destination: 'TRASH',
            remainingDestination: 'HAND'
          });
          state.actionLog.unshift(
            `🎯 [Overwatch // Panam's Gift] Paga 1 €$ y gira a "${host?.name || 'la unidad equipada'}" (QUICK ↷): elige 1 carta de tu mano para descartar.`
          );
          return {
            success: true,
            requiresModal: true,
            message: 'Elige 1 carta de tu mano para descartar con Overwatch.'
          };
        }

        // Bot AI: elegir la carta óptima de la mano para destruir la unidad rival gastada más peligrosa (nunca malgastar si no hay objetivo alcanzable)
        const getNumCost = (c) =>
          typeof c.parsedCost === 'number'
            ? c.parsedCost
            : typeof c.costNum === 'number'
            ? c.costNum
            : parseInt(String(c.cost || '').replace(/\D/g, ''), 10) || 0;
        const spentTargets = (opp.field || [])
          .filter((u) => u.isSpent && !u.cannotBeDefeatedThisTurn)
          .sort((a, b) => getNumericUnitPower(b) + (b.gear?.length || 0) * 2 - (getNumericUnitPower(a) + (a.gear?.length || 0) * 2));
        let chosenHandIdx = -1;
        let chosenTarget = null;
        for (const t of spentTargets) {
          const tCost = getNumCost(t);
          const matchingHand = (p.hand || [])
            .map((c, idx) => ({ c, idx, cost: getNumCost(c) }))
            .filter((x) => x.cost >= tCost)
            .sort((a, b) => a.cost - b.cost);
          if (matchingHand.length > 0) {
            chosenHandIdx = matchingHand[0].idx;
            chosenTarget = t;
            break;
          }
        }
        if (chosenHandIdx === -1 || !chosenTarget) {
          return { success: false, reason: 'No hay carta en mano con coste suficiente para destruir una unidad rival gastada.' };
        }
        const [discarded] = p.hand.splice(chosenHandIdx, 1);
        if (!p.trash) p.trash = [];
        p.trash.push(discarded);
        const discCost = getNumCost(discarded);

        const tIdx = opp.field.indexOf(chosenTarget);
        const [dead] = opp.field.splice(tIdx, 1);
        sendDefeatedUnitToGraveyardOrExile(opp, dead, state);
        state.actionLog.unshift(
          `🎯 [Overwatch Rival] Paga 1 €$, gira a "${host?.name || 'el portador'}", descarta "${discarded.name}" (coste ${discCost}) y destruye a "${dead.name}".`
        );
        return { success: true, message: `"${dead.name}" destruida por disparo de Overwatch.` };
      }
    }
  ],

  // CP-091: Padre // Man of the Cross (LEGEND)
  'CP-091': [
    {
      id: 'CP-091-TAP',
      abilityIndex: 0,
      title: '↷ Replicar Valor de Gig',
      shortTitle: '↷ Replicar Gig',
      badgeText: '↷ COPIA GIG',
      description: 'Gira a Padre: Establece el valor de un Gig en juego igual al valor de otro Gig en juego.',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Padre debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Padre ya está girado este turno.' };
        const pGigs = state.player?.gigs || [];
        const bGigs = state.bot?.gigs || [];
        if (pGigs.length === 0 || bGigs.length === 0) {
          return { can: false, reason: 'Ambos jugadores deben controlar al menos 1 Gig para igualar un Gig al del otro jugador.' };
        }
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const oppKey = playerKey === 'player' ? 'bot' : 'player';
        const opp = state[oppKey];
        card.isSpent = true;

        if (playerKey === 'player') {
          queueTargetSelection(state, {
            actionType: 'PEACE_OFFERING',
            sourceCardId: 'CP-091',
            sourceCardName: 'Padre // Man of the Cross',
            sourceCardImage: card.image,
            title: '✝️ PADRE // ↷ IGUALAR GIG AL DE OTRO JUGADOR',
            prompt: 'PASO 1 DE 2: Haz clic en el Gig (tuyo o del rival) cuyo valor deseas MODIFICAR (luego elegirás un Gig del OTRO jugador para copiar su valor):',
            step: 1,
            targetScope: 'ALL_GIGS',
            requireOtherPlayerSource: true,
            noDrawBonus: true,
            selectedTargetGig: null
          });
          state.actionLog.unshift(
            `✝️ [Padre] Gira a Padre (↷) para igualar el valor de un Gig al de un Gig del otro jugador.`
          );
          return { success: true, requiresModal: true, message: 'Selecciona el Gig a modificar y luego el Gig del otro jugador.' };
        }

        // Bot AI: evalúa tanto subir un Gig propio (respetando maxFace) como hundir un Gig rival enorme
        let bestPadreMove = null;
        for (const ownG of p.gigs || []) {
          const maxF = getGigMaxFace(ownG);
          for (const oppG of opp.gigs || []) {
            // Opción 1: copiar valor rival al Gig propio
            const newOwnVal = Math.max(1, Math.min(maxF, oppG.value || 1));
            const ownGain = newOwnVal - (ownG.value || 1);
            if (ownGain > 0 && (!bestPadreMove || ownGain > bestPadreMove.swing)) {
              bestPadreMove = { target: ownG, source: oppG, isTargetOwn: true, newVal: newOwnVal, swing: ownGain };
            }
            // Opción 2: copiar valor bajo propio al Gig alto del rival
            const oppMaxF = getGigMaxFace(oppG);
            const newOppVal = Math.max(1, Math.min(oppMaxF, ownG.value || 1));
            const oppDrop = (oppG.value || 1) - newOppVal;
            if (oppDrop > 0 && (!bestPadreMove || oppDrop > bestPadreMove.swing)) {
              bestPadreMove = { target: oppG, source: ownG, isTargetOwn: false, newVal: newOppVal, swing: oppDrop };
            }
          }
        }
        if (bestPadreMove) {
          const oldVal = bestPadreMove.target.value;
          bestPadreMove.target.value = bestPadreMove.newVal;
          const tLabel = String(bestPadreMove.target.die || bestPadreMove.target.dieType || 'GIG').toUpperCase();
          const sLabel = String(bestPadreMove.source.die || bestPadreMove.source.dieType || 'GIG').toUpperCase();
          state.actionLog.unshift(
            bestPadreMove.isTargetOwn
              ? `✝️ [Padre Rival] Activa (↷): Establece su Gig ${tLabel} de ${oldVal} a ${bestPadreMove.newVal} (igualando a tu Gig ${sLabel}).`
              : `✝️ [Padre Rival] Activa (↷): Reduce tu Gig ${tLabel} de ${oldVal} a ${bestPadreMove.newVal} (igualando a su Gig ${sLabel}).`
          );
          if (!bestPadreMove.isTargetOwn) triggerMeredithStoutOnRivalGigModify(state, oppKey);
          return { success: true, message: `Gig ${tLabel} igualado a ${bestPadreMove.newVal}.` };
        }
        return { success: false, reason: 'No se encontraron Gigs válidos con ganancia real.' };
      }
    }
  ],

  // CP-092: Panam Palmer // Nomad Cavalry (LEGEND)
  'CP-092': [
    {
      id: 'CP-092-TAP',
      abilityIndex: 0,
      title: '2 €$, ↷ Reasignar Gear y Enderezar Unidad',
      shortTitle: '2 €$, ↷ Mover Gear',
      badgeText: '2 €$, ↷ GEAR',
      description: 'Paga 2 €$ y gira a Panam: Mueve un Gear de esta Leyenda a una Unidad aliada no equipada y endereza esa Unidad.',
      costEddie: 2,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Panam Palmer debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Panam ya está girada en este turno.' };
        const p = state[playerKey];
        if (getTotalAvailableEddies(p) < 2) return { can: false, reason: 'Necesitas 2 €$ para activar a Panam.' };
        if (!card.gear || card.gear.length === 0) return { can: false, reason: 'Panam no tiene ningún Gear equipado para transferir.' };
        const unequippedUnits = (p.field || []).filter((u) => !u.gear || u.gear.length === 0);
        if (unequippedUnits.length === 0) return { can: false, reason: 'No tienes unidades no equipadas en el campo.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        spendEddies(p, 2);
        card.isSpent = true;

        const panamGears = Array.isArray(card.gear) ? card.gear : [];
        if (panamGears.length === 0) {
          return { success: false, reason: 'Panam no tiene ningún Gear equipado para transferir.' };
        }

        if (playerKey === 'player') {
          if (panamGears.length > 1) {
            queueCardChoice(state, {
              type: 'PANAM_CHOOSE_GEAR_TO_MOVE',
              playerKey,
              sourceCardId: 'CP-092',
              sourceCardName: 'Panam Palmer // Nomad Cavalry',
              sourceCardImage: card.image,
              sourceUnitId: card.instanceId,
              panamLegendInstanceId: card.instanceId,
              title: '🌵 PANAM PALMER // ELEGIR GEAR A TRANSFERIR',
              prompt:
                'Panam Palmer tiene varios Gears equipados. Elige cuál deseas mover a una Unidad aliada sin Gear (luego elegirás la Unidad y se enderezará):',
              cards: [...panamGears],
              eligibleIds: panamGears.map((g) => g.instanceId),
              maxChoices: 1,
              minChoices: 1,
              selectedIds: [],
              filterDescription: 'Elige 1 Gear equipado en Panam Palmer'
            });
            state.actionLog.unshift(
              `🌵 [Panam Palmer] Paga 2 €$ y gira a Panam — elige qué Gear transferir y a qué Unidad aliada no equipada.`
            );
            return { success: true, requiresModal: true, message: 'Elige el Gear de Panam que deseas transferir.' };
          }

          const singleGear = panamGears[0];
          queueTargetSelection(state, {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-092',
            sourceCardName: 'Panam Palmer // Nomad Cavalry',
            sourceCardImage: card.image,
            sourceUnitId: card.instanceId,
            panamLegendInstanceId: card.instanceId,
            gearInstanceId: singleGear.instanceId,
            gearToEquip: singleGear,
            effectType: 'PANAM_MOVE_GEAR',
            targetScope: 'FRIENDLY_UNITS',
            onlyUnequipped: true,
            title: '🌵 PANAM PALMER // ELEGIR UNIDAD OBJETIVO',
            prompt: `Selecciona la Unidad aliada SIN Gear a la que quieres transferir "${singleGear.name}" (se enderezará):`
          });
          state.actionLog.unshift(
            `🌵 [Panam Palmer] Paga 2 €$ y gira a Panam — elige la Unidad aliada sin Gear para transferir "${singleGear.name}".`
          );
          return { success: true, requiresModal: true, message: 'Elige la Unidad aliada sin Gear.' };
        }

        // Bot AI: disparar triggers al girar (ej. NetWatch Netdriver) ANTES de retirar el Gear de Panam
        executeCardSpentTriggers(state, playerKey, card);

        // Bot AI: transfiere su Gear de mayor fuerza a la Unidad no equipada más fuerte (priorizando giradas)
        const getGearPow = (g) =>
          typeof g?.powerBonus === 'number'
            ? g.powerBonus
            : typeof g?.parsedPower === 'number'
            ? g.parsedPower
            : parseCardPower(g?.powerVal || g?.power) || 0;
        const bestGear = [...panamGears].sort((a, b) => getGearPow(b) - getGearPow(a))[0];
        const gIdx = card.gear.findIndex((g) => g.instanceId === bestGear.instanceId);
        const [transferredGear] = card.gear.splice(gIdx !== -1 ? gIdx : 0, 1);

        const unequippedUnits = (p.field || []).filter((u) => !u.gear || u.gear.length === 0);
        const targetUnit = [...unequippedUnits].sort(
          (a, b) => (b.isSpent ? 100 : 0) + (b.currentPower || 0) - ((a.isSpent ? 100 : 0) + (a.currentPower || 0))
        )[0];
        if (!targetUnit) {
          card.gear.push(transferredGear);
          return { success: false, reason: 'No hay unidades aliadas sin Gear.', spentTriggersHandled: true };
        }

        if (!targetUnit.gear) targetUnit.gear = [];
        targetUnit.gear.push(transferredGear);
        const gearBonus = getGearPow(transferredGear);
        if (gearBonus !== 0) {
          targetUnit.currentPower = Math.max(0, (targetUnit.currentPower || 0) + gearBonus);
        }
        syncRoyceTurnPassiveBonus(targetUnit, state.activePlayer === playerKey);

        const readyBlocked =
          typeof targetUnit.cannotReadyUntilTurn === 'number'
            ? state.turnNumber < targetUnit.cannotReadyUntilTurn
            : Boolean(targetUnit.cannotReadyUntilNextTurn);
        if (!readyBlocked) {
          targetUnit.isSpent = false; // Endereza la unidad
        }

        state.actionLog.unshift(
          readyBlocked
            ? `🌵 [Panam Palmer Rival] Transfiere el Gear "${transferredGear.name}"${gearBonus ? ` (+${gearBonus} Fuerza)` : ''} a "${targetUnit.name}", pero no puede enderezarse (bloqueada).`
            : `🌵 [Panam Palmer Rival] Paga 2 €$, gira a Panam, transfiere el Gear "${transferredGear.name}"${gearBonus ? ` (+${gearBonus} Fuerza)` : ''} a "${targetUnit.name}" y la endereza.`
        );
        return { success: true, message: `Gear transferido a "${targetUnit.name}" y unidad enderezada.`, spentTriggersHandled: true };
      }
    }
  ],

  // CP-104: River Ward // Detective on the Hunt (LEGEND)
  'CP-104': [
    {
      id: 'CP-104-TAP',
      abilityIndex: 0,
      isQuick: true,
      title: 'QUICK ↷ Equipar Gear Gratis (Coste ≤ 2 €$)',
      shortTitle: '↷ Equipar Gear',
      badgeText: '↷ GEAR GRATIS',
      description: 'Gira a River Ward: Juega gratis desde tu mano un Gear con coste ≤ 2 €$ equipándolo a una Unidad o Leyenda.',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'River Ward debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'River Ward ya está girado en este turno.' };
        const p = state[playerKey];
        const eligibleGears = (p.hand || []).filter(
          (c) => (c.officialType === 'GEAR' || (c.type || '').toUpperCase().includes('GEAR')) && (c.costNum || c.parsedCost || 0) <= 2
        );
        if (eligibleGears.length === 0) return { can: false, reason: 'No tienes Gears de coste ≤ 2 €$ en tu mano.' };
        const hasUnits = (p.field || []).length > 0;
        const hasFaceUpLegends = (p.legends || []).some((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame);
        if (!hasUnits && !hasFaceUpLegends) {
          return { can: false, reason: 'No tienes ninguna Unidad en el campo ni Leyenda boca arriba para equipar el Gear.' };
        }
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const eligibleGears = (p.hand || []).filter(
          (c) => (c.officialType === 'GEAR' || (c.type || '').toUpperCase().includes('GEAR')) && (c.costNum || c.parsedCost || 0) <= 2
        );
        if (playerKey === 'player') {
          return { success: true, type: 'RIVER_WARD_EQUIP', eligibleGears };
        }

        // Si hay un objetivo explícito en combate (passed via state._botRiverPreferredTargetId), leerlo antes de elegir Gear
        const preferredId = state._botRiverPreferredTargetId || null;
        delete state._botRiverPreferredTargetId;
        const preferredHost = preferredId
          ? (p.field || []).find((u) => u.instanceId === preferredId) || null
          : null;

        // Bot AI: equipa GRATIS el mejor Gear de coste <= 2 al objetivo óptimo (unidad en combate o mejor atacante)
        const hasNonBlockerUnit = (p.field || []).some((u) => !hasKeyword(u, 'Blocker'));
        const botEligibleGears = eligibleGears.filter((g) => {
          const gid = String(g.id || '').toUpperCase();
          // NUNCA equipar Mandibular Upgrade (CP-068, +0 poder, solo Blocker) si no hay unidades SIN Blocker
          // ni cuando estamos bombeando en combate a un objetivo que ya es Blocker!
          if (gid === 'CP-068' && (!hasNonBlockerUnit || (preferredHost && hasKeyword(preferredHost, 'Blocker')))) {
            return false;
          }
          return true;
        });
        if (botEligibleGears.length === 0) {
          return { success: false, reason: 'Sin Gears útiles de coste ≤ 2 para los objetivos en campo.' };
        }
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        const rivalAheadBy2Gigs = (opp?.gigs?.length || 0) >= (p.gigs?.length || 0) + 2;
        const gearPriority = (g) => {
          const gid = String(g.id || '').toUpperCase();
          const pBonus = parseCardPower(g.powerBonus ?? g.parsedPower ?? g.powerVal ?? g.power) || 0;
          let sc = pBonus * 10;
          if (gid === 'CP-116') sc += 32; // Satori
          if (gid === 'CP-151') sc += 28; // Zetatech Faceplate
          if (gid === 'CP-069') sc += 22; // Mantis Blades
          if (gid === 'CP-004') sc += rivalAheadBy2Gigs ? 38 : 20; // Adrenaline Converter
          if (gid === 'CP-102' || gid === 'CP-068') sc += 22; // Riot Shield / Mandibular Upgrade (Blocker!)
          if (gid === 'CP-039') sc += 20; // Gorilla Arms
          return sc;
        };
        const chosenGear = [...botEligibleGears].sort((a, b) => gearPriority(b) - gearPriority(a))[0];
        const chosenGid = String(chosenGear.id || '').toUpperCase();
        const pBonus = parseCardPower(chosenGear.powerBonus ?? chosenGear.parsedPower ?? chosenGear.powerVal ?? chosenGear.power) || 0;

        let targetHost = preferredHost;
        if (chosenGid === 'CP-068' && targetHost && hasKeyword(targetHost, 'Blocker')) {
          targetHost = null;
        }

        // Zetatech Faceplate (CP-151): si Adam Smasher está boca arriba en Zona de Leyendas y no hay unidad lista cruzando 10, blindarlo en Smasher!
        const faceUpLegends = (p.legends || []).filter((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame);
        if (!targetHost && chosenGid === 'CP-151' && faceUpLegends.length > 0) {
          const hasReadyCross10 = (p.field || []).some(
            (u) => !u.isSpent && !u.isLagging && Number(u.currentPower || 0) >= 8 && Number(u.currentPower || 0) < 10
          );
          const smasherLeg = faceUpLegends.find((l) => String(l.id || '').toUpperCase() === 'CP-002');
          if (!hasReadyCross10 && (smasherLeg || (p.field || []).length === 0)) {
            targetHost = smasherLeg || faceUpLegends[0];
          }
        }

        if (!targetHost && (p.field || []).length > 0) {
          const validUnits = chosenGid === 'CP-068'
            ? (p.field || []).filter((u) => !hasKeyword(u, 'Blocker'))
            : p.field || [];
          targetHost = [...validUnits].sort((a, b) => {
            const scoreU = (u) => {
              const cur = Number(u.currentPower || 0);
              const uid = String(u.id || '').toUpperCase();
              let sc = cur * 3 + (!u.isSpent && !u.isLagging ? 18 : 0);
              if (cur < 10 && cur + pBonus >= 10) sc += 35; // Umbral 2 Gigs!
              if (chosenGid === 'CP-004' && u.isLagging && rivalAheadBy2Gigs) sc += 45; // Adrenaline Converter quita Lag con 2+ Gigs abajo!
              if ((chosenGid === 'CP-102' || chosenGid === 'CP-068') && !hasKeyword(u, 'Blocker') && !u.isSpent) {
                sc += uid === 'CP-054' ? 45 : 25; // Mandibular sobre Johnny Silverhand!
              }
              if ((chosenGid === 'CP-102' || chosenGid === 'CP-068') && hasKeyword(u, 'Blocker')) sc -= 40;
              return sc;
            };
            return scoreU(b) - scoreU(a);
          })[0] || null;
        }
        if (!targetHost && chosenGid !== 'CP-068') {
          targetHost = faceUpLegends[0] || null;
        }
        if (!targetHost) {
          return { success: false, reason: 'Sin objetivo válido para River Ward.' };
        }

        const hIdx = (p.hand || []).findIndex((c) => c.instanceId === chosenGear.instanceId);
        if (hIdx === -1) return { success: false, reason: 'Gear no encontrado en mano.' };
        const [gearCard] = p.hand.splice(hIdx, 1);
        card.isSpent = true;

        if (!targetHost.gear) targetHost.gear = [];
        targetHost.gear.push({ ...gearCard, powerBonus: pBonus, isSpent: false });
        if (typeof targetHost.currentPower === 'number' || targetHost.officialType === 'UNIT' || targetHost.isOnField) {
          targetHost.currentPower = Math.max(0, (Number(targetHost.currentPower) || 0) + pBonus);
          if (chosenGid === 'CP-004' && targetHost.isLagging && rivalAheadBy2Gigs) {
            targetHost.isLagging = false;
            targetHost.hasAdrenaline = true;
          }
          if (hasKeyword(gearCard, 'Blocker')) {
            const kw = Array.isArray(targetHost.keywords)
              ? [...targetHost.keywords]
              : String(targetHost.keywords || '').split(',').map((s) => s.trim()).filter(Boolean);
            if (!kw.some((k) => k.toLowerCase() === 'blocker')) kw.push('Blocker');
            targetHost.keywords = kw;
          }
          syncRoyceTurnPassiveBonus(targetHost, state.activePlayer === playerKey);
        }

        state.actionLog.unshift(
          `🔍 [River Ward Rival] ¡QUICK ↷! Gira a River Ward y equipa GRATIS "${gearCard.name}"${pBonus ? ` (+${pBonus} Fuerza)` : ''} a "${targetHost.name}".`
        );
        return { success: true, message: `Equipado gratis "${gearCard.name}" a "${targetHost.name}".`, equippedGear: gearCard, targetHost };
      }
    }
  ],

  // CP-107: Rogue Amendiares // Queen of the Afterlife (UNIT)
  'CP-107': [
    {
      id: 'CP-107-TAP',
      abilityIndex: 0,
      isQuick: true,
      title: 'QUICK 2 €$, ↷ Debuff de Fuerza Rival',
      shortTitle: '2 €$, ↷ Debuff',
      badgeText: '2 €$, ↷ DEBUFF',
      description: 'Paga 2 €$ y gira a Rogue: Una Unidad rival pierde Fuerza igual a la Fuerza actual de Rogue este turno.',
      costEddie: 2,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (card.isSpent) return { can: false, reason: 'Rogue Amendiares ya está girada este turno.' };
        if (card.isLagging) return { can: false, reason: 'Rogue Amendiares tiene Lag este turno.' };
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        if (getTotalAvailableEddies(p) < 2) return { can: false, reason: 'Necesitas 2 €$ para activar a Rogue.' };
        if ((opp.field || []).length === 0) return { can: false, reason: 'El rival no tiene unidades en el campo.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const opp = state[playerKey === 'player' ? 'bot' : 'player'];
        spendEddies(p, 2);
        card.isSpent = true;

        const debuffAmount = getNumericUnitPower(card);
        const target = [...opp.field].sort((a, b) => getNumericUnitPower(b) - getNumericUnitPower(a))[0];
        target.currentPower = Math.max(0, getNumericUnitPower(target) - debuffAmount);

        state.actionLog.unshift(
          `🍸 [Rogue Amendiares] Paga 2 €$ y gira a Rogue: Reduce la Fuerza de "${target.name}" en -${debuffAmount} (Fuerza actual: ${target.currentPower}).`
        );
        return { success: true, message: `"${target.name}" reducida en -${debuffAmount} de Fuerza.` };
      }
    }
  ],

  // CP-143: Wakako Okada // Peace and Harmony (LEGEND)
  'CP-143': [
    {
      id: 'CP-143-TAP',
      abilityIndex: 0,
      title: '↷ Reducir Gig hasta -2',
      shortTitle: '↷ Gig -2',
      badgeText: '↷ GIG -2',
      description: 'Gira a Wakako: Reduce el valor de un Gig (propio o rival) en hasta 2 (mínimo 1).',
      costEddie: 0,
      requiresTap: true,
      canActivate: (state, playerKey, card) => {
        if (!card.isFaceUp) return { can: false, reason: 'Wakako Okada debe estar boca arriba.' };
        if (card.isSpent) return { can: false, reason: 'Wakako ya está girada este turno.' };
        const allGigs = [...(state.player?.gigs || []), ...(state.bot?.gigs || [])];
        if (allGigs.length === 0) return { can: false, reason: 'No hay Gigs en juego para reducir.' };
        return { can: true };
      },
      execute: (state, playerKey, card) => {
        const p = state[playerKey];
        const oppKey = playerKey === 'player' ? 'bot' : 'player';
        const opp = state[oppKey];
        card.isSpent = true;

        if (playerKey === 'player') {
          queueTargetSelection(state, {
            actionType: 'ADJUST_GIG',
            sourceCardId: 'CP-143',
            sourceCardName: 'Wakako Okada // Peace and Harmony',
            sourceCardImage: card.image,
            title: '🌸 WAKAKO OKADA // ↷ REDUCIR GIG (-HASTA 2)',
            prompt: 'Selecciona cualquier Gig en juego (tuyo o del rival) para reducir su valor en -1, -2 o dejarlo igual:',
            canIncrease: false,
            canDecrease: true,
            maxDelta: 2,
            allowZero: true
          });
          state.actionLog.unshift(
            `🌸 [Wakako Okada] Gira a Wakako (↷) para reducir un Gig en hasta -2.`
          );
          return { success: true, requiresModal: true, message: 'Selecciona el Gig a reducir (-1 o -2).' };
        }

        // Bot AI: reduce el Gig rival de mayor valor (> 1), priorizando romper parejas o bajar de 8+
        const oppCounts = new Map();
        (opp.gigs || []).forEach((g) => oppCounts.set(g.value, (oppCounts.get(g.value) || 0) + 1));
        const targetGig = [...(opp.gigs || [])]
          .filter((g) => (g.value || 1) > 1)
          .sort((a, b) => {
            const scoreOpp = (g) => {
              const drop = Math.min(2, (g.value || 1) - 1);
              const newV = (g.value || 1) - drop;
              let s = drop * 10 + (g.value || 1);
              if ((oppCounts.get(g.value) || 0) >= 2 && (oppCounts.get(newV) || 0) === 0) s += 20;
              if ((g.value || 1) >= 8 && newV < 8) s += 16;
              return s;
            };
            return scoreOpp(b) - scoreOpp(a);
          })[0];
        if (targetGig) {
          const dieLabel = String(targetGig.die || targetGig.dieType || 'GIG').toUpperCase();
          const oldVal = targetGig.value;
          targetGig.value = Math.max(1, (targetGig.value || 1) - 2);
          state.actionLog.unshift(
            `🌸 [Wakako Okada Rival] Activa (↷): Redujo tu Gig ${dieLabel} de ${oldVal} a ${targetGig.value}.`
          );
          triggerMeredithStoutOnRivalGigModify(state, oppKey);
          return { success: true, message: `Gig ${dieLabel} reducido a ${targetGig.value}.` };
        }
        return { success: false, reason: 'No se encontró un Gig rival válido para reducir.' };
      }
    }
  ]
};

/**
 * Obtiene la lista de habilidades activadas disponibles para una carta concreta.
 */
export function getCardActivatedAbilities(card, playerKey = 'player', state = null) {
  if (!card) return [];
  const cardId = String(card.id || '').toUpperCase();
  const abilities = ACTIVATED_ABILITIES_CONFIG[cardId] || [];

  if (!state) return abilities;

  return abilities.map((ab) => {
    if (state.activePlayer !== playerKey && !ab.isQuick) {
      return {
        ...ab,
        canActivateNow: false,
        disabledReason: 'Solo se pueden activar habilidades Quick durante la Fase de Reacción del rival.'
      };
    }
    const check = ab.canActivate(state, playerKey, card);
    return {
      ...ab,
      canActivateNow: check.can,
      disabledReason: check.reason || null
    };
  });
}

/**
 * Ejecuta una habilidad activada específica de una carta.
 */
export function executeCardActivatedAbility(state, playerKey, cardInstanceId, abilityId = null) {
  if (!state) return { success: false, reason: 'Estado no válido' };
  const p = state[playerKey];

  // Buscar la carta en leyendas, campo o gears (tanto en unidades como en leyendas)
  let card = (p.legends || []).find((l) => l.instanceId === cardInstanceId);
  let gearHost = null;
  if (!card) card = (p.field || []).find((u) => u.instanceId === cardInstanceId);
  if (!card) {
    for (const u of p.field || []) {
      const g = (u.gear || []).find((gear) => gear.instanceId === cardInstanceId);
      if (g) {
        card = g;
        gearHost = u;
        break;
      }
    }
  }
  if (!card) {
    for (const l of p.legends || []) {
      const g = (l.gear || []).find((gear) => gear.instanceId === cardInstanceId);
      if (g) {
        card = g;
        gearHost = l;
        break;
      }
    }
  }

  if (!card) return { success: false, reason: 'Carta no encontrada.' };

  const abilities = getCardActivatedAbilities(card, playerKey, state);
  if (abilities.length === 0) {
    return { success: false, reason: 'Esta carta no tiene habilidades activadas (↷).' };
  }

  const chosenAbility = abilityId
    ? abilities.find((ab) => ab.id === abilityId)
    : abilities[0];

  if (!chosenAbility) {
    return { success: false, reason: 'Habilidad no encontrada.' };
  }

  if (state.activePlayer !== playerKey && !chosenAbility.isQuick) {
    return { success: false, reason: 'Solo se pueden activar habilidades Quick durante la Fase de Reacción del rival.' };
  }

  const check = chosenAbility.canActivate(state, playerKey, card);
  if (!check.can) {
    return { success: false, reason: check.reason };
  }

  const wasSpentBefore = Boolean(card.isSpent);
  const wasHostSpentBefore = Boolean(gearHost?.isSpent);
  const prevTargetSel = state.pendingTargetSelection;
  const prevTargetQueueLen = Array.isArray(state.pendingTargetSelectionQueue)
    ? state.pendingTargetSelectionQueue.length
    : 0;
  const prevCardChoice = state.pendingCardChoice;
  const prevCardChoiceQueueLen = Array.isArray(state.pendingCardChoiceQueue)
    ? state.pendingCardChoiceQueue.length
    : 0;
  const prevModalChoice = state.pendingModalChoice;

  const res = chosenAbility.execute(state, playerKey, card);
  if (res && res.success) {
    if (!res.spentTriggersHandled) {
      if (gearHost && !wasHostSpentBefore && gearHost.isSpent) {
        executeCardSpentTriggers(state, playerKey, gearHost);
      } else if (!gearHost && !wasSpentBefore && card.isSpent) {
        executeCardSpentTriggers(state, playerKey, card);
      }
    }

    // Estampar siempre el instanceId exacto de la carta (o su portador si es Gear) para que las flechas
    // partan únicamente desde la copia concreta que activó la habilidad.
    const exactSourceId = gearHost?.instanceId || card.instanceId || null;
    if (exactSourceId) {
      if (state.pendingTargetSelection && state.pendingTargetSelection !== prevTargetSel && !state.pendingTargetSelection.sourceUnitId) {
        state.pendingTargetSelection.sourceUnitId = exactSourceId;
      }
      if (Array.isArray(state.pendingTargetSelectionQueue) && state.pendingTargetSelectionQueue.length > prevTargetQueueLen) {
        for (let i = prevTargetQueueLen; i < state.pendingTargetSelectionQueue.length; i++) {
          const item = state.pendingTargetSelectionQueue[i];
          if (item && !item.sourceUnitId) item.sourceUnitId = exactSourceId;
        }
      }
      if (state.pendingCardChoice && state.pendingCardChoice !== prevCardChoice && !state.pendingCardChoice.sourceUnitId) {
        state.pendingCardChoice.sourceUnitId = state.pendingCardChoice.hostUnitId || exactSourceId;
      }
      if (Array.isArray(state.pendingCardChoiceQueue) && state.pendingCardChoiceQueue.length > prevCardChoiceQueueLen) {
        for (let i = prevCardChoiceQueueLen; i < state.pendingCardChoiceQueue.length; i++) {
          const item = state.pendingCardChoiceQueue[i];
          if (item && !item.sourceUnitId) item.sourceUnitId = item.hostUnitId || exactSourceId;
        }
      }
      if (state.pendingModalChoice && state.pendingModalChoice !== prevModalChoice && !state.pendingModalChoice.sourceUnitId) {
        state.pendingModalChoice.sourceUnitId = exactSourceId;
      }
    }

    if (state.pendingTargetSelection || state.pendingCardChoice) {
      res.requiresModal = true;
    }
  }
  return res;
}
