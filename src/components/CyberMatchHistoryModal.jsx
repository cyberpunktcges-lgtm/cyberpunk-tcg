import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Clock,
  Crown,
  Film,
  Pause,
  Play,
  RefreshCw,
  SkipBack,
  SkipForward,
  Swords,
  Trophy,
  X
} from 'lucide-react';
import { getUserMatchHistory } from '../utils/firebase.js';

const CYBER_CLIP = 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)';
const CYBER_BTN = 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)';

const MODE_LABELS = {
  all: { label: 'TODAS', badge: 'ALL', color: '#0dfceb' },
  pvp: { label: 'ONLINE PVP', badge: 'PVP', color: '#c084fc' },
  ranked_bo3: { label: 'RANKED BO3', badge: 'RANKED', color: '#FCEE0A' },
  arasaka_tower: { label: 'TORRE ARASAKA', badge: 'TORRE', color: '#FF003C' },
  practice: { label: 'PRÁCTICA', badge: 'TESTEO', color: '#38bdf8' }
};

function formatDateShort(ms) {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export default function CyberMatchHistoryModal({ isOpen, onClose, currentUser }) {
  const [activeTab, setActiveTab] = useState('stats'); // 'stats' | 'history'
  const [modeFilter, setModeFilter] = useState('all');
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(false);

  // Estado del visor de replay interactivo
  const [replayMatch, setReplayMatch] = useState(null);
  const [replayStepIdx, setReplayStepIdx] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const list = await getUserMatchHistory(currentUser?.uid || null, 60);
      setMatches(Array.isArray(list) ? list : []);
    } catch {
      setMatches([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      setReplayMatch(null);
      setReplayPlaying(false);
      return;
    }
    loadHistory();
  }, [isOpen, currentUser?.uid]);

  // Reproducción automática del Replay (1.3s por turno)
  useEffect(() => {
    if (!replayPlaying || !replayMatch) return;
    const snaps = replayMatch.turnSnapshots || [];
    if (snaps.length <= 1) {
      setReplayPlaying(false);
      return;
    }
    const timer = window.setInterval(() => {
      setReplayStepIdx((prev) => {
        if (prev >= snaps.length - 1) {
          setReplayPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1300);
    return () => window.clearInterval(timer);
  }, [replayPlaying, replayMatch]);

  const filteredMatches = useMemo(() => {
    if (modeFilter === 'all') return matches;
    return matches.filter((m) => m.mode === modeFilter);
  }, [matches, modeFilter]);

  const stats = useMemo(() => {
    const total = filteredMatches.length;
    const wins = filteredMatches.filter((m) => m.result === 'WIN').length;
    const losses = total - wins;
    const winrate = total > 0 ? Math.round((wins / total) * 100) : 0;
    const avgTurns =
      total > 0
        ? (filteredMatches.reduce((acc, m) => acc + (Number(m.turns) || 1), 0) / total).toFixed(1)
        : '0.0';

    // Rachas (partidas ordenadas de más reciente a más antigua)
    let currentStreak = 0;
    let streakType = null;
    for (const m of filteredMatches) {
      if (!streakType) streakType = m.result;
      if (m.result === streakType) currentStreak += 1;
      else break;
    }
    let bestWinStreak = 0;
    let run = 0;
    for (let i = filteredMatches.length - 1; i >= 0; i -= 1) {
      if (filteredMatches[i].result === 'WIN') {
        run += 1;
        if (run > bestWinStreak) bestWinStreak = run;
      } else {
        run = 0;
      }
    }

    // Estadísticas por mazo
    const deckMap = new Map();
    filteredMatches.forEach((m) => {
      const key = m.playerDeckName || 'Tu Mazo';
      if (!deckMap.has(key)) {
        deckMap.set(key, {
          name: key,
          wins: 0,
          losses: 0,
          totalTurns: 0,
          legends: m.playerLegends || []
        });
      }
      const d = deckMap.get(key);
      if (m.result === 'WIN') d.wins += 1;
      else d.losses += 1;
      d.totalTurns += Number(m.turns) || 1;
      if ((!d.legends || d.legends.length === 0) && m.playerLegends?.length) {
        d.legends = m.playerLegends;
      }
    });
    const deckStats = Array.from(deckMap.values())
      .map((d) => {
        const g = d.wins + d.losses;
        return {
          ...d,
          games: g,
          winrate: g > 0 ? Math.round((d.wins / g) * 100) : 0,
          avgTurns: g > 0 ? (d.totalTurns / g).toFixed(1) : '0.0'
        };
      })
      .sort((a, b) => b.games - a.games || b.winrate - a.winrate);

    // Matchups contra Leyendas rivales
    const oppLegendMap = new Map();
    filteredMatches.forEach((m) => {
      const seen = new Set();
      (m.opponentLegends || []).forEach((leg) => {
        const name = leg?.name || '';
        if (!name || seen.has(name)) return;
        seen.add(name);
        if (!oppLegendMap.has(name)) {
          oppLegendMap.set(name, { name, image: leg.image || '', wins: 0, losses: 0 });
        }
        const entry = oppLegendMap.get(name);
        if (m.result === 'WIN') entry.wins += 1;
        else entry.losses += 1;
      });
    });
    const opponentLegendStats = Array.from(oppLegendMap.values())
      .map((l) => {
        const g = l.wins + l.losses;
        return { ...l, games: g, winrate: g > 0 ? Math.round((l.wins / g) * 100) : 0 };
      })
      .sort((a, b) => b.games - a.games || b.winrate - a.winrate);

    return {
      total,
      wins,
      losses,
      winrate,
      avgTurns,
      currentStreak,
      streakType,
      bestWinStreak,
      deckStats,
      opponentLegendStats
    };
  }, [filteredMatches]);

  if (!isOpen) return null;

  const openReplay = (match) => {
    setReplayMatch(match);
    setReplayStepIdx(0);
    setReplayPlaying(false);
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#04070f]/94 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 font-mono select-none"
      onClick={onClose}
    >
      <div
        style={{ clipPath: CYBER_CLIP }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-[#070b14] border-2 border-[#0dfceb] shadow-[0_0_60px_rgba(13,252,235,0.3)] flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <div className="px-4 py-3 bg-[#0b1222] border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0dfceb] block">
              // TELEMETRÍA PERSONAL NETRUNNER // {currentUser ? 'SINCRONIZADO EN LA NUBE' : 'CACHÉ LOCAL'}
            </span>
            <h2 className="text-sm sm:text-lg font-black text-white uppercase tracking-wider flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#FCEE0A]" />
              <span>HISTORIAL, REPLAYS Y ESTADÍSTICAS POR MAZO</span>
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadHistory}
              disabled={loading}
              className="p-2 rounded bg-black/70 border border-gray-700 hover:border-[#0dfceb] text-gray-300 hover:text-[#0dfceb] cursor-pointer"
              title="Actualizar datos"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded bg-black/70 border border-gray-700 hover:border-white text-gray-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Barra de Pestañas + Filtros por Modo */}
        {!replayMatch && (
          <div className="px-4 py-2.5 bg-[#090f1d] border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                style={{ clipPath: CYBER_BTN }}
                className={`px-3.5 py-1.5 text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'stats'
                    ? 'bg-[#0dfceb] text-black shadow-[0_0_16px_rgba(13,252,235,0.5)]'
                    : 'bg-black/70 border border-gray-700 text-gray-300 hover:border-[#0dfceb]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>ESTADÍSTICAS ({stats.total})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                style={{ clipPath: CYBER_BTN }}
                className={`px-3.5 py-1.5 text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer transition-all ${
                  activeTab === 'history'
                    ? 'bg-[#FCEE0A] text-black shadow-[0_0_16px_rgba(252,238,10,0.5)]'
                    : 'bg-black/70 border border-gray-700 text-gray-300 hover:border-[#FCEE0A]'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>HISTORIAL Y REPLAYS</span>
              </button>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {Object.entries(MODE_LABELS).map(([k, cfg]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setModeFilter(k)}
                  className={`px-2 py-1 rounded text-[9px] font-black uppercase cursor-pointer border transition-all ${
                    modeFilter === k
                      ? 'bg-white/15 border-white text-white'
                      : 'bg-black/50 border-white/10 text-gray-400 hover:text-white'
                  }`}
                >
                  {cfg.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Contenido Principal */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4 cyber-scrollbar">
          {replayMatch ? (() => {
            const snaps = replayMatch.turnSnapshots || [];
            const activeSnap = snaps[Math.min(replayStepIdx, Math.max(0, snaps.length - 1))] || null;
            const chronologicalLog = [...(replayMatch.actionLog || [])].reverse();
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0a101d] border border-[#FCEE0A]/50 p-3 rounded-lg">
                  <div>
                    <span className="text-[10px] font-black uppercase text-[#FCEE0A] block">
                      🎬 VISOR DE REPLAY · {MODE_LABELS[replayMatch.mode]?.label || replayMatch.mode.toUpperCase()} · {formatDateShort(replayMatch.createdAtMs)}
                    </span>
                    <div className="text-xs sm:text-sm font-black text-white">
                      {replayMatch.playerDeckName} <span className="text-[#FCEE0A]">VS</span> {replayMatch.opponentName} ({replayMatch.opponentDeckName})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReplayPlaying(false);
                      setReplayMatch(null);
                    }}
                    className="px-3 py-1.5 rounded bg-black border border-gray-600 hover:border-white text-xs font-black uppercase text-gray-200 cursor-pointer"
                  >
                    ← VOLVER AL HISTORIAL
                  </button>
                </div>

                {/* Timeline interactivo por turno */}
                {snaps.length > 0 && activeSnap && (
                  <div className="bg-[#090f1d] border border-[#0dfceb]/40 rounded-lg p-3 sm:p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-black text-[#0dfceb] uppercase">
                        TURNO {activeSnap.turn} · {activeSnap.activePlayer === 'player' ? 'TU TURNO' : `TURNO DE ${replayMatch.opponentName.toUpperCase()}`}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { setReplayPlaying(false); setReplayStepIdx(0); }}
                          className="p-1.5 bg-black border border-gray-700 hover:border-white rounded text-gray-300 cursor-pointer"
                          title="Ir al inicio"
                        >
                          <SkipBack className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplayPlaying((v) => !v)}
                          className="px-3 py-1.5 bg-[#0dfceb] text-black font-black text-[10px] uppercase rounded flex items-center gap-1 cursor-pointer"
                        >
                          {replayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{replayPlaying ? 'PAUSA' : 'REPRODUCIR'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setReplayPlaying(false); setReplayStepIdx(snaps.length - 1); }}
                          className="p-1.5 bg-black border border-gray-700 hover:border-white rounded text-gray-300 cursor-pointer"
                          title="Ir al final"
                        >
                          <SkipForward className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, snaps.length - 1)}
                      value={replayStepIdx}
                      onChange={(e) => {
                        setReplayPlaying(false);
                        setReplayStepIdx(Number(e.target.value));
                      }}
                      className="w-full accent-[#0dfceb] cursor-pointer"
                    />

                    <div className="grid grid-cols-2 gap-3 text-center">
                      <div className="bg-black/75 border border-[#0dfceb]/40 rounded p-2.5">
                        <div className="text-[10px] text-[#0dfceb] font-black uppercase">TÚ ({replayMatch.playerDeckName})</div>
                        <div className="text-lg font-black text-white mt-1">
                          🎲 {activeSnap.playerGigs}/7 Gigs · ⭐ {activeSnap.playerCred}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          Campo: {activeSnap.playerFieldCount} uds · Mano: {activeSnap.playerHandCount}
                        </div>
                      </div>
                      <div className="bg-black/75 border border-[#FF003C]/40 rounded p-2.5">
                        <div className="text-[10px] text-[#FF003C] font-black uppercase">{replayMatch.opponentName}</div>
                        <div className="text-lg font-black text-white mt-1">
                          🎲 {activeSnap.oppGigs}/7 Gigs · ⭐ {activeSnap.oppCred}
                        </div>
                        <div className="text-[10px] text-gray-400">
                          Campo: {activeSnap.oppFieldCount} uds
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Registro cronológico completo de la partida */}
                <div className="bg-black/80 border border-white/15 rounded-lg p-3 space-y-2">
                  <div className="text-[10px] font-black uppercase text-[#FCEE0A] flex items-center justify-between">
                    <span>📜 REGISTRO DE JUGADAS (ORDEN CRONOLÓGICO)</span>
                    <span className="text-gray-400">{chronologicalLog.length} eventos</span>
                  </div>
                  <div className="max-h-[300px] overflow-y-auto space-y-1 pr-1 cyber-scrollbar text-[11px] font-mono">
                    {chronologicalLog.length === 0 ? (
                      <div className="text-gray-500 py-6 text-center italic">Sin eventos registrados para esta partida.</div>
                    ) : (
                      chronologicalLog.map((line, idx) => (
                        <div
                          key={idx}
                          className={`px-2 py-1 rounded ${
                            line.includes('INICIO DE TURNO')
                              ? 'bg-[#0dfceb]/15 border-l-2 border-[#0dfceb] text-[#0dfceb] font-black mt-2'
                              : line.includes('ASALTO EXITOSO') || line.includes('VICTORIA')
                              ? 'bg-[#FCEE0A]/10 text-[#FCEE0A]'
                              : 'text-gray-300 border-b border-white/5'
                          }`}
                        >
                          {line}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            );
          })() : loading ? (
            <div className="py-16 text-center text-xs text-[#0dfceb] animate-pulse">
              Descargando historial de partidas y métricas de Night City...
            </div>
          ) : filteredMatches.length === 0 ? (
            <div className="py-16 text-center space-y-2 border border-dashed border-white/15 rounded-lg bg-black/40">
              <Trophy className="w-8 h-8 text-gray-600 mx-auto" />
              <p className="text-xs font-black uppercase text-gray-300">
                Aún no tienes partidas registradas en esta categoría
              </p>
              <p className="text-[11px] text-gray-500 font-sans max-w-md mx-auto">
                Al terminar cualquier partida contra la IA, Torre Arasaka o Online PvP, se guardará automáticamente tu replay, winrate por mazo y estadísticas contra Leyendas rivales.
              </p>
            </div>
          ) : activeTab === 'stats' ? (
            <div className="space-y-4">
              {/* KPIs Globales */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-[#0a101d] border border-[#0dfceb]/40 rounded-lg p-3">
                  <span className="text-[9px] text-gray-400 font-bold uppercase block">WINRATE GLOBAL</span>
                  <span className="text-2xl font-black text-[#0dfceb]">{stats.winrate}%</span>
                  <span className="text-[10px] text-gray-300 block">{stats.wins}V - {stats.losses}D ({stats.total} partidas)</span>
                </div>
                <div className="bg-[#0a101d] border border-[#FCEE0A]/40 rounded-lg p-3">
                  <span className="text-[9px] text-gray-400 font-bold uppercase block">RACHA ACTUAL</span>
                  <span className={`text-2xl font-black ${stats.streakType === 'WIN' ? 'text-[#00FF9C]' : 'text-[#FF003C]'}`}>
                    {stats.currentStreak}{stats.streakType === 'WIN' ? 'V 🔥' : stats.streakType === 'LOSS' ? 'D' : ''}
                  </span>
                  <span className="text-[10px] text-gray-300 block">Mejor racha: {stats.bestWinStreak} victorias</span>
                </div>
                <div className="bg-[#0a101d] border border-white/15 rounded-lg p-3">
                  <span className="text-[9px] text-gray-400 font-bold uppercase block">DURACIÓN MEDIA</span>
                  <span className="text-2xl font-black text-white">{stats.avgTurns}</span>
                  <span className="text-[10px] text-gray-300 block">Turnos por partida</span>
                </div>
                <div className="bg-[#0a101d] border border-[#c084fc]/40 rounded-lg p-3">
                  <span className="text-[9px] text-gray-400 font-bold uppercase block">MAZOS JUGADOS</span>
                  <span className="text-2xl font-black text-[#c084fc]">{stats.deckStats.length}</span>
                  <span className="text-[10px] text-gray-300 block">Arquetipos registrados</span>
                </div>
              </div>

              {/* Estadísticas por Mazo */}
              <div className="bg-[#090e1a] border border-white/15 rounded-lg p-3 space-y-2.5">
                <div className="text-xs font-black uppercase text-[#FCEE0A] flex items-center gap-1.5 border-b border-white/10 pb-2">
                  <Swords className="w-4 h-4" />
                  <span>RENDIMIENTO POR MAZO</span>
                </div>
                <div className="space-y-2">
                  {stats.deckStats.map((d) => (
                    <div
                      key={d.name}
                      className="bg-black/70 border border-white/10 rounded p-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="flex -space-x-2 shrink-0">
                          {(d.legends || []).slice(0, 3).map((l, idx) => (
                            <div
                              key={`${d.name}-leg-${idx}`}
                              className="w-7 h-9 rounded border border-[#FCEE0A]/60 overflow-hidden bg-black"
                              title={l.name}
                            >
                              {l.image && <img src={l.image} alt={l.name} className="w-full h-full object-cover" />}
                            </div>
                          ))}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-black text-white truncate">{d.name}</div>
                          <div className="text-[10px] text-gray-400">
                            {d.games} partidas · Media {d.avgTurns} turnos
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="w-24 h-2 bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full ${d.winrate >= 50 ? 'bg-[#00FF9C]' : 'bg-[#FF003C]'}`}
                            style={{ width: `${d.winrate}%` }}
                          />
                        </div>
                        <div className="text-right w-20">
                          <span className={`text-xs font-black ${d.winrate >= 50 ? 'text-[#00FF9C]' : 'text-[#FF003C]'}`}>
                            {d.winrate}%
                          </span>
                          <span className="text-[10px] text-gray-400 block">
                            {d.wins}V - {d.losses}D
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Matchups contra Leyendas Rivales */}
              {stats.opponentLegendStats.length > 0 && (
                <div className="bg-[#090e1a] border border-white/15 rounded-lg p-3 space-y-2.5">
                  <div className="text-xs font-black uppercase text-[#0dfceb] flex items-center gap-1.5 border-b border-white/10 pb-2">
                    <Crown className="w-4 h-4" />
                    <span>MATCHUPS CONTRA LEYENDAS RIVALES</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {stats.opponentLegendStats.slice(0, 12).map((leg) => (
                      <div
                        key={leg.name}
                        className="flex items-center justify-between gap-2 bg-black/70 border border-white/10 rounded p-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {leg.image && (
                            <img
                              src={leg.image}
                              alt={leg.name}
                              className="w-7 h-10 object-cover rounded border border-white/20 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-white truncate">{leg.name}</div>
                            <div className="text-[9px] text-gray-400">
                              {leg.wins}V - {leg.losses}D ({leg.games}x)
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-black shrink-0 ${
                            leg.winrate >= 50 ? 'text-[#00FF9C]' : 'text-[#FF003C]'
                          }`}
                        >
                          {leg.winrate}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Lista de Historial + Botón Replay */
            <div className="space-y-2">
              {filteredMatches.map((m) => {
                const modeMeta = MODE_LABELS[m.mode] || MODE_LABELS.practice;
                const isWin = m.result === 'WIN';
                return (
                  <div
                    key={m.id}
                    className={`bg-[#090e1a] border rounded-lg p-3 flex flex-wrap items-center justify-between gap-3 ${
                      isWin ? 'border-[#00FF9C]/40' : 'border-[#FF003C]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className={`px-2 py-1 rounded font-black text-[10px] uppercase shrink-0 ${
                          isWin
                            ? 'bg-[#00FF9C]/20 border border-[#00FF9C] text-[#00FF9C]'
                            : 'bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C]'
                        }`}
                      >
                        {isWin ? '🏆 WIN' : '💀 LOSS'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-black border"
                            style={{ borderColor: modeMeta.color, color: modeMeta.color }}
                          >
                            {modeMeta.badge}
                          </span>
                          <span className="text-xs font-black text-white truncate">
                            {m.playerDeckName}
                          </span>
                          <span className="text-[10px] text-[#FCEE0A] font-black">vs</span>
                          <span className="text-xs font-bold text-gray-300 truncate">
                            {m.opponentName} ({m.opponentDeckName})
                          </span>
                        </div>
                        <div className="text-[10px] text-gray-400 flex items-center gap-2 flex-wrap mt-0.5">
                          <span>🎲 Gigs {m.finalPlayerGigs}-{m.finalOppGigs}</span>
                          <span>·</span>
                          <span>⭐ Cred {m.finalPlayerCred}-{m.finalOppCred}</span>
                          <span>·</span>
                          <span className="flex items-center gap-0.5">
                            <Clock className="w-3 h-3" /> {m.turns} turnos
                          </span>
                          <span>·</span>
                          <span>{formatDateShort(m.createdAtMs)}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => openReplay(m)}
                      style={{ clipPath: CYBER_BTN }}
                      className="px-3 py-2 bg-[#0dfceb]/15 hover:bg-[#0dfceb] border border-[#0dfceb] text-[#0dfceb] hover:text-black font-black text-[10px] uppercase flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>VER REPLAY</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
