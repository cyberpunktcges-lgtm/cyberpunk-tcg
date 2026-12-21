/**
 * pvpService.js
 * Capa Firebase Firestore para el Multijugador Online PvP de Cyberpunk TCG:
 * - Lobby de salas en vivo (públicas o con contraseña SHA-256)
 * - Presencia de Netrunners online y retos directos
 * - Modo Espectador (solo lectura con subcolección ligera de espectadores)
 * - Chat en tiempo real (pvp_rooms/{roomCode}/messages)
 * - Sincronización transaccional con versión optimista y turnAuthority
 */

import {
  collection,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  addDoc,
  onSnapshot,
  runTransaction,
  query,
  orderBy,
  limit,
  serverTimestamp
} from 'firebase/firestore';
import { reportTournamentMatchResult } from './tournamentService.js';
import { db } from './firebase.js';
import { rollSecureD20 } from './cyberpunkEngine.js';
import {
  otherSeat,
  unprojectStateFromSeat,
  computeTurnAuthority,
  createCanonicalPvpInitialState,
  applyPvpMulliganToCanonical,
  finalizePvpMulliganAndStartTurn1,
  stripUndefinedDeep
} from './pvpSync.js';
import { trackSimulatorEvent } from './siteMetrics.js';

export const ROOMS_COL = 'pvp_rooms';
export const PRESENCE_COL = 'pvp_presence';
export const PVP_INACTIVITY_TIMEOUT_MS = 120_000;
export const PVP_TIMEOUT_WARNING_SEC = 15;
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
}

export function generateRoomCode(length = 6) {
  let out = '';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < length; i++) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
  }
  return out;
}

export async function hashRoomPassword(password) {
  const clean = String(password || '').trim();
  if (!clean) return '';
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(`cptcg_pvp_v1:${clean}`);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Respaldo determinista si subtle no está disponible
  }
  let h = 2166136261;
  const s = `cptcg_pvp_v1:${clean}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

/**
 * Compacta un mazo para guardarlo ligero dentro de la sala Firestore (manteniendo id, name, qty, officialType).
 */
export function buildCompactDeckSnapshot(deckObj) {
  if (!deckObj) return { legends: [], cards: [], sideboard: [] };
  const rawList = deckObj.deckList || deckObj.cards || [];
  const rawSideboard = Array.isArray(deckObj.sideboard) ? deckObj.sideboard : [];
  const isLeg = (c) =>
    String(c?.officialType || '').toUpperCase() === 'LEGEND' ||
    String(c?.cardType || c?.type || '').toUpperCase().includes('LEGEND');

  const rawLegends =
    Array.isArray(deckObj.legends) && deckObj.legends.length > 0
      ? deckObj.legends
      : rawList.filter(isLeg);
  const rawMain =
    Array.isArray(deckObj.legends) && deckObj.legends.length > 0
      ? rawList.filter((c) => !isLeg(c))
      : rawList.filter((c) => !isLeg(c));

  const slimCard = (c) =>
    stripUndefinedDeep({
      id: c.id || '',
      slug: c.slug || '',
      name: c.name || 'Carta',
      qty: Number(c.qty || 1),
      officialType: c.officialType || '',
      image: c.image || ''
    });

  return {
    legends: rawLegends.slice(0, 3).map(slimCard),
    cards: rawMain.map(slimCard),
    sideboard: rawSideboard.filter((c) => !isLeg(c)).map(slimCard)
  };
}

function buildInitialSeriesState(matchFormat = 'bo3') {
  const format = matchFormat === 'bo1' ? 'bo1' : 'bo3';
  return {
    format,
    targetWins: format === 'bo3' ? 2 : 1,
    currentGame: 1,
    scores: { p1: 0, p2: 0 },
    lastGameWinner: null,
    lastLoser: null,
    starterChooser: null,
    nextStarter: null,
    winner: null
  };
}

// =========================================================================
// 1. CREAR, UNIRSE Y LISTAR SALAS PVP
// =========================================================================

export async function createPvpRoom({
  user,
  roomName = '',
  password = '',
  matchFormat = 'bo3',
  allowSpectators = true,
  allowSpectatorChat = true,
  deckName = 'Mazo Personalizado',
  deckSnapshot = null,
  avatarId = 'v-chico',
  avatarImage = '',
  forcedRoomCode = '',
  tournamentMeta = null
}) {
  if (!user?.uid) throw new Error('Debes iniciar sesión para crear una sala online.');

  let roomCode = forcedRoomCode ? normalizeRoomCode(forcedRoomCode) : generateRoomCode(6);
  if (!forcedRoomCode) {
    for (let tries = 0; tries < 5; tries++) {
      const existing = await getDoc(doc(db, ROOMS_COL, roomCode));
      if (!existing.exists()) break;
      roomCode = generateRoomCode(6);
    }
  }

  const passwordHash = await hashRoomPassword(password);
  const now = Date.now();
  const displayName = user.displayName || user.email?.split('@')[0] || 'Netrunner 1';
  const cleanRoomName = String(roomName || '').trim() || `Sala de ${displayName}`;
  const compactDeck = buildCompactDeckSnapshot(deckSnapshot);
  const series = buildInitialSeriesState(matchFormat);

  const roomData = stripUndefinedDeep({
    roomCode,
    roomName: cleanRoomName.slice(0, 42),
    matchFormat: series.format,
    series,
    tournamentMeta: tournamentMeta || null,
    status: 'LOBBY',
    hasPassword: Boolean(passwordHash),
    passwordHash,
    allowSpectators: Boolean(allowSpectators),
    allowSpectatorChat: Boolean(allowSpectatorChat),
    version: 1,
    turnAuthority: 'p1',
    createdAtMs: now,
    updatedAtMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    players: {
      p1: {
        uid: user.uid,
        name: displayName,
        avatarId: avatarId || 'v-chico',
        avatarImage: avatarImage || '',
        deckName: deckName || 'Mazo',
        deckSnapshot: compactDeck,
        initialDeckSnapshot: compactDeck,
        ready: false,
        sideboardReady: false,
        mulliganChoice: 'PENDING',
        lastSeenAt: now
      },
      p2: null
    },
    d20: null,
    rematchVotes: { p1: false, p2: false },
    rematchRequestedBy: null,
    rematchDeclinedBy: null,
    canonicalState: null,
    lastAction: {
      seq: 1,
      bySeat: 'p1',
      type: 'ROOM_CREATED',
      summary: `${displayName} creó la sala (${series.format.toUpperCase()}).`,
      timestamp: now
    }
  });

  await setDoc(doc(db, ROOMS_COL, roomCode), roomData);
  trackSimulatorEvent('pvp_room_create', { mode: 'pvp' });
  return { roomCode, seat: 'p1', room: roomData };
}

/**
 * Crea (si es el primer jugador en entrar) o se une (si ya existe) a la sala PvP BO3
 * vinculada a una mesa de torneo comunitario.
 */
export async function enterOrCreateTournamentRoom({
  roomCode,
  roomName,
  tournamentMeta,
  user,
  deckName = 'Mazo Torneo',
  deckSnapshot = null,
  avatarId = 'v-chico',
  avatarImage = ''
}) {
  if (!user?.uid) throw new Error('Debes iniciar sesión para entrar a tu mesa de torneo.');
  const code = normalizeRoomCode(roomCode);
  if (!code) throw new Error('Código de sala de torneo no válido.');

  const ref = doc(db, ROOMS_COL, code);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    return createPvpRoom({
      user,
      roomName: roomName || `🏆 Torneo · Mesa ${code}`,
      matchFormat: 'bo3',
      allowSpectators: true,
      allowSpectatorChat: true,
      deckName,
      deckSnapshot,
      avatarId,
      avatarImage,
      forcedRoomCode: code,
      tournamentMeta
    });
  }
  return joinPvpRoom({
    roomCode: code,
    user,
    password: '',
    deckName,
    deckSnapshot,
    avatarId,
    avatarImage
  });
}

async function syncFinishedTournamentRoomIfNeeded(roomCode) {
  try {
    const snap = await getDoc(doc(db, ROOMS_COL, normalizeRoomCode(roomCode)));
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.status !== 'FINISHED' || !data.tournamentMeta?.tournamentId) return;
    const meta = data.tournamentMeta;
    const winnerSeat = data.series?.winner;
    if (winnerSeat !== 'p1' && winnerSeat !== 'p2') return;
    const winnerUid = data.players?.[winnerSeat]?.uid;
    if (!winnerUid) return;

    const p1SeatUid = data.players?.p1?.uid;
    const seatP1Score = Number(data.series?.scores?.p1 || 0);
    const seatP2Score = Number(data.series?.scores?.p2 || 0);
    // Mapear los puntos de sala (p1/p2) a los jugadores (p1Uid/p2Uid) de la mesa del torneo
    const sameOrder = p1SeatUid === meta.p1Uid;
    const scoreP1 = sameOrder ? seatP1Score : seatP2Score;
    const scoreP2 = sameOrder ? seatP2Score : seatP1Score;

    await reportTournamentMatchResult({
      tournamentId: meta.tournamentId,
      roundNumber: meta.roundNumber,
      matchId: meta.matchId,
      winnerUid,
      scoreP1,
      scoreP2
    });
  } catch (err) {
    console.warn('No se pudo sincronizar resultado automático del torneo:', err);
  }
}

export async function joinPvpRoom({
  roomCode,
  user,
  password = '',
  deckName = 'Mazo Personalizado',
  deckSnapshot = null,
  avatarId = 'v-chico',
  avatarImage = ''
}) {
  if (!user?.uid) throw new Error('Debes iniciar sesión para unirte a una sala.');
  const code = normalizeRoomCode(roomCode);
  if (!code) throw new Error('Código de sala no válido.');

  const ref = doc(db, ROOMS_COL, code);
  const enteredHash = await hashRoomPassword(password);
  const now = Date.now();
  const displayName = user.displayName || user.email?.split('@')[0] || 'Netrunner 2';

  let assignedSeat = null;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      throw new Error(`No existe ninguna sala con el código ${code}.`);
    }
    const data = snap.data();

    if (data.status === 'FINISHED' || data.status === 'CLOSED' || data.status === 'ABANDONED') {
      throw new Error('Esta sala ya ha finalizado.');
    }

    // Reconexión directa si ya eras p1 o p2 de esta sala activa
    if (data.players?.p1?.uid === user.uid) {
      assignedSeat = 'p1';
      tx.update(ref, {
        'players.p1.lastSeenAt': now,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
      return;
    }
    if (data.players?.p2?.uid === user.uid) {
      assignedSeat = 'p2';
      tx.update(ref, {
        'players.p2.lastSeenAt': now,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
      return;
    }

    if (data.status !== 'LOBBY') {
      throw new Error('Esta partida ya está en curso o finalizada. Puedes entrar como Espectador si está permitido.');
    }
    if (data.players?.p2) {
      throw new Error('La sala ya está llena (2/2 jugadores).');
    }
    if (data.hasPassword && data.passwordHash && data.passwordHash !== enteredHash) {
      throw new Error('Contraseña incorrecta para esta sala.');
    }

    const compactDeck = buildCompactDeckSnapshot(deckSnapshot);
    assignedSeat = 'p2';
    tx.update(ref, {
      'players.p2': stripUndefinedDeep({
        uid: user.uid,
        name: displayName,
        avatarId: avatarId || 'v-chico',
        avatarImage: avatarImage || '',
        deckName: deckName || 'Mazo',
        deckSnapshot: compactDeck,
        initialDeckSnapshot: compactDeck,
        ready: false,
        sideboardReady: false,
        mulliganChoice: 'PENDING',
        lastSeenAt: now
      }),
      'players.p1.ready': false,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
      lastAction: {
        seq: (data.version || 1) + 1,
        bySeat: 'p2',
        type: 'PLAYER_JOINED',
        summary: `${displayName} se unió a la sala.`,
        timestamp: now
      }
    });
  });

  return { roomCode: code, seat: assignedSeat };
}

export async function enterPvpSpectator({ roomCode, user, password = '' }) {
  if (!user?.uid) throw new Error('Debes iniciar sesión para ver partidas en directo.');
  const code = normalizeRoomCode(roomCode);
  const ref = doc(db, ROOMS_COL, code);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error(`No existe la sala ${code}.`);
  }
  const data = snap.data();

  // Si ya es jugador de la sala, devolver su asiento real
  if (data.players?.p1?.uid === user.uid) return { roomCode: code, seat: 'p1' };
  if (data.players?.p2?.uid === user.uid) return { roomCode: code, seat: 'p2' };

  if (!data.allowSpectators) {
    throw new Error('El anfitrión no ha habilitado el modo Espectador en esta sala.');
  }
  if (data.hasPassword && data.passwordHash) {
    const enteredHash = await hashRoomPassword(password);
    if (enteredHash !== data.passwordHash) {
      throw new Error('Contraseña incorrecta para entrar como espectador.');
    }
  }

  // Registrar presencia ligera en subcolección `spectators` (sin tocar el documento principal de partida)
  try {
    const specRef = doc(db, ROOMS_COL, code, 'spectators', user.uid);
    await setDoc(specRef, {
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Espectador',
      lastSeenAt: Date.now()
    });
  } catch {
    // No bloquear la visualización si falla el registro opcional de espectador
  }

  return { roomCode: code, seat: 'spectator' };
}

export async function touchPvpSpectator(roomCode, user) {
  if (!roomCode || !user?.uid) return;
  try {
    await setDoc(doc(db, ROOMS_COL, normalizeRoomCode(roomCode), 'spectators', user.uid), {
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Espectador',
      lastSeenAt: Date.now()
    });
  } catch {}
}

export async function leavePvpSpectator(roomCode, uid) {
  if (!roomCode || !uid) return;
  try {
    await deleteDoc(doc(db, ROOMS_COL, normalizeRoomCode(roomCode), 'spectators', uid));
  } catch {}
}

export function subscribePvpSpectators(roomCode, onList) {
  const code = normalizeRoomCode(roomCode);
  if (!code) return () => {};
  const colRef = collection(db, ROOMS_COL, code, 'spectators');
  return onSnapshot(
    colRef,
    (snap) => {
      const cutoff = Date.now() - 90_000;
      const active = snap.docs
        .map((d) => d.data())
        .filter((s) => Number(s?.lastSeenAt || 0) >= cutoff);
      onList(active);
    },
    () => onList([])
  );
}

export function subscribePvpRoomsList(onRooms, onError) {
  const q = query(collection(db, ROOMS_COL), orderBy('updatedAtMs', 'desc'), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - 3 * 60 * 60 * 1000; // Últimas 3 horas
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter(
          (r) =>
            r.status !== 'ABANDONED' &&
            r.status !== 'FINISHED' &&
            r.status !== 'CLOSED' &&
            Number(r.updatedAtMs || 0) >= cutoff
        );
      onRooms(list);
    },
    (err) => {
      console.warn('Error escuchando lista de salas PvP:', err);
      if (onError) onError(err);
    }
  );
}

export function subscribePvpRoom(roomCode, onRoom, onError) {
  const code = normalizeRoomCode(roomCode);
  if (!code) return () => {};
  const ref = doc(db, ROOMS_COL, code);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onRoom(null);
      } else {
        onRoom({ id: snap.id, ...snap.data() });
      }
    },
    (err) => {
      console.warn('Error escuchando sala PvP:', err);
      if (onError) onError(err);
    }
  );
}

// =========================================================================
// 2. PREPARACIÓN DE SALA, D20, MULLIGAN Y TRANSACCIONES DE PARTIDA
// =========================================================================

export async function updatePvpSeatDeck(roomCode, seat, deckName, deckSnapshot) {
  if (seat !== 'p1' && seat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  const compactDeck = buildCompactDeckSnapshot(deckSnapshot);
  await updateDoc(ref, {
    [`players.${seat}.deckName`]: deckName || 'Mazo',
    [`players.${seat}.deckSnapshot`]: compactDeck,
    [`players.${seat}.initialDeckSnapshot`]: compactDeck,
    [`players.${seat}.ready`]: false,
    [`players.${seat}.lastSeenAt`]: now,
    updatedAtMs: now,
    updatedAt: serverTimestamp()
  });
}

export async function setPvpSeatReady(roomCode, seat, isReady) {
  if (seat !== 'p1' && seat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  await updateDoc(ref, {
    [`players.${seat}.ready`]: Boolean(isReady),
    [`players.${seat}.lastSeenAt`]: now,
    updatedAtMs: now,
    updatedAt: serverTimestamp()
  });
}

export async function startPvpD20Duel(roomCode) {
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('La sala ya no existe.');
    const data = snap.data();
    if (data.status !== 'LOBBY') return;
    if (!data.players?.p1 || !data.players?.p2) {
      throw new Error('Se necesitan 2 jugadores para iniciar el duelo.');
    }
    if (!data.players.p1.ready || !data.players.p2.ready) {
      throw new Error('Ambos jugadores deben marcar LISTO antes de empezar.');
    }

    const p1Roll = rollSecureD20();
    let p2Roll = rollSecureD20();
    while (p2Roll === p1Roll) p2Roll = rollSecureD20();
    const rollWinner = p1Roll > p2Roll ? 'p1' : 'p2';

    tx.update(ref, {
      status: 'D20',
      d20: {
        p1Roll,
        p2Roll,
        rollWinner,
        chosenStarter: null
      },
      'players.p1.mulliganChoice': 'PENDING',
      'players.p2.mulliganChoice': 'PENDING',
      rematchVotes: { p1: false, p2: false },
      version: (data.version || 1) + 1,
      turnAuthority: rollWinner,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });
}

export async function submitPvpStarterChoice(roomCode, seat, starterSeat, allCards = []) {
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (data.status !== 'D20') return;
    if (data.d20?.rollWinner !== seat) {
      throw new Error('Solo el ganador de la tirada D20 puede elegir quién sale primero.');
    }

    const chosen = starterSeat === 'p2' ? 'p2' : 'p1';
    const starterName = data.players?.[chosen]?.name || chosen.toUpperCase();
    const chosenByName = data.players?.[seat]?.name || seat.toUpperCase();
    const canonicalState = createCanonicalPvpInitialState({
      roomCode: data.roomCode,
      p1: data.players.p1,
      p2: data.players.p2,
      allCards,
      starterSeat: chosen,
      d20: data.d20
    });

    tx.update(ref, {
      status: 'MULLIGAN',
      'd20.chosenStarter': chosen,
      starterAnnouncement: {
        id: `starter_${now}`,
        starterSeat: chosen,
        starterName,
        chosenBySeat: seat,
        chosenByName,
        context: 'D20',
        gameNumber: Number(data.series?.currentGame || 1),
        timestamp: now
      },
      'players.p1.mulliganChoice': 'PENDING',
      'players.p2.mulliganChoice': 'PENDING',
      canonicalState,
      version: (data.version || 1) + 1,
      turnAuthority: chosen,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });
}

export async function submitPvpMulliganChoice(roomCode, seat, decision) {
  if (seat !== 'p1' && seat !== 'p2') return;
  const cleanDecision = decision === 'MULLIGAN' ? 'MULLIGAN' : 'KEEP';
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (data.status !== 'MULLIGAN' || !data.canonicalState) return;
    if (data.players?.[seat]?.mulliganChoice && data.players[seat].mulliganChoice !== 'PENDING') {
      return; // Ya decidió su mulligan
    }

    let nextCanonical = applyPvpMulliganToCanonical(data.canonicalState, seat, cleanDecision);
    const other = otherSeat(seat);
    const otherChoice = data.players?.[other]?.mulliganChoice || 'PENDING';
    const bothDone = otherChoice !== 'PENDING';

    let nextStatus = 'MULLIGAN';
    if (bothDone) {
      nextCanonical = finalizePvpMulliganAndStartTurn1(nextCanonical);
      nextStatus = 'PLAYING';
    }

    tx.update(ref, {
      status: nextStatus,
      [`players.${seat}.mulliganChoice`]: cleanDecision,
      [`players.${seat}.lastSeenAt`]: now,
      canonicalState: nextCanonical,
      turnAuthority: computeTurnAuthority(nextCanonical),
      turnAuthorityChangedAtMs: now,
      version: (data.version || 1) + 1,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });

  // Si esta confirmación arrancó la partida PvP, registrar inicio de partida PvP
  try {
    const afterSnap = await getDoc(ref);
    if (afterSnap.exists() && afterSnap.data()?.status === 'PLAYING') {
      trackSimulatorEvent('match_start', { mode: 'pvp' });
    }
  } catch {}
}

/**
 * Calcula la transición de estado al terminar una partida (BO1 -> FINISHED; BO3 -> SIDEBOARD o FINISHED).
 */
function computeGameEndTransition(data, winnerSeat) {
  const series = data.series || buildInitialSeriesState(data.matchFormat || 'bo3');
  const format = series.format || data.matchFormat || 'bo3';
  const targetWins = Number(series.targetWins) || (format === 'bo3' ? 2 : 1);
  const currentGame = Number(series.currentGame) || 1;
  const scores = {
    p1: Number(series.scores?.p1) || 0,
    p2: Number(series.scores?.p2) || 0
  };
  if (winnerSeat === 'p1' || winnerSeat === 'p2') {
    scores[winnerSeat] += 1;
  }
  const loserSeat = winnerSeat === 'p1' ? 'p2' : 'p1';
  const seriesOver = scores.p1 >= targetWins || scores.p2 >= targetWins;

  if (seriesOver) {
    return {
      status: 'FINISHED',
      turnAuthority: null,
      series: {
        ...series,
        format,
        targetWins,
        currentGame,
        scores,
        lastGameWinner: winnerSeat,
        lastLoser: loserSeat,
        starterChooser: null,
        nextStarter: null,
        winner: winnerSeat
      },
      extraUpdates: {
        rematchVotes: { p1: false, p2: false },
        rematchRequestedBy: null,
        rematchDeclinedBy: null
      }
    };
  }

  // BO3 continúa: pasar a fase SIDEBOARD (banquillo + perdedor elige quién sale en la siguiente partida)
  return {
    status: 'SIDEBOARD',
    turnAuthority: null,
    series: {
      ...series,
      format,
      targetWins,
      currentGame: currentGame + 1,
      scores,
      lastGameWinner: winnerSeat,
      lastLoser: loserSeat,
      starterChooser: loserSeat,
      nextStarter: null,
      winner: null
    },
    extraUpdates: {
      'players.p1.sideboardReady': false,
      'players.p2.sideboardReady': false
    }
  };
}

export async function commitPvpGameState(
  roomCode,
  mySeat,
  localState,
  expectedVersion,
  actionMeta = {}
) {
  if (mySeat !== 'p1' && mySeat !== 'p2') return { committed: false, reason: 'Solo lectura' };
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  const nextCanonical = unprojectStateFromSeat(localState, mySeat);
  const nextAuthority = computeTurnAuthority(nextCanonical);

  let committedVersion = expectedVersion;
  let finalAuthority = nextAuthority;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (typeof expectedVersion === 'number' && data.version !== expectedVersion) {
      throw new Error('STATE_CONFLICT');
    }
    if (data.status === 'FINISHED' || data.status === 'CLOSED' || data.status === 'SIDEBOARD') return;

    committedVersion = (data.version || 1) + 1;
    let statusUpdate = 'PLAYING';
    let seriesUpdate = data.series || buildInitialSeriesState(data.matchFormat || 'bo3');
    let extraUpdates = {};
    finalAuthority = nextAuthority;

    if (nextCanonical.isGameOver && (nextCanonical.winner === 'p1' || nextCanonical.winner === 'p2')) {
      const trans = computeGameEndTransition(data, nextCanonical.winner);
      statusUpdate = trans.status;
      seriesUpdate = trans.series;
      finalAuthority = trans.turnAuthority;
      extraUpdates = trans.extraUpdates;
    }

    tx.update(ref, {
      status: statusUpdate,
      series: stripUndefinedDeep(seriesUpdate),
      canonicalState: nextCanonical,
      turnAuthority: finalAuthority,
      turnAuthorityChangedAtMs: now,
      version: committedVersion,
      [`players.${mySeat}.lastSeenAt`]: now,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
      lastAction: stripUndefinedDeep({
        seq: committedVersion,
        bySeat: mySeat,
        type: actionMeta.type || 'ACTION',
        summary: actionMeta.summary || '',
        timestamp: now
      }),
      ...extraUpdates
    });
  });

  await syncFinishedTournamentRoomIfNeeded(roomCode);
  return { committed: true, version: committedVersion, turnAuthority: finalAuthority };
}

export async function concedePvpMatch(roomCode, mySeat, concedeWholeSeries = false) {
  if (mySeat !== 'p1' && mySeat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  const winnerSeat = otherSeat(mySeat);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.status === 'FINISHED' || data.status === 'CLOSED') return;

    const loserName = data.players?.[mySeat]?.name || mySeat.toUpperCase();
    const winnerName = data.players?.[winnerSeat]?.name || winnerSeat.toUpperCase();
    const nextCanonical = data.canonicalState ? { ...data.canonicalState } : null;
    if (nextCanonical) {
      nextCanonical.isGameOver = true;
      nextCanonical.winner = winnerSeat;
      nextCanonical.pendingReaction = null;
      nextCanonical.pendingCardChoice = null;
      nextCanonical.pendingModalChoice = null;
      nextCanonical.pendingTargetSelection = null;
      nextCanonical.pendingGigTheftState = null;
      nextCanonical.actionLog = [
        `🏳️ ${loserName} se ha rendido. ¡Victoria para ${winnerName}!`,
        ...(nextCanonical.actionLog || [])
      ];
    }

    let trans;
    if (concedeWholeSeries) {
      const series = data.series || buildInitialSeriesState(data.matchFormat || 'bo3');
      const targetWins = Number(series.targetWins) || 2;
      const scores = {
        p1: Number(series.scores?.p1) || 0,
        p2: Number(series.scores?.p2) || 0
      };
      scores[winnerSeat] = targetWins;
      trans = {
        status: 'FINISHED',
        turnAuthority: null,
        series: {
          ...series,
          scores,
          lastGameWinner: winnerSeat,
          lastLoser: mySeat,
          starterChooser: null,
          nextStarter: null,
          winner: winnerSeat
        },
        extraUpdates: {
          rematchVotes: { p1: false, p2: false },
          rematchRequestedBy: null,
          rematchDeclinedBy: null
        }
      };
    } else {
      trans = computeGameEndTransition(data, winnerSeat);
    }

    tx.update(ref, {
      status: trans.status,
      series: stripUndefinedDeep(trans.series),
      canonicalState: nextCanonical ? stripUndefinedDeep(nextCanonical) : null,
      turnAuthority: trans.turnAuthority,
      turnAuthorityChangedAtMs: now,
      version: (data.version || 1) + 1,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
      lastAction: {
        seq: (data.version || 1) + 1,
        bySeat: mySeat,
        type: 'CONCEDE',
        summary: `${loserName} se rindió.`,
        timestamp: now
      },
      ...trans.extraUpdates
    });
  });
  await syncFinishedTournamentRoomIfNeeded(roomCode);
}

/**
 * Permite al jugador en espera reclamar victoria si el rival supera los 120s de inactividad total
 * teniendo la autoridad de turno/reacción. Validado atómicamente mediante transacción de Firestore.
 */
export async function claimPvpTimeoutVictory(roomCode, mySeat) {
  if (mySeat !== 'p1' && mySeat !== 'p2') {
    throw new Error('Solo los jugadores de la sala pueden reclamar victoria por inactividad.');
  }
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  const oppSeat = otherSeat(mySeat);

  let claimed = false;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (data.status !== 'PLAYING') {
      throw new Error('La partida no está en curso.');
    }
    if (data.turnAuthority !== oppSeat) {
      throw new Error('El turno activo ya no corresponde al rival.');
    }
    const anchorMs = Number(data.turnAuthorityChangedAtMs || data.updatedAtMs || 0);
    if (anchorMs > 0 && now - anchorMs < PVP_INACTIVITY_TIMEOUT_MS - 1500) {
      const waitLeft = Math.ceil((PVP_INACTIVITY_TIMEOUT_MS - (now - anchorMs)) / 1000);
      throw new Error(`Todavía quedan ${waitLeft}s antes de poder reclamar victoria por inactividad.`);
    }

    const myName = data.players?.[mySeat]?.name || mySeat.toUpperCase();
    const oppName = data.players?.[oppSeat]?.name || oppSeat.toUpperCase();
    const oppLastSeen = Number(data.players?.[oppSeat]?.lastSeenAt || 0);
    const oppHardDisconnected = oppLastSeen > 0 && now - oppLastSeen > 60_000;

    const nextCanonical = data.canonicalState ? { ...data.canonicalState } : null;
    if (nextCanonical) {
      nextCanonical.isGameOver = true;
      nextCanonical.winner = mySeat;
      nextCanonical.pendingReaction = null;
      nextCanonical.pendingCardChoice = null;
      nextCanonical.pendingModalChoice = null;
      nextCanonical.pendingTargetSelection = null;
      nextCanonical.pendingGigTheftState = null;
      nextCanonical.actionLog = [
        `⏱️ [ANTI-AFK] ${oppName} superó el límite de 120s de inactividad${oppHardDisconnected ? ' (desconectado)' : ''}. ¡Victoria reclamada por ${myName}!`,
        ...(nextCanonical.actionLog || [])
      ];
    }

    let trans;
    if (oppHardDisconnected) {
      const series = data.series || buildInitialSeriesState(data.matchFormat || 'bo3');
      const targetWins = Number(series.targetWins) || 2;
      const scores = {
        p1: Number(series.scores?.p1) || 0,
        p2: Number(series.scores?.p2) || 0
      };
      scores[mySeat] = targetWins;
      trans = {
        status: 'FINISHED',
        turnAuthority: null,
        series: {
          ...series,
          scores,
          lastGameWinner: mySeat,
          lastLoser: oppSeat,
          starterChooser: null,
          nextStarter: null,
          winner: mySeat
        },
        extraUpdates: {
          rematchVotes: { p1: false, p2: false },
          rematchRequestedBy: null,
          rematchDeclinedBy: null
        }
      };
    } else {
      trans = computeGameEndTransition(data, mySeat);
    }

    tx.update(ref, {
      status: trans.status,
      series: stripUndefinedDeep(trans.series),
      canonicalState: nextCanonical ? stripUndefinedDeep(nextCanonical) : null,
      turnAuthority: trans.turnAuthority,
      turnAuthorityChangedAtMs: now,
      version: (data.version || 1) + 1,
      updatedAtMs: now,
      updatedAt: serverTimestamp(),
      lastAction: {
        seq: (data.version || 1) + 1,
        bySeat: mySeat,
        type: 'TIMEOUT_CLAIM',
        summary: `${myName} reclamó victoria por inactividad de ${oppName}.`,
        timestamp: now
      },
      ...trans.extraUpdates
    });
    claimed = true;
  });

  if (claimed) {
    await syncFinishedTournamentRoomIfNeeded(roomCode);
  }
  return { claimed };
}

/**
 * Envía el mazo actualizado (tras banquillo) de un jugador entre partidas BO3.
 * Si ambos jugadores confirmaron su banquillo y ya se eligió quién sale, inicia automáticamente
 * la siguiente partida en fase MULLIGAN.
 */
export async function submitPvpSideboard(roomCode, seat, updatedDeckSnapshot, allCards = []) {
  if (seat !== 'p1' && seat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  const compactDeck = buildCompactDeckSnapshot(updatedDeckSnapshot);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (data.status !== 'SIDEBOARD') return;

    const baseSnap = data.players?.[seat]?.initialDeckSnapshot || data.players?.[seat]?.deckSnapshot || null;
    if (baseSnap) {
      const sumQty = (arr) => (Array.isArray(arr) ? arr.reduce((acc, c) => acc + Number(c?.qty || 1), 0) : 0);
      const origMain = sumQty(baseSnap.cards);
      const origSide = sumQty(baseSnap.sideboard);
      const nextMain = sumQty(compactDeck.cards);
      const nextSide = sumQty(compactDeck.sideboard);
      if (nextMain !== origMain || nextSide !== origSide) {
        throw new Error(
          `El intercambio debe ser 1 a 1: tu mazo debe mantener exactamente ${origMain} cartas y tu banquillo exactamente ${origSide} cartas.`
        );
      }
    }

    const other = otherSeat(seat);
    const otherReady = Boolean(data.players?.[other]?.sideboardReady);
    const chosenStarter = data.series?.nextStarter || null;

    const nextP1 = seat === 'p1' ? { ...data.players.p1, deckSnapshot: compactDeck, sideboardReady: true } : data.players.p1;
    const nextP2 = seat === 'p2' ? { ...data.players.p2, deckSnapshot: compactDeck, sideboardReady: true } : data.players.p2;

    if (otherReady && (chosenStarter === 'p1' || chosenStarter === 'p2')) {
      const canonicalState = createCanonicalPvpInitialState({
        roomCode: data.roomCode,
        p1: nextP1,
        p2: nextP2,
        allCards,
        starterSeat: chosenStarter,
        d20: null
      });
      tx.update(ref, {
        status: 'MULLIGAN',
        [`players.${seat}.deckSnapshot`]: compactDeck,
        [`players.${seat}.sideboardReady`]: true,
        'players.p1.mulliganChoice': 'PENDING',
        'players.p2.mulliganChoice': 'PENDING',
        canonicalState,
        turnAuthority: chosenStarter,
        version: (data.version || 1) + 1,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
    } else {
      tx.update(ref, {
        [`players.${seat}.deckSnapshot`]: compactDeck,
        [`players.${seat}.sideboardReady`]: true,
        [`players.${seat}.lastSeenAt`]: now,
        version: (data.version || 1) + 1,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
    }
  });
}

/**
 * Permite cancelar la confirmación del banquillo antes de que ambos jugadores queden listos,
 * para poder seguir editando los cambios si se pulsó por error.
 */
export async function cancelPvpSideboardReady(roomCode, seat) {
  if (seat !== 'p1' && seat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (data.status !== 'SIDEBOARD') return;
    if (!data.players?.[seat]?.sideboardReady) return;

    tx.update(ref, {
      [`players.${seat}.sideboardReady`]: false,
      [`players.${seat}.lastSeenAt`]: now,
      version: (data.version || 1) + 1,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });
}

/**
 * Permite al perdedor de la partida anterior en BO3 elegir quién sale primero en la siguiente partida.
 * Si ambos jugadores ya confirmaron su banquillo, arranca la siguiente partida en fase MULLIGAN al instante.
 */
export async function submitPvpNextGameStarter(roomCode, seat, starterSeat, allCards = []) {
  if (seat !== 'p1' && seat !== 'p2') return;
  const chosen = starterSeat === 'p2' ? 'p2' : 'p1';
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Sala no encontrada.');
    const data = snap.data();
    if (data.status !== 'SIDEBOARD') return;
    if (data.series?.starterChooser && data.series.starterChooser !== seat) {
      throw new Error('Solo el perdedor de la partida anterior elige quién sale primero.');
    }

    const starterName = data.players?.[chosen]?.name || chosen.toUpperCase();
    const chosenByName = data.players?.[seat]?.name || seat.toUpperCase();
    const starterAnnouncement = {
      id: `starter_${now}`,
      starterSeat: chosen,
      starterName,
      chosenBySeat: seat,
      chosenByName,
      context: 'BO3',
      gameNumber: Number(data.series?.currentGame || 2),
      timestamp: now
    };

    const bothSideboardReady = Boolean(data.players?.p1?.sideboardReady && data.players?.p2?.sideboardReady);
    if (bothSideboardReady) {
      const canonicalState = createCanonicalPvpInitialState({
        roomCode: data.roomCode,
        p1: data.players.p1,
        p2: data.players.p2,
        allCards,
        starterSeat: chosen,
        d20: null
      });
      tx.update(ref, {
        status: 'MULLIGAN',
        'series.nextStarter': chosen,
        starterAnnouncement,
        'players.p1.mulliganChoice': 'PENDING',
        'players.p2.mulliganChoice': 'PENDING',
        canonicalState,
        turnAuthority: chosen,
        version: (data.version || 1) + 1,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
    } else {
      tx.update(ref, {
        'series.nextStarter': chosen,
        starterAnnouncement,
        [`players.${seat}.lastSeenAt`]: now,
        version: (data.version || 1) + 1,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
    }
  });
}

export async function requestPvpRematch(roomCode, mySeat) {
  if (mySeat !== 'p1' && mySeat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.status !== 'FINISHED') return;

    const votes = {
      p1: Boolean(data.rematchVotes?.p1),
      p2: Boolean(data.rematchVotes?.p2),
      [mySeat]: true
    };

    if (votes.p1 && votes.p2) {
      const p1Roll = rollSecureD20();
      let p2Roll = rollSecureD20();
      while (p2Roll === p1Roll) p2Roll = rollSecureD20();
      const rollWinner = p1Roll > p2Roll ? 'p1' : 'p2';
      const freshSeries = buildInitialSeriesState(data.matchFormat || data.series?.format || 'bo3');
      const p1Restore = data.players?.p1?.initialDeckSnapshot || data.players?.p1?.deckSnapshot || null;
      const p2Restore = data.players?.p2?.initialDeckSnapshot || data.players?.p2?.deckSnapshot || null;

      tx.update(ref, {
        status: 'D20',
        series: freshSeries,
        d20: { p1Roll, p2Roll, rollWinner, chosenStarter: null },
        ...(p1Restore ? { 'players.p1.deckSnapshot': p1Restore } : {}),
        ...(p2Restore ? { 'players.p2.deckSnapshot': p2Restore } : {}),
        'players.p1.mulliganChoice': 'PENDING',
        'players.p2.mulliganChoice': 'PENDING',
        'players.p1.sideboardReady': false,
        'players.p2.sideboardReady': false,
        rematchVotes: { p1: false, p2: false },
        rematchRequestedBy: null,
        rematchDeclinedBy: null,
        canonicalState: null,
        turnAuthority: rollWinner,
        version: (data.version || 1) + 1,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
    } else {
      tx.update(ref, {
        rematchVotes: votes,
        rematchRequestedBy: mySeat,
        rematchDeclinedBy: null,
        updatedAtMs: now,
        updatedAt: serverTimestamp()
      });
    }
  });
}

export async function declinePvpRematch(roomCode, mySeat) {
  if (mySeat !== 'p1' && mySeat !== 'p2') return;
  const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
  const now = Date.now();
  try {
    await updateDoc(ref, {
      rematchVotes: { p1: false, p2: false },
      rematchRequestedBy: null,
      rematchDeclinedBy: mySeat,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  } catch {}
}

export async function heartbeatPvpSeat(roomCode, seat) {
  if (seat !== 'p1' && seat !== 'p2') return;
  try {
    const ref = doc(db, ROOMS_COL, normalizeRoomCode(roomCode));
    await updateDoc(ref, {
      [`players.${seat}.lastSeenAt`]: Date.now()
    });
  } catch {}
}

export async function leavePvpRoom(roomCode, mySeat, uid = null) {
  const code = normalizeRoomCode(roomCode);
  if (!code) return;
  if (mySeat === 'spectator') {
    await leavePvpSpectator(code, uid);
    return;
  }
  const ref = doc(db, ROOMS_COL, code);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const data = snap.data();

  if (data.status === 'LOBBY') {
    if (mySeat === 'p1') {
      await deleteDoc(ref);
    } else if (mySeat === 'p2') {
      await updateDoc(ref, {
        'players.p2': null,
        'players.p1.ready': false,
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp()
      });
    }
  } else if (data.status === 'FINISHED') {
    // Finalizar definitivamente la sala al salir tras terminar la partida (evita salas fantasma en reconexión)
    await updateDoc(ref, {
      status: 'CLOSED',
      rematchVotes: { p1: false, p2: false },
      rematchRequestedBy: null,
      closedBy: mySeat,
      updatedAtMs: Date.now(),
      updatedAt: serverTimestamp()
    });
  } else if (data.status === 'SIDEBOARD') {
    await concedePvpMatch(code, mySeat, true);
  } else if (data.status === 'PLAYING' || data.status === 'MULLIGAN' || data.status === 'D20') {
    if (data.canonicalState && !data.canonicalState.isGameOver) {
      await concedePvpMatch(code, mySeat, true);
    } else {
      await updateDoc(ref, {
        status: 'ABANDONED',
        updatedAtMs: Date.now(),
        updatedAt: serverTimestamp()
      });
    }
  }
}

// =========================================================================
// 3. CHAT EN TIEMPO REAL (pvp_rooms/{roomCode}/messages)
// =========================================================================

export function subscribePvpChat(roomCode, onMessages) {
  const code = normalizeRoomCode(roomCode);
  if (!code) return () => {};
  const q = query(
    collection(db, ROOMS_COL, code, 'messages'),
    orderBy('createdAtMs', 'asc'),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      onMessages(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    },
    () => {}
  );
}

export async function sendPvpChatMessage(roomCode, { uid, senderName, role = 'p1', text }) {
  const code = normalizeRoomCode(roomCode);
  const clean = String(text || '').trim().slice(0, 280);
  if (!code || !uid || !clean) return;
  await addDoc(collection(db, ROOMS_COL, code, 'messages'), {
    uid,
    senderName: senderName || 'Netrunner',
    role,
    text: clean,
    createdAtMs: Date.now(),
    createdAt: serverTimestamp()
  });
}

// =========================================================================
// 4. PRESENCIA ONLINE EN LOBBY Y RETOS DIRECTOS (pvp_presence/{uid})
// =========================================================================

export async function upsertLobbyPresence({
  uid,
  name,
  avatarId = 'v-chico',
  avatarImage = '',
  status = 'LOBBY',
  roomCode = null
}) {
  if (!uid) return;
  try {
    await setDoc(
      doc(db, PRESENCE_COL, uid),
      stripUndefinedDeep({
        uid,
        name: name || 'Netrunner',
        avatarId,
        avatarImage: avatarImage || '',
        status,
        roomCode: roomCode || null,
        lastSeenAt: Date.now()
      }),
      { merge: true }
    );
  } catch {}
}

export async function removeLobbyPresence(uid) {
  if (!uid) return;
  try {
    await deleteDoc(doc(db, PRESENCE_COL, uid));
  } catch {}
}

export function subscribeOnlineLobbyPlayers(onPlayers) {
  const q = query(collection(db, PRESENCE_COL), orderBy('lastSeenAt', 'desc'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const cutoff = Date.now() - 80_000;
      const active = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((u) => Number(u.lastSeenAt || 0) >= cutoff);
      onPlayers(active);
    },
    () => onPlayers([])
  );
}

export function subscribeMyPresence(uid, onPresence) {
  if (!uid) return () => {};
  return onSnapshot(
    doc(db, PRESENCE_COL, uid),
    (snap) => {
      onPresence(snap.exists() ? snap.data() : null);
    },
    () => {}
  );
}

export async function sendDirectChallenge(
  targetUid,
  { fromUid, fromName, fromAvatarImage = '', roomCode, roomName = '' }
) {
  if (!targetUid || !fromUid || !roomCode) return;
  await updateDoc(doc(db, PRESENCE_COL, targetUid), {
    incomingChallenge: stripUndefinedDeep({
      fromUid,
      fromName: fromName || 'Netrunner',
      fromAvatarImage: fromAvatarImage || '',
      roomCode,
      roomName: roomName || `Reto de ${fromName || 'Netrunner'}`,
      createdAt: Date.now()
    })
  });
}

export async function clearIncomingChallenge(uid) {
  if (!uid) return;
  try {
    await updateDoc(doc(db, PRESENCE_COL, uid), {
      incomingChallenge: null
    });
  } catch {}
}
