import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  onAuthStateChanged,
  updateProfile
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocFromServer,
  getDocs,
  deleteDoc,
  onSnapshot,
  runTransaction,
  query,
  where,
  orderBy,
  limit,
  serverTimestamp
} from 'firebase/firestore';
import { mergeTowerSaves } from '../data/rankedTower.js';
import {
  computeMatchRankingUpdate,
  computeTowerConquestRankingUpdate,
  computeWinRate,
  CURRENT_RANKING_SEASON
} from './rankingSystem.js';

// Configuración oficial de Firebase del proyecto Cyberpunk TCG
export const firebaseConfig = {
  apiKey: "AIzaSyBN5s_aLcj7bBbV3TY0GYt5eTzvnR3Gzf8",
  authDomain: "cyberpunktcg-3385d.firebaseapp.com",
  projectId: "cyberpunktcg-3385d",
  storageBucket: "cyberpunktcg-3385d.firebasestorage.app",
  messagingSenderId: "819086964712",
  appId: "1:819086964712:web:a03d0bf028cc7747f2965d"
};

// Inicialización singleton segura en SSR y cliente
export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

// =========================================================================
// FUNCIONES DE AUTENTICACIÓN
// =========================================================================

/**
 * Registro con Correo y Contraseña
 */
export async function registerWithEmail(email, password, displayName = '') {
  const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName && userCredential.user) {
    try {
      await updateProfile(userCredential.user, { displayName: displayName.trim() });
    } catch (e) {
      console.warn('No se pudo actualizar el nombre del perfil:', e);
    }
  }
  return userCredential.user;
}

/**
 * Inicio de Sesión con Correo y Contraseña
 */
export async function loginWithEmail(email, password) {
  const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return userCredential.user;
}

/**
 * Inicio de Sesión / Registro con Google (Popup rápido)
 */
export async function loginWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

/**
 * Cerrar Sesión
 */
export async function logoutUser() {
  return await signOut(auth);
}

/**
 * Suscribirse a los cambios de estado de autenticación
 */
export function subscribeToAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

// =========================================================================
// GESTIÓN DE MAZOS DE USUARIO EN FIRESTORE
// =========================================================================

/**
 * Guardar o actualizar un mazo en la nube del usuario
 * @param {string} userId - UID del usuario autenticado
 * @param {object} deckData - Datos del mazo ({ id, name, faction, cards, sideboard, notes })
 */
export async function saveUserDeck(userId, deckData) {
  if (!userId) throw new Error('Usuario no autenticado');

  const deckId = deckData.id || `deck_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const deckRef = doc(db, 'users', userId, 'decks', deckId);

  const payload = {
    id: deckId,
    userId,
    name: deckData.name || 'Mi Mazo Cyberpunk',
    faction: deckData.faction || 'Neutral',
    cards: deckData.cards || [],
    sideboard: deckData.sideboard || [],
    notes: deckData.notes || '',
    updatedAt: serverTimestamp(),
    createdAt: deckData.createdAt || serverTimestamp()
  };

  await setDoc(deckRef, payload, { merge: true });
  return payload;
}

/**
 * Obtener todos los mazos guardados de un usuario
 * @param {string} userId - UID del usuario autenticado
 */
export async function getUserDecks(userId) {
  if (!userId) return [];

  const decksRef = collection(db, 'users', userId, 'decks');
  const snapshot = await getDocs(decksRef);

  const decks = [];
  snapshot.forEach((docSnap) => {
    decks.push(docSnap.data());
  });

  // Ordenar por más reciente
  return decks.sort((a, b) => {
    const timeA = a.updatedAt?.toMillis ? a.updatedAt.toMillis() : (a.updatedAt || 0);
    const timeB = b.updatedAt?.toMillis ? b.updatedAt.toMillis() : (b.updatedAt || 0);
    return timeB - timeA;
  });
}

/**
 * Eliminar un mazo guardado
 * @param {string} userId - UID del usuario autenticado
 * @param {string} deckId - ID del mazo a borrar
 */
export async function deleteUserDeck(userId, deckId) {
  if (!userId || !deckId) throw new Error('Parámetros inválidos');
  const deckRef = doc(db, 'users', userId, 'decks', deckId);
  await deleteDoc(deckRef);
  return true;
}

// =========================================================================
// GESTIÓN DE PERFIL DE USUARIO EN FIRESTORE
// =========================================================================

/**
 * Guardar o actualizar datos de perfil del usuario
 * @param {string} userId - UID del usuario autenticado
 * @param {object} profileData - { firstName, lastName, displayName, avatarId, avatarImage, meleeUsername, city, favoriteFaction, bio }
 */
export async function saveUserProfile(userId, profileData) {
  if (!userId) throw new Error('Usuario no autenticado');

  const profileRef = doc(db, 'users', userId, 'profile', 'info');
  const payload = {
    ...profileData,
    updatedAt: serverTimestamp()
  };

  await setDoc(profileRef, payload, { merge: true });

  // Actualizar también displayName en Auth si cambió
  if (profileData.displayName && auth.currentUser) {
    try {
      await updateProfile(auth.currentUser, { displayName: profileData.displayName });
    } catch {}
  }

  // Si el usuario tiene entrada en el Ranking, sincronizar su Nick público y Avatar (sin nombre/apellidos)
  const publicNick = String(profileData.nickname || profileData.displayName || '').trim();
  if (publicNick) {
    try {
      const lbRef = doc(db, 'simulator_leaderboard', userId);
      const lbSnap = await getDoc(lbRef);
      if (lbSnap.exists()) {
        await setDoc(
          lbRef,
          {
            nickname: publicNick.slice(0, 28),
            displayName: publicNick.slice(0, 28),
            ...(profileData.avatarId ? { avatarId: profileData.avatarId } : {}),
            ...(profileData.avatarImage ? { avatarImage: profileData.avatarImage } : {}),
            updatedAt: serverTimestamp()
          },
          { merge: true }
        );
      }
    } catch {}
  }

  // Guardar en caché local preservando arasakaTowerProgress existente
  try {
    const prevRaw = localStorage.getItem(`cp_profile_${userId}`);
    const prev = prevRaw ? JSON.parse(prevRaw) : {};
    localStorage.setItem(`cp_profile_${userId}`, JSON.stringify({ ...prev, ...payload }));
  } catch {}

  return payload;
}

/**
 * Obtener perfil de usuario (intenta lectura directa de servidor primero para no quedar en caché vieja entre PCs)
 * @param {string} userId - UID del usuario autenticado
 */
export async function getUserProfile(userId, options = {}) {
  if (!userId) return null;
  const forceServer = Boolean(options?.forceServer);

  try {
    const profileRef = doc(db, 'users', userId, 'profile', 'info');
    let snap = null;
    if (forceServer) {
      try {
        snap = await getDocFromServer(profileRef);
      } catch {
        snap = await getDoc(profileRef);
      }
    } else {
      snap = await getDoc(profileRef);
    }
    if (snap && snap.exists()) {
      const data = snap.data();
      try {
        localStorage.setItem(`cp_profile_${userId}`, JSON.stringify(data));
      } catch {}
      return data;
    }
  } catch (err) {
    console.warn('Error al obtener perfil de Firestore:', err);
  }

  // Fallback a caché si Firestore tarda o falla
  try {
    const cached = localStorage.getItem(`cp_profile_${userId}`);
    if (cached) return JSON.parse(cached);
  } catch {}

  return null;
}

/**
 * Sincroniza atómicamente el progreso de la Torre Arasaka (piso actual, conquistas y revisión)
 * en Firestore (`users/{uid}/profile/info`) usando transacción para que ningún PC atrasado
 * pueda machacar nunca un piso superior guardado desde otro dispositivo.
 */
export async function saveUserTowerProgress(userId, towerSave = {}) {
  if (!userId) return null;
  const incoming = {
    defeatedCount: Math.max(0, Number(towerSave?.defeatedCount) || 0),
    completions: Math.max(0, Number(towerSave?.completions) || 0),
    updatedAt: Number(towerSave?.updatedAt) > 0 ? Number(towerSave.updatedAt) : Date.now(),
    revision: Math.max(1, Number(towerSave?.revision) || 1),
    isReset: Boolean(towerSave?.isReset)
  };
  const profileRef = doc(db, 'users', userId, 'profile', 'info');
  try {
    let finalPayload = incoming;
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(profileRef);
      const cloudExisting = snap.exists() ? snap.data()?.arasakaTowerProgress || null : null;
      const { merged } = mergeTowerSaves(incoming, cloudExisting);
      finalPayload = {
        defeatedCount: merged.defeatedCount,
        completions: merged.completions,
        updatedAt: merged.updatedAt || Date.now(),
        revision: Math.max(1, merged.revision || incoming.revision),
        isReset: Boolean(merged.isReset)
      };
      tx.set(
        profileRef,
        {
          arasakaTowerProgress: finalPayload,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    });
    try {
      const cachedRaw = localStorage.getItem(`cp_profile_${userId}`);
      const cached = cachedRaw ? JSON.parse(cachedRaw) : {};
      localStorage.setItem(
        `cp_profile_${userId}`,
        JSON.stringify({ ...cached, arasakaTowerProgress: finalPayload })
      );
    } catch {}
    return finalPayload;
  } catch (err) {
    // Fallback a setDoc directo si la transacción falla por reconexión puntual
    try {
      await setDoc(
        profileRef,
        {
          arasakaTowerProgress: incoming,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
      return incoming;
    } catch (err2) {
      console.warn('No se pudo sincronizar progreso de Torre Arasaka en Firestore:', err, err2);
      return null;
    }
  }
}

/**
 * Suscripción en tiempo real (`onSnapshot`) al progreso de la Torre Arasaka del usuario.
 * Si avanzas de piso o reinicias en el portátil, el PC de casa (y el móvil) se actualizan AL INSTANTE.
 */
export function subscribeUserTowerProgress(userId, onTowerData, onError) {
  if (!userId) return () => {};
  const profileRef = doc(db, 'users', userId, 'profile', 'info');
  return onSnapshot(
    profileRef,
    (snap) => {
      const data = snap.exists() ? snap.data() : null;
      if (data) {
        try {
          localStorage.setItem(`cp_profile_${userId}`, JSON.stringify(data));
        } catch {}
      }
      if (onTowerData) {
        onTowerData(data?.arasakaTowerProgress || null, data);
      }
    },
    (err) => {
      console.warn('Error en suscripción en tiempo real de Torre Arasaka:', err);
      if (onError) onError(err);
    }
  );
}

// =========================================================================
// HISTORIAL DE PARTIDAS, REPLAYS Y ESTADÍSTICAS POR MAZO (users/{uid}/match_history)
// =========================================================================

const MATCH_HISTORY_LOCAL_PREFIX = 'cp_sim_match_history_';
const MAX_LOCAL_HISTORY = 25;

function readLocalMatchHistory(userId) {
  if (typeof window === 'undefined') return [];
  try {
    const key = `${MATCH_HISTORY_LOCAL_PREFIX}${userId || 'guest'}`;
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalMatchHistory(userId, list) {
  if (typeof window === 'undefined') return;
  try {
    const key = `${MATCH_HISTORY_LOCAL_PREFIX}${userId || 'guest'}`;
    localStorage.setItem(key, JSON.stringify((list || []).slice(0, MAX_LOCAL_HISTORY)));
  } catch {}
}

/**
 * Guarda una partida terminada en el historial del jugador (caché local + Firestore `users/{uid}/match_history/{id}`).
 */
export async function saveUserMatchHistory(userId, matchRecord = {}) {
  const safeId = String(
    matchRecord.id || `match_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`
  ).replace(/[^a-zA-Z0-9_-]/g, '_');

  const compactLegend = (l) => ({
    id: String(l?.id || l?.slug || ''),
    name: String(l?.name || 'Leyenda'),
    image: String(l?.image || '')
  });

  const payload = {
    id: safeId,
    createdAtMs: Number(matchRecord.createdAtMs) > 0 ? Number(matchRecord.createdAtMs) : Date.now(),
    mode: String(matchRecord.mode || 'practice'), // 'pvp' | 'ranked_bo3' | 'arasaka_tower' | 'practice'
    result: matchRecord.result === 'WIN' ? 'WIN' : 'LOSS',
    turns: Math.max(1, Number(matchRecord.turns) || 1),
    finalPlayerGigs: Math.max(0, Number(matchRecord.finalPlayerGigs) || 0),
    finalOppGigs: Math.max(0, Number(matchRecord.finalOppGigs) || 0),
    finalPlayerCred: Math.max(0, Number(matchRecord.finalPlayerCred) || 0),
    finalOppCred: Math.max(0, Number(matchRecord.finalOppCred) || 0),
    playerDeckName: String(matchRecord.playerDeckName || 'Tu Mazo').slice(0, 80),
    playerLegends: Array.isArray(matchRecord.playerLegends)
      ? matchRecord.playerLegends.slice(0, 3).map(compactLegend)
      : [],
    opponentName: String(matchRecord.opponentName || 'Rival').slice(0, 80),
    opponentDeckName: String(matchRecord.opponentDeckName || 'Mazo Rival').slice(0, 80),
    opponentLegends: Array.isArray(matchRecord.opponentLegends)
      ? matchRecord.opponentLegends.slice(0, 3).map(compactLegend)
      : [],
    roomCode: matchRecord.roomCode ? String(matchRecord.roomCode) : null,
    actionLog: Array.isArray(matchRecord.actionLog)
      ? matchRecord.actionLog.slice(0, 180).map((line) => String(line || '').slice(0, 220))
      : [],
    turnSnapshots: Array.isArray(matchRecord.turnSnapshots)
      ? matchRecord.turnSnapshots.slice(0, 60).map((s) => ({
          turn: Number(s?.turn) || 1,
          activePlayer: s?.activePlayer === 'bot' ? 'bot' : 'player',
          playerGigs: Number(s?.playerGigs) || 0,
          oppGigs: Number(s?.oppGigs) || 0,
          playerCred: Number(s?.playerCred) || 0,
          oppCred: Number(s?.oppCred) || 0,
          playerFieldCount: Number(s?.playerFieldCount) || 0,
          oppFieldCount: Number(s?.oppFieldCount) || 0,
          playerHandCount: Number(s?.playerHandCount) || 0
        }))
      : [],
    visualFrames: Array.isArray(matchRecord.visualFrames)
      ? matchRecord.visualFrames.slice(-75).map((f) => ({
          t: Number(f?.t) || 1,
          ap: f?.ap === 'b' ? 'b' : 'p',
          ev: String(f?.ev || '').slice(0, 150),
          pg: Array.isArray(f?.pg) ? f.pg.slice(0, 10).map((g) => ({ d: String(g?.d || 'd6'), v: Number(g?.v) || 1, s: g?.s ? 1 : 0 })) : [],
          bg: Array.isArray(f?.bg) ? f.bg.slice(0, 10).map((g) => ({ d: String(g?.d || 'd6'), v: Number(g?.v) || 1, s: g?.s ? 1 : 0 })) : [],
          pf: Array.isArray(f?.pf) ? f.pf.slice(0, 10).map((u) => ({ id: String(u?.id || ''), p: Number(u?.p) || 0, sp: u?.sp ? 1 : 0, g: Array.isArray(u?.g) ? u.g.slice(0, 6).map((x) => String(x || '')) : [] })) : [],
          bf: Array.isArray(f?.bf) ? f.bf.slice(0, 10).map((u) => ({ id: String(u?.id || ''), p: Number(u?.p) || 0, sp: u?.sp ? 1 : 0, g: Array.isArray(u?.g) ? u.g.slice(0, 6).map((x) => String(x || '')) : [] })) : [],
          pl: Array.isArray(f?.pl) ? f.pl.slice(0, 3).map((l) => ({ id: String(l?.id || ''), u: l?.u ? 1 : 0, sp: l?.sp ? 1 : 0, f: l?.f ? 1 : 0 })) : [],
          bl: Array.isArray(f?.bl) ? f.bl.slice(0, 3).map((l) => ({ id: String(l?.id || ''), u: l?.u ? 1 : 0, sp: l?.sp ? 1 : 0, f: l?.f ? 1 : 0 })) : [],
          pe: Number(f?.pe) || 0,
          be: Number(f?.be) || 0,
          ph: Number(f?.ph) || 0,
          bh: Number(f?.bh) || 0,
          pt: Number(f?.pt) || 0,
          bt: Number(f?.bt) || 0
        }))
      : []
  };

  // Guardar siempre en caché local (inmediato y funciona también para invitados)
  const existing = readLocalMatchHistory(userId);
  const mergedLocal = [payload, ...existing.filter((m) => m.id !== safeId)].slice(0, MAX_LOCAL_HISTORY);
  writeLocalMatchHistory(userId, mergedLocal);

  if (userId) {
    try {
      const ref = doc(db, 'users', userId, 'match_history', safeId);
      await setDoc(ref, { ...payload, savedAt: serverTimestamp() }, { merge: true });
    } catch (err) {
      console.warn('No se pudo subir el historial de partida a Firestore:', err);
    }
  }

  return payload;
}

/**
 * Obtiene el historial de partidas del usuario (Firestore sincronizado + fallback/fusión local).
 */
export async function getUserMatchHistory(userId, maxItems = 60) {
  const localItems = readLocalMatchHistory(userId);
  if (!userId) return localItems.slice(0, maxItems);

  try {
    const colRef = collection(db, 'users', userId, 'match_history');
    const q = query(colRef, orderBy('createdAtMs', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    const cloudItems = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d) cloudItems.push({ ...d, id: d.id || docSnap.id });
    });

    // Fusionar por id priorizando nube y conservar orden cronológico descendente
    const byId = new Map();
    localItems.forEach((it) => byId.set(it.id, it));
    cloudItems.forEach((it) => byId.set(it.id, it));
    const merged = Array.from(byId.values())
      .sort((a, b) => (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0))
      .slice(0, maxItems);
    writeLocalMatchHistory(userId, merged);
    return merged;
  } catch (err) {
    console.warn('Error al leer historial de Firestore, usando caché local:', err);
    return localItems.slice(0, maxItems);
  }
}

// =========================================================================
// REPORTES DE BUGS BETA DEL SIMULADOR EN FIRESTORE
// =========================================================================

/**
 * Envía un reporte de fallo de la Beta del simulador a Firestore (`beta_bug_reports`).
 * Funciona tanto con usuario autenticado como en modo invitado.
 */
export async function submitBetaBugReport(reportData) {
  const shortCode = Math.random().toString(36).substring(2, 6).toUpperCase();
  const reportId = `bug_${Date.now()}_${shortCode}`;
  const reportRef = doc(db, 'beta_bug_reports', reportId);

  const payload = {
    id: reportId,
    code: `BUG-${shortCode}`,
    status: 'open', // 'open' | 'in_progress' | 'resolved' | 'wontfix'
    category: reportData.category || 'Regla / Habilidad de carta',
    cardName: reportData.cardName || '',
    description: String(reportData.description || '').trim(),
    expectedBehavior: String(reportData.expectedBehavior || '').trim(),
    reporterName: String(reportData.reporterName || 'Invitado Beta').trim(),
    reporterEmail: reportData.reporterEmail || '',
    userId: reportData.userId || null,
    includeDiagnostics: Boolean(reportData.includeDiagnostics),
    diagnostics: reportData.includeDiagnostics ? (reportData.diagnostics || null) : null,
    adminNotes: '',
    createdAtMs: Date.now(),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  await setDoc(reportRef, payload);
  return payload;
}

/**
 * Obtiene todos los reportes de bugs de la Beta ordenados del más reciente al más antiguo.
 */
export async function getBetaBugReports() {
  const reportsRef = collection(db, 'beta_bug_reports');
  const snapshot = await getDocs(reportsRef);
  const reports = [];
  snapshot.forEach((docSnap) => {
    reports.push({ id: docSnap.id, ...docSnap.data() });
  });

  return reports.sort((a, b) => {
    const tA = a.createdAt?.toMillis ? a.createdAt.toMillis() : (a.createdAtMs || 0);
    const tB = b.createdAt?.toMillis ? b.createdAt.toMillis() : (b.createdAtMs || 0);
    return tB - tA;
  });
}

/**
 * Actualiza el estado o las notas internas de un reporte de bug en `/admin`.
 */
export async function updateBetaBugReport(reportId, updates = {}) {
  if (!reportId) throw new Error('ID de reporte inválido');
  const reportRef = doc(db, 'beta_bug_reports', reportId);
  await setDoc(
    reportRef,
    {
      ...updates,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  return true;
}

/**
 * Elimina un reporte de bug de Firestore.
 */
export async function deleteBetaBugReport(reportId) {
  if (!reportId) throw new Error('ID de reporte inválido');
  const reportRef = doc(db, 'beta_bug_reports', reportId);
  await deleteDoc(reportRef);
  return true;
}

// =========================================================================
// RANKING NIGHT CITY LEADERBOARD EN FIRESTORE (`simulator_leaderboard`)
// =========================================================================

/**
 * Obtiene las estadísticas de ranking de un usuario (con fallback a caché local).
 */
export async function getUserRankingStats(userId) {
  if (!userId) return null;
  const currentSeasonId = CURRENT_RANKING_SEASON.id;
  const matchesSeason = (d) =>
    d && (d.seasonId === currentSeasonId || (!d.seasonId && currentSeasonId === 'beta-0'));

  try {
    const ref = doc(db, 'simulator_leaderboard', userId);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = { userId, ...snap.data() };
      if (!matchesSeason(data)) return null;
      try {
        localStorage.setItem(`cp_ranking_${userId}_${currentSeasonId}`, JSON.stringify(data));
      } catch {}
      return data;
    }
  } catch (err) {
    console.warn('Error leyendo ranking del usuario en Firestore:', err);
  }

  try {
    const cached = localStorage.getItem(`cp_ranking_${userId}_${currentSeasonId}`);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (matchesSeason(parsed)) return parsed;
    }
  } catch {}
  return null;
}

/**
 * Registra una partida finalizada en `simulator_leaderboard` y devuelve el delta de puntos y desbloqueos.
 */
export async function recordLeaderboardMatch(userId, profileMeta = {}, matchResult = {}) {
  if (!userId) throw new Error('Inicia sesión para puntuar en el Ranking');

  const currentSeasonId = CURRENT_RANKING_SEASON.id;
  const matchesSeason = (d) =>
    d && (d.seasonId === currentSeasonId || (!d.seasonId && currentSeasonId === 'beta-0'));

  const ref = doc(db, 'simulator_leaderboard', userId);
  let existing = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (matchesSeason(data)) existing = data;
    }
  } catch {
    try {
      const cached = localStorage.getItem(`cp_ranking_${userId}_${currentSeasonId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (matchesSeason(parsed)) existing = parsed;
      }
    } catch {}
  }

  const calc = computeMatchRankingUpdate(existing, matchResult);
  if (calc.alreadyRecorded || calc.skippedUnranked) {
    return calc;
  }

  const safeNick = String(
    profileMeta.nickname || profileMeta.displayName || existing?.nickname || existing?.displayName || `Netrunner_${String(userId).slice(-4).toUpperCase()}`
  )
    .trim()
    .slice(0, 28);

  const payload = {
    userId,
    seasonId: currentSeasonId,
    nickname: safeNick,
    displayName: safeNick,
    avatarId: profileMeta.avatarId || existing?.avatarId || 'v-chico',
    avatarImage: profileMeta.avatarImage || existing?.avatarImage || '',
    ...calc.updatedStats,
    updatedAtMs: Date.now(),
    updatedAt: serverTimestamp()
  };

  try {
    localStorage.setItem(`cp_ranking_${userId}_${currentSeasonId}`, JSON.stringify(payload));
  } catch {}

  // Si es la primera partida de la nueva temporada, sobrescribir completamente para limpiar datos de temporadas previas
  if (existing) {
    await setDoc(ref, payload, { merge: true });
  } else {
    await setDoc(ref, payload);
  }
  return { ...calc, savedProfile: payload };
}

/**
 * Registra una conquista completa (11/11 pisos) de la Torre Arasaka en `simulator_leaderboard`.
 */
export async function recordLeaderboardTowerConquest(userId, profileMeta = {}, conquestInfo = {}) {
  if (!userId) throw new Error('Inicia sesión para puntuar tu Conquista de la Torre Arasaka en el Ranking');

  const currentSeasonId = CURRENT_RANKING_SEASON.id;
  const matchesSeason = (d) =>
    d && (d.seasonId === currentSeasonId || (!d.seasonId && currentSeasonId === 'beta-0'));

  const ref = doc(db, 'simulator_leaderboard', userId);
  let existing = null;
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      if (matchesSeason(data)) existing = data;
    }
  } catch {
    try {
      const cached = localStorage.getItem(`cp_ranking_${userId}_${currentSeasonId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (matchesSeason(parsed)) existing = parsed;
      }
    } catch {}
  }

  const calc = computeTowerConquestRankingUpdate(existing, conquestInfo);
  if (calc.alreadyRecorded) {
    return calc;
  }

  const safeNick = String(
    profileMeta.nickname || profileMeta.displayName || existing?.nickname || existing?.displayName || `Netrunner_${String(userId).slice(-4).toUpperCase()}`
  )
    .trim()
    .slice(0, 28);

  const payload = {
    userId,
    seasonId: currentSeasonId,
    nickname: safeNick,
    displayName: safeNick,
    avatarId: profileMeta.avatarId || existing?.avatarId || 'v-chico',
    avatarImage: profileMeta.avatarImage || existing?.avatarImage || '',
    ...calc.updatedStats,
    updatedAtMs: Date.now(),
    updatedAt: serverTimestamp()
  };

  try {
    localStorage.setItem(`cp_ranking_${userId}_${currentSeasonId}`, JSON.stringify(payload));
  } catch {}

  // Si es la primera partida de la nueva temporada, sobrescribir completamente para limpiar datos de temporadas previas
  if (existing) {
    await setDoc(ref, payload, { merge: true });
  } else {
    await setDoc(ref, payload);
  }
  return { ...calc, savedProfile: payload };
}

/**
 * Actualiza únicamente el Nick público del usuario en su Perfil y en el Ranking (nunca expone nombre/apellidos).
 */
export async function updateUserPublicNickname(userId, rawNickname) {
  if (!userId) throw new Error('Usuario no autenticado');
  const cleanNick = String(rawNickname || '').trim().slice(0, 28);
  if (cleanNick.length < 2) throw new Error('El Nick debe tener al menos 2 caracteres.');

  // 1. Guardar en perfil de usuario
  const profileRef = doc(db, 'users', userId, 'profile', 'info');
  await setDoc(
    profileRef,
    { nickname: cleanNick, displayName: cleanNick, updatedAt: serverTimestamp() },
    { merge: true }
  );

  // 2. Actualizar en simulator_leaderboard si ya existe fila del jugador
  const lbRef = doc(db, 'simulator_leaderboard', userId);
  const lbSnap = await getDoc(lbRef);
  if (lbSnap.exists()) {
    await setDoc(
      lbRef,
      { nickname: cleanNick, displayName: cleanNick, updatedAt: serverTimestamp() },
      { merge: true }
    );
  }
  return cleanNick;
}

/**
 * Obtiene el Top global del Ranking Night City de la temporada activa ordenado por puntos, victorias y winrate.
 */
export async function getLeaderboardTop(limitCount = 25) {
  const currentSeasonId = CURRENT_RANKING_SEASON.id;
  const colRef = collection(db, 'simulator_leaderboard');
  const snapshot = await getDocs(colRef);
  const rows = [];
  snapshot.forEach((docSnap) => {
    const data = docSnap.data();
    const isCurrentSeason =
      data.seasonId === currentSeasonId || (!data.seasonId && currentSeasonId === 'beta-0');
    if (!isCurrentSeason) return;
    rows.push({
      userId: docSnap.id,
      ...data,
      points: Number(data.points) || 0,
      wins: Number(data.wins) || 0,
      losses: Number(data.losses) || 0,
      towerConquests: Number(data.towerConquests) || 0,
      winRate: computeWinRate(data.wins, data.losses)
    });
  });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.towerConquests !== a.towerConquests) return b.towerConquests - a.towerConquests;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.winRate - a.winRate;
  });

  return rows.map((row, idx) => ({ ...row, rank: idx + 1 })).slice(0, limitCount);
}

// =========================================================================
// CMS EN VIVO (PUBLICACIÓN INSTANTÁNEA DE NOTICIAS, MAZOS Y TORNEOS)
// =========================================================================

/**
 * Publica una copia en vivo del CMS en Firestore (`site_cms/public`) para que
 * noticias, portada, torneos y mazos se reflejen al instante (< 1s) sin esperar al rebuild de Cloudflare.
 */
export async function saveLiveCmsToCloud(cmsData) {
  if (!cmsData || typeof cmsData !== 'object') return false;
  const ref = doc(db, 'site_cms', 'public');
  const cleanPayload = JSON.parse(
    JSON.stringify({
      heroArticle: cmsData.heroArticle || {},
      news: Array.isArray(cmsData.news) ? cmsData.news : [],
      decks: Array.isArray(cmsData.decks) ? cmsData.decks : [],
      tournaments: Array.isArray(cmsData.tournaments) ? cmsData.tournaments : [],
      pastTournaments: Array.isArray(cmsData.pastTournaments) ? cmsData.pastTournaments : [],
      altArtCards: Array.isArray(cmsData.altArtCards) ? cmsData.altArtCards : [],
      forumUrl: cmsData.forumUrl || 'https://foro.cyberpunktcg.es',
      updatedAtMs: Date.now()
    })
  );
  await setDoc(
    ref,
    {
      ...cleanPayload,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
  return true;
}

/**
 * Lee el documento público en vivo del CMS desde Firestore (`site_cms/public`).
 * Si aún no existe o no tiene permisos, devuelve null silenciosamente para usar `cms.json` del build.
 */
export async function getLiveCmsFromCloud() {
  try {
    const ref = doc(db, 'site_cms', 'public');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!data || (!Array.isArray(data.news) && !data.heroArticle)) return null;
    return data;
  } catch {
    return null;
  }
}
