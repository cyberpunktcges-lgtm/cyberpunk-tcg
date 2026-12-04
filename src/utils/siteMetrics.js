/**
 * siteMetrics.js
 * Telemetría ligera sin cookies basada en Firebase Firestore (`site_metrics_daily/{YYYY-MM-DD}`).
 * - 1 documento agregado por día usando incrementos atómicos (mínimo consumo de cuota Spark).
 * - Detecta origen de tráfico (?utm_source= + document.referrer) para medir redes sociales (Instagram, X, WhatsApp, Discord, Google...).
 * - Registra actividad real del Simulador por modo (Torre Arasaka, Ranked BO3, Práctica, PvP Online).
 */

import {
  collection,
  doc,
  getDocs,
  increment,
  setDoc
} from 'firebase/firestore';
import { db } from './firebase.js';
import { CURRENT_RANKING_SEASON } from './rankingSystem.js';

const DAILY_COL = 'site_metrics_daily';

export function getLocalDayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeSourceKey(raw = '') {
  const s = String(raw || '').trim().toLowerCase();
  if (!s) return null;
  if (s.includes('insta') || s === 'ig') return 'instagram';
  if (s.includes('whatsapp') || s === 'wa') return 'whatsapp';
  if (s === 'x' || s.includes('twitter') || s === 't.co') return 'x';
  if (s.includes('discord')) return 'discord';
  if (s.includes('tiktok')) return 'tiktok';
  if (s.includes('youtube') || s.includes('youtu.be')) return 'youtube';
  if (s.includes('facebook') || s === 'fb') return 'facebook';
  if (s.includes('reddit')) return 'reddit';
  if (s.includes('google') || s.includes('bing') || s.includes('duckduckgo')) return 'google';
  return 'other';
}

export function detectTrafficSource() {
  if (typeof window === 'undefined') return 'direct';
  try {
    const params = new URLSearchParams(window.location.search || '');
    const utmSource = params.get('utm_source') || params.get('src') || params.get('ref');
    const normalizedUtm = normalizeSourceKey(utmSource);
    if (normalizedUtm) {
      sessionStorage.setItem('cp_metrics_source', normalizedUtm);
      return normalizedUtm;
    }

    const saved = sessionStorage.getItem('cp_metrics_source');
    if (saved) return saved;

    const ref = String(document.referrer || '').trim();
    if (ref) {
      try {
        const refUrl = new URL(ref);
        const curHost = window.location.hostname;
        if (refUrl.hostname && refUrl.hostname !== curHost) {
          const detected = normalizeSourceKey(refUrl.hostname) || 'other';
          sessionStorage.setItem('cp_metrics_source', detected);
          return detected;
        }
      } catch {}
    }

    sessionStorage.setItem('cp_metrics_source', 'direct');
    return 'direct';
  } catch {
    return 'direct';
  }
}

export function detectDeviceBucket() {
  if (typeof window === 'undefined') return 'desktop';
  const isTouchUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return isTouchUa || window.innerWidth < 1024 ? 'mobile' : 'desktop';
}

function normalizePageKey(raw = 'inicio') {
  const p = String(raw || 'inicio').toLowerCase().replace(/[^a-z0-9_]/g, '');
  const allowed = new Set(['inicio', 'simulador', 'mazos', 'cartas', 'noticias', 'torneos']);
  return allowed.has(p) ? p : 'inicio';
}

/**
 * Registra una visita de página en `site_metrics_daily/{YYYY-MM-DD}`.
 * Nunca lanza errores visibles para el usuario.
 */
export async function trackPageView(pageKey = 'inicio') {
  if (typeof window === 'undefined') return;
  try {
    // No contabilizar visitas al propio panel /admin
    if (window.location.pathname.startsWith('/admin')) return;

    const dayKey = getLocalDayKey();
    const safePage = normalizePageKey(pageKey);
    const source = detectTrafficSource();
    const device = detectDeviceBucket();

    // Evitar doble conteo por React StrictMode en la misma carga (ventana de 3s)
    const dedupeKey = `cp_metrics_pv_${safePage}`;
    const lastTs = Number(sessionStorage.getItem(dedupeKey) || 0);
    if (Date.now() - lastTs < 3000) return;
    sessionStorage.setItem(dedupeKey, String(Date.now()));

    let isUniqueToday = false;
    try {
      const seenDayKey = `cp_metrics_seen_${dayKey}`;
      if (!localStorage.getItem(seenDayKey)) {
        localStorage.setItem(seenDayKey, '1');
        isUniqueToday = true;
      }
    } catch {}

    let isUniqueSimToday = false;
    if (safePage === 'simulador') {
      try {
        const seenSimKey = `cp_metrics_sim_${dayKey}`;
        if (!localStorage.getItem(seenSimKey)) {
          localStorage.setItem(seenSimKey, '1');
          isUniqueSimToday = true;
        }
      } catch {}
    }

    let isFirstSourceHitInSession = false;
    try {
      const srcCountedKey = `cp_metrics_src_counted_${dayKey}`;
      if (!sessionStorage.getItem(srcCountedKey)) {
        sessionStorage.setItem(srcCountedKey, '1');
        isFirstSourceHitInSession = true;
      }
    } catch {}

    const payload = {
      date: dayKey,
      pageViews: increment(1),
      pages: {
        [safePage]: increment(1)
      },
      updatedAtMs: Date.now()
    };

    if (isUniqueToday) {
      payload.uniqueVisitors = increment(1);
      payload.devices = { [device]: increment(1) };
    }
    if (isUniqueSimToday) {
      payload.simVisitors = increment(1);
    }
    if (isFirstSourceHitInSession) {
      payload.sources = { [source]: increment(1) };
    }

    const ref = doc(db, DAILY_COL, dayKey);
    await setDoc(ref, payload, { merge: true });
  } catch {
    // Fallo silencioso: nunca interrumpir la navegación si Firestore bloquea la escritura
  }
}

/**
 * Registra eventos clave del Simulador (inicio/fin de partida, conquista Torre, sala PvP).
 */
export async function trackSimulatorEvent(eventType, meta = {}) {
  if (typeof window === 'undefined') return;
  try {
    const dayKey = getLocalDayKey();
    const rawMode = String(meta.mode || 'practice').toLowerCase();
    const safeMode = ['arasaka_tower', 'ranked_bo3', 'practice', 'pvp'].includes(rawMode)
      ? rawMode
      : 'practice';

    const payload = {
      date: dayKey,
      updatedAtMs: Date.now()
    };

    if (eventType === 'match_start') {
      payload.matchesStarted = increment(1);
      payload.modes = { [safeMode]: increment(1) };
    } else if (eventType === 'match_finish') {
      payload.matchesFinished = increment(1);
      if (meta.towerConquered) {
        payload.towerConquests = increment(1);
      }
    } else if (eventType === 'pvp_room_create') {
      payload.pvpRoomsCreated = increment(1);
    } else {
      return;
    }

    const ref = doc(db, DAILY_COL, dayKey);
    await setDoc(ref, payload, { merge: true });
  } catch {
    // Fallo silencioso
  }
}

/**
 * Lee el resumen completo para la pestaña 📊 ESTADÍSTICAS en `/admin`.
 */
export async function fetchAdminMetricsSummary(maxDays = 30) {
  const result = {
    dailyDocs: [],
    metricsPermissionError: false,
    live: {
      rankedPlayers: 0,
      totalRankedGames: 0,
      totalTowerConquestsLeaderboard: 0,
      pvpOnlineNow: 0,
      pvpActiveRooms: 0,
      pvpPlayingRooms: 0,
      openBugs: 0
    }
  };

  // 1. Serie diaria `site_metrics_daily`
  try {
    const snap = await getDocs(collection(db, DAILY_COL));
    const byDate = {};
    snap.forEach((d) => {
      const data = d.data() || {};
      const key = data.date || d.id;
      byDate[key] = { id: d.id, date: key, ...data };
    });

    const days = [];
    const today = new Date();
    for (let i = maxDays - 1; i >= 0; i--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - i);
      const key = getLocalDayKey(dt);
      days.push(
        byDate[key] || {
          date: key,
          pageViews: 0,
          uniqueVisitors: 0,
          simVisitors: 0,
          matchesStarted: 0,
          matchesFinished: 0,
          towerConquests: 0,
          pvpRoomsCreated: 0,
          pages: {},
          sources: {},
          devices: {},
          modes: {}
        }
      );
    }
    result.dailyDocs = days;
  } catch (err) {
    console.warn('No se pudo leer site_metrics_daily:', err);
    result.metricsPermissionError = true;
  }

  // 2. Resumen Ranking Night City (`simulator_leaderboard`)
  try {
    const lbSnap = await getDocs(collection(db, 'simulator_leaderboard'));
    const curSeason = CURRENT_RANKING_SEASON.id;
    let rankedPlayers = 0;
    let totalRankedGames = 0;
    let totalTowerConquests = 0;
    lbSnap.forEach((d) => {
      const data = d.data() || {};
      const isCur = data.seasonId === curSeason || (!data.seasonId && curSeason === 'beta-0');
      if (!isCur) return;
      rankedPlayers += 1;
      totalRankedGames += (Number(data.wins) || 0) + (Number(data.losses) || 0);
      totalTowerConquests += Number(data.towerConquests) || 0;
    });
    result.live.rankedPlayers = rankedPlayers;
    result.live.totalRankedGames = totalRankedGames;
    result.live.totalTowerConquestsLeaderboard = totalTowerConquests;
  } catch {}

  // 3. Salas PvP activas y presencia online (si el admin ha iniciado sesión en Firebase o reglas abiertas)
  try {
    const now = Date.now();
    const roomsSnap = await getDocs(collection(db, 'pvp_rooms'));
    let activeRooms = 0;
    let playingRooms = 0;
    roomsSnap.forEach((d) => {
      const r = d.data() || {};
      const fresh = now - Number(r.updatedAtMs || 0) < 3 * 60 * 60 * 1000;
      if (!fresh || r.status === 'ABANDONED' || r.status === 'FINISHED') return;
      activeRooms += 1;
      if (r.status === 'PLAYING' || r.status === 'D20' || r.status === 'MULLIGAN') {
        playingRooms += 1;
      }
    });
    result.live.pvpActiveRooms = activeRooms;
    result.live.pvpPlayingRooms = playingRooms;
  } catch {}

  try {
    const now = Date.now();
    const presSnap = await getDocs(collection(db, 'pvp_presence'));
    let onlineNow = 0;
    presSnap.forEach((d) => {
      const p = d.data() || {};
      if (now - Number(p.lastSeenAt || 0) < 90_000) onlineNow += 1;
    });
    result.live.pvpOnlineNow = onlineNow;
  } catch {}

  try {
    const bugsSnap = await getDocs(collection(db, 'beta_bug_reports'));
    let openBugs = 0;
    bugsSnap.forEach((d) => {
      const b = d.data() || {};
      if ((b.status || 'open') === 'open') openBugs += 1;
    });
    result.live.openBugs = openBugs;
  } catch {}

  return result;
}
