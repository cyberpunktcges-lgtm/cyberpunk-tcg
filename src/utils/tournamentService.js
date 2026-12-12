import {
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  query,
  orderBy,
  limit
} from 'firebase/firestore';
import { db } from './firebase.js';

export const TOURNAMENTS_COL = 'tournaments';
export const ADMIN_TOURNAMENT_EMAILS = ['juanrgrande@gmail.com'];

export function isTournamentAdmin(user) {
  const email = String(user?.email || '').trim().toLowerCase();
  return Boolean(email && ADMIN_TOURNAMENT_EMAILS.includes(email));
}

function stripUndefinedDeep(value) {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => stripUndefinedDeep(v));
  const out = {};
  Object.keys(value).forEach((k) => {
    const v = value[k];
    if (v !== undefined) out[k] = stripUndefinedDeep(v);
  });
  return out;
}

function generateTournamentRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'T';
  for (let i = 0; i < 5; i += 1) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function buildCompactTournamentDeck(deck) {
  if (!deck) return null;
  const rawMain = Array.isArray(deck.deckList)
    ? deck.deckList
    : Array.isArray(deck.cards)
    ? deck.cards
    : [];
  const rawSide = Array.isArray(deck.sideboard) ? deck.sideboard : [];
  const rawLegends = Array.isArray(deck.legends) ? deck.legends.slice(0, 3) : [];
  const compactEntry = (c) => ({
    id: String(c?.id || c?.slug || c?.name || ''),
    slug: String(c?.slug || c?.id || ''),
    name: String(c?.name || ''),
    qty: Math.max(1, Number(c?.qty || 1))
  });
  return {
    id: deck.id || null,
    name: String(deck.name || 'Mazo Torneo'),
    faction: String(deck.faction || 'Neutral'),
    legends: rawLegends.map((l) => ({
      id: String(l?.id || l?.slug || ''),
      slug: String(l?.slug || l?.id || ''),
      name: String(l?.name || 'Leyenda'),
      image: String(l?.image || '')
    })),
    cards: rawMain.filter((c) => c && String(c.officialType || '').toUpperCase() !== 'LEGEND').map(compactEntry),
    deckList: rawMain.filter((c) => c && String(c.officialType || '').toUpperCase() !== 'LEGEND').map(compactEntry),
    sideboard: rawSide.map(compactEntry)
  };
}

/**
 * Suscripción en tiempo real a los torneos comunitarios (`tournaments`).
 */
export function subscribeTournaments(onUpdate, onError) {
  const q = query(collection(db, TOURNAMENTS_COL), orderBy('createdAtMs', 'desc'), limit(25));
  return onSnapshot(
    q,
    (snap) => {
      const list = [];
      snap.forEach((d) => {
        const data = d.data();
        if (data) list.push({ ...data, id: data.id || d.id });
      });
      onUpdate(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

/**
 * Crea un nuevo torneo comunitario integrado con el simulador PvP BO3.
 */
export async function createCommunityTournament({
  name,
  description = '',
  format = 'swiss', // 'swiss' | 'bracket'
  maxPlayers = 16,
  totalRounds = 3,
  scheduledDate = '',
  user
}) {
  if (!user?.uid) throw new Error('Debes iniciar sesión para crear un torneo.');
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Pon un nombre al torneo.');

  const id = `trn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const now = Date.now();
  const safeMax = Math.max(2, Math.min(64, Number(maxPlayers) || 16));
  const safeRounds =
    format === 'bracket'
      ? Math.max(1, Math.ceil(Math.log2(safeMax)))
      : Math.max(1, Math.min(7, Number(totalRounds) || 3));

  const payload = stripUndefinedDeep({
    id,
    name: cleanName.slice(0, 80),
    description: String(description || '').trim().slice(0, 300),
    format: format === 'bracket' ? 'bracket' : 'swiss',
    matchFormat: 'bo3',
    maxPlayers: safeMax,
    totalRounds: safeRounds,
    scheduledDate: String(scheduledDate || '').trim(),
    status: 'OPEN', // 'OPEN' | 'ACTIVE' | 'FINISHED'
    currentRound: 0,
    championUid: null,
    championName: null,
    createdByUid: user.uid,
    createdByName: user.displayName || user.email?.split('@')[0] || 'Organizador',
    createdByEmail: user.email || '',
    createdAtMs: now,
    updatedAtMs: now,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    players: {},
    rounds: []
  });

  await setDoc(doc(db, TOURNAMENTS_COL, id), payload);
  return payload;
}

/**
 * Inscribe al jugador autenticado en un torneo abierto con su mazo registrado.
 */
export async function registerPlayerInTournament(
  tournamentId,
  { user, deckName, deckSnapshot, avatarImage = '' }
) {
  if (!user?.uid) throw new Error('Inicia sesión para inscribirte en el torneo.');
  const ref = doc(db, TOURNAMENTS_COL, tournamentId);
  const now = Date.now();
  const compactDeck = buildCompactTournamentDeck(deckSnapshot);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Torneo no encontrado.');
    const data = snap.data();
    if (data.status !== 'OPEN') {
      throw new Error('Las inscripciones de este torneo ya están cerradas.');
    }
    const players = { ...(data.players || {}) };
    const existing = players[user.uid];
    if (!existing && Object.keys(players).length >= (Number(data.maxPlayers) || 16)) {
      throw new Error('El torneo ha alcanzado el máximo de plazas.');
    }

    players[user.uid] = stripUndefinedDeep({
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Netrunner',
      email: user.email || '',
      avatarImage: avatarImage || '',
      deckName: String(deckName || compactDeck?.name || 'Mazo Torneo'),
      deckSnapshot: compactDeck,
      points: 0,
      wins: 0,
      losses: 0,
      byes: 0,
      opponents: [],
      joinedAtMs: existing?.joinedAtMs || now
    });

    tx.update(ref, {
      players,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });
}

/**
 * Retira al jugador autenticado de un torneo mientras sigue en estado OPEN.
 */
export async function withdrawFromTournament(tournamentId, uid) {
  if (!uid) return;
  const ref = doc(db, TOURNAMENTS_COL, tournamentId);
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    if (data.status !== 'OPEN') {
      throw new Error('No puedes retirarte una vez iniciado el torneo.');
    }
    const players = { ...(data.players || {}) };
    delete players[uid];
    tx.update(ref, {
      players,
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });
}

/**
 * Calcula la tabla de clasificación ordenada (Puntos desc -> Victorias desc -> Menos derrotas -> Nombre).
 */
export function computeTournamentStandings(tournament) {
  const playersMap = tournament?.players || {};
  const list = Object.values(playersMap);
  return list.sort((a, b) => {
    const ptsDiff = (Number(b.points) || 0) - (Number(a.points) || 0);
    if (ptsDiff !== 0) return ptsDiff;
    const wDiff = (Number(b.wins) || 0) - (Number(a.wins) || 0);
    if (wDiff !== 0) return wDiff;
    const lDiff = (Number(a.losses) || 0) - (Number(b.losses) || 0);
    if (lDiff !== 0) return lDiff;
    return String(a.name || '').localeCompare(String(b.name || ''));
  });
}

/**
 * Genera los emparejamientos de la siguiente ronda (Suizo o Bracket de Eliminación Directa)
 * y asigna códigos únicos de sala PvP BO3 a cada mesa.
 */
export async function startNextTournamentRound(tournamentId) {
  const ref = doc(db, TOURNAMENTS_COL, tournamentId);
  const now = Date.now();

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Torneo no encontrado.');
    const data = snap.data();
    if (data.status === 'FINISHED') throw new Error('Este torneo ya ha finalizado.');

    const players = { ...(data.players || {}) };
    const allPlayers = Object.values(players);
    if (allPlayers.length < 2) {
      throw new Error('Se necesitan al menos 2 jugadores inscritos para iniciar una ronda.');
    }

    const rounds = Array.isArray(data.rounds) ? [...data.rounds] : [];
    if (rounds.length > 0) {
      const lastRound = rounds[rounds.length - 1];
      const unfinished = (lastRound.matches || []).some((m) => m.status !== 'FINISHED');
      if (unfinished) {
        throw new Error(`Todavía hay mesas pendientes en la Ronda ${lastRound.roundNumber}.`);
      }
    }

    const nextRoundNum = rounds.length + 1;
    const format = data.format === 'bracket' ? 'bracket' : 'swiss';

    let pool = [];
    if (format === 'bracket') {
      if (rounds.length === 0) {
        // Semilla inicial aleatoria
        pool = [...allPlayers].sort(() => Math.random() - 0.5);
      } else {
        // Solo avanzan los ganadores de la ronda anterior
        const prevMatches = rounds[rounds.length - 1].matches || [];
        const winnerUids = prevMatches.map((m) => m.winnerUid).filter(Boolean);
        pool = winnerUids.map((uid) => players[uid]).filter(Boolean);
        if (pool.length <= 1) {
          const champ = pool[0] || null;
          tx.update(ref, {
            status: 'FINISHED',
            championUid: champ?.uid || null,
            championName: champ?.name || null,
            updatedAtMs: now,
            updatedAt: serverTimestamp()
          });
          return;
        }
      }
    } else {
      // Suizo: ordenar por puntos descendente con ligera aleatoriedad dentro del mismo grupo de puntos
      pool = [...allPlayers].sort((a, b) => {
        const diff = (Number(b.points) || 0) - (Number(a.points) || 0);
        return diff !== 0 ? diff : Math.random() - 0.5;
      });
    }

    const matches = [];
    const paired = new Set();

    // Si hay número impar, asignar BYE al jugador más bajo que aún no haya tenido BYE
    let byePlayer = null;
    if (pool.length % 2 === 1) {
      for (let i = pool.length - 1; i >= 0; i -= 1) {
        if (!pool[i].byes) {
          byePlayer = pool[i];
          break;
        }
      }
      if (!byePlayer) byePlayer = pool[pool.length - 1];
      paired.add(byePlayer.uid);
    }

    // Emparejar evitando revanchas en Suizo siempre que sea posible
    for (let i = 0; i < pool.length; i += 1) {
      const p1 = pool[i];
      if (paired.has(p1.uid)) continue;
      let chosenP2 = null;
      const p1Opps = new Set(p1.opponents || []);
      for (let j = i + 1; j < pool.length; j += 1) {
        const cand = pool[j];
        if (paired.has(cand.uid)) continue;
        if (!p1Opps.has(cand.uid)) {
          chosenP2 = cand;
          break;
        }
      }
      if (!chosenP2) {
        for (let j = i + 1; j < pool.length; j += 1) {
          const cand = pool[j];
          if (!paired.has(cand.uid)) {
            chosenP2 = cand;
            break;
          }
        }
      }
      if (chosenP2) {
        paired.add(p1.uid);
        paired.add(chosenP2.uid);
        const matchIdx = matches.length + 1;
        matches.push({
          matchId: `r${nextRoundNum}_m${matchIdx}`,
          tableNumber: matchIdx,
          p1Uid: p1.uid,
          p1Name: p1.name,
          p1DeckName: p1.deckName || 'Mazo',
          p2Uid: chosenP2.uid,
          p2Name: chosenP2.name,
          p2DeckName: chosenP2.deckName || 'Mazo',
          isBye: false,
          status: 'PENDING',
          winnerUid: null,
          scoreP1: 0,
          scoreP2: 0,
          roomCode: generateTournamentRoomCode()
        });
      }
    }

    if (byePlayer) {
      const matchIdx = matches.length + 1;
      matches.push({
        matchId: `r${nextRoundNum}_m${matchIdx}_bye`,
        tableNumber: matchIdx,
        p1Uid: byePlayer.uid,
        p1Name: byePlayer.name,
        p1DeckName: byePlayer.deckName || 'Mazo',
        p2Uid: null,
        p2Name: 'BYE (Victoria automática)',
        p2DeckName: '',
        isBye: true,
        status: 'FINISHED',
        winnerUid: byePlayer.uid,
        scoreP1: 2,
        scoreP2: 0,
        roomCode: null
      });
      players[byePlayer.uid] = {
        ...players[byePlayer.uid],
        points: (Number(players[byePlayer.uid].points) || 0) + 3,
        wins: (Number(players[byePlayer.uid].wins) || 0) + 1,
        byes: (Number(players[byePlayer.uid].byes) || 0) + 1
      };
    }

    const totalRounds =
      format === 'bracket'
        ? Math.max(1, Math.ceil(Math.log2(allPlayers.length)))
        : Math.max(1, Number(data.totalRounds) || 3);

    rounds.push({
      roundNumber: nextRoundNum,
      createdAtMs: now,
      matches
    });

    tx.update(ref, {
      status: 'ACTIVE',
      currentRound: nextRoundNum,
      totalRounds,
      players: stripUndefinedDeep(players),
      rounds: stripUndefinedDeep(rounds),
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
  });
}

/**
 * Reporta el resultado de una mesa de torneo (llamado automáticamente por `pvpService.js`
 * al terminar una serie PvP BO3 vinculada, o manualmente por el organizador).
 */
export async function reportTournamentMatchResult({
  tournamentId,
  roundNumber,
  matchId,
  winnerUid,
  scoreP1 = 2,
  scoreP2 = 0
}) {
  if (!tournamentId || !matchId || !winnerUid) return { reported: false };
  const ref = doc(db, TOURNAMENTS_COL, tournamentId);
  const now = Date.now();

  let reported = false;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const data = snap.data();
    const rounds = Array.isArray(data.rounds) ? data.rounds.map((r) => ({ ...r, matches: [...(r.matches || [])] })) : [];
    const rIdx = rounds.findIndex((r) => Number(r.roundNumber) === Number(roundNumber));
    if (rIdx < 0) return;

    const mIdx = rounds[rIdx].matches.findIndex((m) => m.matchId === matchId);
    if (mIdx < 0) return;
    const match = rounds[rIdx].matches[mIdx];
    if (match.status === 'FINISHED') return; // Idempotente: no duplicar puntos

    const p1Uid = match.p1Uid;
    const p2Uid = match.p2Uid;
    if (winnerUid !== p1Uid && winnerUid !== p2Uid) return;
    const loserUid = winnerUid === p1Uid ? p2Uid : p1Uid;

    rounds[rIdx].matches[mIdx] = {
      ...match,
      status: 'FINISHED',
      winnerUid,
      scoreP1: Number(scoreP1) || 0,
      scoreP2: Number(scoreP2) || 0,
      finishedAtMs: now
    };

    const players = { ...(data.players || {}) };
    if (players[winnerUid]) {
      const opps = Array.isArray(players[winnerUid].opponents) ? [...players[winnerUid].opponents] : [];
      if (loserUid && !opps.includes(loserUid)) opps.push(loserUid);
      players[winnerUid] = {
        ...players[winnerUid],
        points: (Number(players[winnerUid].points) || 0) + 3,
        wins: (Number(players[winnerUid].wins) || 0) + 1,
        opponents: opps
      };
    }
    if (loserUid && players[loserUid]) {
      const opps = Array.isArray(players[loserUid].opponents) ? [...players[loserUid].opponents] : [];
      if (winnerUid && !opps.includes(winnerUid)) opps.push(winnerUid);
      players[loserUid] = {
        ...players[loserUid],
        losses: (Number(players[loserUid].losses) || 0) + 1,
        opponents: opps
      };
    }

    // Comprobar si era la última ronda y todas las mesas terminaron
    const allCurrentDone = rounds[rIdx].matches.every((m) => m.status === 'FINISHED');
    const isFinalRound =
      data.format === 'bracket'
        ? rounds[rIdx].matches.length === 1
        : Number(roundNumber) >= Number(data.totalRounds || 3);

    let nextStatus = data.status;
    let championUid = data.championUid || null;
    let championName = data.championName || null;

    if (allCurrentDone && isFinalRound) {
      nextStatus = 'FINISHED';
      if (data.format === 'bracket') {
        championUid = winnerUid;
        championName = players[winnerUid]?.name || 'Campeón';
      } else {
        const sorted = computeTournamentStandings({ players });
        championUid = sorted[0]?.uid || winnerUid;
        championName = sorted[0]?.name || 'Campeón';
      }
    }

    tx.update(ref, {
      status: nextStatus,
      championUid,
      championName,
      players: stripUndefinedDeep(players),
      rounds: stripUndefinedDeep(rounds),
      updatedAtMs: now,
      updatedAt: serverTimestamp()
    });
    reported = true;
  });

  return { reported };
}

export async function deleteCommunityTournament(tournamentId) {
  if (!tournamentId) return;
  await deleteDoc(doc(db, TOURNAMENTS_COL, tournamentId));
}

export async function getTournamentById(tournamentId) {
  if (!tournamentId) return null;
  const snap = await getDoc(doc(db, TOURNAMENTS_COL, tournamentId));
  return snap.exists() ? { ...snap.data(), id: snap.id } : null;
}
