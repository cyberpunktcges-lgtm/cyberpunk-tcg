import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  Layers,
  Play,
  Crown,
  Flame,
  Bot,
  BookOpen,
  Bug,
  ArrowLeft,
  Sparkles,
  RefreshCw,
  Trash2,
  Edit3,
  Lock,
  BarChart3,
  ChevronRight,
  Award
} from 'lucide-react';
import CyberUserDropdown from './CyberUserDropdown.jsx';
import CyberCookieBanner from './CyberCookieBanner.jsx';
import { AvatarDisplay } from './CyberDeckSelectorModal.jsx';
import { getLeaderboardTop, saveUserTowerProgress } from '../utils/firebase.js';
import {
  CURRENT_RANKING_SEASON,
  BETA_FOUNDERS_HALL_OF_FAME,
  getBetaFounderBadge,
  BOT_DIFFICULTY_LEVELS,
  getRankForPoints,
  getUnlockedBotDifficulty,
  getBotDifficultyMeta,
  computeWinRate,
  resolvePublicNickname
} from '../utils/rankingSystem.js';
import { AVATARS } from '../data/avatars.js';
import {
  ARASAKA_TOWER_RIVALS,
  getTowerProgress,
  resetTowerRun
} from '../data/rankedTower.js';

const CYBER_CLIP =
  'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px))';
const CYBER_BUTTON =
  'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))';

const MODE_ARTS = {
  arasaka_tower: '/images/torre_arasaka.gif',
  pvp: '/images/pandart-studio-alt-cunningham-soulkiller-architect.webp',
  ranked_bo3: '/images/pandart-studio-goro-takemura-vengeful-bodyguard.webp',
  practice: '/images/pandart-studio-dum-dum-maelstrom-triggerman.webp',
  tutorial: '/images/pandart-studio-lucy-kushinada-fresh-beginnings.webp'
};

export default function CyberSimulatorLobby({
  currentUser,
  userProfile,
  userCloudDecks = [],
  userRankingStats = null,
  playerAvatar,
  selectedBotDifficulty = 1,
  onSelectBotDifficulty,
  resumableMatch = null, // { gameState, seriesState, playerDeckName, botDeckName }
  onResumeMatch,
  onDiscardSavedMatch,
  onOpenDeckSelector, // ('arasaka_tower' | 'ranked_bo3' | 'practice')
  onOpenPvpLobby,
  towerProgressVersion = 0,
  towerSyncStatus = 'guest',
  onForceSyncTower,
  onTowerProgressReset,
  onOpenLeaderboard,
  onOpenMatchHistory,
  onStartTutorial,
  onOpenMyDecks,
  onOpenProfile,
  onOpenAuthModal,
  onOpenRules,
  onOpenBugReport
}) {
  const [topRows, setTopRows] = useState([]);
  const [loadingTop, setLoadingTop] = useState(true);
  const [localTowerTick, setLocalTowerTick] = useState(0);

  const fetchTop = async () => {
    setLoadingTop(true);
    try {
      const list = await getLeaderboardTop(5);
      setTopRows(list);
    } catch {
      setTopRows([]);
    } finally {
      setLoadingTop(false);
    }
  };

  useEffect(() => {
    fetchTop();
  }, [userRankingStats?.points, userRankingStats?.wins]);

  const myWins = userRankingStats?.wins || 0;
  const myLosses = userRankingStats?.losses || 0;
  const myPoints = userRankingStats?.points || 0;
  const myStreak = userRankingStats?.currentStreak || 0;
  const myRank = getRankForPoints(myPoints);
  const myBotProg = getUnlockedBotDifficulty(myWins);
  const towerProgress = getTowerProgress(currentUser?.uid || null);
  void towerProgressVersion;
  void localTowerTick;
  const nextTowerRival = towerProgress.currentRival;
  const activeDiffMeta = getBotDifficultyMeta(selectedBotDifficulty);
  const publicNick = currentUser ? resolvePublicNickname(userProfile, currentUser) : 'Invitado';
  const myFounderBadge = currentUser ? getBetaFounderBadge(currentUser.uid, publicNick) : null;

  const handleResetTowerClick = (e) => {
    if (e) e.stopPropagation();
    if (
      !window.confirm(
        '¿Reiniciar tu escalada en «Conquista la Torre Arasaka» desde el Piso 1 (Pepe Najarro)? Tu historial de conquistas se conservará.'
      )
    ) {
      return;
    }
    const resetRes = resetTowerRun(currentUser?.uid || null);
    if (currentUser?.uid && resetRes?.saveData) {
      saveUserTowerProgress(currentUser.uid, resetRes.saveData);
    }
    setLocalTowerTick((v) => v + 1);
    if (onTowerProgressReset) onTowerProgressReset();
  };

  const resolveAvatar = (row) => {
    if (row?.avatarImage) return { image: row.avatarImage, name: row.nickname || 'V' };
    return AVATARS.find((a) => a.id === row?.avatarId) || AVATARS[0];
  };

  const posterCards = [
    {
      id: 'arasaka_tower',
      badge: towerProgress.isChampion
        ? `👑 TORRE CONQUISTADA ×${towerProgress.completions || 1}`
        : `PISO ${towerProgress.currentStage}/11 · +150 ⭐`,
      title: 'TORRE ARASAKA',
      subtitle: towerProgress.isChampion
        ? 'Modo Leyenda desbloqueado — desafía a los 11 jefes'
        : `Jefe actual: ${nextTowerRival.name} (${nextTowerRival.title})`,
      art: MODE_ARTS.arasaka_tower,
      accent: '#FF003C',
      span: 'lg:col-span-6 h-[270px] sm:h-[305px]',
      isTower: true,
      onClick: () => onOpenDeckSelector('arasaka_tower')
    },
    {
      id: 'pvp',
      badge: 'ONLINE 1v1 · BO3 + CHAT',
      title: 'MULTIJUGADOR PVP',
      subtitle: 'Salas públicas o privadas, banquillo de 7 cartas y espectadores en directo',
      art: MODE_ARTS.pvp,
      accent: '#c084fc',
      span: 'lg:col-span-6 h-[270px] sm:h-[305px]',
      onClick: () => onOpenPvpLobby && onOpenPvpLobby()
    },
    {
      id: 'ranked_bo3',
      badge: `RANKED SUIZO · +${activeDiffMeta.sweepPoints} ⭐`,
      title: 'RANKED BO3',
      subtitle: `Serie al mejor de 3 contra mazo Meta aleatorio (${activeDiffMeta.shortLabel})`,
      art: MODE_ARTS.ranked_bo3,
      accent: '#FCEE0A',
      span: 'lg:col-span-4 h-[245px] sm:h-[265px]',
      onClick: () => onOpenDeckSelector('ranked_bo3')
    },
    {
      id: 'practice',
      badge: 'TESTEO LIBRE · SIN RIESGO',
      title: 'PRÁCTICA VS IA',
      subtitle: 'Elige tu mazo, tu banquillo y el arquetipo rival exacto para entrenar',
      art: MODE_ARTS.practice,
      accent: '#0dfceb',
      span: 'lg:col-span-4 h-[245px] sm:h-[265px]',
      onClick: () => onOpenDeckSelector('practice')
    },
    {
      id: 'tutorial',
      badge: 'GUÍA INTERACTIVA · 3 TURNOS',
      title: 'APRENDE A JUGAR',
      subtitle: 'Domina Gigs, Eddies, Call, Blocker, [Quick] y Go Solo en 3 minutos',
      art: MODE_ARTS.tutorial,
      accent: '#00FF9C',
      span: 'lg:col-span-4 h-[245px] sm:h-[265px]',
      onClick: () => onStartTutorial && onStartTutorial()
    }
  ];

  return (
    <div className="min-h-[100dvh] bg-[#04060c] text-white font-mono relative overflow-x-hidden flex flex-col justify-between select-none">
      {/* Resplandor ambiental sutil */}
      <div className="pointer-events-none fixed -top-40 -left-40 w-[520px] h-[520px] rounded-full bg-[#0dfceb]/[0.06] blur-[140px] z-0" />
      <div className="pointer-events-none fixed -bottom-40 -right-40 w-[520px] h-[520px] rounded-full bg-[#FF003C]/[0.06] blur-[140px] z-0" />

      {/* Barra Superior Limpia */}
      <header className="relative z-30 border-b border-white/10 bg-[#05080f]/88 backdrop-blur-xl">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a
              href="/"
              className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-gray-200 hover:text-white text-xs font-bold uppercase flex items-center gap-1.5 transition-colors shrink-0"
              title="Volver al portal cyberpunktcg.es"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">PORTAL</span>
            </a>
            <div className="h-5 w-px bg-white/10 hidden sm:block" />
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0dfceb] shadow-[0_0_10px_#0dfceb] shrink-0" />
              <span className="font-black text-sm sm:text-base uppercase tracking-[0.12em] text-white truncate">
                CYBERPUNK TCG <span className="text-[#FCEE0A]">// SIMULADOR</span>
              </span>
              <span className="hidden md:inline px-2 py-0.5 rounded-sm bg-[#00FF9C]/15 border border-[#00FF9C]/50 text-[#00FF9C] text-[10px] font-black tracking-widest">
                {CURRENT_RANKING_SEASON.label} · LIVE
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-2">
            <a
              href="https://discord.gg/FMCHKEEP4"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded bg-[#5865F2]/20 hover:bg-[#5865F2] border border-[#5865F2]/60 hover:border-[#7983f5] text-[#c5cbff] hover:text-white text-xs font-black uppercase flex items-center gap-1.5 transition-all shadow-[0_0_12px_rgba(88,101,242,0.22)]"
              title="Únete al servidor de Discord de la comunidad para buscar rivales PvP, torneos y charlar"
            >
              <img
                src="/images/discord-logo.png"
                alt="Discord"
                className="w-4 h-4 rounded-sm object-contain shrink-0"
              />
              <span className="hidden md:inline">DISCORD</span>
            </a>

            <a
              href="/torneos"
              className="px-3 py-1.5 rounded bg-white/5 hover:bg-[#FCEE0A] border border-white/15 hover:border-[#FCEE0A] text-gray-100 hover:text-black text-xs font-black uppercase flex items-center gap-1.5 transition-colors"
              title="Torneos Comunitarios Online BO3"
            >
              <Trophy className="w-4 h-4 text-[#FCEE0A]" />
              <span className="hidden md:inline">TORNEOS</span>
            </a>

            {onOpenMatchHistory && (
              <button
                type="button"
                onClick={onOpenMatchHistory}
                className="px-3 py-1.5 rounded bg-white/5 hover:bg-[#0dfceb] border border-white/15 hover:border-[#0dfceb] text-gray-100 hover:text-black text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Historial de partidas, Replays y Estadísticas por mazo"
              >
                <BarChart3 className="w-4 h-4 text-[#0dfceb]" />
                <span className="hidden md:inline">HISTORIAL</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenRules}
              className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/15 border border-white/15 text-gray-200 hover:text-white text-xs font-bold uppercase flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden lg:inline">REGLAS</span>
            </button>

            <button
              type="button"
              onClick={onOpenBugReport}
              className="px-3 py-1.5 rounded bg-[#FF003C]/15 hover:bg-[#FF003C] border border-[#FF003C]/50 text-[#FF003C] hover:text-white text-xs font-black uppercase flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Reportar fallo de la Beta"
            >
              <Bug className="w-4 h-4" />
              <span className="hidden xl:inline">REPORTAR BUG</span>
            </button>

            <CyberUserDropdown
              currentUser={currentUser}
              userProfile={userProfile}
              userDecksCount={userCloudDecks.length}
              onOpenAuthModal={onOpenAuthModal}
              onOpenMyDecks={onOpenMyDecks}
              onOpenProfile={onOpenProfile}
              themeColor="#0dfceb"
            />
          </nav>
        </div>
      </header>

      {/* Contenido Principal — Arena Artes */}
      <main className="relative z-10 max-w-[1380px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 flex-1">
        {/* Banner de Partida en Curso si existe */}
        {resumableMatch && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ clipPath: CYBER_CLIP }}
            className="bg-[#071521]/95 border-2 border-[#0dfceb] px-4 py-3.5 shadow-[0_0_28px_rgba(13,252,235,0.25)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded bg-[#0dfceb]/15 border border-[#0dfceb] flex items-center justify-center text-[#0dfceb] shrink-0">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <div className="min-w-0">
                <span className="text-xs font-black uppercase text-[#0dfceb] block">
                  ⚡ PARTIDA EN CURSO GUARDADA · TURNO {resumableMatch.gameState?.turnNumber || 1}
                </span>
                <span className="text-sm text-gray-200 font-sans truncate block">
                  {resumableMatch.playerDeckName} <strong className="text-[#FCEE0A]">VS</strong> {resumableMatch.botDeckName}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onResumeMatch}
                style={{ clipPath: CYBER_BUTTON }}
                className="px-5 py-2.5 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-wider cursor-pointer transition-colors"
              >
                ▶ REANUDAR PARTIDA
              </button>
              <button
                type="button"
                onClick={onDiscardSavedMatch}
                className="p-2.5 rounded bg-black/70 hover:bg-[#FF003C] border border-white/15 text-gray-300 hover:text-white cursor-pointer transition-colors"
                title="Descartar partida guardada"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* Cabecera Hero */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
          <div className="space-y-1">
            <span className="text-xs sm:text-sm font-black uppercase tracking-[0.22em] text-[#FCEE0A] block">
              NIGHT CITY COMBAT ARENA · SET 01
            </span>
            <h1 className="text-3xl sm:text-5xl font-black uppercase tracking-tight text-white leading-none">
              ELIGE TU <span className="text-[#0dfceb]">CONTRATO</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenMyDecks}
              className="px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-black text-white uppercase cursor-pointer flex items-center gap-2 transition-colors"
            >
              <Layers className="w-4 h-4 text-[#FCEE0A]" />
              <span>MIS MAZOS ({userCloudDecks.length})</span>
            </button>
            <a
              href="/cartas"
              className="px-4 py-2.5 rounded-lg bg-white/[0.06] hover:bg-white/15 border border-white/15 text-xs sm:text-sm font-black text-white uppercase flex items-center gap-2 transition-colors"
            >
              <Edit3 className="w-4 h-4 text-[#0dfceb]" />
              <span>CREAR MAZO</span>
            </a>
          </div>
        </div>

        {/* Grid Cinematográfico de 5 Carteles a Sangre */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {posterCards.map((card) => (
            <motion.div
              key={card.id}
              whileHover={{ y: -3 }}
              role="button"
              tabIndex={0}
              onClick={card.onClick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  card.onClick();
                }
              }}
              style={{ clipPath: CYBER_CLIP }}
              className={`${card.span} group relative overflow-hidden bg-black border border-white/15 hover:border-white/55 text-left p-5 sm:p-6 flex flex-col justify-between cursor-pointer transition-all shadow-2xl`}
            >
              <img
                src={card.art}
                alt={card.title}
                className="pointer-events-none absolute inset-0 w-full h-full object-cover object-[center_20%] opacity-65 group-hover:opacity-82 group-hover:scale-105 transition-all duration-500"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#04060c] via-[#04060c]/50 to-[#04060c]/20" />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span
                  className="px-2.5 py-1 text-[11px] sm:text-xs font-black uppercase tracking-wider text-black shadow-lg"
                  style={{ backgroundColor: card.accent }}
                >
                  {card.badge}
                </span>

                <div className="flex items-center gap-2">
                  {card.isTower && (
                    currentUser?.uid ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onForceSyncTower) onForceSyncTower();
                        }}
                        className={`px-2 py-1 rounded border text-[10px] font-black uppercase tracking-wider cursor-pointer transition-colors ${
                          towerSyncStatus === 'synced'
                            ? 'bg-black/80 border-[#00FF9C]/60 text-[#00FF9C] hover:bg-[#00FF9C] hover:text-black'
                            : towerSyncStatus === 'syncing'
                            ? 'bg-black/80 border-[#FCEE0A]/70 text-[#FCEE0A] animate-pulse'
                            : 'bg-[#1f0a10]/90 border-[#FF003C]/80 text-[#FF003C] hover:bg-[#FF003C] hover:text-white'
                        }`}
                        title="Progreso de Torre Arasaka sincronizado en tu cuenta (clic para forzar sincronización con la nube)"
                      >
                        {towerSyncStatus === 'synced'
                          ? '☁️ NUBE OK'
                          : towerSyncStatus === 'syncing'
                          ? '🔄 SYNC...'
                          : '⚠️ REINTENTAR'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onOpenAuthModal) onOpenAuthModal();
                        }}
                        className="px-2 py-1 rounded bg-black/85 hover:bg-[#FCEE0A] border border-[#FCEE0A]/70 text-[#FCEE0A] hover:text-black text-[10px] font-black uppercase tracking-wider cursor-pointer transition-colors"
                        title="Inicia sesión para guardar y sincronizar tu Torre Arasaka entre todos tus PCs y móvil"
                      >
                        ⚠️ SOLO LOCAL · ENTRAR
                      </button>
                    )
                  )}
                  {card.isTower && towerProgress.defeatedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetTowerClick}
                      className="px-2.5 py-1 rounded bg-black/75 hover:bg-[#FF003C] border border-white/20 text-[11px] font-bold text-gray-200 hover:text-white uppercase cursor-pointer transition-colors"
                      title="Reiniciar la Torre Arasaka desde el Piso 1"
                    >
                      🔄 Reiniciar
                    </button>
                  )}
                  <span
                    className="w-9 h-9 rounded-full bg-black/70 border border-white/25 flex items-center justify-center group-hover:scale-110 transition-transform"
                    style={{ color: card.accent }}
                  >
                    <ChevronRight className="w-5 h-5" />
                  </span>
                </div>
              </div>

              <div className="relative z-10 space-y-2">
                {card.isTower && (
                  <div className="grid grid-cols-11 gap-1.5 max-w-xs pb-1">
                    {ARASAKA_TOWER_RIVALS.map((rv) => (
                      <div
                        key={rv.id}
                        title={`Piso ${rv.stage}/11: ${rv.name}`}
                        className={`h-2 rounded-full ${
                          rv.stage <= towerProgress.defeatedCount
                            ? 'bg-[#00FF9C]'
                            : !towerProgress.isChampion && rv.stage === towerProgress.currentStage
                            ? 'bg-[#FF003C] animate-pulse shadow-[0_0_8px_#FF003C]'
                            : 'bg-white/20'
                        }`}
                      />
                    ))}
                  </div>
                )}
                <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-wide text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] leading-tight">
                  {card.title}
                </h2>
                <p className="text-sm sm:text-[15px] text-gray-100 font-sans leading-snug drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] max-w-xl">
                  {card.subtitle}
                </p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Sección Inferior: Ranking Night City + Perfil & Dificultad IA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start pt-1">
          {/* Izquierda (5 cols): Top 5 Ranking Night City */}
          <div className="lg:col-span-5 bg-[#080d17]/92 backdrop-blur-xl border border-white/12 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-white flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-[#FCEE0A]" />
                  <span>TOP RANKING NIGHT CITY</span>
                </h3>
                <span className="text-xs text-gray-400 uppercase block mt-0.5">
                  {CURRENT_RANKING_SEASON.label}
                </span>
              </div>
              <button
                type="button"
                onClick={fetchTop}
                disabled={loadingTop}
                className="p-2 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-gray-300 hover:text-[#0dfceb] cursor-pointer transition-colors"
                title="Actualizar clasificación"
              >
                <RefreshCw className={`w-4 h-4 ${loadingTop ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {loadingTop ? (
              <div className="py-10 text-center text-sm text-gray-400">Cargando clasificación...</div>
            ) : topRows.length === 0 ? (
              <div className="py-8 px-4 bg-black/40 border border-dashed border-white/10 rounded-lg text-center space-y-2">
                <Sparkles className="w-6 h-6 text-[#FCEE0A] mx-auto" />
                <p className="text-sm font-black uppercase text-white">¡Aún no hay líder en Night City!</p>
                <p className="text-xs text-gray-400 font-sans">
                  Juega tu primera serie Ranked BO3 para estrenar el #1.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {topRows.map((row) => {
                  const isMe = currentUser?.uid && row.userId === currentUser.uid;
                  const rankInfo = getRankForPoints(row.points);
                  const av = resolveAvatar(row);
                  return (
                    <div
                      key={row.userId}
                      className={`px-3 py-2.5 rounded-lg flex items-center justify-between gap-2.5 border transition-colors ${
                        isMe
                          ? 'bg-[#0dfceb]/12 border-[#0dfceb]/50'
                          : row.rank === 1
                          ? 'bg-[#FCEE0A]/[0.08] border-[#FCEE0A]/40'
                          : 'bg-black/45 border-white/8'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded flex items-center justify-center font-black text-xs shrink-0 ${
                            row.rank === 1
                              ? 'bg-[#FCEE0A] text-black'
                              : row.rank === 2
                              ? 'bg-gray-300 text-black'
                              : row.rank === 3
                              ? 'bg-amber-600 text-white'
                              : 'bg-white/10 text-gray-300'
                          }`}
                        >
                          {row.rank === 1 ? <Crown className="w-3.5 h-3.5" /> : `#${row.rank}`}
                        </span>
                        <div className="w-9 h-9 rounded bg-black border border-white/15 overflow-hidden shrink-0">
                          <AvatarDisplay avatar={av} fallbackType="player" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-black text-white uppercase truncate max-w-[180px] flex items-center gap-1.5 flex-wrap">
                            <span className="truncate">{row.nickname || row.displayName || 'Netrunner'}</span>
                            {isMe && (
                              <span className="px-1.5 py-0.5 bg-[#0dfceb] text-black text-[10px] font-black rounded-sm">
                                TÚ
                              </span>
                            )}
                            {(() => {
                              const fb = getBetaFounderBadge(row.userId, row.nickname || row.displayName);
                              return fb ? (
                                <span
                                  className="px-1.5 py-0.5 bg-[#FCEE0A]/15 border border-[#FCEE0A]/80 text-[#FCEE0A] text-[9px] font-black rounded-sm inline-flex items-center gap-0.5"
                                  title={`Insignia Especial · ${fb.badgeTitle}: Colaborador del testeo Beta`}
                                >
                                  <Award className="w-2.5 h-2.5 shrink-0" />
                                  <span>{fb.badgeShort}</span>
                                </span>
                              ) : null;
                            })()}
                            {(row.towerConquests || 0) > 0 && <span title="Torre Arasaka">🗼</span>}
                          </div>
                          <div className="text-xs text-gray-400">
                            <span style={{ color: rankInfo.color }}>{rankInfo.name}</span> · {row.wins}V-{row.losses}D
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-black text-[#FCEE0A] shrink-0">{row.points} ⭐</span>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={onOpenLeaderboard}
              style={{ clipPath: CYBER_BUTTON }}
              className="w-full py-2.5 bg-white/8 hover:bg-[#FCEE0A] border border-white/15 hover:border-[#FCEE0A] text-xs sm:text-sm font-black uppercase tracking-wider text-gray-100 hover:text-black cursor-pointer transition-colors"
            >
              VER RANKING COMPLETO ➔
            </button>
          </div>

          {/* Derecha (7 cols): Perfil del Netrunner + Selector de Dificultad IA */}
          <div className="lg:col-span-7 bg-[#080d17]/92 backdrop-blur-xl border border-white/12 rounded-xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-14 h-14 rounded-lg bg-black border-2 border-[#0dfceb]/70 overflow-hidden shrink-0">
                  <AvatarDisplay avatar={playerAvatar} fallbackType="player" />
                </div>
                <div className="min-w-0">
                  <div className="text-base sm:text-lg font-black text-white uppercase truncate flex items-center gap-2 flex-wrap">
                    <span>{publicNick}</span>
                    {myFounderBadge && (
                      <span
                        className="px-2 py-0.5 bg-gradient-to-r from-[#FCEE0A]/25 to-[#0dfceb]/20 border border-[#FCEE0A] text-[#FCEE0A] text-[10px] font-black rounded inline-flex items-center gap-1 shadow-[0_0_12px_rgba(252,238,10,0.3)]"
                        title={`Insignia Especial Permanente: ${myFounderBadge.badgeTitle} — Gracias por colaborar en el testeo de la Fase Beta`}
                      >
                        <Award className="w-3 h-3 shrink-0" />
                        <span>{myFounderBadge.badgeTitle}</span>
                      </span>
                    )}
                    {myStreak >= 3 && (
                      <span className="px-2 py-0.5 bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C] text-xs font-black rounded flex items-center gap-1">
                        <Flame className="w-3.5 h-3.5" /> {myStreak}
                      </span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm font-bold mt-0.5" style={{ color: myRank.color }}>
                    {myRank.emoji} {myRank.name} · {myPoints} ⭐
                  </div>
                  <div className="text-xs text-gray-400">
                    {myWins}V - {myLosses}D ({computeWinRate(myWins, myLosses)}%) · {userCloudDecks.length} mazos guardados
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenMatchHistory && (
                  <button
                    type="button"
                    onClick={onOpenMatchHistory}
                    className="px-3.5 py-2 rounded-lg bg-[#0dfceb]/15 hover:bg-[#0dfceb] border border-[#0dfceb]/60 text-[#0dfceb] hover:text-black text-xs font-black uppercase cursor-pointer transition-colors"
                  >
                    📊 REPLAYS Y STATS
                  </button>
                )}
                <button
                  type="button"
                  onClick={currentUser ? onOpenProfile : onOpenAuthModal}
                  className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-gray-200 hover:text-white text-xs font-black uppercase cursor-pointer transition-colors"
                >
                  {currentUser ? '👤 PERFIL' : 'ENTRAR'}
                </button>
              </div>
            </div>

            {/* Nivel de IA Rival */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-black uppercase text-white flex items-center gap-2">
                  <Bot className="w-4 h-4 text-[#FF003C]" />
                  <span>NIVEL DE DIFICULTAD DE LA IA RIVAL</span>
                </span>
                <span className="text-xs text-gray-400">
                  {currentUser
                    ? myBotProg.nextTier
                      ? `Gana ${myBotProg.winsToNextLevel} BO3 más para ${myBotProg.nextTier.name}`
                      : '¡Nivel máximo desbloqueado!'
                    : 'Inicia sesión para desbloquear niveles'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {BOT_DIFFICULTY_LEVELS.map((tier) => {
                  const unlocked = currentUser ? myWins >= tier.minWins : tier.level === 1;
                  const isSel = Number(selectedBotDifficulty) === tier.level;
                  return (
                    <button
                      key={tier.level}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => unlocked && onSelectBotDifficulty && onSelectBotDifficulty(tier.level)}
                      className={`p-3.5 rounded-lg border text-left transition-all space-y-1.5 ${
                        !unlocked
                          ? 'bg-black/35 border-white/8 opacity-55 cursor-not-allowed'
                          : isSel
                          ? 'bg-[#FCEE0A]/15 border-[#FCEE0A] shadow-[0_0_16px_rgba(252,238,10,0.22)] cursor-pointer'
                          : 'bg-black/50 border-white/12 hover:border-white/35 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="text-xs sm:text-sm font-black uppercase flex items-center gap-1"
                          style={{ color: unlocked ? tier.color : '#9ca3af' }}
                        >
                          {!unlocked && <Lock className="w-3.5 h-3.5" />}
                          <span>{tier.shortLabel}</span>
                        </span>
                        <span className="text-xs font-black text-[#FCEE0A]">+{tier.sweepPoints}⭐</span>
                      </div>
                      <p className="text-xs text-gray-300 font-sans leading-snug">
                        {unlocked ? tier.description : `Requiere ${tier.minWins} series BO3 ganadas.`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Mención de Honor Permanente: Los 3 Pioneros de la Fase Beta */}
        <section className="bg-gradient-to-r from-[#FCEE0A]/[0.07] via-[#080d17]/95 to-[#0dfceb]/[0.07] backdrop-blur-xl border border-[#FCEE0A]/35 rounded-xl p-5 space-y-4 shadow-[0_0_35px_rgba(252,238,10,0.08)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#FCEE0A]/15 border border-[#FCEE0A]/70 flex items-center justify-center text-[#FCEE0A] shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-white">
                  MENCIÓN DE HONOR // <span className="text-[#FCEE0A]">PIONEROS DE LA FASE BETA</span>
                </h3>
                <p className="text-xs text-gray-300 font-sans">
                  Reconocimiento especial a los 3 Netrunners del Ranking Beta que probaron el simulador, cazaron bugs y nos ayudaron a llegar al lanzamiento.
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded bg-[#FCEE0A]/15 border border-[#FCEE0A]/60 text-[#FCEE0A] text-[10px] font-black uppercase tracking-widest shrink-0">
              ★ INSIGNIA ESPECIAL PERMANENTE
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {BETA_FOUNDERS_HALL_OF_FAME.map((founder) => {
              const av = founder.avatarImage
                ? { image: founder.avatarImage, name: founder.nickname }
                : AVATARS.find((a) => a.id === founder.avatarId) || AVATARS[0];
              return (
                <div
                  key={founder.userId}
                  className="p-3.5 rounded-lg bg-black/65 border flex items-start gap-3 transition-transform hover:-translate-y-0.5"
                  style={{ borderColor: `${founder.accentColor}66` }}
                >
                  <div className="relative shrink-0">
                    <div
                      className="w-12 h-12 rounded-lg bg-black border-2 overflow-hidden"
                      style={{ borderColor: founder.accentColor }}
                    >
                      <AvatarDisplay avatar={av} fallbackType="player" />
                    </div>
                    <span
                      className="absolute -top-2 -left-2 w-6 h-6 rounded-full text-[10px] font-black flex items-center justify-center shadow-lg"
                      style={{
                        backgroundColor: founder.accentColor,
                        color: founder.rank === 3 ? '#ffffff' : '#05080f'
                      }}
                    >
                      #{founder.rank}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-black text-white uppercase truncate">
                        {founder.nickname}
                      </span>
                      {founder.towerConquests > 0 && (
                        <span title="Conquistó los 11 pisos de la Torre Arasaka en Fase Beta">🗼</span>
                      )}
                    </div>
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase rounded border"
                      style={{
                        color: founder.accentColor,
                        borderColor: `${founder.accentColor}88`,
                        backgroundColor: `${founder.accentColor}1c`
                      }}
                    >
                      <Award className="w-3 h-3 shrink-0" />
                      <span>{founder.badgeTitle}</span>
                    </span>
                    <div className="text-xs font-bold text-gray-200 pt-0.5">
                      <span className="text-[#FCEE0A]">{founder.points} ⭐</span>
                      <span className="text-gray-500 mx-1.5">·</span>
                      <span className="text-[#00FF9C]">{founder.wins}V</span>
                      <span className="text-gray-500">-</span>
                      <span className="text-[#FF003C]">{founder.losses}D</span>
                      <span className="text-gray-500 mx-1.5">·</span>
                      <span className="text-gray-400">{founder.favoriteDeck}</span>
                    </div>
                    <p className="text-xs text-gray-400 font-sans leading-snug">
                      {founder.honorNote}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Pie Legal y de Derechos de Autor (NO OFICIAL) */}
      <footer className="relative z-10 border-t border-white/10 bg-[#05080f]/90 py-6 px-4 sm:px-6 text-xs text-gray-400">
        <div className="max-w-[1380px] mx-auto space-y-3 text-center">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 font-mono">
            <span className="text-white font-black uppercase">
              Cyberpunk TCG España · Simulador Comunitario <span className="text-[#FF003C]">(NO OFICIAL)</span>
            </span>
            <span className="text-gray-600">·</span>
            <a href="/aviso-legal" className="text-gray-300 hover:text-[#FCEE0A] font-bold uppercase">
              Aviso Legal
            </a>
            <span className="text-gray-600">·</span>
            <a href="/privacidad" className="text-gray-300 hover:text-[#0dfceb] font-bold uppercase">
              Privacidad
            </a>
            <span className="text-gray-600">·</span>
            <a href="/cookies" className="text-gray-300 hover:text-[#00FF9C] font-bold uppercase">
              Cookies
            </a>
            <span className="text-gray-600">·</span>
            <a
              href="https://discord.gg/FMCHKEEP4"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#8ea1ff] hover:text-white font-bold uppercase inline-flex items-center gap-1.5"
            >
              <img src="/images/discord-logo.png" alt="Discord" className="w-3.5 h-3.5 rounded-sm object-contain" />
              <span>Discord Comunidad</span>
            </a>
            <span className="text-gray-600">·</span>
            <a href="mailto:cyberpunktcges@gmail.com" className="text-[#FCEE0A] hover:underline font-bold">
              cyberpunktcges@gmail.com
            </a>
          </div>
          <p className="text-[11px] text-gray-500 font-sans leading-relaxed max-w-5xl mx-auto">
            Proyecto fan <strong className="text-gray-300">NO OFICIAL</strong>, gratuito y sin ánimo de lucro, no afiliado ni respaldado por Weird Co. ni CD PROJEKT RED S.A. <em>Cyberpunk Trading Card Game</em> es producido por <strong>Weird Co. © 2026</strong> bajo licencia de <strong>CD PROJEKT RED S.A.</strong> Todos los derechos reservados. CD PROJEKT, CD PROJEKT RED, Cyberpunk, Cyberpunk 2077 y sus logotipos son marcas registradas de CD PROJEKT RED S.A. Universo Cyberpunk creado originalmente por <strong>Mike Pondsmith</strong>.
          </p>
          <p className="text-[10.5px] text-gray-500/85 font-sans leading-relaxed max-w-5xl mx-auto">
            <strong className="text-gray-400">Unofficial Fan Project (EN):</strong> Free, non-commercial community simulator not affiliated with or endorsed by Weird Co. or CD PROJEKT RED S.A. All card art, names &amp; trademarks belong to their respective owners.{' '}
            <a href="/aviso-legal?lang=en" className="text-[#0dfceb] hover:underline">Legal Notice (EN)</a> ·{' '}
            <a href="/privacidad?lang=en" className="text-gray-400 hover:text-white hover:underline">Privacy (EN)</a> ·{' '}
            <a href="/cookies?lang=en" className="text-gray-400 hover:text-white hover:underline">Cookies (EN)</a>
          </p>
        </div>
      </footer>

      <CyberCookieBanner />
    </div>
  );
}
