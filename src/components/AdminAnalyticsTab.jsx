import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  RefreshCw,
  Users,
  Gamepad2,
  Trophy,
  Globe,
  Smartphone,
  Monitor,
  Copy,
  Check,
  AlertTriangle,
  Share2,
  Swords
} from 'lucide-react';
import { fetchAdminMetricsSummary } from '../utils/siteMetrics.js';

const SOURCE_META = {
  instagram: { label: 'Instagram', color: '#E1306C', emoji: '📸' },
  whatsapp: { label: 'WhatsApp', color: '#25D366', emoji: '💬' },
  x: { label: 'X (Twitter)', color: '#ffffff', emoji: '𝕏' },
  discord: { label: 'Discord', color: '#5865F2', emoji: '🎮' },
  google: { label: 'Google / Buscador', color: '#00F0FF', emoji: '🔍' },
  tiktok: { label: 'TikTok', color: '#ff2d55', emoji: '🎵' },
  youtube: { label: 'YouTube', color: '#FF003C', emoji: '▶️' },
  facebook: { label: 'Facebook', color: '#3b82f6', emoji: '📘' },
  reddit: { label: 'Reddit', color: '#ff7b00', emoji: '👽' },
  other: { label: 'Otros enlaces', color: '#a855f7', emoji: '🔗' },
  direct: { label: 'Directo / Favoritos', color: '#FCEE0A', emoji: '⚡' }
};

const MODE_META = {
  arasaka_tower: { label: 'Torre Arasaka (11 Pisos)', color: '#FF003C', emoji: '🗼' },
  ranked_bo3: { label: 'Ranked BO3 (Suizo)', color: '#FCEE0A', emoji: '🏆' },
  pvp: { label: 'Multijugador Online 1v1', color: '#c084fc', emoji: '🌐' },
  practice: { label: 'Modo Testeo / Práctica', color: '#00F0FF', emoji: '🧪' }
};

const PAGE_META = {
  simulador: { label: '/simulador (Simulador TCG)', color: '#00F0FF' },
  inicio: { label: '/ (Portada)', color: '#FCEE0A' },
  mazos: { label: '/mazos (Mazos del Meta)', color: '#FF003C' },
  cartas: { label: '/cartas (Base de Cartas)', color: '#a855f7' },
  noticias: { label: '/noticias (Noticias)', color: '#00FF9C' },
  torneos: { label: '/torneos (Torneos)', color: '#ff7b00' }
};

const UTM_PRESETS = [
  {
    id: 'ig_bio',
    label: '📸 Bio de Instagram → Simulador',
    url: 'https://cyberpunktcg.es/simulador?utm_source=instagram&utm_medium=bio'
  },
  {
    id: 'ig_story',
    label: '⚡ Stories / Reels Instagram → Simulador',
    url: 'https://cyberpunktcg.es/simulador?utm_source=instagram&utm_medium=story'
  },
  {
    id: 'ig_web',
    label: '📰 Instagram → Portada / Noticias',
    url: 'https://cyberpunktcg.es/?utm_source=instagram&utm_medium=post'
  },
  {
    id: 'wa_share',
    label: '💬 WhatsApp / Grupos → Simulador',
    url: 'https://cyberpunktcg.es/simulador?utm_source=whatsapp&utm_medium=grupo'
  },
  {
    id: 'discord',
    label: '🎮 Discord → Simulador',
    url: 'https://cyberpunktcg.es/simulador?utm_source=discord&utm_medium=canal'
  }
];

export default function AdminAnalyticsTab({ onNotify }) {
  const [loading, setLoading] = useState(true);
  const [rangeDays, setRangeDays] = useState(7); // 1 | 7 | 30
  const [chartMetric, setChartMetric] = useState('visits'); // 'visits' | 'matches' | 'instagram'
  const [copiedId, setCopiedId] = useState('');
  const [data, setData] = useState({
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
  });

  const loadMetrics = async () => {
    setLoading(true);
    try {
      const res = await fetchAdminMetricsSummary(30);
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMetrics();
  }, []);

  const slicedDays = useMemo(() => {
    const all = data.dailyDocs || [];
    if (rangeDays === 1) return all.slice(-1);
    if (rangeDays === 7) return all.slice(-7);
    return all;
  }, [data.dailyDocs, rangeDays]);

  const totals = useMemo(() => {
    let pageViews = 0;
    let uniqueVisitors = 0;
    let simVisitors = 0;
    let matchesStarted = 0;
    let matchesFinished = 0;
    let towerConquests = 0;
    let pvpRoomsCreated = 0;
    const sources = {};
    const modes = {};
    const pages = {};
    const devices = { mobile: 0, desktop: 0 };

    for (const day of slicedDays) {
      pageViews += Number(day.pageViews) || 0;
      uniqueVisitors += Number(day.uniqueVisitors) || 0;
      simVisitors += Number(day.simVisitors) || 0;
      matchesStarted += Number(day.matchesStarted) || 0;
      matchesFinished += Number(day.matchesFinished) || 0;
      towerConquests += Number(day.towerConquests) || 0;
      pvpRoomsCreated += Number(day.pvpRoomsCreated) || 0;

      for (const [k, v] of Object.entries(day.sources || {})) {
        sources[k] = (sources[k] || 0) + (Number(v) || 0);
      }
      for (const [k, v] of Object.entries(day.modes || {})) {
        modes[k] = (modes[k] || 0) + (Number(v) || 0);
      }
      for (const [k, v] of Object.entries(day.pages || {})) {
        pages[k] = (pages[k] || 0) + (Number(v) || 0);
      }
      devices.mobile += Number(day.devices?.mobile) || 0;
      devices.desktop += Number(day.devices?.desktop) || 0;
    }

    const totalSources = Object.values(sources).reduce((a, b) => a + b, 0);
    const totalModes = Object.values(modes).reduce((a, b) => a + b, 0);
    const totalPages = Object.values(pages).reduce((a, b) => a + b, 0);
    const totalDevices = devices.mobile + devices.desktop;
    const instagramVisits = sources.instagram || 0;
    const instagramPct = totalSources > 0 ? Math.round((instagramVisits / totalSources) * 100) : 0;

    return {
      pageViews,
      uniqueVisitors,
      simVisitors,
      matchesStarted,
      matchesFinished,
      towerConquests,
      pvpRoomsCreated,
      sources,
      modes,
      pages,
      devices,
      totalSources,
      totalModes,
      totalPages,
      totalDevices,
      instagramVisits,
      instagramPct
    };
  }, [slicedDays]);

  const sortedSources = useMemo(() => {
    return Object.entries(totals.sources)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [totals.sources]);

  const sortedPages = useMemo(() => {
    return Object.entries(totals.pages)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1]);
  }, [totals.pages]);

  const chartDays = useMemo(() => {
    return (data.dailyDocs || []).slice(rangeDays === 30 ? -30 : -14);
  }, [data.dailyDocs, rangeDays]);

  const chartMax = useMemo(() => {
    let maxVal = 1;
    for (const d of chartDays) {
      const v =
        chartMetric === 'visits'
          ? Number(d.uniqueVisitors || d.pageViews || 0)
          : chartMetric === 'matches'
          ? Number(d.matchesStarted || 0)
          : Number(d.sources?.instagram || 0);
      if (v > maxVal) maxVal = v;
    }
    return maxVal;
  }, [chartDays, chartMetric]);

  const handleCopyUtm = async (preset) => {
    try {
      await navigator.clipboard.writeText(preset.url);
      setCopiedId(preset.id);
      if (onNotify) onNotify(`Enlace rastreable copiado: ${preset.label}`);
      setTimeout(() => setCopiedId(''), 2200);
    } catch {}
  };

  return (
    <div className="space-y-6 font-mono">
      {/* Cabecera + Filtros de Rango */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-black uppercase text-[#00F0FF] flex items-center gap-2">
            <BarChart3 className="w-5 h-5" />
            <span>TELEMETRÍA WEB, REDES Y SIMULADOR</span>
          </h2>
          <p className="text-xs text-gray-400 mt-0.5 font-sans">
            Actividad diaria agregada en Firestore (sin cookies). Mide visitas, impacto de Instagram y partidas reales por modo.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {[
            { days: 1, label: 'HOY' },
            { days: 7, label: '7 DÍAS' },
            { days: 30, label: '30 DÍAS' }
          ].map((opt) => (
            <button
              key={opt.days}
              type="button"
              onClick={() => setRangeDays(opt.days)}
              className={`px-3 py-1.5 text-xs font-black uppercase border cursor-pointer transition-colors ${
                rangeDays === opt.days
                  ? 'bg-[#FCEE0A] border-[#FCEE0A] text-[#070a10]'
                  : 'bg-black border-gray-800 text-gray-400 hover:text-white hover:border-[#00F0FF]'
              }`}
            >
              {opt.label}
            </button>
          ))}
          <button
            type="button"
            disabled={loading}
            onClick={loadMetrics}
            className="px-3 py-1.5 bg-black border border-[#00F0FF]/60 hover:bg-[#00F0FF] text-[#00F0FF] hover:text-black text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>ACTUALIZAR</span>
          </button>
        </div>
      </div>

      {/* Aviso si falta activar la regla de Firestore para site_metrics_daily */}
      {data.metricsPermissionError && (
        <div className="p-4 bg-[#FF003C]/10 border-2 border-[#FF003C] space-y-2">
          <div className="flex items-center gap-2 text-[#FF003C] font-black text-xs uppercase">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Falta añadir la colección `site_metrics_daily` en tus Reglas de Firestore</span>
          </div>
          <p className="text-xs text-gray-300 font-sans">
            Pega este bloque en Firebase Console → Firestore Database → Reglas (antes del bloqueo final) y pulsa Publicar:
          </p>
          <pre className="bg-black border border-gray-800 p-3 text-[11px] text-[#00F0FF] overflow-x-auto">
{`match /site_metrics_daily/{dayId} {
  allow read, create, update: if true;
  allow delete: if false;
}`}
          </pre>
        </div>
      )}

      {/* 6 TARJETAS KPI PRINCIPALES */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-[#000000] border border-[#00F0FF]/50 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase">
            <span>VISITANTES ÚNICOS</span>
            <Users className="w-3.5 h-3.5 text-[#00F0FF]" />
          </div>
          <div className="text-2xl font-black text-white">{totals.uniqueVisitors}</div>
          <div className="text-[10px] text-[#00F0FF]">{totals.pageViews} páginas vistas</div>
        </div>

        <div className="bg-[#000000] border border-[#FCEE0A]/60 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase">
            <span>JUGADORES SIM</span>
            <Gamepad2 className="w-3.5 h-3.5 text-[#FCEE0A]" />
          </div>
          <div className="text-2xl font-black text-[#FCEE0A]">{totals.simVisitors}</div>
          <div className="text-[10px] text-gray-400">
            {totals.pages.simulador || 0} entradas al sim
          </div>
        </div>

        <div className="bg-[#000000] border border-[#00FF9C]/50 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase">
            <span>PARTIDAS JUGADAS</span>
            <Swords className="w-3.5 h-3.5 text-[#00FF9C]" />
          </div>
          <div className="text-2xl font-black text-[#00FF9C]">{totals.matchesStarted}</div>
          <div className="text-[10px] text-gray-400">
            {totals.matchesFinished} terminadas
          </div>
        </div>

        <div className="bg-[#000000] border border-[#E1306C]/70 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase">
            <span>DESDE INSTAGRAM</span>
            <Share2 className="w-3.5 h-3.5 text-[#E1306C]" />
          </div>
          <div className="text-2xl font-black text-[#E1306C]">{totals.instagramVisits}</div>
          <div className="text-[10px] text-gray-400">
            {totals.instagramPct}% del tráfico
          </div>
        </div>

        <div className="bg-[#000000] border border-[#FF003C]/50 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase">
            <span>RANKING / TORRE</span>
            <Trophy className="w-3.5 h-3.5 text-[#FCEE0A]" />
          </div>
          <div className="text-2xl font-black text-white">{data.live.rankedPlayers}</div>
          <div className="text-[10px] text-[#FCEE0A]">
            🗼 {data.live.totalTowerConquestsLeaderboard} conquistas 11/11
          </div>
        </div>

        <div className="bg-[#000000] border border-[#c084fc]/60 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-gray-400 uppercase">
            <span>PVP ONLINE</span>
            <Globe className="w-3.5 h-3.5 text-[#c084fc]" />
          </div>
          <div className="text-2xl font-black text-[#c084fc]">{totals.pvpRoomsCreated}</div>
          <div className="text-[10px] text-gray-400">
            salas creadas ({data.live.pvpActiveRooms} activas)
          </div>
        </div>
      </div>

      {/* GRÁFICA DIARIA DE ACTIVIDAD */}
      <div className="bg-[#000000] border border-gray-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-black uppercase text-white tracking-wider">
            EVOLUCIÓN DIARIA ({chartDays.length} DÍAS)
          </h3>
          <div className="flex items-center gap-1.5">
            {[
              { id: 'visits', label: 'Visitantes', color: '#00F0FF' },
              { id: 'matches', label: 'Partidas Simulador', color: '#00FF9C' },
              { id: 'instagram', label: 'Tráfico Instagram', color: '#E1306C' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setChartMetric(m.id)}
                className={`px-2.5 py-1 text-[10px] font-black uppercase border cursor-pointer transition-colors ${
                  chartMetric === m.id
                    ? 'text-black border-transparent'
                    : 'bg-[#070a10] border-gray-800 text-gray-400 hover:text-white'
                }`}
                style={chartMetric === m.id ? { backgroundColor: m.color } : undefined}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-44 flex items-end gap-1.5 pt-6 pb-1 px-1 border-b border-gray-800">
          {chartDays.map((d) => {
            const val =
              chartMetric === 'visits'
                ? Number(d.uniqueVisitors || d.pageViews || 0)
                : chartMetric === 'matches'
                ? Number(d.matchesStarted || 0)
                : Number(d.sources?.instagram || 0);
            const pct = val > 0 ? Math.max(8, Math.round((val / chartMax) * 100)) : 2;
            const barColor =
              chartMetric === 'visits'
                ? '#00F0FF'
                : chartMetric === 'matches'
                ? '#00FF9C'
                : '#E1306C';
            const shortDay = String(d.date || '').slice(5); // MM-DD
            return (
              <div
                key={d.date}
                className="flex-1 h-full flex flex-col items-center justify-end gap-1 group min-w-0"
                title={`${d.date}: ${val} (${d.pageViews || 0} vistas · ${d.matchesStarted || 0} partidas · ${d.sources?.instagram || 0} Instagram)`}
              >
                <span className="text-[9px] font-black text-gray-300 opacity-75 group-hover:opacity-100">
                  {val > 0 ? val : ''}
                </span>
                <div
                  className="w-full max-w-[34px] rounded-t transition-all duration-300"
                  style={{
                    height: `${pct}%`,
                    backgroundColor: val > 0 ? barColor : 'rgba(255,255,255,0.06)',
                    boxShadow: val > 0 ? `0 0 12px ${barColor}55` : 'none'
                  }}
                />
                <span className="text-[8px] text-gray-500 truncate max-w-full">{shortDay}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* DESGLOSES 2x2: REDES | MODOS SIMULADOR | PÁGINAS | DISPOSITIVOS & ENLACES UTM */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* 1. ORIGEN DEL TRÁFICO (REDES SOCIALES) */}
        <div className="bg-[#000000] border border-gray-800 p-4 space-y-3">
          <h3 className="text-xs font-black uppercase text-[#E1306C] tracking-wider">
            📣 ORIGEN DEL TRÁFICO (REDES SOCIALES)
          </h3>
          {sortedSources.length === 0 ? (
            <p className="text-xs text-gray-500 italic py-4 font-sans">
              Aún no hay visitas registradas en este periodo. Cuando publiques tus enlaces UTM en Instagram/WhatsApp aparecerán aquí al instante.
            </p>
          ) : (
            <div className="space-y-2.5">
              {sortedSources.map(([key, count]) => {
                const meta = SOURCE_META[key] || SOURCE_META.other;
                const pct = totals.totalSources > 0 ? Math.round((count / totals.totalSources) * 100) : 0;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-200 font-bold">
                        {meta.emoji} {meta.label}
                      </span>
                      <span className="font-black text-white">
                        {count} <span className="text-gray-500 text-[10px]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-2 bg-gray-900 overflow-hidden">
                      <div
                        className="h-full transition-all"
                        style={{ width: `${Math.max(4, pct)}%`, backgroundColor: meta.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. PARTIDAS POR MODO DEL SIMULADOR */}
        <div className="bg-[#000000] border border-gray-800 p-4 space-y-3">
          <h3 className="text-xs font-black uppercase text-[#FCEE0A] tracking-wider">
            🎮 PARTIDAS POR MODO DEL SIMULADOR
          </h3>
          <div className="space-y-2.5">
            {Object.entries(MODE_META).map(([key, meta]) => {
              const count = totals.modes[key] || 0;
              const pct = totals.totalModes > 0 ? Math.round((count / totals.totalModes) * 100) : 0;
              return (
                <div key={key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-gray-200 font-bold">
                      {meta.emoji} {meta.label}
                    </span>
                    <span className="font-black text-white">
                      {count} <span className="text-gray-500 text-[10px]">({pct}%)</span>
                    </span>
                  </div>
                  <div className="h-2 bg-gray-900 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${count > 0 ? Math.max(4, pct) : 0}%`,
                        backgroundColor: meta.color
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="pt-2 border-t border-gray-900 flex items-center justify-between text-[11px] text-gray-400">
            <span>Conquistas Torre Arasaka (en rango):</span>
            <strong className="text-[#FCEE0A]">🗼 {totals.towerConquests}</strong>
          </div>
        </div>

        {/* 3. PÁGINAS MÁS VISITADAS + DISPOSITIVOS */}
        <div className="bg-[#000000] border border-gray-800 p-4 space-y-4">
          <div className="space-y-2.5">
            <h3 className="text-xs font-black uppercase text-[#00F0FF] tracking-wider">
              📄 SECCIONES MÁS VISITADAS
            </h3>
            {sortedPages.length === 0 ? (
              <p className="text-xs text-gray-500 italic py-2 font-sans">Sin datos todavía.</p>
            ) : (
              sortedPages.map(([key, count]) => {
                const meta = PAGE_META[key] || { label: `/${key}`, color: '#9ca3af' };
                const pct = totals.totalPages > 0 ? Math.round((count / totals.totalPages) * 100) : 0;
                return (
                  <div key={key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-200">{meta.label}</span>
                      <span className="font-black text-white">
                        {count} <span className="text-gray-500 text-[10px]">({pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 bg-gray-900 overflow-hidden">
                      <div
                        className="h-full"
                        style={{ width: `${Math.max(4, pct)}%`, backgroundColor: meta.color }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="pt-3 border-t border-gray-800 grid grid-cols-2 gap-3">
            <div className="bg-[#070a10] border border-gray-800 p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-gray-300">
                <Smartphone className="w-4 h-4 text-[#00F0FF]" />
                <span>Móvil</span>
              </div>
              <span className="font-black text-sm text-white">
                {totals.totalDevices > 0 ? Math.round((totals.devices.mobile / totals.totalDevices) * 100) : 0}%
              </span>
            </div>
            <div className="bg-[#070a10] border border-gray-800 p-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-gray-300">
                <Monitor className="w-4 h-4 text-[#FCEE0A]" />
                <span>PC / Portátil</span>
              </div>
              <span className="font-black text-sm text-white">
                {totals.totalDevices > 0 ? Math.round((totals.devices.desktop / totals.totalDevices) * 100) : 0}%
              </span>
            </div>
          </div>
        </div>

        {/* 4. ENLACES RASTREABLES LISTOS PARA INSTAGRAM / REDES */}
        <div className="bg-[#000000] border border-[#FCEE0A]/40 p-4 space-y-3">
          <div>
            <h3 className="text-xs font-black uppercase text-[#FCEE0A] tracking-wider">
              🔗 ENLACES RASTREABLES PARA TUS REDES (COPIAR EN 1 CLIC)
            </h3>
            <p className="text-[11px] text-gray-400 font-sans mt-0.5">
              Pega estos enlaces en tu Bio de Instagram, Stories, WhatsApp o Discord para saber con exactitud cuánta gente trae cada red.
            </p>
          </div>
          <div className="space-y-2">
            {UTM_PRESETS.map((preset) => (
              <div
                key={preset.id}
                className="p-2 bg-[#070a10] border border-gray-800 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-white block truncate">{preset.label}</span>
                  <span className="text-[10px] text-[#00F0FF] block truncate">{preset.url}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyUtm(preset)}
                  className="px-2.5 py-1.5 bg-black border border-[#FCEE0A]/60 hover:bg-[#FCEE0A] text-[#FCEE0A] hover:text-black text-[10px] font-black uppercase flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                >
                  {copiedId === preset.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedId === preset.id ? 'OK' : 'COPIAR'}</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
