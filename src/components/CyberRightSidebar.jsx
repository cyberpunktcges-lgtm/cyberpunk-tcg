import React, { useEffect, useState } from 'react';
import {
  ScrollText,
  Layers,
  MessageSquare,
  Undo2,
  Home,
  Pause,
  Play,
  Zap,
  Hand,
  X,
  Maximize2,
  Minimize2,
  Settings,
  Trophy,
  BookOpen,
  Bug,
  RefreshCw,
  Volume2,
  VolumeX,
  PanelRightClose,
  PanelRightOpen,
  Flag
} from 'lucide-react';
import CyberPvpChat from './CyberPvpChat.jsx';

/**
 * CyberRightSidebar.jsx
 * Panel lateral derecho fijo exacto al estilo Night City Arena:
 * - Cabecera limpia + menú desplegable ⚙️ (Reglas, Ranking, Cambiar Mazos, Reportar Bug)
 * - Pestañas GAME LOG (tipografía grande y limpia con iconos) y CARDS (inspector)
 * - Hover Zoom grande flotante sobre el borde del tablero (estilo Pepe Najarro / Goro Takemura)
 * - Barra inferior compacta: €$ AUTO/MANUAL, PAUSA BOT, DESHACER, INICIO
 */

function classifyLogEntry(entry = '') {
  const s = String(entry || '');
  if (s.includes('TURNO') || s.includes('═══') || s.includes('FASE DE INICIO')) {
    return { kind: 'turn', color: '#FCEE0A', icon: '↻' };
  }
  if (s.startsWith('📥') || s.includes('roba 1 carta de su mazo')) {
    return { kind: 'draw_turn', color: '#0dfceb', icon: '📥' };
  }
  if (
    !s.includes('FASE 4: ROBO DE GIGS') &&
    (s.startsWith('🃏') ||
      /\b(roba|robas|robaste)\s+\d*\s*carta/i.test(s) ||
      /a tu mano|a la mano|añadió a tu mano|añadir a la mano/i.test(s))
  ) {
    return { kind: 'draw_extra', color: '#e879f9', icon: '✨' };
  }
  if (s.includes('ATAC') || s.includes('COMBATE') || s.includes('DERROT') || s.includes('BLOQUE') || s.includes('⚔️') || s.includes('💥')) {
    return { kind: 'combat', color: '#FF003C', icon: '⚔' };
  }
  if (s.includes('GIG') || s.includes('ROBA') || s.includes('DADO') || s.includes('🎲')) {
    return { kind: 'gig', color: '#0dfceb', icon: '◆' };
  }
  if (s.includes('EDDIE') || s.includes('VEND') || s.includes('€$')) {
    return { kind: 'eddie', color: '#FCEE0A', icon: '€$' };
  }
  if (s.includes('LEYENDA') || s.includes('GO SOLO') || s.includes('CALL')) {
    return { kind: 'legend', color: '#c084fc', icon: '★' };
  }
  return { kind: 'play', color: '#9ca3af', icon: '▸' };
}

export default function CyberRightSidebar({
  modeTitle = 'SINGLE GAME',
  modeBadge = 'NIGHT CITY ARENA',
  botLegends = [],
  actionLog = [],
  hoveredCard = null,
  botSpotlight = null,
  displayCard = null,
  onHoverCard,
  onInspectCard,
  autoPayEddies = true,
  onToggleAutoPay,
  botStepPauseEnabled = true,
  onToggleBotPause,
  canUndo = false,
  onUndo,
  canConcede = false,
  onConcede,
  onGoHome,
  onOpenRules,
  onOpenLeaderboard,
  onOpenDeckSelector,
  onOpenBugReport,
  isFullscreen = false,
  onToggleFullscreen,
  sfxEnabled = true,
  onToggleSfx,
  pvpChatProps = null,
  isOpenMobile = false,
  onCloseMobile
}) {
  const [activeTab, setActiveTab] = useState('log'); // 'log' | 'cards' | 'chat'
  const [menuOpen, setMenuOpen] = useState(false);
  const [lastSeenChatCount, setLastSeenChatCount] = useState(0);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('cp_sim_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const setCollapsedPersist = (next) => {
    setIsCollapsed(next);
    if (next) setMenuOpen(false);
    try {
      localStorage.setItem('cp_sim_sidebar_collapsed', String(next));
    } catch {}
  };

  const chatTotalCount = Array.isArray(pvpChatProps?.messages) ? pvpChatProps.messages.length : 0;
  const isViewingChat = activeTab === 'chat' && (!isCollapsed || isOpenMobile);
  const unreadChatCount = isViewingChat ? 0 : Math.max(0, chatTotalCount - lastSeenChatCount);

  useEffect(() => {
    if (isViewingChat) {
      setLastSeenChatCount(chatTotalCount);
    }
  }, [isViewingChat, chatTotalCount]);

  useEffect(() => {
    if (!pvpChatProps && activeTab === 'chat') {
      setActiveTab('log');
    }
  }, [pvpChatProps, activeTab]);

  const cardToShow = hoveredCard || displayCard;

  return (
    <>
      {/* ESCÁNER KIROSHI flotante a la IZQUIERDA (hover del jugador o jugada en vivo del Rival, sin tapar Gigs ni FINALIZAR TURNO) */}
      {(() => {
        const isBotLive = !hoveredCard && Boolean(botSpotlight?.card?.image);
        const scannerCard = hoveredCard && hoveredCard.image ? hoveredCard : isBotLive ? botSpotlight.card : null;
        if (!scannerCard || (!isCollapsed && activeTab !== 'log')) return null;

        const botActionLabels = {
          UNIT: 'DESPLIEGA UNIDAD',
          PROGRAM: 'LANZA PROGRAMA',
          GEAR: 'EQUIPA GEAR',
          GO_SOLO: 'ACTIVA GO SOLO',
          CALL_LEGEND: 'LLAMA LEYENDA',
          ABILITY: 'ACTIVA HABILIDAD (↷)'
        };
        const botBadge = botActionLabels[botSpotlight?.actionType] || 'JUGADA DEL RIVAL';

        return (
          <div className="hidden lg:block fixed left-3 xl:left-4 top-1/2 -translate-y-1/2 z-[44] w-64 xl:w-72 pointer-events-none select-none">
            <div
              style={{
                clipPath: 'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px))'
              }}
              className={`p-[1.5px] shadow-[0_0_45px_rgba(0,0,0,0.95)] ${
                isBotLive
                  ? 'bg-gradient-to-b from-[#FF003C] via-[#FF003C]/65 to-[#FCEE0A]/80'
                  : 'bg-gradient-to-b from-[#0dfceb]/85 via-[#0dfceb]/45 to-[#FCEE0A]/75'
              }`}
            >
              <div
                style={{
                  clipPath: 'polygon(0 0, calc(100% - 13px) 0, 100% 13px, 100% 100%, 13px 100%, 0 calc(100% - 13px))'
                }}
                className="bg-[#060a12]/97 overflow-hidden backdrop-blur-md"
              >
                {/* Cabecera clásica Escáner Kiroshi */}
                <div
                  className={`px-3 py-1.5 bg-[#04070e] border-b flex items-center justify-between font-mono ${
                    isBotLive ? 'border-[#FF003C]/40' : 'border-[#0dfceb]/25'
                  }`}
                >
                  <span
                    className={`text-[9px] font-black uppercase tracking-[0.16em] flex items-center gap-1.5 ${
                      isBotLive ? 'text-[#FF003C]' : 'text-[#0dfceb]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full animate-ping ${
                        isBotLive ? 'bg-[#FF003C]' : 'bg-[#0dfceb]'
                      }`}
                    />
                    <span>{isBotLive ? 'RIVAL EN ACCIÓN' : 'ESCÁNER KIROSHI'}</span>
                  </span>
                  <span className="text-[8px] font-bold uppercase tracking-wider text-[#FCEE0A]/90 truncate max-w-[118px]">
                    {isBotLive ? botBadge : 'OBJETIVO FIJADO'}
                  </span>
                </div>

                <div className="relative aspect-[5/7] w-full bg-black overflow-hidden">
                  <img
                    src={scannerCard.image}
                    alt={scannerCard.name || 'Carta'}
                    className="w-full h-full object-cover object-center"
                  />
                </div>

                <div className="p-3 border-t border-white/10 space-y-1 font-mono bg-[#060911]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white uppercase truncate">
                      {scannerCard.name}
                    </span>
                    {scannerCard.currentPower !== undefined && scannerCard.currentPower !== null && (
                      <span className={`text-xs font-black shrink-0 ${isBotLive ? 'text-[#FF003C]' : 'text-[#0dfceb]'}`}>
                        ⚡ {scannerCard.currentPower}
                      </span>
                    )}
                  </div>
                  {isBotLive && botSpotlight?.targetName && (
                    <div className="text-[10px] font-bold text-[#FCEE0A] truncate">
                      → Objetivo: {botSpotlight.targetName}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 text-[10px] text-gray-400 uppercase flex-wrap">
                    <span>{scannerCard.officialType || scannerCard.type || 'CARTA'}</span>
                    {scannerCard.color && <span>• {scannerCard.color}</span>}
                    {scannerCard.isSpent && <span className="text-[#FF003C]">• Gastada</span>}
                    {scannerCard.isLagging && <span className="text-[#0dfceb]">• Lag</span>}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Panel Lateral Derecho Fijo (Plegable en escritorio para pantallas pequeñas) */}
      {isCollapsed && !isOpenMobile ? (
        <aside className="hidden lg:flex w-11 h-full bg-[#060910]/95 border-l border-[#0dfceb]/25 flex-col items-center justify-between py-2.5 px-1 font-mono shrink-0 select-none relative transition-all">
          {/* Parte superior: Desplegar + accesos directos a pestañas */}
          <div className="flex flex-col items-center gap-2 w-full">
            <button
              type="button"
              onClick={() => setCollapsedPersist(false)}
              className="w-8 h-8 rounded border border-[#0dfceb]/60 bg-[#0dfceb]/15 hover:bg-[#0dfceb] text-[#0dfceb] hover:text-[#070a10] flex items-center justify-center cursor-pointer transition-colors shadow-[0_0_12px_rgba(13,252,235,0.3)]"
              title="Desplegar panel lateral (Game Log / Cartas)"
            >
              <PanelRightOpen className="w-4 h-4" />
            </button>

            <div className="w-6 h-[1px] bg-white/10" />

            <button
              type="button"
              onClick={() => {
                setActiveTab('log');
                setCollapsedPersist(false);
              }}
              className="relative w-8 h-8 rounded border border-white/15 hover:border-[#0dfceb] bg-black/60 text-gray-300 hover:text-[#0dfceb] flex items-center justify-center cursor-pointer transition-colors"
              title={`Abrir Game Log (${actionLog.length} eventos)`}
            >
              <ScrollText className="w-4 h-4" />
              {actionLog.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 px-1 min-w-[16px] h-4 rounded-full bg-[#0dfceb] text-[#070a10] text-[8px] font-black flex items-center justify-center">
                  {actionLog.length > 99 ? '99+' : actionLog.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('cards');
                setCollapsedPersist(false);
              }}
              className="w-8 h-8 rounded border border-white/15 hover:border-[#FCEE0A] bg-black/60 text-gray-300 hover:text-[#FCEE0A] flex items-center justify-center cursor-pointer transition-colors"
              title="Abrir Inspector de Cartas"
            >
              <Layers className="w-4 h-4" />
            </button>

            {pvpChatProps && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('chat');
                  setCollapsedPersist(false);
                }}
                className={`relative w-8 h-8 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                  unreadChatCount > 0
                    ? 'border-[#FF003C] bg-[#FF003C]/20 text-[#FF003C] animate-pulse'
                    : 'border-white/15 hover:border-[#FF003C] bg-black/60 text-gray-300 hover:text-[#FF003C]'
                }`}
                title="Abrir Chat PvP en directo"
              >
                <MessageSquare className="w-4 h-4" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 px-1 min-w-[16px] h-4 rounded-full bg-[#FF003C] text-white text-[8px] font-black flex items-center justify-center">
                    {unreadChatCount > 9 ? '9+' : unreadChatCount}
                  </span>
                )}
              </button>
            )}

            {onOpenBugReport && (
              <button
                type="button"
                onClick={onOpenBugReport}
                className="w-8 h-8 rounded border border-[#FF003C]/60 bg-[#FF003C]/10 hover:bg-[#FF003C] text-[#FF003C] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                title="Reportar Bug Beta"
              >
                <Bug className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Etiqueta vertical sutil */}
          <span
            className="text-[8px] font-black uppercase tracking-[0.28em] text-gray-600 pointer-events-none"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            GAME LOG
          </span>

          {/* Parte inferior: utilidades rápidas siempre a mano */}
          <div className="flex flex-col items-center gap-1.5 w-full">
            {onToggleSfx && (
              <button
                type="button"
                onClick={onToggleSfx}
                className={`w-8 h-8 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                  sfxEnabled
                    ? 'border-[#0dfceb]/45 text-[#0dfceb] bg-[#0dfceb]/10 hover:border-[#0dfceb]'
                    : 'border-white/10 text-gray-500 bg-black/40 hover:text-white'
                }`}
                title={sfxEnabled ? 'Sonidos ACTIVADOS' : 'Sonidos SILENCIADOS'}
              >
                {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
            )}
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={`w-8 h-8 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                  isFullscreen
                    ? 'border-[#FCEE0A] text-[#FCEE0A] bg-[#FCEE0A]/15'
                    : 'border-white/15 text-gray-300 bg-black/50 hover:border-[#0dfceb] hover:text-[#0dfceb]'
                }`}
                title={isFullscreen ? 'Salir de Pantalla Completa' : 'Pantalla Completa'}
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            )}
            <button
              type="button"
              onClick={onToggleAutoPay}
              className={`w-8 h-8 rounded border flex items-center justify-center cursor-pointer transition-colors ${
                autoPayEddies
                  ? 'border-[#FCEE0A] text-[#FCEE0A] bg-[#FCEE0A]/15'
                  : 'border-white/15 text-gray-400 bg-black/50 hover:text-white'
              }`}
              title={autoPayEddies ? 'Pago €$ AUTO (clic para Manual)' : 'Pago €$ MANUAL (clic para Auto)'}
            >
              {autoPayEddies ? <Zap className="w-3.5 h-3.5" /> : <Hand className="w-3.5 h-3.5" />}
            </button>
            {canConcede && onConcede && (
              <button
                type="button"
                onClick={onConcede}
                className="w-8 h-8 rounded border border-[#FF003C]/60 bg-[#FF003C]/10 hover:bg-[#FF003C] text-[#FF003C] hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                title="Rendirse y finalizar partida"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onGoHome}
              className="w-8 h-8 rounded border border-white/15 hover:border-[#FF003C] bg-black/50 text-gray-400 hover:text-[#FF003C] flex items-center justify-center cursor-pointer transition-colors"
              title="Volver al Lobby del Simulador"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>
      ) : (
      <aside
        className={`
          ${isOpenMobile ? 'fixed inset-y-0 right-0 z-45 w-80 flex shadow-2xl' : 'hidden'}
          lg:flex lg:static lg:w-72 xl:w-80 h-full bg-[#060910] border-l border-white/10 flex-col font-mono shrink-0 select-none relative
        `}
      >
        {/* Cabecera del Sidebar */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#04060b] shrink-0 relative">
          <div className="min-w-0">
            <span className="text-[9px] text-gray-500 uppercase tracking-widest block truncate">
              {modeBadge}
            </span>
            <h2 className="text-sm font-black text-white uppercase tracking-wider truncate">
              {modeTitle}
            </h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {onOpenBugReport && (
              <button
                type="button"
                onClick={onOpenBugReport}
                className="px-2 py-1.5 rounded border border-[#FF003C]/70 bg-[#FF003C]/15 hover:bg-[#FF003C] text-[#FF003C] hover:text-white font-black text-[10px] uppercase tracking-wider flex items-center gap-1 cursor-pointer transition-colors shadow-[0_0_12px_rgba(255,0,60,0.25)]"
                title="Reportar un Bug de la Beta (captura automática del estado de la partida)"
              >
                <Bug className="w-3.5 h-3.5" />
                <span>BUG</span>
              </button>
            )}
            {onToggleSfx && (
              <button
                type="button"
                onClick={onToggleSfx}
                className={`p-1.5 rounded border cursor-pointer transition-colors ${
                  sfxEnabled
                    ? 'border-[#0dfceb]/45 text-[#0dfceb] hover:text-white hover:border-[#0dfceb] bg-[#0dfceb]/10'
                    : 'border-white/10 text-gray-500 hover:text-white hover:border-white/30 bg-black/40'
                }`}
                title={sfxEnabled ? 'Sonidos ACTIVADOS (clic para silenciar)' : 'Sonidos SILENCIADOS (clic para activar)'}
              >
                {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
            )}
            {onToggleFullscreen && (
              <button
                type="button"
                onClick={onToggleFullscreen}
                className={`p-1.5 rounded border cursor-pointer transition-colors ${
                  isFullscreen
                    ? 'border-[#FCEE0A] text-[#FCEE0A] bg-[#FCEE0A]/15 shadow-[0_0_12px_rgba(252,238,10,0.35)]'
                    : 'border-[#0dfceb]/40 text-[#0dfceb] hover:text-white hover:border-[#0dfceb] bg-[#0dfceb]/5'
                }`}
                title={isFullscreen ? 'Salir de Pantalla Completa' : 'Pantalla Completa'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className={`p-1.5 rounded border cursor-pointer transition-colors ${
                menuOpen
                  ? 'border-[#FCEE0A] text-[#FCEE0A] bg-[#FCEE0A]/10'
                  : 'border-white/10 text-gray-400 hover:text-white hover:border-white/30'
              }`}
              title="Opciones de partida (Reglas, Ranking, Mazos, Bug)"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsedPersist(true)}
              className="hidden lg:inline-flex p-1.5 rounded border border-white/15 hover:border-[#0dfceb] text-gray-400 hover:text-[#0dfceb] bg-black/40 cursor-pointer transition-colors"
              title="Plegar panel lateral a la derecha (más espacio para el tablero)"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
            {isOpenMobile && onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden p-1 text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Menú desplegable compacto de utilidades */}
          {menuOpen && (
            <div className="absolute right-3 top-13 z-50 w-56 bg-[#070b14] border border-[#0dfceb]/50 rounded-md shadow-2xl p-1.5 space-y-1">
              {onToggleSfx && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleSfx();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-bold text-gray-200 hover:bg-white/10 hover:text-[#0dfceb] flex items-center gap-2 cursor-pointer"
                >
                  {sfxEnabled ? (
                    <Volume2 className="w-3.5 h-3.5 text-[#0dfceb]" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5 text-gray-500" />
                  )}
                  <span>{sfxEnabled ? 'Sonidos: ACTIVADOS' : 'Sonidos: SILENCIADOS'}</span>
                </button>
              )}
              {onToggleFullscreen && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleFullscreen();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-bold text-gray-200 hover:bg-white/10 hover:text-[#0dfceb] flex items-center gap-2 cursor-pointer"
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5 text-[#FCEE0A]" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5 text-[#0dfceb]" />
                  )}
                  <span>{isFullscreen ? 'Salir Pantalla Completa' : 'Pantalla Completa'}</span>
                </button>
              )}
              {onOpenDeckSelector && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenDeckSelector();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-bold text-gray-200 hover:bg-white/10 hover:text-[#FCEE0A] flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#FCEE0A]" />
                  <span>Cambiar Mazos / Modo</span>
                </button>
              )}
              {onOpenLeaderboard && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenLeaderboard();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-bold text-gray-200 hover:bg-white/10 hover:text-[#FCEE0A] flex items-center gap-2 cursor-pointer"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#FCEE0A]" />
                  <span>Ranking Night City</span>
                </button>
              )}
              {onOpenRules && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenRules();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-bold text-gray-200 hover:bg-white/10 hover:text-[#0dfceb] flex items-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#0dfceb]" />
                  <span>Reglamento Oficial</span>
                </button>
              )}
              {onOpenBugReport && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenBugReport();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-bold text-gray-200 hover:bg-white/10 hover:text-[#FF003C] flex items-center gap-2 cursor-pointer"
                >
                  <Bug className="w-3.5 h-3.5 text-[#FF003C]" />
                  <span>Reportar Bug Beta</span>
                </button>
              )}
              {canConcede && onConcede && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onConcede();
                  }}
                  className="w-full px-2.5 py-2 rounded text-left text-[11px] font-black text-[#FF003C] hover:bg-[#FF003C] hover:text-white flex items-center gap-2 cursor-pointer border-t border-white/10 mt-1 pt-2"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Rendirse en la partida</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Mini-tira de RIVAL'S LEGENDS (exacto al vídeo de referencia) */}
        {Array.isArray(botLegends) && botLegends.length > 0 && (
          <div className="px-4 py-2 border-b border-white/10 bg-[#050810] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[9px] font-black uppercase tracking-widest text-[#FF003C]/85">
              RIVAL&apos;S LEGENDS
            </span>
            <div className="flex items-center gap-1.5">
              {botLegends.map((leg, idx) => (
                <button
                  key={leg.instanceId || idx}
                  type="button"
                  onMouseEnter={() => {
                    if (leg.isFaceUp && onHoverCard) onHoverCard(leg);
                  }}
                  onMouseLeave={() => onHoverCard && onHoverCard(null)}
                  onClick={() => {
                    if (leg.isFaceUp && onInspectCard) onInspectCard(leg);
                  }}
                  className={`w-6 h-8 rounded-sm overflow-hidden border transition-all ${
                    leg.isRemovedFromGame
                      ? 'border-gray-800 opacity-30 grayscale'
                      : leg.isFaceUp
                      ? 'border-[#FF003C] hover:border-[#FCEE0A] cursor-pointer hover:scale-110'
                      : 'border-white/20 opacity-80 cursor-default'
                  }`}
                  title={leg.isFaceUp ? leg.name : 'Leyenda Rival boca abajo'}
                >
                  <img
                    src={leg.isFaceUp && leg.image ? leg.image : '/images/back_legend.png'}
                    alt={leg.isFaceUp ? leg.name : 'Leyenda Rival'}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.src = '/images/back_normal.png';
                    }}
                  />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Pestañas GAME LOG | CARDS */}
        <div className="flex border-b border-white/10 bg-[#05080f] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className={`flex-1 py-2.5 px-3 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'log'
                ? 'border-[#0dfceb] text-[#0dfceb] bg-[#0dfceb]/5'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>GAME LOG</span>
            <span className="px-1.5 py-0.2 rounded bg-white/10 text-[9px] text-gray-300">
              {actionLog.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cards')}
            className={`flex-1 py-2.5 px-2 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors ${
              activeTab === 'cards'
                ? 'border-[#FCEE0A] text-[#FCEE0A] bg-[#FCEE0A]/5'
                : 'border-transparent text-gray-500 hover:text-gray-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>CARDS</span>
          </button>

          {pvpChatProps && (
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`flex-1 py-2.5 px-2 text-[11px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer border-b-2 transition-colors relative ${
                activeTab === 'chat'
                  ? 'border-[#FF003C] text-[#FF003C] bg-[#FF003C]/10'
                  : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>CHAT</span>
              {unreadChatCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#FF003C] text-white text-[9px] font-black animate-pulse">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Cuerpo del Sidebar */}
        <div className={`flex-1 min-h-0 ${activeTab === 'chat' ? 'flex flex-col overflow-hidden' : 'overflow-y-auto cyber-scrollbar p-2.5'}`}>
          {activeTab === 'chat' && pvpChatProps ? (
            <CyberPvpChat {...pvpChatProps} compact={true} />
          ) : activeTab === 'log' ? (
            <div className="space-y-1">
              {actionLog.length === 0 ? (
                <p className="text-xs text-gray-500 italic text-center py-8">
                  Esperando primera jugada...
                </p>
              ) : (
                actionLog.slice(0, 80).map((entry, idx) => {
                  const meta = classifyLogEntry(entry);
                  if (meta.kind === 'turn') {
                    return (
                      <div
                        key={idx}
                        className="mt-2.5 first:mt-0 px-2.5 py-1.5 rounded bg-white/[0.06] border-l-2 border-[#FCEE0A] text-[11px] font-black uppercase text-[#FCEE0A] flex items-center gap-1.5"
                      >
                        <span>{meta.icon}</span>
                        <span className="truncate">{entry}</span>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={idx}
                      className={`px-2.5 py-1.5 rounded border text-[11px] leading-snug flex items-start gap-2 transition-colors ${
                        meta.kind === 'draw_extra'
                          ? 'bg-[#e879f9]/[0.09] border-[#e879f9]/35 border-l-2 border-l-[#e879f9] text-[#f5d0fe]'
                          : meta.kind === 'draw_turn'
                          ? 'bg-[#0dfceb]/[0.07] border-[#0dfceb]/25 border-l-2 border-l-[#0dfceb] text-[#cffafe]'
                          : 'bg-white/[0.02] border-white/[0.04] hover:border-white/15 text-gray-200'
                      }`}
                    >
                      <span
                        className="font-black text-[11px] shrink-0 mt-0.5"
                        style={{ color: meta.color }}
                      >
                        {meta.icon}
                      </span>
                      <span className="font-sans break-words min-w-0 flex-1">{entry}</span>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {cardToShow ? (
                <>
                  <div
                    onClick={() => cardToShow.image && onInspectCard && onInspectCard(cardToShow)}
                    className="relative aspect-[5/7] w-full max-w-[240px] mx-auto rounded-lg overflow-hidden border border-[#0dfceb]/50 bg-black shadow-xl cursor-pointer group"
                    title="Clic para ampliar a pantalla completa"
                  >
                    {cardToShow.image ? (
                      <img
                        src={cardToShow.image}
                        alt={cardToShow.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-600 text-xs">
                        Sin imagen
                      </div>
                    )}
                    <div className="absolute top-2 right-2 p-1 rounded bg-black/75 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <Maximize2 className="w-3.5 h-3.5" />
                    </div>
                  </div>

                  <div className="bg-black/60 border border-white/10 rounded p-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-black text-white uppercase truncate">
                        {cardToShow.name}
                      </h3>
                      {cardToShow.parsedCost !== undefined && (
                        <span className="px-1.5 py-0.5 bg-[#FCEE0A] text-black text-[10px] font-black shrink-0">
                          {cardToShow.parsedCost} €$
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[10px] text-[#0dfceb] uppercase">
                      <span>{cardToShow.officialType || cardToShow.type || 'CARTA'}</span>
                      {cardToShow.currentPower !== undefined && (
                        <span>• ⚡ {cardToShow.currentPower}</span>
                      )}
                      {cardToShow.color && <span>• {cardToShow.color}</span>}
                    </div>
                    {(cardToShow.rulesText || cardToShow.text || cardToShow.description) && (
                      <p className="text-xs text-gray-300 font-sans leading-relaxed pt-1.5 border-t border-white/10">
                        {cardToShow.rulesText || cardToShow.text || cardToShow.description}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-12 text-center text-xs text-gray-500 space-y-2">
                  <Layers className="w-8 h-8 mx-auto opacity-30" />
                  <p className="font-sans">Pasa el ratón por cualquier carta para inspeccionarla aquí.</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Barra Inferior Fija del Sidebar (exacta a capturas: €$ AUTO/MANUAL, PAUSA, UNDO, INICIO) */}
        <div className="p-2.5 border-t border-white/10 bg-[#04060b] flex items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAutoPay}
              className={`px-2.5 py-1.5 rounded border text-[10px] font-black uppercase flex items-center gap-1 cursor-pointer transition-colors ${
                autoPayEddies
                  ? 'bg-[#FCEE0A]/15 border-[#FCEE0A] text-[#FCEE0A]'
                  : 'bg-black border-gray-700 text-gray-400 hover:text-white'
              }`}
              title={
                autoPayEddies
                  ? 'Pago automático activo (€$ AUTO). Clic para cambiar a Manual.'
                  : 'Pago manual activo (€$ MANUAL). Clic para activar Auto.'
              }
            >
              {autoPayEddies ? <Zap className="w-3.5 h-3.5" /> : <Hand className="w-3.5 h-3.5" />}
              <span>{autoPayEddies ? '€$ AUTO' : '€$ MANUAL'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleBotPause}
              className={`p-1.5 rounded border cursor-pointer transition-colors ${
                botStepPauseEnabled
                  ? 'bg-[#0dfceb]/15 border-[#0dfceb]/60 text-[#0dfceb]'
                  : 'bg-black border-gray-700 text-gray-500 hover:text-white'
              }`}
              title={
                botStepPauseEnabled
                  ? 'Pausa paso a paso del Bot ACTIVADA'
                  : 'Pausa paso a paso del Bot DESACTIVADA'
              }
            >
              {botStepPauseEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              className={`px-2 py-1.5 rounded border text-[10px] font-black uppercase flex items-center gap-1 transition-colors ${
                canUndo
                  ? 'border-[#0dfceb]/75 bg-[#0dfceb]/15 text-[#0dfceb] hover:bg-[#0dfceb] hover:text-black cursor-pointer shadow-[0_0_10px_rgba(13,252,235,0.28)]'
                  : 'border-gray-800 bg-black text-gray-600 opacity-40 cursor-not-allowed'
              }`}
              title="Deshacer último movimiento"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>UNDO</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {canConcede && onConcede && (
              <button
                type="button"
                onClick={onConcede}
                className="p-1.5 rounded border border-[#FF003C]/65 bg-[#FF003C]/12 hover:bg-[#FF003C] text-[#FF003C] hover:text-white cursor-pointer transition-colors"
                title="Rendirse en esta partida"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onGoHome}
              className="px-2 py-1.5 rounded border border-gray-700 hover:border-[#FF003C] bg-black text-gray-300 hover:text-[#FF003C] text-[10px] font-black uppercase flex items-center gap-1 cursor-pointer transition-colors"
              title="Volver al Lobby del Simulador"
            >
              <Home className="w-3.5 h-3.5" />
              <span>INICIO</span>
            </button>
          </div>
        </div>
      </aside>
      )}
    </>
  );
}
