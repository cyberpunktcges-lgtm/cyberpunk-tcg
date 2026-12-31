import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Terminal,
  Shield,
  Zap,
  Play,
  RotateCcw,
  Swords,
  Coins,
  Crown,
  Eye,
  Lock,
  Unlock,
  AlertTriangle,
  ChevronRight,
  Flame,
  HelpCircle,
  X,
  FileText,
  Sparkles,
  ArrowRight,
  Maximize2,
  Minimize2,
  Undo2,
  Bot,
  User,
  Radio,
  Save,
  Layers,
  Menu,
  LogOut,
  Bug,
  Trophy,
  Home
} from 'lucide-react';
import CyberAuthModal from './CyberAuthModal.jsx';
import CyberBugReportModal from './CyberBugReportModal.jsx';
import CyberBotActionPopup from './CyberBotActionPopup.jsx';
import CyberLeaderboardModal from './CyberLeaderboardModal.jsx';
import CyberSimulatorLobby from './CyberSimulatorLobby.jsx';
import CyberAttackArrowOverlay from './CyberAttackArrowOverlay.jsx';
import { CyberDieShape } from './CyberDiceSvg.jsx';
import CyberRightSidebar from './CyberRightSidebar.jsx';
import CyberPvpLobbyModal from './CyberPvpLobbyModal.jsx';
import CyberPvpSideboardModal from './CyberPvpSideboardModal.jsx';
import CyberLocalSideboardModal from './CyberLocalSideboardModal.jsx';
import CyberMatchHistoryModal from './CyberMatchHistoryModal.jsx';
import CyberTutorialOverlay from './CyberTutorialOverlay.jsx';
import { createTutorialGameState } from '../utils/tutorialScenario.js';
import { chooseBotSideboardAdjustments } from '../utils/botTactics.js';
import CyberCardPlayStage from './CyberCardPlayStage.jsx';
import {
  projectStateForSeat,
  isLocalSeatPromptOwner
} from '../utils/pvpSync.js';
import {
  subscribePvpRoom,
  subscribePvpChat,
  subscribePvpSpectators,
  commitPvpGameState,
  submitPvpStarterChoice,
  submitPvpMulliganChoice,
  submitPvpSideboard,
  cancelPvpSideboardReady,
  submitPvpNextGameStarter,
  concedePvpMatch,
  claimPvpTimeoutVictory,
  requestPvpRematch,
  declinePvpRematch,
  leavePvpRoom,
  heartbeatPvpSeat,
  PVP_INACTIVITY_TIMEOUT_MS,
  PVP_TIMEOUT_WARNING_SEC,
  touchPvpSpectator,
  normalizeRoomCode
} from '../utils/pvpService.js';
import { CyberLeftTelemetryRail, CyberRightGigsRail } from './CyberArenaColumns.jsx';
import CyberNumberPickerModal from './CyberNumberPickerModal.jsx';
import CyberResolveQueueModal from './CyberResolveQueueModal.jsx';
import CyberUnitActionPopover from './CyberUnitActionPopover.jsx';
import CyberInlineTargetBar from './CyberInlineTargetBar.jsx';
import {
  getRivalById,
  getRivalByStage,
  getRivalAsBotAvatar,
  getTowerRivalDeck,
  pickTowerAdventureRival,
  recordTowerFloorWin,
  resetTowerRun,
  syncTowerProgressWithCloud,
  TOTAL_TOWER_STAGES
} from '../data/rankedTower.js';
import { installGlobalErrorBuffer } from '../utils/betaDiagnostics.js';
import { trackPageView, trackSimulatorEvent } from '../utils/siteMetrics.js';
import CyberProfileModal from './CyberProfileModal.jsx';
import CyberMyDecksModal from './CyberMyDecksModal.jsx';
import CyberUserDropdown from './CyberUserDropdown.jsx';
import CyberDeckSelectorModal, { AvatarDisplay } from './CyberDeckSelectorModal.jsx';
import { AVATARS, DEFAULT_PLAYER_AVATAR, DEFAULT_BOT_AVATAR, getRandomBotAvatar } from '../data/avatars.js';
import {
  subscribeToAuth,
  logoutUser,
  getUserDecks,
  getLiveCmsFromCloud,
  getUserProfile,
  getUserRankingStats,
  recordLeaderboardMatch,
  recordLeaderboardTowerConquest,
  saveUserTowerProgress,
  subscribeUserTowerProgress,
  saveUserMatchHistory
} from '../utils/firebase.js';
import {
  ARASAKA_TOWER_CONQUEST_POINTS,
  getBotDifficultyMeta,
  getUnlockedBotDifficulty,
  resolvePublicNickname
} from '../utils/rankingSystem.js';
import {
  createInitialGameState,
  applyStartingPlayer,
  calculateStreetCred,
  getAvailableEddies,
  getTotalAvailableEddies,
  spendEddies,
  payEddieCostWithAutoTap,
  payEddieCostIncludingLegends,
  getEffectiveCardCost,
  sellCardForEddies,
  playCard,
  playUnitCard,
  playProgramCard,
  playGearCard,
  getCardType,
  callLegendFaceUp,
  attackRivalGigs,
  fightRivalUnit,
  passTurn,
  finishPassTurn,
  executeStartPhase,
  mulliganHand,
  keepHand,
  hasKeyword,
  calculateGigsToSteal,
  getEligibleFixerDice,
  rollInGig,
  rollDie,
  rollSecureD20,
  parseCardPower,
  getNumericUnitPower,
  parseCardCost,
  getUnitPowerBreakdown,
  getAttackPowerBonus,
  syncRoyceTurnPassiveBonus,
  isCardVendible,
  toggleEddieSpent,
  toggleLegendSpent,
  playLegendToField,
  getGoSoloEffectiveCost,
  getRivalRiotShieldCount,
  canLegendDeployToField,
  canUnitAttack,
  canUnitBeBlocked,
  getUnitAttackRestriction,
  sendDefeatedUnitToGraveyardOrExile,
  sendUnitToBottomDeck,
  resolveFight,
  DICE_CONFIG
} from '../utils/cyberpunkEngine.js';
import {
  runBotTurn,
  decideBotBlocker,
  executeBotReaction,
  resolvePendingAttackAndContinueBot
} from '../utils/botAi.js';
import { getCardRulesText, executeUnitAttackTrigger, executeLegendAbility, executeProgramEffect, executeUnitPlayTrigger, getNumericCost, executeCardSpentTriggers, executeOnGigsStolenTriggers, executeKerryGigRollTrigger, triggerMeredithStoutOnRivalGigModify, getGigMaxFace, executeBlockerUsedTrigger, executeUnitDefeatedTrigger, executeCallLegendTrigger, isArasakaOrGoSoloLegend, queueTargetSelection } from '../utils/cardEffects.js';
import { getCardActivatedAbilities, executeCardActivatedAbility } from '../utils/activatedAbilities.js';
import {
  isSfxEnabled,
  setSfxEnabled,
  unlockAudio,
  playDiceTick,
  playDiceRoll,
  playDiceLand,
  playCardDraw,
  playUnitDeploy,
  playProgramCast,
  playGearEquip,
  playSellEddie,
  playEddieTap,
  playCallLegend,
  playAttackDeclare,
  playBlockIntercept,
  playCombatHit,
  playGigSteal,
  playTurnBanner,
  playUndo,
  playUiConfirm,
  playInvalidTarget,
  playVictory,
  playDefeat
} from '../utils/cyberAudio.js';

// =========================================================================
// CLIP-PATHS GEOMÉTRICOS CYBERPUNK (ESQUINAS RECORTADAS EN DIAGONAL)
// =========================================================================
const CYBER_CLIP =
  'polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 12px 100%, 0 calc(100% - 12px))';
const CYBER_BUTTON =
  'polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 8px 100%, 0 calc(100% - 8px))';
const CYBER_CARD_CLIP =
  'polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 10px 100%, 0 calc(100% - 10px))';
const CYBER_AVATAR_CLIP =
  'polygon(0 0, calc(100% - 14px) 0, 100% 14px, 100% 100%, 14px 100%, 0 calc(100% - 14px))';

// Helper para identificar si una carta es LEYENDA (usa reverso back_leyenda.jpg)
// Las unidades, gears y programas usan reverso normal (back_normal.png)
export function isLegendCard(card) {
  if (!card) return false;
  if (card.isLegend === true) return true;
  const official = (card.officialType || '').toUpperCase();
  if (official === 'LEGEND') return true;
  const cardType = (card.cardType || card.type || '').toUpperCase();
  if (cardType.startsWith('LEGEND') || cardType.includes('LEGEND')) return true;
  return false;
}

// Helper seguro para obtener array de palabras clave (soporta string separado por comas o array)
export function getCardKeywordsArray(card) {
  if (!card || !card.keywords) return [];
  if (Array.isArray(card.keywords)) return card.keywords;
  if (typeof card.keywords === 'string' && card.keywords.trim()) {
    return card.keywords.split(',').map((k) => k.trim()).filter(Boolean);
  }
  return [];
}

// =========================================================================
// COMPONENTE DADO POLIÉDRICO 3D (D4, D6, D8, D10, D12, D20)
// =========================================================================
function PolyhedralDie({
  type = 'd6',
  value = null,
  isWaiting = false,
  isStolen = false,
  size = 48,
  label = '',
  colorScheme = null // 'yellow' | 'red' | null
}) {
  const normType = (type || 'd6').toLowerCase();
  const color =
    colorScheme === 'yellow'
      ? '#FCEE0A'
      : colorScheme === 'red'
      ? '#FF003C'
      : isWaiting
      ? '#6b7280'
      : isStolen
      ? '#c084fc'
      : '#0dfceb';

  return (
    <div
      className="flex flex-col items-center justify-center relative select-none transition-transform hover:scale-110 cursor-pointer shrink-0"
      style={{ width: size }}
      title={`${normType.toUpperCase()}: ${
        value !== null ? `Resultado: ${value} ⭐` : 'En espera en el Fixer'
      }`}
    >
      <CyberDieShape
        dieType={normType}
        value={value}
        size={size}
        color={color}
        selected={Boolean(colorScheme === 'yellow' || colorScheme === 'red' || isStolen)}
        dimmed={isWaiting}
      />
      <span
        className={`text-[8.5px] font-mono font-bold uppercase tracking-tight mt-0.5 leading-none ${
          colorScheme === 'yellow'
            ? 'text-[#FCEE0A]'
            : colorScheme === 'red'
            ? 'text-[#FF003C]'
            : isWaiting
            ? 'text-gray-600'
            : isStolen
            ? 'text-[#c084fc]'
            : 'text-[#0dfceb]'
        }`}
      >
        {label || normType}
      </span>
    </div>
  );
}

// =========================================================================
// MODAL ANIMADO DE TIRADA DE D20 (DADOS AMARILLO Y ROJO CON ANIMACIÓN DE JUEGO)
// =========================================================================
function CyberD20RollModal({ selection, onConfirmStarter, onReroll }) {
  const { playerRoll, botRoll, rollWinner, botDecidedStarter } = selection;
  const playerWon = rollWinner === 'player';

  const [isRolling, setIsRolling] = useState(true);
  const [hasLanded, setHasLanded] = useState(false);
  const [displayPlayerRoll, setDisplayPlayerRoll] = useState(() => rollSecureD20());
  const [displayBotRoll, setDisplayBotRoll] = useState(() => rollSecureD20());
  const [rollProgress, setRollProgress] = useState(0);

  useEffect(() => {
    setIsRolling(true);
    setHasLanded(false);
    setRollProgress(0);

    const startTime = Date.now();
    const duration = 1300; // ~1.3 segundos de rodaje enérgico

    playDiceRoll();
    // Barajeo rápido de números con entropía criptográfica uniforme rollSecureD20()
    const shuffleInterval = setInterval(() => {
      setDisplayPlayerRoll(rollSecureD20());
      setDisplayBotRoll(rollSecureD20());

      const elapsed = Date.now() - startTime;
      const progressPercent = Math.min(100, Math.floor((elapsed / duration) * 100));
      setRollProgress(progressPercent);
    }, 65);

    // Detención e impacto final exactamente en los valores calculados
    const landTimeout = setTimeout(() => {
      clearInterval(shuffleInterval);
      setDisplayPlayerRoll(playerRoll);
      setDisplayBotRoll(botRoll);
      setIsRolling(false);
      setHasLanded(true);
      setRollProgress(100);
      playDiceLand(playerRoll > botRoll || playerRoll === 20);
    }, duration);

    return () => {
      clearInterval(shuffleInterval);
      clearTimeout(landTimeout);
    };
  }, [playerRoll, botRoll]);

  const handleSkipAnimation = () => {
    setDisplayPlayerRoll(playerRoll);
    setDisplayBotRoll(botRoll);
    setIsRolling(false);
    setHasLanded(true);
    setRollProgress(100);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-mono select-none">
      <motion.div
        initial={{ scale: 0.92, opacity: 0, y: 15 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        style={{ clipPath: CYBER_CLIP }}
        className="max-w-2xl w-full bg-[#070a10] border-2 border-[#0dfceb] p-6 sm:p-8 text-center space-y-6 shadow-[0_0_80px_rgba(13,252,235,0.45)] relative max-h-[92vh] overflow-y-auto cyber-scrollbar"
      >
        {/* Rayos láser animados idénticos a la animación de juego */}
        <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#0dfceb] to-transparent top-0 animate-pulse" />
        <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#FCEE0A] to-transparent bottom-0 animate-pulse" />

        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-[#0dfceb]/40 pb-3">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 bg-[#0dfceb] rounded-full animate-ping" />
            <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#0dfceb]">
              INICIO DE PARTIDA // TIRADA DE D20
            </span>
          </div>
          <span className="text-[10px] text-[#0dfceb] uppercase tracking-widest font-bold">
            {hasLanded ? '// DADOS D20 FIJADOS //' : '// LANZANDO DADOS EN NIGHT CITY //'}
          </span>
        </div>

        {/* Explicación oficial */}
        <p className="text-xs sm:text-sm text-gray-300 leading-relaxed max-w-lg mx-auto">
          Al comenzar la partida en Night City, ambos jugadores lanzan su dado <strong>D20</strong>. El jugador con la puntuación más alta <strong>elige si sale él primero o sale el oponente</strong>.
        </p>

        {/* Zona de Duelo: Dado Amarillo (Tú) vs Dado Rojo (Rival) con animación idéntica a rollingAnimation */}
        <div className="grid grid-cols-2 gap-4 sm:gap-6 py-2 max-w-lg mx-auto items-stretch">
          {/* 1. DADO DEL JUGADOR: AMARILLO (#FCEE0A) */}
          <div
            style={{ clipPath: CYBER_CLIP }}
            className={`p-4 sm:p-6 rounded border-2 transition-all duration-300 flex flex-col items-center justify-between gap-3 relative overflow-hidden ${
              hasLanded && playerWon
                ? 'border-[#FCEE0A] bg-gradient-to-b from-[#FCEE0A]/20 via-[#070a10] to-[#070a10] shadow-[0_0_45px_rgba(252,238,10,0.5)] scale-105'
                : 'border-[#FCEE0A]/40 bg-[#070a10] shadow-[0_0_20px_rgba(252,238,10,0.15)]'
            }`}
          >
            {/* Rayos láser en la tarjeta */}
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#FCEE0A] to-transparent top-0 animate-pulse" />
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#FCEE0A] to-transparent bottom-0 animate-pulse" />

            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black uppercase text-[#FCEE0A] tracking-wider z-10">
              <span className="w-2 h-2 rounded-full bg-[#FCEE0A] animate-pulse" />
              <span>TU DADO D20</span>
            </div>

            {/* Dado girando a toda velocidad como cuando juegas */}
            <motion.div
              animate={
                hasLanded
                  ? { rotate: 0, scale: [1.3, 1], y: [-12, 0] }
                  : {
                      rotate: [0, 90, 180, 270, 360],
                      scale: [0.95, 1.15, 0.95, 1.1, 1],
                      y: [0, -10, 5, -5, 0]
                    }
              }
              transition={
                hasLanded
                  ? { duration: 0.45, type: 'spring' }
                  : { repeat: Infinity, duration: 0.45, ease: 'linear' }
              }
              className="my-3 relative flex items-center justify-center"
            >
              <PolyhedralDie
                type="d20"
                value={displayPlayerRoll}
                size={132}
                isWaiting={false}
                isStolen={false}
                colorScheme="yellow"
              />
            </motion.div>

            {/* Tipografía idéntica a la animación de juego */}
            <div className="space-y-1 w-full text-center z-10">
              <h4 className="text-3xl sm:text-4xl font-black uppercase tracking-wider text-white">
                D20:{' '}
                <span
                  className={
                    hasLanded
                      ? playerWon
                        ? 'text-[#FCEE0A] drop-shadow-[0_0_20px_#FCEE0A]'
                        : 'text-gray-500'
                      : 'text-[#FCEE0A]'
                  }
                >
                  {displayPlayerRoll}
                </span>
              </h4>
              <span className="text-xs block font-bold text-gray-400">
                {hasLanded ? (
                  playerWon ? (
                    <span className="inline-block px-2.5 py-0.5 bg-[#FCEE0A] text-black font-black uppercase rounded shadow">
                      🏆 ¡GANADOR!
                    </span>
                  ) : (
                    <span>Puntuación: {playerRoll}</span>
                  )
                ) : (
                  '🎲 Rodando...'
                )}
              </span>
            </div>
          </div>

          {/* 2. DADO DEL RIVAL: ROJO (#FF003C) */}
          <div
            style={{ clipPath: CYBER_CLIP }}
            className={`p-4 sm:p-6 rounded border-2 transition-all duration-300 flex flex-col items-center justify-between gap-3 relative overflow-hidden ${
              hasLanded && !playerWon
                ? 'border-[#FF003C] bg-gradient-to-b from-[#FF003C]/20 via-[#070a10] to-[#070a10] shadow-[0_0_45px_rgba(255,0,60,0.5)] scale-105'
                : 'border-[#FF003C]/40 bg-[#070a10] shadow-[0_0_20px_rgba(255,0,60,0.15)]'
            }`}
          >
            {/* Rayos láser en la tarjeta */}
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#FF003C] to-transparent top-0 animate-pulse" />
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#FF003C] to-transparent bottom-0 animate-pulse" />

            <div className="flex items-center gap-1.5 text-[11px] sm:text-xs font-black uppercase text-[#FF003C] tracking-wider z-10">
              <span className="w-2 h-2 rounded-full bg-[#FF003C] animate-pulse" />
              <span>D20 DEL RIVAL</span>
            </div>

            {/* Dado girando a toda velocidad como cuando juegas */}
            <motion.div
              animate={
                hasLanded
                  ? { rotate: 0, scale: [1.3, 1], y: [-12, 0] }
                  : {
                      rotate: [0, -90, -180, -270, -360],
                      scale: [0.95, 1.15, 0.95, 1.1, 1],
                      y: [0, 10, -5, 5, 0]
                    }
              }
              transition={
                hasLanded
                  ? { duration: 0.45, type: 'spring' }
                  : { repeat: Infinity, duration: 0.45, ease: 'linear' }
              }
              className="my-3 relative flex items-center justify-center"
            >
              <PolyhedralDie
                type="d20"
                value={displayBotRoll}
                size={132}
                isWaiting={false}
                isStolen={false}
                colorScheme="red"
              />
            </motion.div>

            {/* Tipografía idéntica a la animación de juego */}
            <div className="space-y-1 w-full text-center z-10">
              <h4 className="text-3xl sm:text-4xl font-black uppercase tracking-wider text-white">
                D20:{' '}
                <span
                  className={
                    hasLanded
                      ? !playerWon
                        ? 'text-[#FF003C] drop-shadow-[0_0_20px_#FF003C]'
                        : 'text-gray-500'
                      : 'text-[#FF003C]'
                  }
                >
                  {displayBotRoll}
                </span>
              </h4>
              <span className="text-xs block font-bold text-gray-400">
                {hasLanded ? (
                  !playerWon ? (
                    <span className="inline-block px-2.5 py-0.5 bg-[#FF003C] text-white font-black uppercase rounded shadow">
                      🤖 ¡GANADOR!
                    </span>
                  ) : (
                    <span>Puntuación: {botRoll}</span>
                  )
                ) : (
                  '🎲 Rodando...'
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Barra de progreso de animación (durante la tirada) */}
        {isRolling && (
          <div className="space-y-2 max-w-md mx-auto pt-1">
            <div className="flex items-center justify-between text-[10px] text-gray-400">
              <span className="text-[#0dfceb] font-bold">LANZANDO DADOS CUÁNTICOS...</span>
              <span>{rollProgress}%</span>
            </div>
            <div className="w-full h-1.5 bg-gray-800 rounded-full overflow-hidden border border-gray-700">
              <div
                className="h-full bg-gradient-to-r from-[#FCEE0A] via-[#0dfceb] to-[#FF003C] transition-all duration-75"
                style={{ width: `${rollProgress}%` }}
              />
            </div>
            <button
              type="button"
              onClick={handleSkipAnimation}
              className="text-[10px] text-gray-400 hover:text-[#0dfceb] uppercase tracking-wider underline cursor-pointer pt-1"
            >
              ⏩ Saltar animación
            </button>
          </div>
        )}

        {/* Panel de decisión (aparece tras aterrizar los dados) */}
        <AnimatePresence>
          {hasLanded && (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="space-y-4 pt-1"
            >
              {playerWon ? (
                <div className="space-y-4">
                  <div className="p-3 bg-[#FCEE0A]/10 border border-[#FCEE0A]/50 rounded text-center">
                    <h4 className="text-sm sm:text-base font-black text-[#FCEE0A] uppercase tracking-wide">
                      ¡HAS GANADO LA TIRADA ({playerRoll} vs {botRoll})!
                    </h4>
                    <p className="text-xs text-gray-300 mt-1">
                      Tienes la iniciativa. Elige quién jugará el primer turno de la partida:
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg mx-auto">
                    <button
                      type="button"
                      onClick={() => onConfirmStarter('player')}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="py-3 px-4 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-wider cursor-pointer transition-all shadow-[0_0_20px_rgba(13,252,235,0.6)]"
                    >
                      🚀 SALIR YO PRIMERO
                    </button>
                    <button
                      type="button"
                      onClick={() => onConfirmStarter('bot')}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="py-3 px-4 bg-black border-2 border-[#FCEE0A] hover:bg-[#FCEE0A] hover:text-black text-[#FCEE0A] font-black text-xs uppercase tracking-wider cursor-pointer transition-all shadow-[0_0_20px_rgba(252,238,10,0.3)]"
                    >
                      🛡️ QUE SALGA EL RIVAL
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-3 bg-red-950/40 border border-[#FF003C]/50 rounded text-center">
                    <h4 className="text-sm sm:text-base font-black text-[#FF003C] uppercase tracking-wide">
                      EL RIVAL HA GANADO LA TIRADA ({botRoll} vs {playerRoll})
                    </h4>
                    <p className="text-xs text-gray-200 mt-1">
                      🤖 Decisión táctica de la IA:{' '}
                      <strong>
                        {botDecidedStarter === 'bot'
                          ? 'Ha decidido salir él primero.'
                          : 'Ha decidido cederte la iniciativa y que salgas tú primero.'}
                      </strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onConfirmStarter(botDecidedStarter)}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="py-3.5 px-6 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all shadow-[0_0_20px_rgba(13,252,235,0.6)]"
                  >
                    CONTINUAR // RESOLVER MULLIGAN ➔
                  </button>
                </div>
              )}

              {/* Botón para volver a tirar dados si se desea repetir */}
              {onReroll && (
                <div className="pt-2 border-t border-gray-800">
                  <button
                    type="button"
                    onClick={onReroll}
                    className="text-[11px] text-gray-400 hover:text-[#FCEE0A] uppercase tracking-wider font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>🔄</span>
                    <span>VOLVER A TIRAR DADOS</span>
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

// =========================================================================
// REVERSO OFICIAL DE CARTA (Normal y Leyenda)
// =========================================================================
function CyberCardBack({ className = '', count = null, isLegend = false, card = null }) {
  const [imgError, setImgError] = useState(false);
  const legend = isLegend || isLegendCard(card);
  const src = legend ? '/images/back_leyenda.jpg' : '/images/back_normal.png';

  if (!imgError) {
    return (
      <div className={`relative rounded-sm overflow-hidden select-none shadow-md ${className}`}>
        <img
          src={src}
          alt={legend ? 'Legend Card Back' : 'Cyberpunk TCG Card Back'}
          className="w-full h-full object-cover pointer-events-none"
          onError={() => setImgError(true)}
        />
        {count !== null && (
          <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/90 text-[#00F0FF] border border-[#0dfceb]/40 font-mono font-black text-[9px] sm:text-[10px] rounded shadow">
            {count}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative bg-[#FCEE0A] border-2 border-black rounded-sm overflow-hidden flex flex-col items-center justify-center select-none shadow-md ${className}`}
    >
      <div className="absolute inset-1 border border-black/30 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-tr from-black/15 via-transparent to-white/20 pointer-events-none" />
      <span className="font-black text-black text-[11px] sm:text-[13px] tracking-widest font-mono uppercase -rotate-90 whitespace-nowrap">
        CYBERPUNK <span className="text-[#FF003C]">TCG</span>
      </span>
      {count !== null && (
        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black text-[#00F0FF] font-mono font-black text-[9px] sm:text-[10px]">
          {count}
        </span>
      )}
    </div>
  );
}

// =========================================================================
// PILA DE MAZO / DESCARTE (Reverso amarillo #FCEE0A con corte diagonal)
// =========================================================================
function CyberDeckPile({
  count = 0,
  isTrash = false,
  topCard = null,
  onClick = null,
  onContextMenu = null,
  label = 'MAZO',
  sizeClass = 'w-16 sm:w-20 aspect-[5/7]'
}) {
  return (
    <div
      onClick={onClick}
      onContextMenu={onContextMenu}
      style={{ clipPath: CYBER_CLIP }}
      className={`relative ${sizeClass} overflow-hidden select-none cursor-pointer transition-all hover:scale-105 shrink-0 shadow-lg ${
        isTrash
          ? topCard
            ? 'bg-[#070a10] border-2 border-[#0dfceb] shadow-[0_0_15px_rgba(13,252,235,0.4)] hover:shadow-[0_0_20px_rgba(13,252,235,0.7)]'
            : 'bg-[#070a10] border-2 border-dashed border-[#0dfceb]/40 hover:border-[#0dfceb]'
          : 'bg-[#FCEE0A] border-2 border-black hover:shadow-[0_0_20px_rgba(252,238,10,0.6)]'
      }`}
      title={`${label}: ${count} cartas`}
    >
      {!isTrash ? (
        <div className="w-full h-full relative overflow-hidden flex flex-col items-center justify-center bg-[#FCEE0A]">
          {/* Patrón de líneas diagonales técnicas */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                'repeating-linear-gradient(45deg, #000 0, #000 2px, transparent 0, transparent 8px)'
            }}
          />
          <img
            src="/images/back_normal.png"
            alt="Reverso Mazo"
            className="w-full h-full object-cover pointer-events-none opacity-90"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 border border-black/40 pointer-events-none" />
          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black text-[#00F0FF] border border-[#0dfceb]/40 font-mono font-black text-[9px] sm:text-[10px] rounded shadow">
            {count}
          </div>
          <div className="absolute top-1 left-1 px-1 bg-black text-[#FCEE0A] font-mono font-black text-[7px] sm:text-[8px] uppercase tracking-wider">
            {label}
          </div>
        </div>
      ) : (
        <div className="w-full h-full relative overflow-hidden flex flex-col items-center justify-center bg-[#070a10]">
          {topCard ? (
            <>
              <img
                src={topCard.image}
                alt="Trash"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75 pointer-events-none" />
            </>
          ) : (
            <div className="text-center p-1 font-mono text-[8px] sm:text-[9px] text-gray-500">
              TRASH
              <br />
              VACÍO
            </div>
          )}
          <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black text-[#FF003C] border border-[#FF003C]/40 font-mono font-black text-[9px] sm:text-[10px] rounded shadow z-10 flex items-center gap-0.5">
            <span>🗑️</span>
            <span>{count}</span>
          </div>
          <div className="absolute top-1 left-1 px-1 bg-black text-gray-300 font-mono font-black text-[7px] sm:text-[8px] uppercase tracking-wider z-10">
            {label}
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// GESTIÓN DE PERSISTENCIA LOCAL (F5 / CERRAR Y REABRIR NAVEGADOR)
// =========================================================================
const CP_SIM_STORAGE_KEY = 'cp_sim_save';

function loadSavedGame() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CP_SIM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.gameState &&
      parsed.gameState.player &&
      parsed.gameState.bot &&
      Array.isArray(parsed.gameState.player.hand) &&
      Array.isArray(parsed.gameState.player.legends) &&
      Array.isArray(parsed.gameState.bot.legends)
    ) {
      return parsed;
    }
  } catch (err) {
    console.warn('Error al leer partida guardada en localStorage:', err);
  }
  return null;
}

// =========================================================================
// COMPONENTE PRINCIPAL DEL SIMULADOR
// =========================================================================
export default function CyberSimulator({ initialCards = [], initialCms = {} }) {
  // Control de hidratación segura en el cliente (evita crash en React 19)
  const [isClient, setIsClient] = useState(false);

  // Mazo seleccionado para Jugador y Bot (hidratado en vivo desde Firestore si hay cambios recientes en /admin)
  const [availableDecks, setAvailableDecks] = useState(() => initialCms.decks || []);
  useEffect(() => {
    let active = true;
    getLiveCmsFromCloud().then((liveCms) => {
      if (!active || !Array.isArray(liveCms?.decks) || liveCms.decks.length === 0) return;
      const cloudTs = Number(liveCms.updatedAtMs) || 0;
      const localDecksTs = Number(initialCms?.decksUpdatedAtMs) || 0;
      if (cloudTs < localDecksTs) return;
      setAvailableDecks(liveCms.decks);
    });
    return () => {
      active = false;
    };
  }, []);
  const [selectedPlayerDeckIdx, setSelectedPlayerDeckIdx] = useState(0);
  const [selectedBotDeckIdx, setSelectedBotDeckIdx] = useState(1);

  // Estado del juego
  const [gameState, setGameState] = useState(null);
  const [isBotThinking, setIsBotThinking] = useState(false);
  const [selectedHandCard, setSelectedHandCard] = useState(null);
  const [selectedFieldUnit, setSelectedFieldUnit] = useState(null);
  const [inspectedCard, setInspectedCard] = useState(null);
  const [isInspectedFlipped, setIsInspectedFlipped] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [helpModalTab, setHelpModalTab] = useState('turn');
  const [showTurnGuideModal, setShowTurnGuideModal] = useState(false);

  // Estados para Drag & Drop y Animación de Dados
  const [isDragOverField, setIsDragOverField] = useState(false);
  const [isDragOverEddies, setIsDragOverEddies] = useState(false);
  const draggingHandCardIdRef = useRef(null);

  const resetDragUiState = () => {
    draggingHandCardIdRef.current = null;
    setIsDragOverField(false);
    setIsDragOverEddies(false);
  };

  const readDraggedCardId = (e) => {
    let raw = '';
    try {
      raw = e?.dataTransfer?.getData('text/plain') || '';
    } catch {}
    if (!raw || /^https?:\/\//i.test(raw) || raw.startsWith('/images/')) {
      raw = draggingHandCardIdRef.current || '';
    }
    return String(raw || '').trim();
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onGlobalDragReset = () => resetDragUiState();
    window.addEventListener('dragend', onGlobalDragReset);
    window.addEventListener('blur', onGlobalDragReset);
    return () => {
      window.removeEventListener('dragend', onGlobalDragReset);
      window.removeEventListener('blur', onGlobalDragReset);
    };
  }, []);
  const [rollingAnimation, setRollingAnimation] = useState(null);

  // Popup de Transmisión Kiroshi (avisos de falta de Eddies, triggers, etc.)
  const [holocall, setHolocall] = useState(null);

  // Modal interactivo para robar Gigs específicos del rival
  const [pendingGigTheft, setPendingGigTheft] = useState(null);

  // Modal para inspeccionar la pila completa de Trash / Descartes
  const [viewingTrashModal, setViewingTrashModal] = useState(null);

  // Modal de activación de River Ward u otras leyendas para elegir Gear y Unidad destino
  const [pendingLegendGearModal, setPendingLegendGearModal] = useState(null);

  // Modal de solicitud y aceptación de revancha tras finalizar una partida
  const [rematchModal, setRematchModal] = useState(null);

  // Drawer / menú lateral HUD para resoluciones móviles y tablets (< lg)
  const [isHudOpen, setIsHudOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Estados de Adaptación de Resolución, Zoom y Pantalla Completa
  const [zoomMode, setZoomMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cyber_sim_zoom') || 'auto';
    }
    return 'auto';
  });
  const [autoScale, setAutoScale] = useState(1);
  const [isKiroshiCollapsed, setIsKiroshiCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('cyber_sim_kiroshi_collapsed') === 'true';
    }
    return false;
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Cálculo dinámico de autoScale para que todo el tablero encaje sin scroll vertical en portátiles y monitores
  useEffect(() => {
    const handleResize = () => {
      if (typeof window === 'undefined') return;
      const h = window.innerHeight;
      // Espacio disponible para el tapete entre cabecera (~45px) y dock inferior (~135px)
      const availH = Math.max(260, h - 180);
      // Altura de referencia del campo de batalla (unscaled natural height ~750px)
      // En portátiles (MacBook Air 1440x740), calcula automáticamente ~0.74 (74%) eliminando todo scroll
      const refH = 760;
      const calculatedScale = Math.min(1.0, Math.max(0.55, Math.round((availH / refH) * 100) / 100));
      setAutoScale(calculatedScale);
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Escuchar cambios de Pantalla Completa nativa del navegador
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const effectiveScale = useMemo(() => {
    if (zoomMode === '1') return 1;
    if (zoomMode === '0.9') return 0.9;
    if (zoomMode === '0.8') return 0.8;
    if (zoomMode === '0.75') return 0.75;
    if (zoomMode === '0.7') return 0.7;
    if (zoomMode === '0.65') return 0.65;
    return autoScale;
  }, [zoomMode, autoScale]);

  // Autenticación con Firebase y gestión de mazos en la nube / local
  const [currentUser, setCurrentUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [userCloudDecks, setUserCloudDecks] = useState([]);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMyDecksModal, setShowMyDecksModal] = useState(false);
  const [showDeckSelectorModal, setShowDeckSelectorModal] = useState(false);
  const [showBugReportModal, setShowBugReportModal] = useState(false);
  const [showLobby, setShowLobby] = useState(true);
  const [hasResumableMatch, setHasResumableMatch] = useState(false);
  const [towerProgressVersion, setTowerProgressVersion] = useState(0);
  const [towerSyncStatus, setTowerSyncStatus] = useState('guest'); // 'guest' | 'syncing' | 'synced' | 'error'
  const [autoPayEddies, setAutoPayEddies] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = localStorage.getItem('cp_sim_auto_pay');
      return saved === null ? false : saved === 'true';
    } catch {
      return false;
    }
  });
  const [recentHighlights, setRecentHighlights] = useState({});
  const prevBoardSnapshotRef = useRef(null);
  const [transientBotArrows, setTransientBotArrows] = useState([]);
  const lastBotArrowBatchRef = useRef(null);
  const [botSpotlight, setBotSpotlight] = useState(null);
  const lastBotSpotlightIdRef = useRef(null);
  const [turnBanner, setTurnBanner] = useState(null); // { isPlayer: bool, turnNumber: number }
  const prevTurnBannerKeyRef = useRef(null);
  const [delayingFixerModal, setDelayingFixerModal] = useState(false);
  const [sfxEnabled, setSfxEnabledState] = useState(() => isSfxEnabled());
  const prevAudioLogStateRef = useRef({ matchId: null, len: 0 });
  const lastGameOverSfxMatchRef = useRef(null);

  const toggleSfx = () => {
    const next = setSfxEnabled(!sfxEnabled);
    setSfxEnabledState(next);
    if (next) {
      playUiConfirm();
    }
  };

  // Desbloquear Web Audio API en el primer gesto del usuario (Chrome/Safari/Móvil)
  useEffect(() => {
    const onFirstGesture = () => unlockAudio();
    window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
    window.addEventListener('keydown', onFirstGesture, { passive: true, once: true });
    return () => {
      window.removeEventListener('pointerdown', onFirstGesture);
      window.removeEventListener('keydown', onFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (showLobby || !gameState || gameState.isGameOver || !gameState.mulliganDecided) {
      setTurnBanner(null);
      setDelayingFixerModal(false);
      return;
    }
    const key = `${gameState.matchId}-${gameState.turnNumber}-${gameState.activePlayer}`;
    if (prevTurnBannerKeyRef.current === key) return;
    prevTurnBannerKeyRef.current = key;

    // Al salir del Mulligan en Turno 1 siendo tu turno y con el dado ya listo para elegir:
    // abrir INMEDIATAMENTE (0 ms) el modal de selección de dado del Fixer sin banner ni retraso intermedio!
    const isImmediatePostMulliganGigPick =
      Number(gameState.turnNumber || 1) === 1 &&
      gameState.activePlayer === 'player' &&
      !gameState.pendingStartPhase &&
      (gameState.pendingGigRoll || gameState.phase === 'START_GIG_SELECT') &&
      (gameState.player?.fixerDice?.length || 0) > 0;
    if (isImmediatePostMulliganGigPick) {
      setTurnBanner(null);
      setDelayingFixerModal(false);
      return;
    }

    setTurnBanner({
      isPlayer: gameState.activePlayer === 'player',
      turnNumber: gameState.turnNumber || 1,
      id: `${key}-${Date.now()}`
    });
  }, [gameState?.matchId, gameState?.turnNumber, gameState?.activePlayer, gameState?.mulliganDecided, gameState?.isGameOver, gameState?.pendingStartPhase, gameState?.pendingGigRoll, gameState?.phase, showLobby]);

  // Coreografía de cambio de turno:
  // 1) Sale la animación de turno con TODO el tablero congelado (1.8s)
  // 2) Al desaparecer la animación, se ejecuta executeStartPhase (enderezar cartas, robar carta, tirar dado)
  // 3) Si es tu turno, se dejan 650ms para ver el enderezado y el robo antes de abrir "ELIGE UN DADO"
  useEffect(() => {
    if (!turnBanner) return;
    const isPlayerTurnBanner = turnBanner.isPlayer;
    const t = window.setTimeout(() => {
      setTurnBanner(null);
      if (isPlayerTurnBanner) {
        setDelayingFixerModal(true);
      }
      setGameState((prev) => {
        if (!prev || !prev.pendingStartPhase || prev.isGameOver) return prev;
        executeStartPhase(prev, prev.activePlayer);
        return { ...prev };
      });
    }, 1800);
    return () => window.clearTimeout(t);
  }, [turnBanner]);

  useEffect(() => {
    if (!delayingFixerModal) return;
    const hasStartTrigger =
      gameState?.lastLegendTriggerBatch?.turnNumber === gameState?.turnNumber &&
      (gameState?.lastLegendTriggerBatch?.items || []).length > 0;
    const delayMs = hasStartTrigger ? 1450 : 650;
    const t = window.setTimeout(() => setDelayingFixerModal(false), delayMs);
    return () => window.clearTimeout(t);
  }, [delayingFixerModal, gameState?.lastLegendTriggerBatch?.batchId]);

  // Red de seguridad: si tras recargar partida quedó pendingStartPhase sin banner activo, arrancarlo limpiamente
  useEffect(() => {
    if (showLobby || !gameState || gameState.isGameOver || !gameState.pendingStartPhase || turnBanner) return;
    const key = `${gameState.matchId}-${gameState.turnNumber}-${gameState.activePlayer}`;
    if (prevTurnBannerKeyRef.current !== key) return;
    const t = window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev || !prev.pendingStartPhase || prev.isGameOver) return prev;
        executeStartPhase(prev, prev.activePlayer);
        return { ...prev };
      });
    }, 250);
    return () => window.clearTimeout(t);
  }, [gameState?.pendingStartPhase, turnBanner, showLobby, gameState?.isGameOver, gameState?.matchId, gameState?.turnNumber, gameState?.activePlayer]);
  const [stagedTarget, setStagedTarget] = useState(null);
  const [pendingGigNumberPick, setPendingGigNumberPick] = useState(null);
  const [pendingManualPayment, setPendingManualPayment] = useState(null);
  const [pendingGearEquip, setPendingGearEquip] = useState(null); // { cardInstanceId, card, cost, stagedTargetId }
  const [invalidTargetAlert, setInvalidTargetAlert] = useState(null); // { message, seq }
  const invalidTargetTimerRef = useRef(null);
  const [legendTriggerToast, setLegendTriggerToast] = useState(null); // { batchId, items: [] }
  const lastLegendTriggerBatchRef = useRef(null);
  const legendTriggerTimerRef = useRef(null);

  // =========================================================================
  // MULTIJUGADOR ONLINE PVP (ESTRICTAMENTE AISLADO: CERO IMPACTO EN MODOS IA)
  // =========================================================================
  const trackedFinishedMatchIdRef = useRef(null);

  // Telemetría diaria del simulador (/admin -> ESTADÍSTICAS)
  useEffect(() => {
    trackPageView('simulador');
  }, []);

  // Contabilizar fin de partida una sola vez por matchId (IA o PvP)
  useEffect(() => {
    if (!gameState?.isGameOver || !gameState?.winner) return;
    if (gameState.isSpectator) return;
    // En PvP solo contabiliza el asiento p1 para no duplicar la partida
    if (gameState.isPvp && gameState.pvpSeat !== 'p1') return;
    const mId = gameState.matchId || `fin_${gameState.turnNumber}_${gameState.winner}`;
    if (trackedFinishedMatchIdRef.current === mId) return;
    trackedFinishedMatchIdRef.current = mId;

    const mode = gameState.isPvp
      ? 'pvp'
      : seriesState?.mode === 'arasaka_tower'
      ? 'arasaka_tower'
      : seriesState?.mode === 'ranked_bo3'
      ? 'ranked_bo3'
      : 'practice';
    const towerConquered = Boolean(
      mode === 'arasaka_tower' &&
      gameState.winner === 'player' &&
      !seriesState?.wasChampionRun &&
      Number(seriesState?.towerStage || 1) === TOTAL_TOWER_STAGES
    );
    trackSimulatorEvent('match_finish', { mode, towerConquered });
  }, [gameState?.isGameOver, gameState?.winner, gameState?.matchId]);

  const [showPvpLobby, setShowPvpLobby] = useState(false);
  const [pvpLobbyMinimized, setPvpLobbyMinimized] = useState(false);
  const pvpLobbyMinimizedRef = useRef(false);
  useEffect(() => {
    pvpLobbyMinimizedRef.current = pvpLobbyMinimized;
  }, [pvpLobbyMinimized]);
  const [pvpInitialUrlCode, setPvpInitialUrlCode] = useState('');
  const [pvpRoomCode, setPvpRoomCode] = useState(null);
  const [pvpSeat, setPvpSeat] = useState(null); // 'p1' | 'p2' | 'spectator' | null
  const [pvpRoom, setPvpRoom] = useState(null);
  const [pvpChatMessages, setPvpChatMessages] = useState([]);
  const [pvpSpectators, setPvpSpectators] = useState([]);
  const [pvpSyncError, setPvpSyncError] = useState('');
  const pvpIncomingSyncRef = useRef(false);
  const pvpLocalUiOnlyRef = useRef(false);
  const pvpLastAppliedVersionRef = useRef(0);
  const pvpRoomRef = useRef(null);
  const pvpCommitInFlightRef = useRef(false);
  const pvpPendingCommitRef = useRef(null);
  const pvpPrevAuthorityRef = useRef(false);
  const [pvpNowMs, setPvpNowMs] = useState(() => Date.now());
  const [pvpLinkCopied, setPvpLinkCopied] = useState(false);
  const [cyberConfirmModal, setCyberConfirmModal] = useState(null); // { title, message, confirmLabel, cancelLabel, danger, onConfirm }
  const [activeCardShowcase, setActiveCardShowcase] = useState(null);
  const cardShowcaseQueueRef = useRef([]);
  const [pvpStarterBanner, setPvpStarterBanner] = useState(null);
  const lastPvpStarterAnnIdRef = useRef(null);
  const lastPvpArrowBatchRef = useRef(null);
  const lastPvpShowcaseIdRef = useRef(null);
  const lastIncomingRematchRef = useRef(false);

  const hasPvpRoom = Boolean(pvpRoomCode && pvpSeat);
  // Mientras la sala está en LOBBY (esperando rival), isPvpMode es false para poder jugar Torre Arasaka / Ranked / Práctica con el lobby minimizado sin interferencias
  const isPvpMode = Boolean(
    hasPvpRoom &&
    pvpRoom &&
    ['D20', 'SIDEBOARD', 'MULLIGAN', 'PLAYING', 'FINISHED'].includes(pvpRoom.status)
  );
  const isPvpSpectator = isPvpMode && pvpSeat === 'spectator';
  const hasPvpAuthority = Boolean(
    isPvpMode &&
    !isPvpSpectator &&
    pvpRoom?.status === 'PLAYING' &&
    pvpRoom?.turnAuthority === pvpSeat
  );

  const clearPvpRoomUrlParam = () => {
    try {
      if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
        const params = new URLSearchParams(window.location.search);
        params.delete('room');
        const nextSearch = params.toString();
        window.history.replaceState({}, '', `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`);
      }
    } catch {}
  };

  // Persistir sesión PvP SOLO mientras hay una partida activa en curso (D20 / MULLIGAN / PLAYING / SIDEBOARD)
  // para reconexión tras F5; si estás en LOBBY o la sala acabó/cerró, limpiar para que F5 abra la pantalla principal.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const st = pvpRoom?.status;
      const isActiveMatch =
        st === 'D20' || st === 'MULLIGAN' || st === 'PLAYING' || st === 'SIDEBOARD';
      if (pvpRoomCode && pvpSeat && isActiveMatch) {
        sessionStorage.setItem('cp_sim_pvp_session', JSON.stringify({ roomCode: pvpRoomCode, seat: pvpSeat }));
      } else {
        sessionStorage.removeItem('cp_sim_pvp_session');
        if (st === 'FINISHED' || st === 'CLOSED' || st === 'ABANDONED') {
          clearPvpRoomUrlParam();
        }
      }
    } catch {}
  }, [pvpRoomCode, pvpSeat, pvpRoom?.status]);

  // Sonido de alerta cuando el rival solicita revancha online
  useEffect(() => {
    if (!isPvpMode || isPvpSpectator || pvpRoom?.status !== 'FINISHED') {
      lastIncomingRematchRef.current = false;
      return;
    }
    const oppKey = pvpSeat === 'p1' ? 'p2' : 'p1';
    const incoming = Boolean(pvpRoom?.rematchVotes?.[oppKey] && !pvpRoom?.rematchVotes?.[pvpSeat]);
    if (incoming && !lastIncomingRematchRef.current) {
      playUiConfirm();
    }
    lastIncomingRematchRef.current = incoming;
  }, [isPvpMode, isPvpSpectator, pvpRoom?.status, pvpRoom?.rematchVotes, pvpSeat]);

  // Notificación muy visible + sonido al elegir quién sale primero en Online PvP (D20 o BO3)
  useEffect(() => {
    if (!isPvpMode || !pvpRoom?.starterAnnouncement?.id) return;
    const ann = pvpRoom.starterAnnouncement;
    if (lastPvpStarterAnnIdRef.current === ann.id) return;
    lastPvpStarterAnnIdRef.current = ann.id;
    setPvpStarterBanner(ann);
    playTurnBanner(ann.starterSeat === pvpSeat);
    const timer = window.setTimeout(() => {
      setPvpStarterBanner((cur) => (cur?.id === ann.id ? null : cur));
    }, 5500);
    return () => window.clearTimeout(timer);
  }, [isPvpMode, pvpRoom?.starterAnnouncement?.id, pvpSeat]);

  // Auto-reconectar SOLO a una partida PvP activa en curso tras F5, o abrir ?room=XXXXXX si esa sala sigue viva
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let unsubProbe = null;
    try {
      const params = new URLSearchParams(window.location.search);
      const urlRoom = normalizeRoomCode(params.get('room') || '');
      const savedRaw = sessionStorage.getItem('cp_sim_pvp_session');
      if (savedRaw && currentUser?.uid && !pvpRoomCode) {
        const saved = JSON.parse(savedRaw);
        if (saved?.roomCode && saved?.seat && (!urlRoom || urlRoom === saved.roomCode)) {
          setPvpRoomCode(saved.roomCode);
          setPvpSeat(saved.seat);
          return;
        }
      }
      if (urlRoom && !pvpRoomCode) {
        if (!currentUser?.uid) {
          // Sin sesión iniciada, limpiar el código viejo de la URL para que F5 muestre la pantalla principal
          clearPvpRoomUrlParam();
          return;
        }
        // Verificar primero si la sala de la URL sigue viva antes de abrir el modal del Online
        let handled = false;
        unsubProbe = subscribePvpRoom(
          urlRoom,
          (room) => {
            if (handled) return;
            handled = true;
            if (unsubProbe) {
              try { unsubProbe(); } catch {}
              unsubProbe = null;
            }
            const updatedMs = Number(room?.updatedAtMs || room?.createdAtMs || 0);
            const isFreshLobbyInvite =
              room?.status === 'LOBBY' &&
              room?.players?.p1?.uid !== currentUser.uid &&
              (!updatedMs || Date.now() - updatedMs < 20 * 60 * 1000);
            const isActiveUserMatch =
              room &&
              (room.status === 'D20' ||
                room.status === 'MULLIGAN' ||
                room.status === 'PLAYING' ||
                room.status === 'SIDEBOARD') &&
              (room.players?.p1?.uid === currentUser.uid || room.players?.p2?.uid === currentUser.uid);
            if (isFreshLobbyInvite || isActiveUserMatch) {
              setPvpInitialUrlCode(urlRoom);
              setShowPvpLobby(true);
            } else {
              // Sala propia abandonada, expirada, cerrada o finalizada: limpiar ?room= y mostrar pantalla principal del simulador
              clearPvpRoomUrlParam();
              setPvpInitialUrlCode('');
              setShowPvpLobby(false);
            }
          },
          () => {
            if (handled) return;
            handled = true;
            if (unsubProbe) {
              try { unsubProbe(); } catch {}
              unsubProbe = null;
            }
            clearPvpRoomUrlParam();
          }
        );
      }
    } catch {}
    return () => {
      if (unsubProbe) {
        try { unsubProbe(); } catch {}
      }
    };
  }, [currentUser?.uid]);

  // Reloj 1s para temporizador de inactividad PvP (120s anti-AFK) y detección de desconexión del rival
  const [pvpClaimingTimeout, setPvpClaimingTimeout] = useState(false);
  const pvpWarnedAnchorRef = useRef(0);
  useEffect(() => {
    if (!isPvpMode) return;
    setPvpNowMs(Date.now());
    const t = window.setInterval(() => setPvpNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [isPvpMode]);

  // Aviso sonoro sutil en los últimos 15 segundos de tu turno/reacción PvP
  useEffect(() => {
    if (!isPvpMode || isPvpSpectator || pvpRoom?.status !== 'PLAYING' || !hasPvpAuthority || gameState?.isGameOver) {
      return;
    }
    const anchorMs = Number(pvpRoom?.turnAuthorityChangedAtMs || pvpRoom?.updatedAtMs || 0);
    if (!anchorMs) return;
    const remSec = Math.max(0, Math.ceil((PVP_INACTIVITY_TIMEOUT_MS - (pvpNowMs - anchorMs)) / 1000));
    if (remSec <= PVP_TIMEOUT_WARNING_SEC && remSec > 0 && pvpWarnedAnchorRef.current !== anchorMs) {
      pvpWarnedAnchorRef.current = anchorMs;
      playUiConfirm();
    }
  }, [isPvpMode, isPvpSpectator, pvpRoom?.status, pvpRoom?.turnAuthorityChangedAtMs, pvpRoom?.updatedAtMs, hasPvpAuthority, gameState?.isGameOver, pvpNowMs]);

  // Aviso sonoro en PvP cuando te llega el turno, un ataque (Reacción) o una decisión interactiva
  useEffect(() => {
    if (!isPvpMode || isPvpSpectator || !gameState?.isPvp || gameState.isGameOver) {
      pvpPrevAuthorityRef.current = false;
      return;
    }
    const prevAuth = pvpPrevAuthorityRef.current;
    pvpPrevAuthorityRef.current = hasPvpAuthority;
    if (hasPvpAuthority && !prevAuth) {
      if (gameState.pendingReaction) {
        playAttackDeclare();
      } else if (gameState.pendingCardChoice || gameState.pendingModalChoice || gameState.pendingTargetSelection) {
        playUiConfirm();
      } else {
        playTurnBanner(true);
      }
    }
  }, [hasPvpAuthority, isPvpMode, isPvpSpectator, gameState?.isPvp, gameState?.isGameOver, gameState?.pendingReaction, gameState?.pendingCardChoice, gameState?.pendingModalChoice, gameState?.pendingTargetSelection]);

  // Suscripción en tiempo real a la sala PvP, chat y espectadores + heartbeat de presencia
  useEffect(() => {
    if (!pvpRoomCode || !pvpSeat) {
      setPvpRoom(null);
      setPvpChatMessages([]);
      setPvpSpectators([]);
      pvpRoomRef.current = null;
      pvpLastAppliedVersionRef.current = 0;
      return;
    }

    const unsubRoom = subscribePvpRoom(
      pvpRoomCode,
      (room) => {
        if (!room || room.status === 'CLOSED' || room.status === 'ABANDONED') {
          try { sessionStorage.removeItem('cp_sim_pvp_session'); } catch {}
          clearPvpRoomUrlParam();
          setPvpRoom(null);
          pvpRoomRef.current = null;
          setPvpRoomCode(null);
          setPvpSeat(null);
          setPvpInitialUrlCode('');
          setPvpLobbyMinimized(false);
          setShowPvpLobby(false);
          setShowLobby(true);
          return;
        }
        pvpRoomRef.current = room;
        setPvpRoom(room);

        if (room.status === 'D20' || room.status === 'SIDEBOARD' || room.status === 'MULLIGAN' || room.status === 'PLAYING' || room.status === 'FINISHED') {
          setPvpLobbyMinimized(false);
          setShowPvpLobby(false);
          setShowLobby(false);
          setSeriesState(null);
        }

        if (room.canonicalState && (room.version || 0) !== pvpLastAppliedVersionRef.current) {
          pvpLastAppliedVersionRef.current = room.version || 0;
          const projected = projectStateForSeat(room.canonicalState, pvpSeat);
          // Si la actualización viene del rival (o cambia de fase/turno ajeno), limpiar historial local de Undo
          if (room.lastAction?.bySeat && room.lastAction.bySeat !== pvpSeat) {
            setHistory([]);
          }
          pvpIncomingSyncRef.current = true;
          setGameState(projected);

          // Si el estado sincronizado contiene un robo de Gigs Fase 4 asignado a este jugador, abrir su modal
          if (
            projected?.pendingGigTheftState &&
            isLocalSeatPromptOwner(projected.pendingGigTheftState, projected)
          ) {
            const st = projected.pendingGigTheftState;
            const attUnit = (projected.player?.field || []).find((u) => u.instanceId === st.attackerUnitId);
            if (attUnit) {
              setPendingGigTheft({
                countToSteal: st.countToSteal,
                selectedDice: st.selectedDice || [],
                attackerUnit: attUnit,
                attackerUnitId: attUnit.instanceId,
                phase4Ready: true
              });
            }
          } else {
            setPendingGigTheft(null);
          }
        }
      },
      (err) => {
        setPvpSyncError(err?.message || 'Error de conexión con la sala online.');
      }
    );

    const unsubChat = subscribePvpChat(pvpRoomCode, (msgs) => setPvpChatMessages(msgs));
    const unsubSpecs = subscribePvpSpectators(pvpRoomCode, (list) => setPvpSpectators(list));

    const hb = window.setInterval(() => {
      if (pvpSeat === 'spectator') {
        touchPvpSpectator(pvpRoomCode, currentUser);
      } else {
        heartbeatPvpSeat(pvpRoomCode, pvpSeat);
      }
    }, 20_000);

    return () => {
      unsubRoom();
      unsubChat();
      unsubSpecs();
      window.clearInterval(hb);
    };
  }, [pvpRoomCode, pvpSeat, currentUser?.uid]);

  // Publicación automática con cola sin pérdida (zero-drop) de cada jugada local hacia Firestore
  const flushPvpCommit = (stateToCommit) => {
    if (!stateToCommit || !pvpRoomCode || !pvpSeat || pvpSeat === 'spectator') return;
    const latestRoom = pvpRoomRef.current;
    if (!latestRoom || latestRoom.status !== 'PLAYING') return;
    if (latestRoom.turnAuthority !== pvpSeat) return;

    if (pvpCommitInFlightRef.current) {
      // Guardar la versión más reciente para enviarla inmediatamente al terminar la transacción en curso
      pvpPendingCommitRef.current = stateToCommit;
      return;
    }

    pvpCommitInFlightRef.current = true;
    const expectedVer = Math.max(latestRoom.version || 0, pvpLastAppliedVersionRef.current || 0);
    commitPvpGameState(pvpRoomCode, pvpSeat, stateToCommit, expectedVer)
      .then((res) => {
        if (res?.committed && typeof res.version === 'number') {
          pvpLastAppliedVersionRef.current = res.version;
          if (pvpRoomRef.current) {
            pvpRoomRef.current = {
              ...pvpRoomRef.current,
              version: res.version,
              turnAuthority: res.turnAuthority ?? pvpRoomRef.current.turnAuthority
            };
          }
          setPvpSyncError('');
        }
      })
      .catch((err) => {
        if (err?.message !== 'STATE_CONFLICT') {
          console.warn('Error sincronizando estado PvP:', err);
          setPvpSyncError('Re-sincronizando estado con el rival...');
        }
      })
      .finally(() => {
        pvpCommitInFlightRef.current = false;
        const queued = pvpPendingCommitRef.current;
        pvpPendingCommitRef.current = null;
        if (queued && pvpRoomRef.current?.turnAuthority === pvpSeat && pvpRoomRef.current?.status === 'PLAYING') {
          flushPvpCommit(queued);
        }
      });
  };

  useEffect(() => {
    if (!isPvpMode || isPvpSpectator || !gameState?.isPvp) return;
    if (pvpIncomingSyncRef.current) {
      pvpIncomingSyncRef.current = false;
      return;
    }
    if (pvpLocalUiOnlyRef.current) {
      pvpLocalUiOnlyRef.current = false;
      return;
    }
    flushPvpCommit(gameState);
  }, [gameState, isPvpMode, isPvpSpectator, pvpRoomCode, pvpSeat]);

  // Rendición unificada para TODOS los modos (Torre Arasaka, Ranked BO3, Modo Testeo y PvP Online)
  const handleConcedeMatch = () => {
    if (!gameState || gameState.isGameOver || gameState.isSpectator) return;

    if (isPvpMode && pvpRoomCode && pvpSeat && !isPvpSpectator) {
      const isBo3 = (pvpRoom?.matchFormat || pvpRoom?.series?.format || 'bo3') === 'bo3';
      setCyberConfirmModal({
        title: '🏳️ RENDIRSE EN DUELO ONLINE',
        message: isBo3
          ? '¿Seguro que quieres conceder esta partida de la serie BO3? Pasaréis al banquillo si la serie continúa.'
          : '¿Seguro que quieres rendirte en este duelo online?',
        confirmLabel: '🏳️ SÍ, RENDIRME',
        cancelLabel: 'CANCELAR',
        danger: true,
        onConfirm: () => {
          concedePvpMatch(pvpRoomCode, pvpSeat, false);
        }
      });
      return;
    }

    const confirmMsg =
      seriesState?.mode === 'ranked_bo3'
        ? '¿Seguro que quieres rendirte en esta ronda de la serie Ranked BO3? Contará como derrota en el marcador.'
        : seriesState?.mode === 'arasaka_tower'
        ? '¿Seguro que quieres rendirte contra este jefe de la Torre Arasaka?'
        : '¿Seguro que quieres rendirte y finalizar esta partida?';

    setCyberConfirmModal({
      title: '🏳️ CONFIRMAR RENDICIÓN',
      message: confirmMsg,
      confirmLabel: '🏳️ SÍ, RENDIRME',
      cancelLabel: 'CANCELAR',
      danger: true,
      onConfirm: () => executeLocalConcede()
    });
    return;
  };

  const executeLocalConcede = () => {
    if (!gameState || gameState.isGameOver) return;

    handleCancelPendingBotAck();
    setPendingGigTheft(null);
    setPendingGearEquip(null);
    setPendingManualPayment(null);
    setSelectedHandCard(null);
    setSelectedFieldUnit(null);
    setUnitActionMenuId(null);
    setLegendMenuId(null);
    setStagedTarget(null);
    setPendingGigNumberPick(null);
    setIsMobileMenuOpen(false);

    delete gameState.pendingReaction;
    delete gameState.pendingCardChoice;
    delete gameState.pendingCardChoiceQueue;
    delete gameState.pendingModalChoice;
    delete gameState.pendingTargetSelection;
    delete gameState.pendingTargetSelectionQueue;
    delete gameState.pendingAttackContinuation;
    delete gameState.pendingGigRoll;
    delete gameState.pendingStartPhase;
    delete gameState.pendingGigTheftState;

    gameState.isGameOver = true;
    gameState.winner = 'bot';
    gameState.winReason = 'CONCEDE';
    (gameState.actionLog = gameState.actionLog || []).unshift(
      `🏳️ ${gameState.player?.name || 'Netrunner (Tú)'} se ha rendido. ¡Victoria para ${gameState.bot?.name || 'el rival'}!`
    );
    playDefeat();
    setGameState({ ...gameState });
  };

  const handleExitPvpSession = async () => {
    const code = pvpRoomCode;
    const seat = pvpSeat;
    try {
      if (code && seat) {
        await leavePvpRoom(code, seat, currentUser?.uid);
      }
    } catch {}
    try { sessionStorage.removeItem('cp_sim_pvp_session'); } catch {}
    setPvpRoomCode(null);
    setPvpSeat(null);
    setPvpRoom(null);
    setPendingGigTheft(null);
    setActiveCardShowcase(null);
    cardShowcaseQueueRef.current = [];
    setPvpLobbyMinimized(false);
    setShowPvpLobby(false);
    setShowLobby(true);
    try {
      if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
        window.history.replaceState({}, '', window.location.pathname);
      }
    } catch {}
  };

  const enqueueCardShowcase = (showcaseObj) => {
    if (!showcaseObj?.showcaseId) return;
    setActiveCardShowcase((cur) => {
      if (!cur) return showcaseObj;
      if (cur.showcaseId === showcaseObj.showcaseId) return cur;
      cardShowcaseQueueRef.current = [
        ...cardShowcaseQueueRef.current.filter((item) => item.showcaseId !== showcaseObj.showcaseId),
        showcaseObj
      ].slice(-4);
      return cur;
    });
  };

  const completeCardShowcase = (completedId) => {
    setActiveCardShowcase((cur) => {
      if (cur && cur.showcaseId !== completedId) return cur;
      if (cardShowcaseQueueRef.current.length > 0) {
        const nextItem = cardShowcaseQueueRef.current.shift();
        return nextItem || null;
      }
      return null;
    });
  };

  // Helper unificado: muestra una carta jugada en mesa unos segundos (con flechas) y la sincroniza al rival en PvP
  const triggerCardPlayVisuals = (stateObj, { card = null, destination = 'TRASH', badge = null, arrows = [] } = {}) => {
    if (!stateObj) return;
    const nowId = `vis_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const cleanArrows = (Array.isArray(arrows) ? arrows : []).filter(Boolean);
    if (cleanArrows.length > 0 && stateObj.isPvp && pvpSeat && pvpSeat !== 'spectator') {
      stateObj.lastPvpActionArrows = {
        batchId: nowId,
        bySeat: pvpSeat,
        arrows: cleanArrows
      };
    }
    if (card) {
      const destAnchor = destination === 'BOTTOM_DECK' ? 'player-deck' : 'player-trash';
      const showcaseObj = {
        showcaseId: nowId,
        bySeat: stateObj.isPvp && pvpSeat && pvpSeat !== 'spectator' ? pvpSeat : 'local',
        playedByName: stateObj.player?.name || '',
        ownerSide: 'player',
        destination,
        destinationAnchor: destAnchor,
        badge: badge || (destination === 'BOTTOM_DECK' ? '📜 AL FONDO DEL MAZO' : destination === 'EQUIP' ? '🔧 GEAR EQUIPADO' : '💾 PROGRAMA JUGADO'),
        card: {
          id: card.id || '',
          name: card.name || 'Carta',
          image: card.image || '',
          officialType: card.officialType || '',
          rulesText: getCardRulesText(card) || ''
        },
        arrows: cleanArrows
      };
      enqueueCardShowcase(showcaseObj);
      if (stateObj.isPvp && pvpSeat && pvpSeat !== 'spectator') {
        stateObj.lastPvpCardShowcase = showcaseObj;
      }
    }
  };

  const clearInvalidTargetAlert = () => {
    if (invalidTargetTimerRef.current) {
      clearTimeout(invalidTargetTimerRef.current);
      invalidTargetTimerRef.current = null;
    }
    setInvalidTargetAlert(null);
  };

  const notifyInvalidTarget = (message) => {
    if (!message) return;
    playInvalidTarget();
    setInvalidTargetAlert({ message, seq: Date.now() + Math.random() });
    if (invalidTargetTimerRef.current) clearTimeout(invalidTargetTimerRef.current);
    invalidTargetTimerRef.current = setTimeout(() => {
      setInvalidTargetAlert(null);
      invalidTargetTimerRef.current = null;
    }, 3400);
  };
  const [showLeaderboardModal, setShowLeaderboardModal] = useState(false);
  const [showMatchHistoryModal, setShowMatchHistoryModal] = useState(false);
  const matchTurnSnapshotsRef = useRef({ matchId: null, snapshots: [] });
  const savedHistoryMatchIdsRef = useRef(new Set());
  const [userRankingStats, setUserRankingStats] = useState(null);
  const [selectedBotDifficulty, setSelectedBotDifficulty] = useState(1);
  const [lastMatchRankingResult, setLastMatchRankingResult] = useState(null);
  const [seriesState, setSeriesState] = useState(null); // null = Práctica | { mode: 'ranked_bo3', seriesId, playerScore, botScore, currentGame, isFinished, lastGameWinner, botChoseStarterForNext }
  const [localSideboardModal, setLocalSideboardModal] = useState(null);
  const [deckSelectorInitialMode, setDeckSelectorInitialMode] = useState('practice');
  const recordedMatchIdRef = useRef(null);

  // Pausa paso a paso en las jugadas del Bot (OK para continuar) — activado por defecto en Beta
  const [botStepPauseEnabled, setBotStepPauseEnabled] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('cyber_sim_bot_pause');
        if (saved !== null) return saved === 'true';
      }
    } catch {}
    return true;
  });
  const botStepPauseEnabledRef = useRef(botStepPauseEnabled);
  useEffect(() => {
    botStepPauseEnabledRef.current = botStepPauseEnabled;
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('cyber_sim_bot_pause', String(botStepPauseEnabled));
      }
    } catch {}
  }, [botStepPauseEnabled]);

  const [pendingBotAck, setPendingBotAck] = useState(null);
  const botAckResolverRef = useRef(null);

  const waitForBotAck = (eventInfo) => {
    if (!botStepPauseEnabledRef.current) return Promise.resolve({ ok: true, autoSkipped: true });
    return new Promise((resolve) => {
      if (eventInfo?.card) setPreviewCard(eventInfo.card);
      botAckResolverRef.current = resolve;
      setPendingBotAck(eventInfo);
    });
  };

  const handleConfirmBotAck = () => {
    const resolver = botAckResolverRef.current;
    botAckResolverRef.current = null;
    setPendingBotAck(null);
    if (resolver) resolver({ ok: true });
  };

  const handleCancelPendingBotAck = () => {
    const resolver = botAckResolverRef.current;
    botAckResolverRef.current = null;
    setPendingBotAck(null);
    if (resolver) resolver({ cancelled: true });
  };

  const handleToggleBotStepPause = () => {
    setBotStepPauseEnabled((prev) => {
      const next = !prev;
      botStepPauseEnabledRef.current = next;
      if (!next && botAckResolverRef.current) {
        handleConfirmBotAck();
      }
      return next;
    });
  };

  // Instalar captura ligera de errores JS en segundo plano para los reportes Beta
  useEffect(() => {
    installGlobalErrorBuffer();
  }, []);
  const [activePlayerDeck, setActivePlayerDeck] = useState(null);
  const [activeBotDeck, setActiveBotDeck] = useState(null);

  // Avatares de Combate (Jugador y Bot IA, persistentes en localStorage)
  const [playerAvatar, setPlayerAvatar] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('cyber_sim_player_avatar');
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return DEFAULT_PLAYER_AVATAR;
  });

  const [botAvatar, setBotAvatar] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('cyber_sim_bot_avatar');
        if (saved) return JSON.parse(saved);
      }
    } catch {}
    return DEFAULT_BOT_AVATAR;
  });

  // Si no hay avatar de rival guardado, asignar uno aleatorio en cliente (siempre excluyendo v-chico)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('cyber_sim_bot_avatar');
      if (!saved) {
        setBotAvatar(getRandomBotAvatar('v-chico'));
      }
    } catch {
      setBotAvatar(getRandomBotAvatar('v-chico'));
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuth((user) => {
      setCurrentUser(user);
      if (user?.uid) {
        getUserDecks(user.uid)
          .then((decks) => setUserCloudDecks(decks))
          .catch(() => {});
        getUserProfile(user.uid, { forceServer: true })
          .then((p) => {
            if (p) {
              setUserProfile(p);
              if (p.avatarId) {
                const found = AVATARS.find((a) => a.id === p.avatarId);
                if (found) setPlayerAvatar(found);
              }
            }
            const { merged, needsCloudUpload } = syncTowerProgressWithCloud(user.uid, p?.arasakaTowerProgress || null);
            setTowerProgressVersion((v) => v + 1);
            if (needsCloudUpload) {
              setTowerSyncStatus('syncing');
              saveUserTowerProgress(user.uid, merged)
                .then((saved) => {
                  if (saved) {
                    syncTowerProgressWithCloud(user.uid, saved);
                    setTowerProgressVersion((v) => v + 1);
                    setTowerSyncStatus('synced');
                  } else {
                    setTowerSyncStatus('error');
                  }
                })
                .catch(() => setTowerSyncStatus('error'));
            } else {
              setTowerSyncStatus('synced');
            }
          })
          .catch(() => setTowerSyncStatus('error'));
        getUserRankingStats(user.uid)
          .then((stats) => {
            if (stats) {
              setUserRankingStats(stats);
              const prog = getUnlockedBotDifficulty(stats.wins || 0);
              setSelectedBotDifficulty(prog.level);
            } else {
              setUserRankingStats(null);
              setSelectedBotDifficulty(1);
            }
          })
          .catch(() => {});
      } else {
        setUserCloudDecks([]);
        setUserProfile(null);
        setUserRankingStats(null);
        setSelectedBotDifficulty(1);
        setTowerSyncStatus('guest');
      }
    });
    return () => unsubscribe();
  }, []);

  // Sincronización en TIEMPO REAL de la Torre Arasaka entre múltiples PCs/navegadores (onSnapshot + foco de pestaña)
  const syncTowerFromServerNow = async (uid = currentUser?.uid) => {
    if (!uid) {
      setTowerSyncStatus('guest');
      return;
    }
    setTowerSyncStatus('syncing');
    try {
      const p = await getUserProfile(uid, { forceServer: true });
      if (p) setUserProfile(p);
      const { merged, needsCloudUpload } = syncTowerProgressWithCloud(uid, p?.arasakaTowerProgress || null);
      setTowerProgressVersion((v) => v + 1);
      if (needsCloudUpload) {
        const saved = await saveUserTowerProgress(uid, merged);
        if (saved) {
          syncTowerProgressWithCloud(uid, saved);
          setTowerProgressVersion((v) => v + 1);
          setTowerSyncStatus('synced');
        } else {
          setTowerSyncStatus('error');
        }
      } else {
        setTowerSyncStatus('synced');
      }
    } catch {
      setTowerSyncStatus('error');
    }
  };

  useEffect(() => {
    const uid = currentUser?.uid;
    if (!uid) {
      setTowerSyncStatus('guest');
      return undefined;
    }
    let uploading = false;
    const unsubTower = subscribeUserTowerProgress(
      uid,
      (cloudTower, fullProfile) => {
        if (fullProfile) setUserProfile(fullProfile);
        const { merged, needsCloudUpload } = syncTowerProgressWithCloud(uid, cloudTower);
        setTowerProgressVersion((v) => v + 1);
        if (needsCloudUpload && !uploading) {
          uploading = true;
          setTowerSyncStatus('syncing');
          saveUserTowerProgress(uid, merged)
            .then((saved) => {
              if (saved) {
                syncTowerProgressWithCloud(uid, saved);
                setTowerProgressVersion((v) => v + 1);
                setTowerSyncStatus('synced');
              } else {
                setTowerSyncStatus('error');
              }
            })
            .catch(() => setTowerSyncStatus('error'))
            .finally(() => {
              uploading = false;
            });
        } else if (!uploading) {
          setTowerSyncStatus('synced');
        }
      },
      () => setTowerSyncStatus('error')
    );

    const handleTabReturn = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      syncTowerFromServerNow(uid);
    };
    window.addEventListener('focus', handleTabReturn);
    document.addEventListener('visibilitychange', handleTabReturn);

    return () => {
      unsubTower();
      window.removeEventListener('focus', handleTabReturn);
      document.removeEventListener('visibilitychange', handleTabReturn);
    };
  }, [currentUser?.uid]);

  // Menú contextual flotante sobre una Leyenda (elección entre HACER CALL y SACAR EDDIE)
  const [legendMenuId, setLegendMenuId] = useState(null);
  const legendMenuRef = useRef(null);
  // Menú contextual flotante sobre una Unidad propia en mesa (ATTACK + Habilidades ↷ con motivos)
  const [unitActionMenuId, setUnitActionMenuId] = useState(null);

  useEffect(() => {
    setUnitActionMenuId(null);
  }, [
    gameState?.activePlayer,
    gameState?.turnNumber,
    gameState?.pendingReaction,
    gameState?.pendingTargetSelection,
    gameState?.pendingModalChoice,
    gameState?.matchId
  ]);

  // Cerrar el menú flotante de la Leyenda si se hace clic fuera de él (sin backdrops molestos)
  useEffect(() => {
    if (!legendMenuId) return;

    const handlePointerDown = (e) => {
      if (legendMenuRef.current && !legendMenuRef.current.contains(e.target)) {
        const isSlotClick = e.target.closest('[data-legend-slot="true"]');
        if (!isSlotClick) {
          setLegendMenuId(null);
        }
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [legendMenuId]);

  // Helper para verificar si una carta es una Leyenda boca abajo (oculta)
  const isCardFaceDownLegend = (card) => {
    if (!card) return false;
    const playerLeg = (gameState?.player?.legends || []).find((l) => l.instanceId === card.instanceId);
    if (playerLeg) return !playerLeg.isFaceUp;
    const botLeg = (gameState?.bot?.legends || []).find((l) => l.instanceId === card.instanceId);
    if (botLeg) return !botLeg.isFaceUp;
    if (card.isLegend) return !card.isFaceUp;
    return false;
  };

  // Estado para previsualización fija en la zona central izquierda del HUD (Kiroshi Scanner)
  const [hoveredCard, setHoveredCard] = useState(null);

  // Medición dinámica del contenedor de la mano para compactar cartas según el espacio disponible (portátil / desktop / móvil)
  const handContainerRef = useRef(null);
  const [handContainerWidth, setHandContainerWidth] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(() => (typeof window !== 'undefined' ? window.innerWidth : 1280));
  const [hoveredHandIdx, setHoveredHandIdx] = useState(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateDims = () => {
      setViewportWidth(window.innerWidth);
      if (handContainerRef.current) {
        setHandContainerWidth(handContainerRef.current.clientWidth);
      }
    };
    updateDims();
    let ro = null;
    if (typeof ResizeObserver !== 'undefined' && handContainerRef.current) {
      ro = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect?.width) {
            setHandContainerWidth(entry.contentRect.width);
          }
        }
      });
      ro.observe(handContainerRef.current);
    }
    window.addEventListener('resize', updateDims);
    return () => {
      window.removeEventListener('resize', updateDims);
      if (ro) ro.disconnect();
    };
  }, [Boolean(gameState)]);

  useEffect(() => {
    setHoveredHandIdx(null);
  }, [gameState?.player?.hand?.length]);

  const makeLegendBackPreview = (label, isSpent = false) => ({
    isCardBackPreview: true,
    isLegendBack: true,
    isSpent: Boolean(isSpent),
    name: label || 'LEYENDA BOCA ABAJO',
    image: '/images/back_leyenda.jpg',
    rulesText: 'Carta de Leyenda boca abajo. Paga 1 €$ (Call) para darle la vuelta boca arriba.'
  });

  const makeEddieBackPreview = (label, isSpent = false) => ({
    isCardBackPreview: true,
    isLegendBack: false,
    isSpent: Boolean(isSpent),
    name: label || 'EDDIE (1 €$) // CARTA VENDIDA',
    image: '/images/back_normal.png',
    rulesText: 'Carta vendida boca abajo en la Zona de Eddies. Gírala para generar 1 €$.'
  });

  const makeDeckBackPreview = (label, count) => ({
    isCardBackPreview: true,
    isLegendBack: false,
    name: `${label} (${count} cartas)`,
    image: '/images/back_normal.png',
    rulesText: `Mazo boca abajo con ${count} carta(s) restante(s).`
  });
  const [previewCard, setPreviewCard] = useState(null);
  const [isKiroshiHoverZoom, setIsKiroshiHoverZoom] = useState(false);
  const rawDisplayCard = hoveredCard || previewCard || selectedFieldUnit || selectedHandCard;
  const displayCard = isCardFaceDownLegend(rawDisplayCard) ? null : rawDisplayCard;

  // Manejador global para inspección de cartas en pantalla completa al pulsar con botón derecho
  const handleCardRightClick = (e, card) => {
    if (!card) return;
    if (e && typeof e.preventDefault === 'function') {
      e.preventDefault();
      e.stopPropagation();
    }
    // No permitir inspección en pantalla completa de leyendas boca abajo
    if (isCardFaceDownLegend(card)) return;
    setInspectedCard(card);
    setIsInspectedFlipped(false);
  };

  // Soporte táctil Long-Press (móvil/tablet): mantener pulsada cualquier carta 360ms abre Zoom HD sin disparar onClick
  const longPressTimerRef = useRef(null);
  const longPressOriginRef = useRef({ x: 0, y: 0 });
  const longPressConsumedUntilRef = useRef(0);

  const clearCardLongPress = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const wasRecentLongPress = () => Date.now() < longPressConsumedUntilRef.current;

  const getCardTouchZoomHandlers = (card) => {
    if (!card || isCardFaceDownLegend(card)) return {};
    return {
      onTouchStart: (e) => {
        if (!e.touches || e.touches.length !== 1) {
          clearCardLongPress();
          return;
        }
        const t = e.touches[0];
        longPressOriginRef.current = { x: t.clientX, y: t.clientY };
        clearCardLongPress();
        longPressTimerRef.current = setTimeout(() => {
          longPressTimerRef.current = null;
          longPressConsumedUntilRef.current = Date.now() + 480;
          try {
            if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
              navigator.vibrate(18);
            }
          } catch {}
          setInspectedCard(card);
          setIsInspectedFlipped(false);
        }, 360);
      },
      onTouchMove: (e) => {
        if (!longPressTimerRef.current || !e.touches || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = Math.abs(t.clientX - longPressOriginRef.current.x);
        const dy = Math.abs(t.clientY - longPressOriginRef.current.y);
        if (dx > 12 || dy > 12) {
          clearCardLongPress();
        }
      },
      onTouchEnd: () => {
        clearCardLongPress();
      },
      onTouchCancel: () => {
        clearCardLongPress();
      }
    };
  };

  useEffect(() => () => clearCardLongPress(), []);

  // Atajo de teclado: Tecla Escape para salir de pantalla completa / modales
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setInspectedCard(null);
        setIsInspectedFlipped(false);
        setLegendMenuId(null);
        setShowLogModal(false);
        setViewingTrashModal(null);
        setPendingLegendGearModal(null);
        setRematchModal(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Helpers unificados de Fase 2 (React Step — Regla 9.7.1: solo el jugador defensor puede reaccionar)
  const getReactionResponderKey = (reaction) => {
    if (!reaction) return null;
    if (reaction.responderKey) return reaction.responderKey;
    return reaction.attackerPlayerKey === 'player' ? 'bot' : 'player';
  };

  const isLocalPlayerInReaction = (stateObj = gameState) => {
    if (!stateObj?.pendingReaction) return false;
    return getReactionResponderKey(stateObj.pendingReaction) === 'player';
  };

  // Bloqueo estricto de acciones secundarias mientras exista una selección de objetivo / carta / modal / robo de Gigs
  // O mientras el jugador deba completar primero el Mulligan / Fase de Inicio / lanzamiento del dado del Fixer
  const hasBlockingStartPhase = (stateObj = gameState) => Boolean(
    stateObj &&
      (stateObj.mulliganDecided === false ||
        stateObj.pendingStartPhase ||
        stateObj.pendingGigRoll ||
        stateObj.phase === 'START_GIG_SELECT' ||
        turnBanner ||
        delayingFixerModal)
  );

  const hasBlockingChoicePrompt = (stateObj = gameState) => Boolean(
    hasBlockingStartPhase(stateObj) ||
    stateObj?.pendingTargetSelection ||
    stateObj?.pendingCardChoice ||
    stateObj?.pendingModalChoice ||
    stateObj?.pendingGigTheftState ||
    pendingGigTheft
  );

  const guardBlockingPrompt = (stateObj = gameState) => {
    if (hasBlockingStartPhase(stateObj)) {
      notifyInvalidTarget('Debes elegir y lanzar primero tu dado del Fixer antes de realizar acciones en tu turno.');
      return true;
    }
    if (!hasBlockingChoicePrompt(stateObj)) return false;
    notifyInvalidTarget('Debes completar primero la elección de objetivo pendiente antes de realizar otra acción.');
    return true;
  };

  // Historial de 1 solo paso para la función "DESHACER" (Undo - 1 sola vez por acción, disponible también en Online PvP)
  const [history, setHistory] = useState([]);

  const pushHistory = () => {
    if (gameState) {
      setHistory([JSON.parse(JSON.stringify(gameState))]);
    }
  };

  const handleUndo = () => {
    if (!gameState || gameState.isGameOver || gameState.isSpectator) return;
    if (gameState.isPvp && !hasPvpAuthority) return;
    const ownsActivePrompt = Boolean(
      isLocalSeatPromptOwner(gameState.pendingTargetSelection, gameState) ||
      isLocalSeatPromptOwner(gameState.pendingCardChoice, gameState) ||
      isLocalSeatPromptOwner(gameState.pendingModalChoice, gameState)
    );
    const canUndoWindow = Boolean(
      gameState.activePlayer === 'player' ||
      isLocalPlayerInReaction(gameState) ||
      ownsActivePrompt
    );
    if (history.length > 0 && canUndoWindow) {
      const prev = JSON.parse(JSON.stringify(history[0]));
      playUndo();
      setHistory([]); // Queda agotado el Deshacer (solo se puede deshacer 1 sola vez)
      if (prev.isPvp) {
        delete prev.lastPvpCardShowcase;
        delete prev.lastPvpActionArrows;
        (prev.actionLog = prev.actionLog || []).unshift(
          `↩️ ${prev.player?.name || 'Netrunner'} deshizo su última acción.`
        );
      }
      setActiveCardShowcase(null);
    cardShowcaseQueueRef.current = [];
      setGameState(prev);
      setSelectedHandCard(null);
      setSelectedFieldUnit(null);
      setPendingManualPayment(null);
      setPendingGearEquip(null);
      setPendingGigTheft(null);
      setStagedTarget(null);
      setPendingGigNumberPick(null);
      clearInvalidTargetAlert();
      setLegendMenuId(null);
      setUnitActionMenuId(null);
      setHolocall({
        title: 'ACCIÓN DESHECHA',
        message: prev.isPvp
          ? 'Has deshecho tu última acción y se ha sincronizado con tu rival.'
          : 'Has deshecho tu última acción. El estado anterior ha sido restaurado.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'info'
      });
    }
  };

  // Lanzar animación de dado con resultados aleatorios rodando y parada en el valor final
  const triggerDiceRoll = (dieType) => {
    if (rollingAnimation || !gameState) return;
    if (gameState.isSpectator || (gameState.isPvp && !hasPvpAuthority)) return;
    const normDie = dieType.toLowerCase();
    const config = DICE_CONFIG[normDie] || DICE_CONFIG.d6;
    const finalVal = rollDie(normDie);

    setRollingAnimation({
      dieType: normDie,
      currentValue: Math.floor(Math.random() * config.max) + 1,
      finalValue: finalVal,
      isRolling: true,
      isFinished: false
    });

    playDiceRoll();
    let count = 0;
    const interval = setInterval(() => {
      count++;
      setRollingAnimation((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          currentValue: Math.floor(Math.random() * config.max) + 1
        };
      });

      if (count >= 16) {
        clearInterval(interval);
        playDiceLand(finalVal === config.max || finalVal >= Math.ceil(config.max * 0.85));
        setRollingAnimation((prev) => ({
          ...prev,
          currentValue: finalVal,
          isRolling: false,
          isFinished: true
        }));

        setTimeout(() => {
          // En PvP Online no se permite deshacer una tirada de dado Fixer (anti-trampa)
          if (gameState.isPvp) {
            setHistory([]);
          } else {
            pushHistory();
          }
          rollInGig(gameState, 'player', normDie, finalVal);
          setGameState({ ...gameState });
          setRollingAnimation(null);
        }, 850);
      }
    }, 65);
  };

  // Helper para girar Eddies automáticamente cuando el modo €$ AUTO está activado
  const autoTapEddiesForCost = (neededCost) => {
    if (!gameState || !autoPayEddies) return;
    const pl = gameState.player;
    if (!pl) return;
    const totalAvail = getTotalAvailableEddies(pl);
    if (totalAvail < neededCost) return;
    // 1) Primero cartas vendidas en Zona de Eddies
    for (const ed of pl.eddies || []) {
      if ((pl.floatingEddies || 0) >= neededCost) break;
      if (!ed.isSpent) toggleEddieSpent(gameState, 'player', ed.instanceId);
    }
    // 2) Luego Leyendas boca abajo sin girar
    for (const leg of pl.legends || []) {
      if ((pl.floatingEddies || 0) >= neededCost) break;
      if (!leg.isFaceUp && !leg.isSpent && !leg.isOnField && !leg.isRemovedFromGame) {
        toggleLegendSpent(gameState, 'player', leg.instanceId);
      }
    }
    // 3) Finalmente Leyendas boca arriba sin girar
    for (const leg of pl.legends || []) {
      if ((pl.floatingEddies || 0) >= neededCost) break;
      if (leg.isFaceUp && !leg.isSpent && !leg.isOnField && !leg.isRemovedFromGame) {
        toggleLegendSpent(gameState, 'player', leg.instanceId);
      }
    }
  };

  // Seleccionar/deseleccionar un Eddie o Leyenda durante la barra interactiva PAY X €$
  const toggleManualPaymentSource = (kind, instanceId) => {
    setPendingManualPayment((prev) => {
      if (!prev) return null;
      const list = prev.selectedSources || [];
      const exists = list.some((s) => s.kind === kind && s.instanceId === instanceId);
      if (exists) {
        return {
          ...prev,
          selectedSources: list.filter((s) => !(s.kind === kind && s.instanceId === instanceId))
        };
      }
      const alreadyPaid = (gameState?.player?.floatingEddies || 0) + list.length;
      if (alreadyPaid >= prev.cost) return prev;
      return {
        ...prev,
        selectedSources: [...list, { kind, instanceId }]
      };
    });
  };

  // Ejecuta un Programa recuperado de la Basura mediante Alt Cunningham (tras haber pagado su coste)
  const resolveAltCunninghamTrashProgramPlay = (pKey, selected, finalCost) => {
    const p = gameState[pKey];
    if (!p || !selected) return;
    const tIdx = (p.trash || []).findIndex((tc) => tc.instanceId === selected.instanceId);
    if (tIdx !== -1) p.trash.splice(tIdx, 1);

    if (p.altCunninghamDiscountStacks || p.altCunninghamProgramDiscount) {
      delete p.altCunninghamDiscountStacks;
      delete p.altCunninghamProgramDiscount;
    }

    p.programsPlayedThisTurn = (p.programsPlayedThisTurn || 0) + 1;
    executeProgramEffect(gameState, pKey, selected);

    if (!p.deck) p.deck = [];
    p.deck.push(selected);

    triggerCardPlayVisuals(gameState, { card: selected, destination: 'BOTTOM_DECK', badge: '🌐 ALT · AL FONDO DEL MAZO' });
    gameState.actionLog.unshift(
      `🌐 [Alt Cunningham] Has jugado "${selected.name}" desde la Basura pagando ${finalCost} €$ y ha sido colocada en el FONDO de tu mazo.`
    );
  };

  // Confirmar pago manual: gira exactamente los Eddies/Leyendas elegidos y ejecuta la acción (Carta, Call Leyenda, Go Solo o Programa de Alt)
  const confirmManualPayment = () => {
    if (!pendingManualPayment || !gameState) return;
    const {
      actionKind = 'PLAY_CARD',
      cardInstanceId,
      targetId,
      legendInstanceId,
      isGoSolo = true,
      cost,
      playerKey: payPlayerKey = 'player',
      card: pendingCard,
      selectedSources = []
    } = pendingManualPayment;
    const totalReady = (gameState.player?.floatingEddies || 0) + selectedSources.length;
    if (totalReady < cost) return;
    pushHistory();
    for (const srcItem of selectedSources) {
      if (srcItem.kind === 'eddie') {
        toggleEddieSpent(gameState, 'player', srcItem.instanceId);
      } else if (srcItem.kind === 'legend') {
        toggleLegendSpent(gameState, 'player', srcItem.instanceId);
      }
    }
    setPendingManualPayment(null);

    if (actionKind === 'ALT_TRASH_PROGRAM') {
      const pKey = payPlayerKey || 'player';
      const p = gameState[pKey];
      const trashProg =
        (p?.trash || []).find((tc) => tc.instanceId === cardInstanceId) || pendingCard;
      if (p && trashProg && (p.floatingEddies || 0) >= cost) {
        p.floatingEddies = Math.max(0, (p.floatingEddies || 0) - cost);
        resolveAltCunninghamTrashProgramPlay(pKey, trashProg, cost);
      }
      setGameState({ ...gameState });
      return;
    }

    if (actionKind === 'CALL_LEGEND') {
      const leg = (gameState.player?.legends || []).find((l) => l.instanceId === legendInstanceId);
      const res = callLegendFaceUp(gameState, 'player', legendInstanceId);
      if (!res.success) {
        setHolocall({
          title: 'FONDOS INSUFICIENTES',
          message: res.reason || 'No se pudo llamar a la Leyenda.',
          characterName: 'VIKTOR // RIPPERDOC',
          type: 'warning'
        });
      } else if (leg) {
        setPreviewCard(leg);
        setHoveredCard(leg);
      }
      setGameState({ ...gameState });
      return;
    }

    if (actionKind === 'GO_SOLO') {
      const leg = (gameState.player?.legends || []).find((l) => l.instanceId === legendInstanceId);
      const res = playLegendToField(gameState, 'player', legendInstanceId, isGoSolo);
      setLegendMenuId(null);
      if (res.success) {
        const hasInteractiveModal = Boolean(
          gameState.pendingTargetSelection || gameState.pendingCardChoice || gameState.pendingModalChoice
        );
        const triggerNotif = gameState.lastTriggerNotification;
        delete gameState.lastTriggerNotification;
        setGameState({ ...gameState });
        if (!hasInteractiveModal && leg) {
          setHolocall({
            title: triggerNotif ? triggerNotif.title : (isGoSolo ? '🔥 ¡GO SOLO ACTIVADO!' : '⚔️ LEYENDA DESPLEGADA'),
            message: triggerNotif
              ? `${isGoSolo ? '🔥 Go Solo activado (entra lista y sin Lag). ' : ''}${triggerNotif.message}`
              : isGoSolo
              ? `"${leg.name}" ha entrado al campo de batalla lista y sin lag. ¡Puede atacar este mismo turno!`
              : `"${leg.name}" ha sido desplegada al campo de batalla.`,
            characterName: 'NETWATCH // OVERWATCH',
            type: triggerNotif?.type || 'success'
          });
        }
      } else {
        setGameState({ ...gameState });
      }
      return;
    }

    const playedHandCard = (gameState.player?.hand || []).find((c) => c.instanceId === cardInstanceId);
    const res = playCard(gameState, 'player', cardInstanceId, targetId);
    if (res.success) {
      if (playedHandCard) {
        const pType = getCardType(playedHandCard);
        if (pType === 'PROGRAM') {
          triggerCardPlayVisuals(gameState, { card: playedHandCard, destination: 'TRASH', badge: '💾 PROGRAMA JUGADO' });
        } else if (pType === 'GEAR' && res.target?.instanceId) {
          triggerCardPlayVisuals(gameState, {
            card: playedHandCard,
            destination: 'EQUIP',
            badge: '🔧 GEAR EQUIPADO',
            arrows: [{
              id: `gear-${Date.now()}`,
              fromAnchor: ['staged-play-card', 'player-pill'],
              toAnchor: [res.target.instanceId, 'player-field'],
              color: '#FCEE0A',
              dashed: false,
              label: `🔧 ${String(playedHandCard.name || 'GEAR').split('//')[0].trim().slice(0, 18)}`
            }]
          });
        }
      }
      setSelectedHandCard(null);
      if (
        !gameState.pendingCardChoice &&
        !gameState.pendingModalChoice &&
        !gameState.pendingTargetSelection &&
        gameState.lastTriggerNotification
      ) {
        const notif = gameState.lastTriggerNotification;
        delete gameState.lastTriggerNotification;
        setHolocall({
          title: notif.title,
          message: notif.message,
          characterName: 'NETWATCH // OVERWATCH',
          type: notif.type || 'info'
        });
      }
      setGameState({ ...gameState });
    } else {
      setGameState({ ...gameState });
    }
  };

  // Jugar carta arrastrada o clicada (Unidad -> Campo, Programa -> Trash, Gear -> Equipa)
  const handlePlayCard = (cardInstanceId, targetId = null) => {
    if (!gameState || gameState.isGameOver) return;
    if (guardBlockingPrompt()) return;
    const handCard = (gameState.player?.hand || []).find((c) => c.instanceId === cardInstanceId);
    const inReactionWin = isLocalPlayerInReaction(gameState);
    const isReactionQuickPlay = Boolean(
      inReactionWin &&
      handCard &&
      hasKeyword(handCard, 'Quick')
    );
    if (gameState.pendingReaction) {
      if (!isReactionQuickPlay) return;
    } else if (gameState.activePlayer !== 'player') {
      return;
    }
    pushHistory();
    if (handCard) {
      const effCost = getEffectiveCardCost(handCard, gameState.player, gameState);
      if (getCardType(handCard) === 'GEAR' && !targetId) {
        const eligibleUnits = gameState.player?.field || [];
        const eligibleFaceUpLegends = (gameState.player?.legends || []).filter(
          (l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
        );
        if (eligibleUnits.length === 0 && eligibleFaceUpLegends.length === 0) {
          setHolocall({
            title: 'SIN OBJETIVO PARA GEAR',
            characterName: 'VIKTOR // RIPPERDOC',
            message: `Necesitas al menos 1 Unidad aliada en el campo o 1 Leyenda boca arriba para equipar "${handCard.name}".`,
            type: 'warning'
          });
          return;
        }
        if (getTotalAvailableEddies(gameState.player) < effCost) {
          const missing = Math.max(1, effCost - getTotalAvailableEddies(gameState.player));
          setHolocall({
            title: 'EDDIES INSUFICIENTES',
            characterName: 'VIKTOR // RIPPERDOC',
            message: `Necesitas ${effCost} €$ para equipar "${handCard.name}". Te faltan ${missing} €$.`,
            missingEddies: missing,
            type: 'warning'
          });
          return;
        }
        setPendingGearEquip({ cardInstanceId, card: handCard, cost: effCost, stagedTargetId: null });
        setSelectedHandCard(null);
        setSelectedFieldUnit(null);
        return;
      }
      const curFloating = gameState.player.floatingEddies || 0;
      if (curFloating < effCost) {
        if (autoPayEddies) {
          autoTapEddiesForCost(effCost);
        } else if (getTotalAvailableEddies(gameState.player) >= effCost) {
          setPendingManualPayment({
            cardInstanceId,
            targetId,
            card: handCard,
            cost: effCost,
            selectedSources: []
          });
          setSelectedHandCard(null);
          return;
        }
      }
    }
    setPendingManualPayment(null);
    setPendingGearEquip(null);
    const res = playCard(gameState, 'player', cardInstanceId, targetId);
    if (res.success) {
      if (handCard) {
        const pType = getCardType(handCard);
        if (pType === 'PROGRAM') {
          triggerCardPlayVisuals(gameState, { card: handCard, destination: 'TRASH', badge: '💾 PROGRAMA JUGADO' });
        } else if (pType === 'GEAR' && res.target?.instanceId) {
          triggerCardPlayVisuals(gameState, {
            card: handCard,
            destination: 'EQUIP',
            badge: '🔧 GEAR EQUIPADO',
            arrows: [{
              id: `gear-${Date.now()}`,
              fromAnchor: ['staged-play-card', 'player-pill'],
              toAnchor: [res.target.instanceId, 'player-field'],
              color: '#FCEE0A',
              dashed: false,
              label: `🔧 ${String(handCard.name || 'GEAR').split('//')[0].trim().slice(0, 18)}`
            }]
          });
        }
      }
      setSelectedHandCard(null);
      if (
        !gameState.pendingCardChoice &&
        !gameState.pendingModalChoice &&
        !gameState.pendingTargetSelection &&
        gameState.lastTriggerNotification
      ) {
        const notif = gameState.lastTriggerNotification;
        delete gameState.lastTriggerNotification;
        setHolocall({
          title: notif.title,
          message: notif.message,
          characterName: 'KIROSHI OS // TRIGGER PLAY',
          type: notif.type || 'success'
        });
      } else {
        delete gameState.lastTriggerNotification;
      }
      setGameState({ ...gameState });
    } else {
      if (res.missingEddies) {
        setHolocall({
          title: 'EDDIES INSUFICIENTES',
          message: `¡Atención, Netrunner! Te faltan ${res.missingEddies} €$ para poder jugar "${res.cardName || 'esta carta'}". Haz clic en tus cartas de la Zona de Eddies o en tus Leyendas para girarlas antes de jugarla.`,
          characterName: 'VIKTOR // RIPPERDOC',
          missingEddies: res.missingEddies,
          type: 'warning'
        });
      } else {
        setHolocall({
          title: 'ACCIÓN NO PERMITIDA',
          message: res.reason || 'No se pudo jugar esta carta en este momento.',
          characterName: 'VIKTOR // RIPPERDOC',
          type: 'warning'
        });
      }
    }
  };

  // Girar o enderezar carta en la Zona de Eddies (+1 €$ en reserva)
  const handleToggleEddie = (eddieId) => {
    const inReactionWin = isLocalPlayerInReaction(gameState);
    if (!gameState || (gameState.activePlayer !== 'player' && !inReactionWin) || gameState.isGameOver) return;
    if (!pendingManualPayment && guardBlockingPrompt()) return;
    pushHistory();
    const res = toggleEddieSpent(gameState, 'player', eddieId);
    if (res.success) {
      playEddieTap();
    } else {
      setHolocall({
        title: 'EDDIE YA CONSUMIDO',
        message: res.reason || 'Este Eddie ya fue consumido este turno para pagar cartas. Se enderezará en tu próxima Fase de Inicio.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
    }
    setGameState(JSON.parse(JSON.stringify(gameState)));
  };

  // Girar Leyenda (+1 €$ en reserva)
  const handleToggleLegend = (legendId) => {
    const inReactionWin = isLocalPlayerInReaction(gameState);
    if (!gameState || (gameState.activePlayer !== 'player' && !inReactionWin) || gameState.isGameOver) return;
    if (!pendingManualPayment && guardBlockingPrompt()) return;
    pushHistory();
    const res = toggleLegendSpent(gameState, 'player', legendId);
    if (res.success) {
      playEddieTap();
    } else {
      setHolocall({
        title: 'LEYENDA BLOQUEADA',
        message: res.reason || 'Esta Leyenda no puede enderezarse o ya fue consumida este turno.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
    }
    setGameState(JSON.parse(JSON.stringify(gameState)));
  };

  // Activar habilidad de Leyenda boca arriba (↷ / Quick)
  const handleActivateLegendAbility = (legendInstanceId, abilityId = null, isReactionQuick = false) => {
    if (!gameState || gameState.isGameOver) return;
    if (guardBlockingPrompt()) return;
    const inReactionWin = isLocalPlayerInReaction(gameState);
    if (gameState.pendingReaction) {
      if (!inReactionWin && !isReactionQuick) return;
    } else if (gameState.activePlayer !== 'player' && !isReactionQuick) {
      return;
    }
    const leg = (gameState.player.legends || []).find((l) => l.instanceId === legendInstanceId);
    if (!leg) return;
    if (gameState.pendingReaction) {
      const abList = getCardActivatedAbilities(leg, 'player', gameState);
      const chosenAb = abilityId ? abList.find((a) => a.id === abilityId) : abList[0];
      if (chosenAb && !chosenAb.isQuick) return;
    }

    const res = executeLegendAbility(gameState, 'player', leg, abilityId);
    if (!res.success) {
      setHolocall({
        title: 'HABILIDAD NO DISPONIBLE',
        message: res.reason || 'No se puede activar la habilidad de esta Leyenda en este momento.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
      return;
    }

    if (res.type === 'RIVER_WARD_EQUIP') {
      const firstFaceUpLegend = (gameState.player.legends || []).find(
        (l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
      );
      setPendingLegendGearModal({
        legendId: leg.instanceId,
        eligibleGears: res.eligibleGears,
        selectedGearId: res.eligibleGears[0]?.instanceId || null,
        selectedTargetUnitId: gameState.player.field[0]?.instanceId || firstFaceUpLegend?.instanceId || null
      });
      return;
    }

    if (res.requiresModal || gameState.pendingTargetSelection || gameState.pendingCardChoice || gameState.pendingModalChoice) {
      pushHistory();
      setGameState({ ...gameState });
      return;
    }

    pushHistory();
    setGameState({ ...gameState });
    setHolocall({
      title: 'HABILIDAD DE LEYENDA ACTIVADA',
      message: res.message || `Has activado la habilidad de "${leg.name}".`,
      characterName: 'NETWATCH // INTEL',
      type: 'success'
    });
  };

  // Activar habilidad de Unidad o Gear con giro (↷ / Quick)
  const handleExecuteActivatedAbility = (cardInstanceId, abilityId = null, isReactionQuick = false) => {
    if (!gameState || gameState.isGameOver) return;
    if (guardBlockingPrompt()) return;
    const inReactionWin = isLocalPlayerInReaction(gameState);
    if (gameState.pendingReaction) {
      if (!inReactionWin && !isReactionQuick) return;
      const allSrc = [
        ...(gameState.player?.field || []),
        ...(gameState.player?.field || []).flatMap((u) => u.gear || []),
        ...(gameState.player?.legends || []),
        ...(gameState.player?.legends || []).flatMap((l) => l.gear || [])
      ];
      const srcCard = allSrc.find((c) => c.instanceId === cardInstanceId);
      if (srcCard) {
        const abList = getCardActivatedAbilities(srcCard, 'player', gameState);
        const chosenAb = abilityId ? abList.find((a) => a.id === abilityId) : abList[0];
        if (chosenAb && !chosenAb.isQuick) return;
      }
    } else if (gameState.activePlayer !== 'player' && !isReactionQuick) {
      return;
    }
    const res = executeCardActivatedAbility(gameState, 'player', cardInstanceId, abilityId);
    if (!res.success) {
      setHolocall({
        title: 'HABILIDAD NO DISPONIBLE',
        message: res.reason || 'No se puede activar esta habilidad en este momento.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
      return;
    }
    if (res.type === 'RIVER_WARD_EQUIP') {
      const firstFaceUpLegend = (gameState.player.legends || []).find(
        (l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
      );
      setPendingLegendGearModal({
        legendId: cardInstanceId,
        eligibleGears: res.eligibleGears,
        selectedGearId: res.eligibleGears[0]?.instanceId || null,
        selectedTargetUnitId: gameState.player.field[0]?.instanceId || firstFaceUpLegend?.instanceId || null
      });
      return;
    }
    pushHistory();
    if (res.requiresModal || gameState.pendingTargetSelection || gameState.pendingCardChoice || gameState.pendingModalChoice) {
      setGameState({ ...gameState });
      return;
    }
    setGameState({ ...gameState });
    setHolocall({
      title: 'HABILIDAD ACTIVADA (↷)',
      message: res.message || 'Habilidad ejecutada con éxito.',
      characterName: 'NETWATCH // INTEL',
      type: 'success'
    });
  };

  // Confirmar equipamiento gratuito por habilidad de River Ward (Unidad aliada o Leyenda boca arriba)
  const handleConfirmRiverWardEquip = () => {
    if (!pendingLegendGearModal || !gameState) return;
    const { legendId, selectedGearId, selectedTargetUnitId } = pendingLegendGearModal;
    const p = gameState.player;
    const leg = (p.legends || []).find((l) => l.instanceId === legendId);
    const gearIdx = (p.hand || []).findIndex((c) => c.instanceId === selectedGearId);
    let targetCard = (p.field || []).find((u) => u.instanceId === selectedTargetUnitId);
    let targetIsLegend = false;
    if (!targetCard) {
      targetCard = (p.legends || []).find(
        (l) => l.instanceId === selectedTargetUnitId && l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
      );
      if (targetCard) targetIsLegend = true;
    }

    if (!leg || gearIdx === -1 || !targetCard) {
      setPendingLegendGearModal(null);
      return;
    }

    pushHistory();
    playGearEquip();
    leg.isSpent = true;
    executeCardSpentTriggers(gameState, 'player', leg);

    const [gear] = p.hand.splice(gearIdx, 1);
    if (!targetCard.gear) targetCard.gear = [];
    targetCard.gear.push(gear);

    const bonus = gear.powerVal
      ? parseInt(gear.powerVal, 10)
      : (typeof gear.powerBonus === 'number'
          ? gear.powerBonus
          : typeof gear.parsedPower === 'number'
          ? gear.parsedPower
          : parseCardPower(gear.power) || 0);

    if (!targetIsLegend && bonus !== 0 && targetCard.currentPower !== undefined) {
      targetCard.currentPower = Math.max(0, (targetCard.currentPower || 0) + bonus);
    }
    if (!targetIsLegend) {
      syncRoyceTurnPassiveBonus(targetCard, gameState.activePlayer === 'player');
      const gId = String(gear.id || '').toUpperCase();
      const isAdrenalineConv = gId === 'CP-004' || (gear.slug || '').includes('adrenaline-converter');
      const oppGigs = gameState.bot?.gigs?.length || 0;
      const myGigs = p.gigs?.length || 0;
      if ((isAdrenalineConv && oppGigs - myGigs >= 2) || (!isAdrenalineConv && hasKeyword(gear, 'Adrenaline'))) {
        targetCard.hasAdrenaline = true;
        targetCard.isLagging = false;
      }
    }

    gameState.actionLog.unshift(
      `🔫 ${p.name} activa la habilidad de River Ward (↷): Equipa gratis el Gear "${gear.name}" (${bonus > 0 ? `+${bonus} Fuerza` : 'Gear'}) a ${targetIsLegend ? 'su Leyenda ' : ''}"${targetCard.name}".`
    );

    setPendingLegendGearModal(null);
    setGameState({ ...gameState });
  };

  // Desplegar Leyenda al campo de batalla (únicamente permitido para leyendas con Go Solo y coste > 0)
  const handlePlayLegendToFieldAction = (legendInstanceId, isGoSolo = true) => {
    if (!gameState || gameState.activePlayer !== 'player' || gameState.isGameOver) return;
    if (guardBlockingPrompt()) return;
    const p = gameState.player;
    const leg = (p.legends || []).find((l) => l.instanceId === legendInstanceId);
    if (!leg) return;

    if (!leg.isFaceUp) {
      setHolocall({
        title: 'LEYENDA BOCA ABAJO',
        message: 'Esta Leyenda está boca abajo. Para activar Go Solo, primero debes pagar 1 €$ y hacer Call para ponerla boca arriba.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
      return;
    }

    if (!canLegendDeployToField(leg)) {
      setHolocall({
        title: 'NO PUEDE DESPLEGARSE',
        message: `La Leyenda "${leg.name}" no tiene la palabra clave "Go Solo" o su coste es (-). Las Leyendas que no tienen Go Solo o cuyo coste es (-) no pueden desplegarse al campo de batalla.`,
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
      return;
    }

    const riotShieldCount = isGoSolo ? getRivalRiotShieldCount(gameState, 'player') : 0;
    const cost = getGoSoloEffectiveCost(gameState, 'player', leg, isGoSolo);
    const floating = getAvailableEddies(p);
    const totalCap = getTotalAvailableEddies(p);

    // Nunca automatizar el pago al activar GO SOLO: dejar siempre elegir exactamente qué Eddies o Leyendas girar
    // (y así al confirmar en confirmManualPayment se guarda pushHistory() ANTES de girar ningún Eddie, por lo que DESHACER restaura todo limpio)
    if (floating < cost) {
      if (totalCap >= cost) {
        setLegendMenuId(null);
        setPendingManualPayment({
          actionKind: 'GO_SOLO',
          legendInstanceId,
          isGoSolo,
          card: leg,
          cost,
          selectedSources: []
        });
        return;
      } else {
        const missing = cost - totalCap;
        setHolocall({
          title: 'EDDIES INSUFICIENTES',
          message: `¡Atención, Netrunner! "${leg.name}" cuesta ${cost} €$${riotShieldCount > 0 ? ` (incluye +${riotShieldCount * 2} €$ por Riot Shield rival)` : ''}, pero tu capacidad total máxima actual es de ${totalCap} €$. Te faltan ${missing} €$ para poder desplegarla.`,
          characterName: 'VIKTOR // RIPPERDOC',
          type: 'warning'
        });
        return;
      }
    }

    pushHistory();
    const res = playLegendToField(gameState, 'player', legendInstanceId, isGoSolo);
    setLegendMenuId(null);
    if (res.success) {
      const hasInteractiveModal = Boolean(
        gameState.pendingTargetSelection || gameState.pendingCardChoice || gameState.pendingModalChoice
      );
      const triggerNotif = gameState.lastTriggerNotification;
      delete gameState.lastTriggerNotification;
      setGameState({ ...gameState });
      if (!hasInteractiveModal) {
        setHolocall({
          title: triggerNotif ? triggerNotif.title : (isGoSolo ? '🔥 ¡GO SOLO ACTIVADO!' : '⚔️ LEYENDA DESPLEGADA'),
          message: triggerNotif
            ? `${isGoSolo ? '🔥 Go Solo activado (entra lista y sin Lag). ' : ''}${triggerNotif.message}`
            : isGoSolo
            ? `"${leg.name}" ha entrado al campo de batalla lista y sin lag. ¡Puede atacar este mismo turno!`
            : `"${leg.name}" ha sido desplegada al campo de batalla.`,
          characterName: 'NETWATCH // OVERWATCH',
          type: triggerNotif?.type || 'success'
        });
      }
    } else {
      if (res.missingEddies) {
        setHolocall({
          title: 'EDDIES INSUFICIENTES',
          message: res.reason,
          characterName: 'VIKTOR // RIPPERDOC',
          type: 'warning'
        });
      } else {
        setHolocall({
          title: 'NO SE PUDO DESPLEGAR',
          message: res.reason || 'No se pudo desplegar la Leyenda.',
          characterName: 'VIKTOR // RIPPERDOC',
          type: 'warning'
        });
      }
    }
  };

  // Vender carta arrastrada o clicada
  const handleSellCard = (cardInstanceId) => {
    if (!gameState || gameState.activePlayer !== 'player' || gameState.pendingReaction || gameState.isGameOver) return;
    if (guardBlockingPrompt()) return;
    pushHistory();
    const res = sellCardForEddies(gameState, 'player', cardInstanceId);
    if (res.success) {
      playSellEddie();
      setSelectedHandCard(null);
      setGameState({ ...gameState });
    } else {
      setHolocall({
        title: 'NO SE PUEDE VENDER',
        message: res.reason || 'Esta carta no tiene Sell Tag.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
    }
  };

  // Ejecuta Fase 3 (Combate) / Fase 4 (Robo de Gigs) del ataque del jugador local (tras Fase 2 y posible Contra-Reacción [Quick])
  const finalizePlayerAttackAfterReaction = ({
    attackerUnitId,
    targetType,
    targetUnitId = null,
    preferredDice = [],
    hadPhase1Prompt = false,
    blockerUnitId = null,
    blockerName = null,
    blockerAlreadyCommitted = false
  }) => {
    const attackerUnit = (gameState.player?.field || []).find((u) => u.instanceId === attackerUnitId);
    if (!attackerUnit) {
      setSelectedFieldUnit(null);
      setGameState({ ...gameState });
      return;
    }

    const botBlocker = blockerUnitId
      ? (gameState.bot?.field || []).find((u) => u.instanceId === blockerUnitId) || null
      : null;

    if (targetType === 'GIGS') {
      if (blockerUnitId) {
        if (botBlocker) {
          if (!blockerAlreadyCommitted) {
            executeCardSpentTriggers(gameState, 'bot', botBlocker);
            executeBlockerUsedTrigger(gameState, 'bot', botBlocker);
          }
          const fightRes = resolveFight(gameState, 'player', attackerUnit, 'bot', botBlocker);
          if (fightRes && fightRes.success && !gameState.pendingCardChoice && !gameState.pendingTargetSelection && !gameState.pendingModalChoice) {
            if (fightRes.isTie) {
              setHolocall({
                title: '🛡️ BLOQUEO CON EMPATE LETAL',
                characterName: 'SISTEMA DE COMBATE // NC-PD',
                message: `El bloqueador rival interceptó el asalto. ¡Empate de fuerzas (${fightRes.attPower} vs ${fightRes.defPower})! Ambas unidades han sido destruidas y enviadas a la Basura (Trash). ¡No se roba ningún Gig!`,
                type: 'warning'
              });
            } else if (fightRes.winnerKey === 'player') {
              setHolocall({
                title: '🛡️ BLOQUEADOR DERROTADO',
                characterName: 'SISTEMA DE COMBATE // NC-PD',
                message: `"${attackerUnit.name}" [Fuerza ${fightRes.attPower}] derrotó al bloqueador "${fightRes.loserUnit?.name}" [Fuerza ${fightRes.defPower}]. El bloqueador va a la Basura (Trash). ¡No se roban Gigs por haber habido bloqueo!`,
                type: 'success'
              });
            } else if (fightRes.winnerKey === 'bot') {
              setHolocall({
                title: '🛡️ BLOQUEADOR CONTRAGOLPEA',
                characterName: 'SISTEMA DE COMBATE // NC-PD',
                message: `El bloqueador "${botBlocker.name}" [Fuerza ${fightRes.defPower}] superó a tu unidad "${attackerUnit.name}" [Fuerza ${fightRes.attPower}]. Tu unidad va a la Basura (Trash).`,
                type: 'danger'
              });
            }
          }
        } else {
          (gameState.actionLog = gameState.actionLog || []).unshift(
            `🛡️ [FASE 3: COMBATE] "${blockerName || 'El bloqueador'}" abandonó el campo antes del choque; el asalto ya fue interceptado y no se roban Gigs.`
          );
        }
      } else {
        const botGigs = gameState.bot?.gigs || [];
        const aiAtkBonus = getAttackPowerBonus(attackerUnit, gameState.player);
        const effectiveAtkPower = Math.max(0, (attackerUnit.currentPower || 0) + aiAtkBonus.bonus);
        const liveGigsToSteal = calculateGigsToSteal(effectiveAtkPower);
        const isAttackerLegend =
          attackerUnit.officialType === 'LEGEND' ||
          attackerUnit.isLegendUnit ||
          Boolean(attackerUnit.isLegend);
        const isGigStealable = (g) => {
          if (gameState.bot?.chromeFangProtectionActive && (g.value || 0) > effectiveAtkPower) return false;
          if (gameState.bot?.westbrookProtectionActive && isAttackerLegend && (g.value || 0) < effectiveAtkPower) return false;
          return true;
        };
        const stealableEntries = botGigs
          .map((gig, idx) => ({ gig, idx }))
          .filter(({ gig }) => isGigStealable(gig));
        const countToSteal = Math.min(liveGigsToSteal, stealableEntries.length);

        const initialSelected = [];
        const usedIds = new Set();
        for (const pref of (preferredDice || [])) {
          if (initialSelected.length >= countToSteal) break;
          let match = null;
          if (pref && typeof pref === 'object') {
            match = stealableEntries.find(({ gig, idx }) => {
              const id = gig.id || `bot-idx-${idx}`;
              if (usedIds.has(id)) return false;
              if (pref.id && gig.id === pref.id) return true;
              return (
                String(gig.die || '').toLowerCase() === String(pref.die || '').toLowerCase() &&
                (pref.value === undefined || gig.value === pref.value)
              );
            });
          } else if (pref) {
            const targetDie = String(pref).toLowerCase();
            const matching = stealableEntries
              .filter(({ gig, idx }) => !usedIds.has(gig.id || `bot-idx-${idx}`) && String(gig.die || '').toLowerCase() === targetDie)
              .sort((a, b) => (b.gig.value || 0) - (a.gig.value || 0));
            match = matching[0] || null;
          }
          if (match) {
            const id = match.gig.id || `bot-idx-${match.idx}`;
            usedIds.add(id);
            initialSelected.push({
              id,
              die: String(match.gig.die || '').toLowerCase(),
              value: match.gig.value
            });
          }
        }

        const needsManualGigChoice =
          countToSteal > 0 &&
          stealableEntries.length > countToSteal &&
          (initialSelected.length < countToSteal || Boolean(hadPhase1Prompt));

        if (needsManualGigChoice) {
          setPendingGigTheft({
            countToSteal,
            selectedDice: initialSelected,
            attackerUnit,
            attackerUnitId: attackerUnit.instanceId,
            phase4Ready: true
          });
          setSelectedFieldUnit(null);
          setGameState({ ...gameState });
          return;
        }

        attackRivalGigs(
          gameState,
          'player',
          attackerUnit.instanceId,
          null,
          initialSelected.length > 0 ? initialSelected : preferredDice
        );
      }
    } else if (targetType === 'UNIT') {
      let fightRes = null;
      if (blockerUnitId && !botBlocker) {
        (gameState.actionLog = gameState.actionLog || []).unshift(
          `🛡️ [FASE 3: COMBATE] "${blockerName || 'El bloqueador'}" abandonó el campo antes del choque; el ataque fue interceptado y el combate se cancela.`
        );
      } else {
        fightRes = fightRivalUnit(
          gameState,
          'player',
          attackerUnit.instanceId,
          targetUnitId,
          botBlocker ? botBlocker.instanceId : null,
          Boolean(blockerAlreadyCommitted)
        );
      }

      if (fightRes && fightRes.success && !gameState.pendingCardChoice && !gameState.pendingTargetSelection && !gameState.pendingModalChoice) {
        if (fightRes.isTie) {
          setHolocall({
            title: '☠️ EMPATE LETAL EN COMBATE',
            characterName: 'SISTEMA DE COMBATE // NC-PD',
            message: `¡Empate de fuerzas (${fightRes.attPower} vs ${fightRes.defPower})! La unidad atacante y la unidad defensora tienen el mismo poder: ¡AMBAS VAN A LA BASURA (TRASH)!`,
            type: 'warning'
          });
        } else if (fightRes.winnerKey === 'player') {
          setHolocall({
            title: '🥊 VICTORIA EN COMBATE',
            characterName: 'SISTEMA DE COMBATE // NC-PD',
            message: fightRes.johnnyAntiCorpoWin ? `🎸 ¡JOHNNY SILVERHAND APLASTA A LA CORPO! "${fightRes.winnerUnit?.name}" gana automáticamente todo combate contra unidades CORPO y derrota a "${fightRes.loserUnit?.name}" (${fightRes.attPower} vs ${fightRes.defPower}).` : `"${fightRes.winnerUnit?.name}" [Fuerza ${fightRes.attPower}] superó a "${fightRes.loserUnit?.name}" [Fuerza ${fightRes.defPower}]. La unidad rival tiene menor fuerza y es enviada a la Basura (Trash).`,
            type: 'success'
          });
        } else if (fightRes.winnerKey === 'bot') {
          setHolocall({
            title: '💥 CONTRAATAQUE // UNIDAD DERROTADA',
            characterName: 'SISTEMA DE COMBATE // NC-PD',
            message: fightRes.johnnyAntiCorpoWin ? `🎸 ¡JOHNNY SILVERHAND RIVAL APLASTA A TU CORPO! "${fightRes.winnerUnit?.name}" gana automáticamente todo combate contra unidades CORPO (${fightRes.defPower} vs ${fightRes.attPower}).` : `"${fightRes.winnerUnit?.name}" [Fuerza ${fightRes.defPower}] superó a "${fightRes.loserUnit?.name}" [Fuerza ${fightRes.attPower}]. Tu unidad tiene menor fuerza y es enviada a la Basura (Trash).`,
            type: 'danger'
          });
        }
      }
    }

    delete attackerUnit.hasTriggeredAttackThisDeclaration;
    setSelectedFieldUnit(null);
    setGameState({ ...gameState });
  };

  // Continuar el combate tras el disparo del trigger ATTACK (y tras la elección de carta si la hubo)
  const continueAttackAfterTrigger = (attackParams) => {
    const { targetType, targetUnitId, preferredDice, attackerUnitId } = attackParams;
    const attackerSideKey = attackParams.attackerPlayerKey || 'player';
    const defenderSideKey = attackerSideKey === 'player' ? 'bot' : 'player';
    const attackerUnit = (gameState[attackerSideKey]?.field || []).find((u) => u.instanceId === attackerUnitId);
    if (!attackerUnit) {
      setSelectedFieldUnit(null);
      setGameState({ ...gameState });
      return;
    }

    // 2. FASE 2: FASE DE REACCIÓN DEL RIVAL (HUMANO EN PVP / BOT EN IA)
    if (gameState.isPvp) {
      const targetUnitObj =
        targetType === 'UNIT' && targetUnitId
          ? (gameState[defenderSideKey]?.field || []).find((u) => u.instanceId === targetUnitId)
          : null;
      const pvpAtkBonus = getAttackPowerBonus(attackerUnit, gameState[attackerSideKey]);
      const pvpEffectiveAtkPower = Math.max(0, (attackerUnit.currentPower || 0) + pvpAtkBonus.bonus);
      gameState.pendingReaction = {
        attackerPlayerKey: attackerSideKey,
        responderKey: defenderSideKey,
        attackerUnitId: attackerUnit.instanceId,
        attackerName: attackerUnit.name,
        attackerPower: pvpEffectiveAtkPower,
        attackerBonusNotes: pvpAtkBonus.notes,
        attackerImage: attackerUnit.image,
        targetType,
        targetUnitId: targetUnitId || null,
        targetName: targetType === 'GIGS' ? 'Tus Gigs' : targetUnitObj?.name || 'Unidad',
        targetPower: targetUnitObj?.currentPower ?? null,
        targetImage: targetUnitObj?.image || null,
        preferredDice: Array.isArray(preferredDice) ? preferredDice : [],
        hadPhase1Prompt: Boolean(attackParams.hadPhase1Prompt),
        blockerUnitId: null
      };
      gameState.actionLog.unshift(
        `⏳ [FASE 2: REACCIÓN PVP] Esperando respuesta de ${gameState.bot?.name || 'Rival'} (Blocker / Quick / Call / Pasar)...`
      );
      setSelectedFieldUnit(null);
      setGameState({ ...gameState });
      return;
    }

    // 2. FASE 2: REACT STEP DEL DEFENSOR (Regla oficial 9.7 & 9.7.1: solo el jugador defensor puede reaccionar)
    const botBlocker = executeBotReaction(gameState, attackerUnit, targetType, targetUnitId);

    // 3. FASE 3: COMBATE / FASE 4: ROBO DE GIGS (el atacante no tiene ventana de reacción Quick durante su ataque)
    finalizePlayerAttackAfterReaction({
      attackerUnitId: attackerUnit.instanceId,
      targetType,
      targetUnitId,
      preferredDice,
      hadPhase1Prompt: Boolean(attackParams.hadPhase1Prompt),
      blockerUnitId: botBlocker ? botBlocker.instanceId : null,
      blockerName: botBlocker ? botBlocker.name : null,
      blockerAlreadyCommitted: Boolean(botBlocker)
    });
  };

  // Ataque unificado del Jugador con las 4 Fases Oficiales de Combate:
  // FASE 1: Declarar atacantes (gira unidad Ready sin Lag, elige objetivo: unidad rival spent o Gigs).
  //         Dispara habilidad ATTACK antes de la reacción (incluso si la unidad tiene poder 0).
  // FASE 2: Fase de Reacción del Rival (el bot puede hacer Call a leyenda, jugar Quick o asignar Blocker).
  // FASE 3: Combate (si el objetivo es una unidad o Blocker: compara poderes, derrota, basura).
  // FASE 4: Robar (si el objetivo son Gigs y no hubo Blocker: roba dados según tabla de poder).
  const handlePlayerAttack = (targetType, targetUnitId = null, preferredDice = []) => {
    if (!selectedFieldUnit) return;
    if (guardBlockingPrompt()) return;
    if (!canUnitAttack(selectedFieldUnit, gameState.player, gameState, targetType)) {
      const reason = getUnitAttackRestriction(selectedFieldUnit, gameState.player, gameState, targetType);
      if (reason) {
        setHolocall({
          title: 'NO PUEDE ATACAR',
          characterName: 'KIROSHI OS // PROTOCOLO DE COMBATE',
          message: reason,
          type: 'warning'
        });
      }
      return;
    }
    if (selectedFieldUnit.isSpent) return;

    pushHistory();

    const targetUnit = targetUnitId
      ? (gameState.bot.field || []).find((u) => u.instanceId === targetUnitId)
      : null;
    const targetDesc =
      targetType === 'GIGS'
        ? 'el Área de Gigs del Rival'
        : `la unidad rival gastada "${targetUnit?.name || 'Unidad'}"`;

    // 1. FASE 1: DECLARACIÓN DE ATAQUE Y DISPARO DE ATTACK
    selectedFieldUnit.isSpent = true;
    delete selectedFieldUnit.mustAttackNextTurn;
    selectedFieldUnit.hasTriggeredAttackThisDeclaration = true;
    executeCardSpentTriggers(gameState, 'player', selectedFieldUnit);
    executeUnitAttackTrigger(gameState, 'player', selectedFieldUnit);

    const declAtkBonus = getAttackPowerBonus(selectedFieldUnit, gameState.player);
    const declEffPower = Math.max(0, (selectedFieldUnit.currentPower || 0) + declAtkBonus.bonus);
    const declBonusTxt = declAtkBonus.notes.length > 0 ? ` (${declAtkBonus.notes.join(', ')})` : '';
    gameState.actionLog.unshift(
      `⚔️ [FASE 1: DECLARACIÓN DE ATAQUE] ${gameState.player.name} gira a "${selectedFieldUnit.name}" [Fuerza: ${declEffPower}${declBonusTxt}] y ataca a ${targetDesc}. (Trigger ATTACK ejecutado).`
    );

    // Si el trigger de ataque disparó una elección interactiva (cartas, modal o selección de objetivo), pausar combate
    if (gameState.pendingCardChoice || gameState.pendingModalChoice || gameState.pendingTargetSelection) {
      gameState.pendingAttackContinuation = {
        targetType,
        targetUnitId,
        preferredDice,
        attackerUnitId: selectedFieldUnit.instanceId,
        hadPhase1Prompt: true
      };
      setGameState({ ...gameState });
      return;
    }

    continueAttackAfterTrigger({
      targetType,
      targetUnitId,
      preferredDice,
      attackerUnitId: selectedFieldUnit.instanceId
    });
  };

  // Resolver la elección interactiva de carta (ej: Augmented Negotiators, Sketchy Ripper, Viktor Vektor, Three Mouths, Screw, etc.)
  const handleResolveCardChoice = (selectedCardIds = []) => {
    if (!isLocalSeatPromptOwner(gameState?.pendingCardChoice, gameState)) return;
    const choice = gameState.pendingCardChoice;
    const clearOrAdvanceCardChoice = () => {
      if (Array.isArray(gameState.pendingCardChoiceQueue) && gameState.pendingCardChoiceQueue.length > 0) {
        gameState.pendingCardChoice = gameState.pendingCardChoiceQueue.shift();
      } else {
        delete gameState.pendingCardChoice;
      }
    };

    const maybeFinishPendingEndTurn = () => {
      if (
        gameState.pendingEndTurnFinish &&
        !gameState.pendingCardChoice &&
        !gameState.pendingModalChoice &&
        !gameState.pendingTargetSelection
      ) {
        const opts = gameState.pendingEndTurnFinish.options || {};
        finishPassTurn(gameState, opts);
      }
    };

    if (choice.type === 'MAXTAC_SQUADRON_READY_LEGEND') {
      const pKey = choice.playerKey || 'player';
      const p = gameState[pKey];
      const chosenIds = new Set(selectedCardIds);
      const readiedNames = [];
      (p.legends || []).forEach((l) => {
        if (chosenIds.has(l.instanceId) && l.isFaceUp && !l.isOnField && !l.isRemovedFromGame) {
          l.isSpent = false;
          (l.gear || []).forEach((g) => (g.isSpent = false));
          readiedNames.push(`"${l.name}"`);
        }
      });
      (p.field || []).forEach((u) => {
        if (chosenIds.has(u.instanceId) && (u.isLegendUnit || u.officialType === 'LEGEND' || u.isLegend)) {
          u.isSpent = false;
          (u.gear || []).forEach((g) => (g.isSpent = false));
          readiedNames.push(`"${u.name}"`);
        }
      });
      if (readiedNames.length > 0) {
        gameState.actionLog.unshift(
          `🚓 [MaxTac Squadron] Fin de turno: endereza ${readiedNames.join(', ')}.`
        );
      }
      clearOrAdvanceCardChoice();
      maybeFinishPendingEndTurn();
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'SAUL_BRIGHT_READY_UNITS') {
      const pKey = choice.playerKey || 'player';
      const p = gameState[pKey];
      const chosenIds = new Set(selectedCardIds);
      const readiedNames = [];
      (p.field || []).forEach((u) => {
        if (chosenIds.has(u.instanceId)) {
          u.isSpent = false;
          (u.gear || []).forEach((g) => (g.isSpent = false));
          readiedNames.push(u.name);
        }
      });
      if (readiedNames.length > 0) {
        gameState.actionLog.unshift(
          `🏜️ [Saul Bright] Fin de turno: endereza ${readiedNames.length} Unidad(es): ${readiedNames.join(', ')}.`
        );
      }
      clearOrAdvanceCardChoice();
      maybeFinishPendingEndTurn();
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'FORCED_DISCARD_HAND') {
      const p = gameState[choice.playerKey || 'player'];
      const chosenIds = new Set(selectedCardIds);
      const discardedNames = [];
      if (!p.trash) p.trash = [];
      for (let i = (p.hand || []).length - 1; i >= 0; i--) {
        if (chosenIds.has(p.hand[i].instanceId)) {
          const [disc] = p.hand.splice(i, 1);
          p.trash.push(disc);
          discardedNames.push(disc.name);
        }
      }
      clearOrAdvanceCardChoice();
      if (discardedNames.length > 0) {
        gameState.actionLog.unshift(
          `🗑️ [${choice.sourceCardName || 'Descarte'}] Has descartado de tu mano: ${discardedNames.join(', ')}.`
        );
      }
      const pendingAttack = gameState.pendingAttackContinuation;
      if (pendingAttack && !gameState.pendingTargetSelection && !gameState.pendingCardChoice) {
        delete gameState.pendingAttackContinuation;
        continueAttackAfterTrigger(pendingAttack);
      } else {
        setGameState({ ...gameState });
      }
      return;
    }

    if (choice.type === 'MEREDITH_TRASH_TO_HAND') {
      const p = gameState[choice.playerKey || 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        const tIdx = (p.trash || []).findIndex((c) => c.instanceId === selected.instanceId);
        if (tIdx !== -1) p.trash.splice(tIdx, 1);
        selected.isJustDrawn = true;
        if (!p.hand) p.hand = [];
        p.hand.push(selected);
        gameState.actionLog.unshift(
          gameState.isPvp
            ? `💼 [Meredith Stout] ¡Reacción! ${p.name} recupera 1 carta de su Basura a su mano.`
            : `💼 [Meredith Stout] ¡Reacción! Añades "${selected.name}" de tu Basura a tu mano.`
        );
      } else {
        gameState.actionLog.unshift('💼 [Meredith Stout] Decidiste no recuperar ninguna carta de tu Basura.');
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'ALT_CUNNINGHAM_PLAY_TRASH_PROGRAM') {
      const pKey = choice.playerKey || 'player';
      const p = gameState[pKey];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      const choiceSnapshot = { ...choice, selectedIds: [] };
      clearOrAdvanceCardChoice();
      if (selected) {
        const finalCost = getEffectiveCardCost(selected, p, gameState);
        // En modo pago manual (✋ MAN), abrir la barra interactiva PAY X €$ para elegir Eddies/Leyendas
        if (
          pKey === 'player' &&
          !autoPayEddies &&
          (p.floatingEddies || 0) < finalCost &&
          getTotalAvailableEddies(p) >= finalCost
        ) {
          setPendingManualPayment({
            actionKind: 'ALT_TRASH_PROGRAM',
            playerKey: pKey,
            cardInstanceId: selected.instanceId,
            card: selected,
            cost: finalCost,
            selectedSources: [],
            restoreCardChoice: choiceSnapshot
          });
          setGameState({ ...gameState });
          return;
        }
        // En modo AUTO (o si ya hay suficientes flotantes), pagar usando Eddies + Leyendas listas
        const paid = payEddieCostIncludingLegends(gameState, pKey, finalCost, null);
        if (!paid) {
          setHolocall({
            title: 'EDDIES INSUFICIENTES',
            message: `No tienes suficientes Eddies (${finalCost} €$) para pagar el coste de "${selected.name}".`,
            characterName: 'VIKTOR // RIPPERDOC',
            type: 'warning'
          });
          setGameState({ ...gameState });
          return;
        }
        resolveAltCunninghamTrashProgramPlay(pKey, selected, finalCost);
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'PEPE_READY_MERC_LEGENDS') {
      const p = gameState[choice.playerKey || 'player'];
      const chosenIds = new Set(selectedCardIds);
      const readiedNames = [];
      (p.legends || []).forEach((l) => {
        if (chosenIds.has(l.instanceId) && !l.isOnField && !l.isRemovedFromGame) {
          l.isSpent = false;
          readiedNames.push(l.name);
        }
      });
      if (readiedNames.length > 0) {
        gameState.actionLog.unshift(
          `🍸 [Pepe Najarro] ¡ATTACK! Has enderezado ${readiedNames.length} Leyenda(s) MERC: ${readiedNames.join(', ')}.`
        );
      }
      clearOrAdvanceCardChoice();
      const pendingAttack = gameState.pendingAttackContinuation;
      delete gameState.pendingAttackContinuation;
      if (pendingAttack) {
        continueAttackAfterTrigger(pendingAttack);
      } else {
        setGameState({ ...gameState });
      }
      return;
    }

    if (choice.type === 'TAKEMURA_BLOCKER_LOOT') {
      const p = gameState[choice.playerKey || 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        const hIdx = (p.hand || []).findIndex((c) => c.instanceId === selected.instanceId);
        if (hIdx !== -1) {
          if (!p.trash) p.trash = [];
          p.trash.push(p.hand.splice(hIdx, 1)[0]);
        }
        if (p.deck && p.deck.length > 0) {
          const drawn = p.deck.shift();
          drawn.isJustDrawn = true;
          p.hand.push(drawn);
          gameState.actionLog.unshift(
            gameState.isPvp
              ? `🛡️ [Goro Takemura] ${p.name} descarta "${selected.name}" al bloquear y roba 1 carta.`
              : `🛡️ [Goro Takemura] ¡Al bloquear! Descartaste "${selected.name}" y robaste "${drawn.name}".`
          );
        }
      } else {
        gameState.actionLog.unshift(`🛡️ [Goro Takemura] Decidiste no descartar ninguna carta al bloquear.`);
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'LIZZY_WIZZY_PLAY_FREE_PROGRAM') {
      const p = gameState[choice.playerKey || 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        if (selected._lizzyZone === 'HAND') {
          const hIdx = (p.hand || []).findIndex((c) => c.instanceId === selected.instanceId);
          if (hIdx !== -1) p.hand.splice(hIdx, 1);
        } else {
          const tIdx = (p.trash || []).findIndex((c) => c.instanceId === selected.instanceId);
          if (tIdx !== -1) p.trash.splice(tIdx, 1);
        }
        const cleanProg = { ...selected };
        delete cleanProg._lizzyZone;
        p.programsPlayedThisTurn = (p.programsPlayedThisTurn || 0) + 1;
        executeProgramEffect(gameState, choice.playerKey || 'player', cleanProg);

        if (!p.deck) p.deck = [];
        p.deck.push(cleanProg);

        triggerCardPlayVisuals(gameState, { card: cleanProg, destination: 'BOTTOM_DECK', badge: '🎤 LIZZY · AL FONDO DEL MAZO' });
        gameState.actionLog.unshift(
          `🎤 [Lizzy Wizzy] ¡PLAY! Has jugado GRATIS el Programa "${cleanProg.name}" desde ${selected._lizzyZone === 'HAND' ? 'tu Mano' : 'tu Basura'} y se ha enviado al FONDO de tu mazo.`
        );
      } else {
        gameState.actionLog.unshift(`🎤 [Lizzy Wizzy] Decidiste no jugar ningún Programa gratuito.`);
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'MAMAN_BRIGITTE_DISCARD_2') {
      const p = gameState[choice.playerKey || 'player'];
      const opp = gameState[(choice.playerKey || 'player') === 'player' ? 'bot' : 'player'];
      const selected = (choice.cards || []).filter((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected.length === 2) {
        selected.forEach((sc) => {
          const hIdx = (p.hand || []).findIndex((c) => c.instanceId === sc.instanceId);
          if (hIdx !== -1) {
            if (!p.trash) p.trash = [];
            p.trash.push(p.hand.splice(hIdx, 1)[0]);
          }
        });
        const rivalUnequipped = (opp.field || []).filter((u) => !u.gear || u.gear.length === 0);
        if (rivalUnequipped.length > 0) {
          if (gameState.pendingTargetSelection) {
            if (!Array.isArray(gameState.pendingTargetSelectionQueue)) {
              gameState.pendingTargetSelectionQueue = [];
            }
            gameState.pendingTargetSelectionQueue.unshift(gameState.pendingTargetSelection);
          }
          gameState.pendingTargetSelection = {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-067',
            sourceCardName: 'Maman Brigitte',
            sourceCardImage: choice.sourceCardImage,
            sourceUnitId: choice.sourceUnitId || choice.hostUnitId || null,
            title: '🕯️ MAMAN BRIGITTE // ENVIAR AL FONDO DEL MAZO',
            prompt: 'Selecciona la Unidad rival sin Gear equipado para enviarla al fondo de su mazo:',
            effectType: 'BOTTOM_DECK',
            targetScope: 'RIVAL_UNITS',
            onlyUnequipped: true,
            _chosenToResolveNow: true
          };
        }
      } else {
        gameState.actionLog.unshift(`🕯️ [Maman Brigitte] Habilidad PLAY omitida (se requieren 2 Programas descartados).`);
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'OVERWATCH_DISCARD_1') {
      const p = gameState[choice.playerKey || 'player'];
      const opp = gameState[(choice.playerKey || 'player') === 'player' ? 'bot' : 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        const hIdx = (p.hand || []).findIndex((c) => c.instanceId === selected.instanceId);
        if (hIdx !== -1) {
          if (!p.trash) p.trash = [];
          p.trash.push(p.hand.splice(hIdx, 1)[0]);
        }
        const discCost = getNumericCost(selected);
        const eligibleSpent = (opp.field || []).filter((u) => u.isSpent && getNumericCost(u) <= discCost);
        if (eligibleSpent.length > 0) {
          queueTargetSelection(gameState, {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-089',
            sourceCardName: "Overwatch // Panam's Gift",
            sourceCardImage: choice.sourceCardImage,
            sourceUnitId: choice.hostUnitId || null,
            title: "🎯 OVERWATCH // DESTRUIR UNIDAD GASTADA",
            prompt: `Descartaste "${selected.name}" (coste ${discCost}). Haz clic en la Unidad rival gastada (Spent) con coste ≤ ${discCost} que deseas destruir:`,
            effectType: 'DEFEAT',
            targetScope: 'RIVAL_UNITS',
            onlySpent: true,
            maxCost: discCost
          });
          gameState.actionLog.unshift(
            `🎯 [Overwatch] Descartaste "${selected.name}" (coste ${discCost}). Elige una Unidad rival gastada con coste ≤ ${discCost} para destruirla.`
          );
        } else {
          gameState.actionLog.unshift(
            `🎯 [Overwatch] Descartaste "${selected.name}" (coste ${discCost}), pero el rival no tiene unidades gastadas con coste ≤ ${discCost}.`
          );
        }
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'PLACIDE_DISCARD_1') {
      const p = gameState[choice.playerKey || 'player'];
      const opp = gameState[(choice.playerKey || 'player') === 'player' ? 'bot' : 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        const hIdx = (p.hand || []).findIndex((c) => c.instanceId === selected.instanceId);
        if (hIdx !== -1) {
          if (!p.trash) p.trash = [];
          p.trash.push(p.hand.splice(hIdx, 1)[0]);
        }
        const oppUnits = opp.field || [];
        if (oppUnits.length > 0) {
          if (gameState.pendingTargetSelection) {
            if (!Array.isArray(gameState.pendingTargetSelectionQueue)) {
              gameState.pendingTargetSelectionQueue = [];
            }
            gameState.pendingTargetSelectionQueue.unshift(gameState.pendingTargetSelection);
          }
          gameState.pendingTargetSelection = {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-096',
            sourceCardName: 'Placide',
            sourceCardImage: choice.sourceCardImage,
            sourceUnitId: choice.sourceUnitId || choice.hostUnitId || null,
            title: '📡 PLACIDE // ENVIAR AL FONDO DEL MAZO',
            prompt: 'Selecciona una Unidad rival para enviarla al fondo de su mazo:',
            effectType: 'BOTTOM_DECK',
            targetScope: 'RIVAL_UNITS',
            _chosenToResolveNow: true
          };
        }
      } else {
        gameState.actionLog.unshift(`📡 [Placide] Decidiste no descartar ningún Programa.`);
      }
      const pendingAttack = gameState.pendingAttackContinuation;
      if (pendingAttack && !gameState.pendingTargetSelection) {
        delete gameState.pendingAttackContinuation;
        continueAttackAfterTrigger(pendingAttack);
      } else {
        setGameState({ ...gameState });
      }
      return;
    }

    if (choice.type === 'VIKTOR_PLAY_TRASH_GEAR') {
      const p = gameState[choice.playerKey || 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        const tIdx = (p.trash || []).findIndex((c) => c.instanceId === selected.instanceId);
        if (tIdx !== -1) p.trash.splice(tIdx, 1);
        const otherUnits = (p.field || []).filter((u) => u.instanceId !== choice.excludeUnitId);
        if (otherUnits.length > 0) {
          if (gameState.pendingTargetSelection) {
            if (!Array.isArray(gameState.pendingTargetSelectionQueue)) {
              gameState.pendingTargetSelectionQueue = [];
            }
            gameState.pendingTargetSelectionQueue.unshift(gameState.pendingTargetSelection);
          }
          gameState.pendingTargetSelection = {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-142',
            sourceCardName: 'Viktor Vektor',
            sourceCardImage: choice.sourceCardImage,
            sourceUnitId: choice.sourceUnitId || choice.excludeUnitId || null,
            title: '💉 VIKTOR VEKTOR // EQUIPAR GEAR DE BASURA',
            prompt: `Selecciona OTRA Unidad aliada para equiparle gratis "${selected.name}":`,
            effectType: 'EQUIP_GEAR',
            gearToEquip: selected,
            targetScope: 'FRIENDLY_UNITS',
            excludeInstanceId: choice.excludeUnitId,
            _chosenToResolveNow: true
          };
        }
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'PANAM_CHOOSE_GEAR_TO_MOVE') {
      const p = gameState[choice.playerKey || 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        const unequippedUnits = (p.field || []).filter((u) => !u.gear || u.gear.length === 0);
        if (unequippedUnits.length > 0) {
          if (gameState.pendingTargetSelection) {
            if (!Array.isArray(gameState.pendingTargetSelectionQueue)) {
              gameState.pendingTargetSelectionQueue = [];
            }
            gameState.pendingTargetSelectionQueue.unshift(gameState.pendingTargetSelection);
          }
          gameState.pendingTargetSelection = {
            actionType: 'TARGET_UNIT',
            sourceCardId: 'CP-092',
            sourceCardName: 'Panam Palmer // Nomad Cavalry',
            sourceCardImage: choice.sourceCardImage,
            sourceUnitId: choice.panamLegendInstanceId || choice.sourceUnitId || null,
            panamLegendInstanceId: choice.panamLegendInstanceId || choice.sourceUnitId || null,
            gearInstanceId: selected.instanceId,
            gearToEquip: selected,
            effectType: 'PANAM_MOVE_GEAR',
            targetScope: 'FRIENDLY_UNITS',
            onlyUnequipped: true,
            title: '🌵 PANAM PALMER // ELEGIR UNIDAD OBJETIVO',
            prompt: `Selecciona la Unidad aliada SIN Gear a la que quieres transferir "${selected.name}" (se enderezará):`,
            _chosenToResolveNow: true
          };
        }
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'YORINOBU_PLAY_FREE_UNIT') {
      const p = gameState[choice.playerKey || 'player'];
      const selected = (choice.cards || []).find((c) => selectedCardIds.includes(c.instanceId));
      clearOrAdvanceCardChoice();
      if (selected) {
        if (selected._yorinobuZone === 'HAND') {
          const hIdx = (p.hand || []).findIndex((c) => c.instanceId === selected.instanceId);
          if (hIdx !== -1) p.hand.splice(hIdx, 1);
        } else {
          const tIdx = (p.trash || []).findIndex((c) => c.instanceId === selected.instanceId);
          if (tIdx !== -1) p.trash.splice(tIdx, 1);
        }
        const cleanUnit = { ...selected };
        delete cleanUnit._yorinobuZone;
        const hasInnateAdr = hasKeyword(cleanUnit, 'Adrenaline');
        const deployed = {
          ...cleanUnit,
          isSpent: false,
          isLagging: !hasInnateAdr,
          hasAdrenaline: hasInnateAdr,
          canAttackSpentUnitsTurnPlayed: true,
          turnEntered: gameState.turnNumber,
          currentPower: cleanUnit.parsedPower || parseCardPower(cleanUnit.power) || 1,
          gear: []
        };
        if (!p.field) p.field = [];
        p.field.push(deployed);
        gameState.actionLog.unshift(
          `🐉 [Yorinobu Arasaka] ¡PLAY! Desplegaste GRATIS a "${deployed.name}" (puede atacar Unidades rivales este turno).`
        );
        executeUnitPlayTrigger(gameState, choice.playerKey || 'player', deployed);
      }
      setGameState({ ...gameState });
      return;
    }

    if (choice.type === 'SELECT_RIVAL_UNIT_TO_DEFEAT') {
      const oppKey = (choice.playerKey || 'player') === 'player' ? 'bot' : 'player';
      const opp = gameState[oppKey];
      const selectedCards = (choice.cards || []).filter((c) => selectedCardIds.includes(c.instanceId));
      selectedCards.forEach((sc) => {
        const idx = (opp.field || []).findIndex((u) => u.instanceId === sc.instanceId);
        if (idx !== -1) {
          const [dead] = opp.field.splice(idx, 1);
          sendDefeatedUnitToGraveyardOrExile(opp, dead, gameState);
          gameState.actionLog.unshift(
            `💥 [${choice.sourceCardName}] ¡PLAY! Has destruido a la unidad rival "${dead.name}".`
          );
        }
      });
      clearOrAdvanceCardChoice();
      setGameState({ ...gameState });
      return;
    }

    const p = gameState[choice.playerKey || 'player'];
    const selectedCards = (choice.cards || []).filter((c) => selectedCardIds.includes(c.instanceId));
    const remainingCards = (choice.cards || []).filter((c) => !selectedCardIds.includes(c.instanceId));

    // Limpiar/avanzar el modal actual ANTES de ejecutar posibles triggers PLAY de unidades revividas
    clearOrAdvanceCardChoice();

    // Si las cartas venían de TRASH o TRASH_FROM_DECK, quitar las seleccionadas del trash
    if (choice.sourceZone === 'TRASH' || choice.sourceZone === 'TRASH_FROM_DECK') {
      selectedCards.forEach((sc) => {
        const idx = (p.trash || []).findIndex((tc) => tc.instanceId === sc.instanceId);
        if (idx !== -1) p.trash.splice(idx, 1);
      });
    }

    // Añadir cartas seleccionadas al destino (ej: mano o campo)
    if (choice.destination === 'HAND') {
      selectedCards.forEach((c) => {
        c.isJustDrawn = true;
        p.hand.push(c);
      });
    } else if (choice.destination === 'FIELD') {
      selectedCards.forEach((c) => {
        const cleanUnit = { ...c };
        delete cleanUnit.lastEquippedGear;
        const hasInnateAdr = hasKeyword(cleanUnit, 'Adrenaline');
        const deployed = {
          ...cleanUnit,
          isSpent: false,
          isLagging: !hasInnateAdr,
          hasAdrenaline: hasInnateAdr,
          turnEntered: gameState.turnNumber,
          currentPower: cleanUnit.parsedPower || parseCardPower(cleanUnit.power) || 1,
          gear: []
        };
        if (!p.field) p.field = [];
        p.field.push(deployed);
        if (choice.triggerPlayEffect) {
          executeUnitPlayTrigger(gameState, 'player', deployed);
        }
      });
    }

    // Enviar las restantes a su destino (fondo de mazo o trash) si venían de DECK
    if (choice.sourceZone === 'DECK' || !choice.sourceZone) {
      if (choice.remainingDestination === 'BOTTOM_DECK') {
        if (!p.deck) p.deck = [];
        p.deck.push(...remainingCards);
      } else if (choice.remainingDestination === 'TRASH') {
        if (!p.trash) p.trash = [];
        p.trash.push(...remainingCards);
      }
    }

    if (selectedCards.length > 0) {
      const isSecretPick = Boolean(
        choice.hideSelectionInLog ||
        choice.sourceCardId === 'CP-129' ||
        (gameState.isPvp && choice.destination !== 'FIELD')
      );
      if (isSecretPick) {
        const bottomNote =
          choice.remainingDestination === 'BOTTOM_DECK' && remainingCards.length > 0
            ? ` y envía ${remainingCards.length} al fondo de su mazo`
            : choice.remainingDestination === 'TRASH' && remainingCards.length > 0
            ? ` y envía ${remainingCards.length} a la Basura`
            : '';
        gameState.actionLog.unshift(
          `🃏 [${choice.sourceCardName}] ${p.name} añade ${selectedCards.length} carta(s) a su mano${bottomNote}.`
        );
      } else {
        const destText = choice.destination === 'FIELD' ? 'y se desplegó al campo de batalla' : 'y se añadió a tu mano';
        gameState.actionLog.unshift(
          `🃏 [${choice.sourceCardName}] ${gameState.isPvp ? `${p.name} eligió` : 'Seleccionaste'} "${selectedCards.map((c) => c.name).join(', ')}" ${destText}.`
        );
      }
    } else {
      gameState.actionLog.unshift(
        `🔍 [${choice.sourceCardName}] No se seleccionó ninguna carta (0 objetivos válidos o elección omitida).`
      );
    }

    const pendingAttack = gameState.pendingAttackContinuation;
    if (
      pendingAttack &&
      !gameState.pendingCardChoice &&
      !gameState.pendingTargetSelection &&
      !gameState.pendingModalChoice
    ) {
      delete gameState.pendingAttackContinuation;
      continueAttackAfterTrigger(pendingAttack);
    } else {
      setGameState({ ...gameState });
    }
  };

  // Resolver la elección modal interactiva (ej: Dexter DeShawn, Dum Dum, Muamar Reyes, Padre, Wakako Okada, etc.)
  const handleResolveModalChoice = (optionId) => {
    if (!isLocalSeatPromptOwner(gameState?.pendingModalChoice, gameState)) return;
    const choice = gameState.pendingModalChoice;
    const p = gameState.player;
    const opp = gameState.bot;

    const clearOrAdvanceModalChoice = () => {
      if (Array.isArray(gameState.pendingModalChoiceQueue) && gameState.pendingModalChoiceQueue.length > 0) {
        gameState.pendingModalChoice = gameState.pendingModalChoiceQueue.shift();
      } else {
        delete gameState.pendingModalChoice;
      }
    };

    const enqueueModalTargetSelection = (selection) => {
      if (!gameState.pendingTargetSelection) {
        gameState.pendingTargetSelection = selection;
      } else {
        if (!Array.isArray(gameState.pendingTargetSelectionQueue)) {
          gameState.pendingTargetSelectionQueue = [];
        }
        gameState.pendingTargetSelectionQueue.push(selection);
      }
    };

    // CP-077: Misty Olszewski // Mender of Broken Spirits (Fin de turno: elegir UNIT / GEAR / PROGRAM)
    if (
      optionId === 'MISTY_TYPE_UNIT' ||
      optionId === 'MISTY_TYPE_GEAR' ||
      optionId === 'MISTY_TYPE_PROGRAM'
    ) {
      const pKey = choice.playerKey || 'player';
      const side = gameState[pKey] || p;
      const declaredType =
        optionId === 'MISTY_TYPE_UNIT'
          ? 'UNIT'
          : optionId === 'MISTY_TYPE_GEAR'
          ? 'GEAR'
          : 'PROGRAM';
      const top = (side.deck || []).shift();
      if (top) {
        const topType = getCardType(top);
        if (topType === declaredType) {
          top.isJustDrawn = true;
          if (!side.hand) side.hand = [];
          side.hand.push(top);
          const spentEd = (side.eddies || []).find((e) => e.isSpent);
          if (spentEd) spentEd.isSpent = false;
          gameState.actionLog.unshift(
            `🔮 [Misty Olszewski] Fin de turno: declaraste ${declaredType} y revelaste "${top.name}" (¡acierto! Se añade a tu mano${spentEd ? ' y enderezas 1 Eddie' : ''}).`
          );
        } else {
          if (!side.trash) side.trash = [];
          side.trash.push(top);
          gameState.actionLog.unshift(
            `🔮 [Misty Olszewski] Fin de turno: declaraste ${declaredType} y revelaste "${top.name}" (${topType}) → enviada a la Basura.`
          );
        }
      }
      clearOrAdvanceModalChoice();
      if (
        gameState.pendingEndTurnFinish &&
        !gameState.pendingCardChoice &&
        !gameState.pendingModalChoice &&
        !gameState.pendingTargetSelection
      ) {
        finishPassTurn(gameState, gameState.pendingEndTurnFinish.options || {});
      }
      setGameState({ ...gameState });
      return;
    }

    // CP-037: Fool on the Hill jugado por el Rival -> TÚ decides si se queda las 2 cartas reveladas o las tira y roba 2
    if (optionId === 'FOOL_BOT_ADD_HAND') {
      const revealed = Array.isArray(choice.revealedCards) ? choice.revealedCards : [];
      if (!opp.hand) opp.hand = [];
      opp.hand.push(...revealed);
      gameState.actionLog.unshift(
        `🃏 [Fool on the Hill] Has elegido AÑADIR A LA MANO DEL RIVAL: ${revealed.map((c) => c.name).join(', ')}.`
      );
      delete gameState.pendingModalChoice;
      setGameState({ ...gameState });
      return;
    }
    if (optionId === 'FOOL_BOT_TRASH') {
      const revealed = Array.isArray(choice.revealedCards) ? choice.revealedCards : [];
      if (!opp.trash) opp.trash = [];
      opp.trash.push(...revealed);
      const drawn = (opp.deck || []).splice(0, Math.min(2, opp.deck?.length || 0));
      if (!opp.hand) opp.hand = [];
      drawn.forEach((c) => {
        c.isJustDrawn = true;
      });
      opp.hand.push(...drawn);
      gameState.actionLog.unshift(
        `☣️ [Fool on the Hill] Has elegido ENVIAR AL TRASH (${revealed.map((c) => c.name).join(', ')}). El rival roba ${drawn.length} carta(s).`
      );
      delete gameState.pendingModalChoice;
      setGameState({ ...gameState });
      return;
    }

    // CP-050: Jackie Welles // Mama's Favorite (pagar 1 €$ y sacrificar a Jackie para salvar unidad derrotada)
    if (optionId === 'JACKIE_MAMA_SACRIFICE') {
      const savedUnit = choice.unitToSave;
      const pKey = choice.playerKey || 'player';
      const paid =
        payEddieCostIncludingLegends(gameState, pKey, 1, choice.jackieLegendInstanceId) ||
        payEddieCostIncludingLegends(gameState, pKey, 1, null);
      if (paid && savedUnit) {
        if (!p.trash) p.trash = [];
        if (!p.removedFromGame) p.removedFromGame = [];
        let jackieCard = null;

        // Si Jackie estaba en campo (Go Solo), retirarlo del campo y enviar sus Gears al Trash
        if (choice.jackieFieldInstanceId) {
          const fIdx = (p.field || []).findIndex((u) => u.instanceId === choice.jackieFieldInstanceId);
          if (fIdx !== -1) {
            const [jField] = p.field.splice(fIdx, 1);
            (jField.gear || []).forEach((g) => p.trash.push(g));
            jField.gear = [];
            jackieCard = jField;
          }
        }

        // Marcar a Jackie en Zona de Leyendas como eliminado de la partida (Removed from the game)
        if (choice.jackieLegendInstanceId) {
          const jLeg = (p.legends || []).find((l) => l.instanceId === choice.jackieLegendInstanceId);
          if (jLeg) {
            (jLeg.gear || []).forEach((g) => p.trash.push(g));
            jLeg.gear = [];
            jLeg.isOnField = false;
            jLeg.isRemovedFromGame = true;
            jLeg.isSpent = true;
            if (!jackieCard) jackieCard = jLeg;
          }
        }
        if (jackieCard) p.removedFromGame.push(jackieCard);

        // Restaurar la unidad salvada al campo con todos sus Gears intactos
        if (!p.field) p.field = [];
        p.field.push(savedUnit);
        gameState.actionLog.unshift(
          `💔 [Jackie Welles // Mama's Favorite] ¡Sacrificio heroico! Pagas 1 €$, Jackie es derrotado y eliminado de la partida, y "${savedUnit.name}" sobrevive en el campo.`
        );
      } else if (savedUnit) {
        // Si no pudo pagar, derrota normal
        sendDefeatedUnitToGraveyardOrExile(p, savedUnit, gameState, { skipJackieReplacement: true });
        executeUnitDefeatedTrigger(gameState, 'player', savedUnit);
      }
      delete gameState.pendingModalChoice;
      setGameState({ ...gameState });
      return;
    }

    if (optionId === 'JACKIE_MAMA_DECLINE') {
      const doomedUnit = choice.unitToSave;
      delete gameState.pendingModalChoice;
      if (doomedUnit) {
        sendDefeatedUnitToGraveyardOrExile(p, doomedUnit, gameState, { skipJackieReplacement: true });
        executeUnitDefeatedTrigger(gameState, 'player', doomedUnit);
        gameState.actionLog.unshift(
          `💀 [Jackie Welles // Mama's Favorite] Decides conservar a Jackie. "${doomedUnit.name}" es derrotada normalmente.`
        );
      }
      setGameState({ ...gameState });
      return;
    }

    // Dexter DeShawn
    if (optionId === 'DEXTER_BUFF') {
      if ((p.field || []).length > 0) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_UNIT',
          effectType: 'BUFF',
          amount: 2,
          targetScope: 'FRIENDLY_UNITS',
          title: '💼 DEXTER DESHAWN // MEJORAR FUERZA',
          prompt: 'Selecciona una unidad amiga para otorgarle +2 de poder este turno:',
          sourceCardName: 'Dexter DeShawn',
          sourceCardImage: choice.sourceCardImage,
          sourceUnitId: choice.sourceUnitId || null
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }
    } else if (optionId === 'DEXTER_DRAW') {
      if (p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(
          gameState.isPvp
            ? `💼 [Dexter DeShawn] ${p.name} roba 1 carta de su mazo.`
            : `💼 [Dexter DeShawn] Robaste 1 carta de tu mazo: "${drawn.name}".`
        );
      }
    }

    // Dum Dum
    else if (optionId === 'DUMDUM_SAC_GEAR') {
      const allPlayerGears = [];
      (p.field || []).forEach((u) => {
        (u.gear || []).forEach((g) => {
          allPlayerGears.push({ gear: g, unit: u, isLegend: false });
        });
      });
      (p.legends || []).forEach((l) => {
        if (l.isFaceUp && !l.isOnField && !l.isRemovedFromGame) {
          (l.gear || []).forEach((g) => {
            allPlayerGears.push({ gear: g, unit: l, isLegend: true });
          });
        }
      });

      if (allPlayerGears.length > 1) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_GEAR',
          gearAction: 'DUMDUM_REWARD',
          title: '💉 DUM DUM // SACRIFICAR GEAR',
          prompt: 'Selecciona el Gear aliado (en Unidad o Leyenda) que deseas destruir para robar 2 cartas:',
          sourceCardName: 'Dum Dum',
          sourceCardImage: choice.sourceCardImage,
          sourceUnitId: choice.sourceUnitId || null
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }

      let sacrificed = null;
      if (allPlayerGears.length === 1) {
        const entry = allPlayerGears[0];
        const gIdx = entry.unit.gear.indexOf(entry.gear);
        if (gIdx !== -1) {
          [sacrificed] = entry.unit.gear.splice(gIdx, 1);
          if (!entry.isLegend) {
            const lostBonus = sacrificed.powerBonus || sacrificed.parsedPower || parseCardPower(sacrificed.power) || 0;
            if (lostBonus > 0) entry.unit.currentPower = Math.max(0, (entry.unit.currentPower || 0) - lostBonus);
            syncRoyceTurnPassiveBonus(entry.unit, gameState.activePlayer === 'player');
          }
          if (!p.trash) p.trash = [];
          p.trash.push(sacrificed);
        }
      }
      const drawnCards = [];
      for (let i = 0; i < 2 && p.deck && p.deck.length > 0; i++) {
        const d = p.deck.shift();
        d.isJustDrawn = true;
        p.hand.push(d);
        drawnCards.push(d.name);
      }
      gameState.actionLog.unshift(
        gameState.isPvp
          ? `💉 [Dum Dum] ${p.name} destruyó el Gear "${sacrificed?.name || 'Gear'}" y roba ${drawnCards.length} carta(s).`
          : `💉 [Dum Dum] Destruyó el Gear "${sacrificed?.name || 'Gear'}" y robó 2 cartas: ${drawnCards.join(', ')}.`
      );
    } else if (optionId === 'DUMDUM_DRAW') {
      if (p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(
          gameState.isPvp
            ? `💉 [Dum Dum] ${p.name} roba 1 carta.`
            : `💉 [Dum Dum] Robaste 1 carta: "${drawn.name}".`
        );
      }
    }

    // Muamar Reyes
    else if (optionId === 'MUAMAR_PROTECT') {
      if ((p.field || []).length > 0) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_UNIT',
          effectType: 'PROTECT',
          targetScope: 'FRIENDLY_UNITS',
          title: '🚗 MUAMAR REYES // INMUNIDAD EN COMBATE',
          prompt: 'Selecciona una unidad amiga: no podrá ser derrotada en combate este turno:',
          sourceCardName: 'Muamar Reyes',
          sourceCardImage: choice.sourceCardImage,
          sourceUnitId: choice.sourceUnitId || null
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }
    } else if (optionId === 'MUAMAR_DRAW') {
      if (p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(
          gameState.isPvp
            ? `🚗 [Muamar Reyes] ${p.name} roba 1 carta.`
            : `🚗 [Muamar Reyes] Robaste 1 carta: "${drawn.name}".`
        );
      }
    }

    // Padre
    else if (optionId === 'PADRE_SPEND_RIVAL') {
      const eligible = (opp.field || []).filter((u) => !u.isSpent);
      if (eligible.length > 0) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_UNIT',
          effectType: 'SPEND',
          targetScope: 'RIVAL_UNITS',
          title: '✝️ PADRE // GIRAR UNIDAD RIVAL',
          prompt: 'Selecciona la unidad rival que deseas girar (Spend):',
          sourceCardName: 'Padre',
          sourceCardImage: choice.sourceCardImage,
          sourceUnitId: choice.sourceUnitId || null
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }
    } else if (optionId === 'PADRE_DRAW') {
      if (p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(
          gameState.isPvp
            ? `✝️ [Padre] ${p.name} roba 1 carta.`
            : `✝️ [Padre] Robaste 1 carta: "${drawn.name}".`
        );
      }
    }

    // Wakako Okada
    else if (optionId === 'WAKAKO_DEBUFF_RIVAL') {
      if ((opp.field || []).length > 0) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_UNIT',
          effectType: 'DEBUFF',
          amount: 2,
          targetScope: 'RIVAL_UNITS',
          title: '🌸 WAKAKO OKADA // REDUCIR FUERZA',
          prompt: 'Selecciona la unidad rival a la que deseas reducir 2 de poder este turno:',
          sourceCardName: 'Wakako Okada',
          sourceCardImage: choice.sourceCardImage,
          sourceUnitId: choice.sourceUnitId || null
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }
    } else if (optionId === 'WAKAKO_DRAW') {
      if (p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(
          gameState.isPvp
            ? `🌸 [Wakako Okada] ${p.name} roba 1 carta.`
            : `🌸 [Wakako Okada] Robaste 1 carta: "${drawn.name}".`
        );
      }
    }

    // Pyramid Song
    else if (optionId === 'PYRAMID_DEBUFF') {
      if ((opp.field || []).length > 0) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_UNIT',
          effectType: 'DEBUFF',
          amount: 4,
          targetScope: 'RIVAL_UNITS',
          title: '🌊 PYRAMID SONG // DEBILITAR UNIDAD RIVAL',
          prompt: 'Selecciona la unidad rival a la que deseas reducir 4 de poder este turno:',
          sourceCardName: 'Pyramid Song',
          sourceCardImage: choice.sourceCardImage
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }
    } else if (optionId === 'PYRAMID_BOTTOM_ZERO') {
      const zeroIdx = (opp.field || []).findIndex((u) => (u.currentPower || 0) === 0);
      if (zeroIdx !== -1) {
        const [dead] = opp.field.splice(zeroIdx, 1);
        if (!opp.deck) opp.deck = [];
        opp.deck.push(dead);
        gameState.actionLog.unshift(
          `🌊 [Pyramid Song] Envió a "${dead.name}" (poder 0) al fondo del mazo rival.`
        );
      }
    }

    // Towerfall
    else if (optionId === 'TOWERFALL_DEBUFF_ALL') {
      (opp.field || []).forEach((u) => {
        u.currentPower = Math.max(0, (u.currentPower || 0) - 5);
      });
      gameState.actionLog.unshift(
        `🏢 [Towerfall] Redujo el poder de todas las unidades rivales en 5 este turno.`
      );
    } else if (optionId === 'TOWERFALL_BOTTOM_ZEROS') {
      for (let i = (opp.field?.length || 0) - 1; i >= 0; i--) {
        if ((opp.field[i].currentPower || 0) === 0) {
          const [dead] = opp.field.splice(i, 1);
          if (!opp.deck) opp.deck = [];
          opp.deck.push(dead);
          gameState.actionLog.unshift(
            `🏢 [Towerfall] "${dead.name}" (poder 0) fue enviada al fondo del mazo rival.`
          );
        }
      }
    }

    // Nocturne Op55N1
    else if (optionId === 'NOCTURNE_DRAW_2') {
      const drawnCards = [];
      for (let i = 0; i < 2 && p.deck && p.deck.length > 0; i++) {
        const d = p.deck.shift();
        d.isJustDrawn = true;
        p.hand.push(d);
        drawnCards.push(d.name);
      }
      gameState.actionLog.unshift(
        gameState.isPvp
          ? `🎶 [Nocturne Op55N1] ${p.name} roba ${drawnCards.length} carta(s).`
          : `🎶 [Nocturne Op55N1] Robaste 2 cartas: ${drawnCards.join(', ')}.`
      );
    } else if (optionId === 'NOCTURNE_FREEZE_RIVAL') {
      if ((opp.field || []).length > 0) {
        enqueueModalTargetSelection({
          actionType: 'TARGET_UNIT',
          effectType: 'FREEZE',
          targetScope: 'RIVAL_UNITS',
          title: '🎶 NOCTURNE OP55N1 // CONGELAR UNIDAD RIVAL',
          prompt: 'Selecciona una unidad rival: no podrá atacar hasta tu próximo turno:',
          sourceCardName: 'Nocturne Op55N1',
          sourceCardImage: choice.sourceCardImage
        });
        delete gameState.pendingModalChoice;
        setGameState({ ...gameState });
        return;
      }
    }

    // Arasaka Emergency Radioport (CP-011): tras mirar Leyenda boca abajo
    if (optionId === 'RADIOPORT_CALL_FREE') {
      const leg = (p.legends || []).find(
        (l) => l.instanceId === choice.peekLegendId && !l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
      );
      clearOrAdvanceModalChoice();
      if (leg && !p.hasCalledLegendThisTurn) {
        leg.isFaceUp = true;
        p.hasCalledLegendThisTurn = true;
        gameState.actionLog.unshift(
          `📡 [Arasaka Emergency Radioport] Llamas GRATIS a tu Leyenda "${leg.name}" boca arriba (ARASAKA / GO SOLO).`
        );
        executeCallLegendTrigger(gameState, 'player', leg);
        setPreviewCard(leg);
        setHoveredCard(leg);
      }
      const pendingAttack = gameState.pendingAttackContinuation;
      if (
        pendingAttack &&
        !gameState.pendingTargetSelection &&
        !gameState.pendingCardChoice &&
        !gameState.pendingModalChoice
      ) {
        delete gameState.pendingAttackContinuation;
        continueAttackAfterTrigger(pendingAttack);
      } else {
        setGameState({ ...gameState });
      }
      return;
    } else if (optionId === 'RADIOPORT_KEEP_DOWN') {
      gameState.actionLog.unshift(
        `📡 [Arasaka Emergency Radioport] Miraste tu Leyenda boca abajo y decidiste mantenerla oculta.`
      );
    } else if (optionId === 'RIPPLER_TRASH_TOP') {
      if (p.deck && p.deck.length > 0) {
        const [trashed] = p.deck.splice(0, 1);
        if (!p.trash) p.trash = [];
        p.trash.push(trashed);
        gameState.actionLog.unshift(
          `💻 [Tetratronic Rippler] Enviaste "${trashed.name}" de la cima de tu mazo a la Basura (Trash).`
        );
      }
    } else if (optionId === 'RIPPLER_KEEP_TOP') {
      gameState.actionLog.unshift(
        `💻 [Tetratronic Rippler] Conservaste la carta superior en la cima de tu mazo.`
      );
    }

    const pendingAttack = gameState.pendingAttackContinuation;
    clearOrAdvanceModalChoice();

    if (
      pendingAttack &&
      !gameState.pendingTargetSelection &&
      !gameState.pendingCardChoice &&
      !gameState.pendingModalChoice
    ) {
      delete gameState.pendingAttackContinuation;
      continueAttackAfterTrigger(pendingAttack);
    } else {
      setGameState({ ...gameState });
    }
  };

  // Helper interno: avanza al siguiente objetivo en cola (si existen múltiples triggers) o reanuda el combate
  const finishTargetSelection = () => {
    if (gameState.pendingTargetSelectionQueue && gameState.pendingTargetSelectionQueue.length > 0) {
      gameState.pendingTargetSelection = gameState.pendingTargetSelectionQueue.shift();
      setGameState({ ...gameState });
      return;
    }
    delete gameState.pendingTargetSelection;
    const pendingAttack = gameState.pendingAttackContinuation;
    if (
      pendingAttack &&
      !gameState.pendingCardChoice &&
      !gameState.pendingModalChoice
    ) {
      delete gameState.pendingAttackContinuation;
      continueAttackAfterTrigger(pendingAttack);
    } else {
      setGameState({ ...gameState });
    }
  };

  // Helper interno: resuelve efectos secundarios de cartas de ajuste de Gig (incluso si delta = 0)
  const applyAdjustGigSecondaryEffect = (sel, adjustedGig = null, oldVal = null) => {
    const p = gameState.player;
    if (!sel?.secondaryEffect) return;
    if (sel.secondaryEffect === 'AFTERPARTY_DRAW') {
      const values = (p.gigs || []).map((g) => Number(g.value));
      if (new Set(values).size >= 2 && p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(gameState.isPvp ? `🎉 [Afterparty at Lizzie's] ${p.name} controla 2+ Gigs con valores distintos y roba 1 carta.` : `🎉 [Afterparty at Lizzie's] ¡Tienes 2+ Gigs con valores distintos! Robas "${drawn.name}".`);
      }
    } else if (sel.secondaryEffect === 'INDUSTRIAL_DRAW') {
      if ((p.gigs || []).some((g) => (g.value || 0) >= 8) && p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(gameState.isPvp ? `🏭 [Industrial Assembly] ${p.name} controla un Gig con valor 8+ y roba 1 carta.` : `🏭 [Industrial Assembly] ¡Controlas un Gig con valor 8+! Robas "${drawn.name}".`);
      }
    } else if (sel.secondaryEffect === 'TRUST_NO_ONE_DRAW') {
      if ((p.gigs || []).some((g) => Number(g.value) === 1) && p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(gameState.isPvp ? `🗡️ [Trust No One] ${p.name} controla un Gig mínimo (valor 1) y roba 1 carta.` : `🗡️ [Trust No One] ¡Controlas un Gig mínimo (valor 1)! Robas "${drawn.name}".`);
      }
    } else if (sel.secondaryEffect === 'JACKIE_MIN_GIG_DRAW') {
      if (adjustedGig && oldVal !== null && oldVal > 1 && Number(adjustedGig.value) === 1 && p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(gameState.isPvp ? `🥃 [Jackie Welles] El Gig de ${p.name} pasó a valor 1 (mínimo) y roba 1 carta.` : `🥃 [Jackie Welles] ¡Tu Gig se convirtió en Gig mínimo (valor 1)! Robas "${drawn.name}".`);
      }
    } else if (sel.secondaryEffect === 'ZETATECH_3_DIFF_DRAW') {
      const values = (p.gigs || []).map((g) => Number(g.value));
      if (new Set(values).size >= 3 && p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(gameState.isPvp ? `🎭 [Zetatech Faceplate] ${p.name} controla 3+ Gigs con valores distintos y roba 1 carta.` : `🎭 [Zetatech Faceplate] ¡Controlas 3+ Gigs con valores distintos! Robas "${drawn.name}".`);
      }
    }
  };

  // Helper interno: busca un Gig exacto por índice (o por tipo de dado como respaldo)
  const findGigByInfo = (ownerObj, info) => {
    const gigs = ownerObj?.gigs || [];
    if (typeof info?.gigIndex === 'number' && gigs[info.gigIndex]) {
      return { gig: gigs[info.gigIndex], index: info.gigIndex };
    }
    const idx = gigs.findIndex((g) => String(g.die || '').toLowerCase() === String(info?.die || '').toLowerCase());
    return idx !== -1 ? { gig: gigs[idx], index: idx } : { gig: null, index: -1 };
  };

  // Manejador del Sistema Universal de Selección de Objetivos (Kiroshi Targeting System)
  const handleResolveTargetSelection = (targetData) => {
    if (!isLocalSeatPromptOwner(gameState?.pendingTargetSelection, gameState)) return;
    const sel = gameState.pendingTargetSelection;
    const p = gameState.player;
    const opp = gameState.bot;

    // Registrar flechas visibles para el oponente en PvP (y desde la carta en mesa si hay Programa en curso)
    if (gameState.isPvp && pvpSeat && pvpSeat !== 'spectator') {
      const fromAnc = [sel.sourceUnitId, 'staged-play-card', 'player-trash', 'player-pill'].filter(Boolean);
      const shortLabel = String(sel.sourceCardName || 'EFECTO').split('//')[0].trim().slice(0, 18);
      const pvpArrows = [];
      if (sel.actionType === 'TARGET_UNIT' && targetData?.unitInstanceId) {
        pvpArrows.push({
          id: `pvp-tu-${Date.now()}`,
          fromAnchor: fromAnc,
          toAnchor: [targetData.unitInstanceId, targetData.ownerKey === 'bot' ? 'bot-field' : 'player-field'],
          targetPlayerUnitId: targetData.ownerKey === 'bot' ? targetData.unitInstanceId : null,
          color: targetData.ownerKey === 'bot' ? '#FF003C' : '#0dfceb',
          dashed: true,
          label: `🎯 ${shortLabel}`
        });
      } else if (sel.actionType === 'TARGET_GEAR' && targetData?.unitInstanceId) {
        pvpArrows.push({
          id: `pvp-tg-${Date.now()}`,
          fromAnchor: fromAnc,
          toAnchor: [targetData.unitInstanceId, targetData.ownerKey === 'bot' ? 'bot-field' : 'player-field'],
          color: '#FF003C',
          dashed: true,
          label: `💥 ${shortLabel}`
        });
      } else if (sel.actionType === 'ADJUST_GIG' && targetData?.gigInfo && targetData.delta !== 0) {
        const gOwner = targetData.gigInfo.owner;
        pvpArrows.push({
          id: `pvp-ag-${Date.now()}`,
          fromAnchor: fromAnc,
          toAnchor: [`${gOwner}-gig-${targetData.gigInfo.gigIndex}`, gOwner === 'bot' ? 'bot-gigs' : 'player-gigs'],
          color: gOwner === 'bot' ? '#FF003C' : '#0dfceb',
          dashed: true,
          label: `🎲 ${shortLabel} (${targetData.delta > 0 ? '+' + targetData.delta : targetData.delta})`
        });
      } else if (sel.actionType === 'SWAP_GIGS' && sel.step === 2 && sel.selectedFriendlyGig && targetData) {
        pvpArrows.push({
          id: `pvp-sw-${Date.now()}`,
          fromAnchor: [`player-gig-${sel.selectedFriendlyGig.gigIndex}`, 'player-gigs'],
          toAnchor: [`bot-gig-${targetData.gigIndex}`, 'bot-gigs'],
          color: '#FCEE0A',
          dashed: true,
          label: `🔄 ${shortLabel}`
        });
      } else if (sel.actionType === 'PEACE_OFFERING' && sel.step === 2 && sel.selectedTargetGig) {
        const tOwner = sel.selectedTargetGig.owner;
        pvpArrows.push({
          id: `pvp-po-${Date.now()}`,
          fromAnchor: fromAnc,
          toAnchor: [`${tOwner}-gig-${sel.selectedTargetGig.gigIndex}`, tOwner === 'bot' ? 'bot-gigs' : 'player-gigs'],
          color: '#0dfceb',
          dashed: true,
          label: `🕊️ ${shortLabel}`
        });
      } else if (sel.actionType === 'STEAL_RIVAL_GIG' && targetData) {
        pvpArrows.push({
          id: `pvp-st-${Date.now()}`,
          fromAnchor: fromAnc,
          toAnchor: [`bot-gig-${targetData.gigIndex}`, 'bot-gigs'],
          color: '#FCEE0A',
          dashed: true,
          label: `💎 ${shortLabel}`
        });
      }
      if (pvpArrows.length > 0) {
        gameState.lastPvpActionArrows = {
          batchId: `pvp_arr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          bySeat: pvpSeat,
          arrows: pvpArrows
        };
      }
    }

    if (sel.actionType === 'PEACE_OFFERING') {
      if (sel.step === 1) {
        const otherLabel = sel.requireOtherPlayerSource
          ? (targetData.owner === 'player' ? 'un Gig DEL RIVAL' : 'uno de TUS Gigs')
          : 'otro Gig';
        gameState.pendingTargetSelection = {
          ...sel,
          step: 2,
          prompt: `PASO 2 DE 2: El Gig seleccionado para MODIFICAR es ${targetData.die.toUpperCase()} (${targetData.owner === 'player' ? 'Tuyo' : 'Del Rival'}, valor actual ${targetData.value}). Ahora haz clic en ${otherLabel} cuyo valor deseas COPIAR:`,
          selectedTargetGig: targetData
        };
        setGameState({ ...gameState });
        return;
      } else if (sel.step === 2) {
        const targetGigInfo = sel.selectedTargetGig;
        const sourceGigInfo = targetData;

        // No se puede elegir exactamente el mismo dado como origen y destino
        if (
          targetGigInfo.owner === sourceGigInfo.owner &&
          ((typeof targetGigInfo.gigIndex === 'number' && targetGigInfo.gigIndex === sourceGigInfo.gigIndex) ||
            (typeof targetGigInfo.gigIndex !== 'number' && targetGigInfo.die === sourceGigInfo.die))
        ) {
          return;
        }
        // Para Padre (CP-091): el Gig origen debe pertenecer al OTRO jugador
        if (sel.requireOtherPlayerSource && targetGigInfo.owner === sourceGigInfo.owner) {
          return;
        }

        const targetOwner = targetGigInfo.owner === 'player' ? p : opp;
        const { gig: targetGig } = findGigByInfo(targetOwner, targetGigInfo);

        if (targetGig) {
          const oldVal = targetGig.value;
          const maxFace = getGigMaxFace(targetGig);
          const newVal = Math.max(1, Math.min(maxFace, Number(sourceGigInfo.value) || 1));
          targetGig.value = newVal;
          const icon = sel.sourceCardId === 'CP-091' ? '✝️' : '🕊️';
          const capNote = newVal !== Number(sourceGigInfo.value) ? ` (tope máximo de ${targetGig.die.toUpperCase()})` : '';
          gameState.actionLog.unshift(
            `${icon} [${sel.sourceCardName}] Modificó el Gig ${targetGig.die.toUpperCase()} (${targetGigInfo.owner === 'player' ? 'tuyo' : 'del rival'}) de ${oldVal} a ${newVal}${capNote} (copiado del ${sourceGigInfo.die.toUpperCase()} ${sourceGigInfo.owner === 'player' ? 'tuyo' : 'del rival'}).`,
          );
          if (targetGigInfo.owner === 'bot' && newVal !== oldVal) {
            triggerMeredithStoutOnRivalGigModify(gameState, 'bot');
          }
        }

        if (!sel.noDrawBonus) {
          const playerVals = (p.gigs || []).map((g) => Number(g.value));
          const hasValuePair = new Set(playerVals).size < playerVals.length;
          if (hasValuePair && p.deck && p.deck.length > 0) {
            const drawn = p.deck.shift();
            drawn.isJustDrawn = true;
            p.hand.push(drawn);
            gameState.actionLog.unshift(
              gameState.isPvp
                ? `🕊️ [Peace Offering] ${p.name} controla un par de Gigs con el mismo valor y roba 1 carta.`
                : `🕊️ [Peace Offering] ¡Controlas un par de Gigs con el mismo valor! Robas 1 carta: "${drawn.name}".`
            );
          }
        }

        finishTargetSelection();
      }
    } else if (sel.actionType === 'ADJUST_GIG') {
      const { gigInfo, delta } = targetData;
      if (delta === 0) {
        gameState.actionLog.unshift(`🎲 [${sel.sourceCardName}] Decide no alterar ningún Gig (ajuste 0).`);
        applyAdjustGigSecondaryEffect(sel, null, null);
        finishTargetSelection();
        return;
      }
      const owner = gigInfo.owner === 'player' ? p : opp;
      const { gig } = findGigByInfo(owner, gigInfo);
      if (gig) {
        const oldVal = gig.value;
        const maxFace = getGigMaxFace(gig);
        gig.value = Math.max(1, Math.min(maxFace, (gig.value || 1) + delta));
        gameState.actionLog.unshift(
          `🎲 [${sel.sourceCardName}] Ajustó el Gig ${gig.die.toUpperCase()} (${gigInfo.owner === 'player' ? 'tuyo' : 'del rival'}) de ${oldVal} a ${gig.value} (${delta > 0 ? '+' + delta : delta}).`
        );
        if (gigInfo.owner === 'bot' && gig.value !== oldVal) {
          triggerMeredithStoutOnRivalGigModify(gameState, 'bot');
        }
        applyAdjustGigSecondaryEffect(sel, gig, oldVal);
      }
      finishTargetSelection();
    } else if (sel.actionType === 'SWAP_GIGS') {
      if (sel.step === 1) {
        gameState.pendingTargetSelection = {
          ...sel,
          step: 2,
          prompt: `PASO 2 DE 2: Has seleccionado tu Gig ${targetData.die.toUpperCase()} (Valor ${targetData.value}). Ahora haz clic en el Gig del RIVAL con el que deseas intercambiarlo:`,
          selectedFriendlyGig: targetData
        };
        setGameState({ ...gameState });
        return;
      } else if (sel.step === 2) {
        const { gig: friendlyGig, index: fIdx } = findGigByInfo(p, sel.selectedFriendlyGig);
        const { gig: rivalGig, index: rIdx } = findGigByInfo(opp, targetData);
        if (friendlyGig && rivalGig && fIdx !== -1 && rIdx !== -1) {
          // REGLA OFICIAL: Intercambia los DADOS DE GIG completos entre ambos jugadores
          p.gigs[fIdx] = rivalGig;
          opp.gigs[rIdx] = friendlyGig;
          rivalGig.stolenFrom = rivalGig.originalOwner && rivalGig.originalOwner === 'player' ? null : 'bot';
          friendlyGig.stolenFrom = friendlyGig.originalOwner && friendlyGig.originalOwner === 'bot' ? null : 'player';
          const icon = sel.sourceCardId === 'CP-045' ? '🏯' : '🚁';
          gameState.actionLog.unshift(
            `${icon} [${sel.sourceCardName}] ${p.name} intercambió su Gig ${friendlyGig.die.toUpperCase()} (Valor: ${friendlyGig.value}) por el Gig ${rivalGig.die.toUpperCase()} (Valor: ${rivalGig.value}) de ${opp.name}.`
          );
          triggerMeredithStoutOnRivalGigModify(gameState, 'bot');
        }
        finishTargetSelection();
      }
    } else if (sel.actionType === 'STEAL_RIVAL_GIG') {
      const { index: rIdx } = findGigByInfo(opp, targetData);
      if (rIdx !== -1) {
        const [stolenDie] = opp.gigs.splice(rIdx, 1);
        stolenDie.stolenFrom = stolenDie.originalOwner && stolenDie.originalOwner === 'player' ? null : 'bot';
        p.gigs.push(stolenDie);
        gameState.actionLog.unshift(
          `💎 [${sel.sourceCardName}] ¡Robo extra! ${p.name} roba el Gig ${String(stolenDie.die).toUpperCase()} (Valor: ${stolenDie.value}) a ${opp.name}.`
        );
        if (gameState.overtime && p.gigs.length >= 7) {
          gameState.isGameOver = true;
          gameState.winner = 'player';
          gameState.actionLog.unshift(`🏆 ¡OVERTIME WIN! ${p.name} alcanza 7 Gigs y gana la partida.`);
        } else {
          const attUnit = (p.field || []).find((u) => u.instanceId === sel.attackerUnitId);
          if (attUnit) {
            executeOnGigsStolenTriggers(gameState, 'player', attUnit, [stolenDie], { isGorillaBonus: true });
          }
        }
      }
      finishTargetSelection();
    } else if (sel.actionType === 'KERRY_REROLL') {
      const gig = (p.gigs || [])[sel.gigIndex];
      if (gig) {
        if (targetData.reroll) {
          playDiceRoll();
          const oldVal = gig.value;
          const newVal = rollDie(sel.die);
          gig.value = newVal;
          gameState.actionLog.unshift(
            `🎸 [Kerry Eurodyne] Ignoras el ${oldVal} en tu ${String(sel.die).toUpperCase()} y vuelves a tirar: ¡obtienes un ${newVal}!`
          );
        } else {
          gameState.actionLog.unshift(
            `🎸 [Kerry Eurodyne] Mantienes el resultado ${gig.value} en tu ${String(sel.die).toUpperCase()}.`
          );
        }
        executeKerryGigRollTrigger(gameState, 'player', sel.gigIndex, true);
      }
      finishTargetSelection();
    } else if (sel.actionType === 'TARGET_UNIT') {
      if (targetData?.skip) {
        gameState.actionLog.unshift(`ℹ️ [${sel.sourceCardName}] Decidiste omitir el objetivo opcional.`);
        finishTargetSelection();
        return;
      }
      const { unitInstanceId, ownerKey } = targetData;
      const targetOwner = ownerKey === 'player' ? p : opp;
      const unit = (targetOwner.field || []).find((u) => u.instanceId === unitInstanceId);
      let keepSelectionForMoreSpends = false;
      if (unit) {
        if (sel.effectType === 'DEFEAT') {
          const idx = targetOwner.field.indexOf(unit);
          const [dead] = targetOwner.field.splice(idx, 1);
          sendDefeatedUnitToGraveyardOrExile(targetOwner, dead, gameState);
          executeUnitDefeatedTrigger(gameState, ownerKey, dead);
          gameState.actionLog.unshift(`💥 [${sel.sourceCardName}] Destruyó a la unidad "${dead.name}".`);
          if (sel.remainingDefeats && sel.remainingDefeats > 0) {
            const remainingEligible = (targetOwner.field || []).filter(
              (u) =>
                (sel.maxPower === undefined || getNumericUnitPower(u) <= sel.maxPower) &&
                (sel.maxCost === undefined || getNumericCost(u) <= sel.maxCost)
            );
            if (remainingEligible.length > 0) {
              gameState.pendingTargetSelection = {
                ...sel,
                remainingDefeats: sel.remainingDefeats - 1,
                allowSkip: true,
                prompt: `Selecciona una 2ª unidad rival para destruir (Poder ≤ ${sel.maxPower ?? '∞'}) u OMITIR:`
              };
              keepSelectionForMoreSpends = true;
            }
          }
        } else if (sel.effectType === 'BUFF') {
          unit.currentPower = getNumericUnitPower(unit) + (sel.amount || 2);
          gameState.actionLog.unshift(`⚡ [${sel.sourceCardName}] Otorgó +${sel.amount || 2} de poder a "${unit.name}" (Poder actual: ${unit.currentPower}).`);
        } else if (sel.effectType === 'BUFF_PER_GEAR') {
          const gCount = unit.gear ? unit.gear.length : 0;
          const mult = sel.multiplier || 1;
          const bonus = gCount * mult;
          unit.currentPower = getNumericUnitPower(unit) + bonus;
          gameState.actionLog.unshift(`💉 [${sel.sourceCardName}] Otorgó +${bonus} de Fuerza este turno a "${unit.name}" (${gCount} Gear(s) × ${mult}). Fuerza actual: ${unit.currentPower}.`);
        } else if (sel.effectType === 'GUNPOINT_BUFF') {
          const amt = sel.amount || 3;
          unit.currentPower = getNumericUnitPower(unit) + amt;
          unit.canAttackReadyUnits = true;
          gameState.actionLog.unshift(`🔫 [${sel.sourceCardName}] "${unit.name}" gana +${amt} de poder (actual: ${unit.currentPower}) y puede atacar a unidades Ready este turno.`);
        } else if (sel.effectType === 'REDUCE_STEAL') {
          const red = sel.amount || 1;
          unit.stolenReduction = (unit.stolenReduction || 0) + red;
          const isSpecialTag = /\b(AI|DRONE|VEHICLE)\b/i.test(`${unit.traits || ''} ${unit.cardType || ''} ${unit.subtypes || ''} ${unit.tags || ''} ${unit.text || ''}`);
          let extraMsg = '';
          if (isSpecialTag && p.deck && p.deck.length > 0) {
            const d = p.deck.shift();
            d.isJustDrawn = true;
            p.hand.push(d);
            extraMsg = gameState.isPvp ? ` Al ser AI/Drone/Vehicle, ${p.name} roba 1 carta.` : ` Al ser AI/Drone/Vehicle, robas "${d.name}".`;
          }
          gameState.actionLog.unshift(`📡 [${sel.sourceCardName}] "${unit.name}" roba ${red} Gig menos este turno.${extraMsg}`);
        } else if (sel.effectType === 'DEBUFF') {
          const amt = sel.amount || 2;
          unit.currentPower = Math.max(0, getNumericUnitPower(unit) - amt);
          gameState.actionLog.unshift(`🔻 [${sel.sourceCardName}] Redujo el poder de "${unit.name}" en ${amt} (Poder actual: ${unit.currentPower}).`);
          if (sel.chainBottomDeckZero && (opp.field || []).some((u) => (u.currentPower ?? u.power ?? 0) === 0)) {
            if (!Array.isArray(gameState.pendingTargetSelectionQueue)) gameState.pendingTargetSelectionQueue = [];
            gameState.pendingTargetSelectionQueue.unshift({
              actionType: 'TARGET_UNIT',
              sourceCardId: sel.sourceCardId,
              sourceCardName: sel.sourceCardName,
              sourceCardImage: sel.sourceCardImage,
              title: `🌊 ${String(sel.sourceCardName || 'EFECTO').toUpperCase()} // ENVIAR AL FONDO (0 PODER)`,
              prompt: 'Selecciona una Unidad rival con 0 de poder para enviarla al fondo de su mazo:',
              effectType: 'BOTTOM_DECK',
              targetScope: 'RIVAL_UNITS',
              maxPower: 0
            });
          }
        } else if (sel.effectType === 'FREEZE') {
          const casterIsActive = gameState.activePlayer === 'player';
          unit.cannotAttackUntilNextTurn = true;
          unit.frozenAtTurn = gameState.turnNumber;
          unit.cannotAttackUntilTurn = gameState.turnNumber + (casterIsActive ? 2 : 1);
          unit.frozenByPlayerKey = 'player';
          gameState.actionLog.unshift(`🛑 [${sel.sourceCardName}] "${unit.name}" no podrá atacar hasta tu próximo turno.`);
        } else if (sel.effectType === 'MUST_ATTACK') {
          unit.mustAttackNextTurn = true;
          gameState.actionLog.unshift(`⚡ [${sel.sourceCardName}] "${unit.name}" deberá atacar en su próximo turno si puede.`);
        } else if (sel.effectType === 'CANNOT_READY') {
          const casterIsActive = gameState.activePlayer === 'player';
          unit.cannotReadyUntilNextTurn = true;
          unit.cannotReadyUntilTurn = gameState.turnNumber + (casterIsActive ? 2 : 1);
          unit.cannotReadyByPlayerKey = 'player';
          gameState.actionLog.unshift(`🔒 [${sel.sourceCardName}] "${unit.name}" no podrá enderezarse hasta tu próximo turno.`);
        } else if (sel.effectType === 'ADRENALINE') {
          unit.isLagging = false;
          unit.hasAdrenaline = true;
          unit.hasTemporaryAdrenalineThisTurn = true;
          gameState.actionLog.unshift(`🏎️ [${sel.sourceCardName}] Otorgó ADRENALINE a "${unit.name}" este turno.`);
        } else if (sel.effectType === 'GRANT_BLOCKER_TAKEMURA') {
          unit.isTemporaryBlockerThisTurn = true;
          const values = (p.gigs || []).map((g) => Number(g.value));
          const hasPair = new Set(values).size < values.length;
          if (hasPair) {
            unit.currentPower = getNumericUnitPower(unit) + 1;
          }
          gameState.actionLog.unshift(
            `🛡️ [${sel.sourceCardName}] Otorgó BLOCKER este turno a "${unit.name}"${hasPair ? ' y +1 de Fuerza (pareja de Gigs)' : ''}.`
          );
        } else if (sel.effectType === 'EQUIP_GEAR' && sel.gearToEquip) {
          unit.gear = unit.gear || [];
          unit.gear.push(sel.gearToEquip);
          const bonus =
            typeof sel.gearToEquip.powerBonus === 'number'
              ? sel.gearToEquip.powerBonus
              : typeof sel.gearToEquip.parsedPower === 'number'
              ? sel.gearToEquip.parsedPower
              : parseCardPower(sel.gearToEquip.powerVal || sel.gearToEquip.power) || 0;
          unit.currentPower = Math.max(0, (unit.currentPower || 0) + bonus);
          syncRoyceTurnPassiveBonus(unit, gameState.activePlayer === ownerKey);
          gameState.actionLog.unshift(`💉 [${sel.sourceCardName}] Equipó "${sel.gearToEquip.name}" a "${unit.name}"${bonus ? ` (+${bonus} Fuerza)` : ''}.`);
        } else if (sel.effectType === 'PANAM_MOVE_GEAR') {
          const panamLeg = (p.legends || []).find((l) => l.instanceId === sel.panamLegendInstanceId);
          let movedGear = null;
          if (panamLeg && Array.isArray(panamLeg.gear)) {
            const gIdx = panamLeg.gear.findIndex((g) => g.instanceId === sel.gearInstanceId);
            if (gIdx !== -1) {
              [movedGear] = panamLeg.gear.splice(gIdx, 1);
            }
          }
          if (!movedGear && sel.gearToEquip) {
            movedGear = sel.gearToEquip;
          }
          if (movedGear) {
            unit.gear = unit.gear || [];
            unit.gear.push(movedGear);
            const bonus =
              typeof movedGear.powerBonus === 'number'
                ? movedGear.powerBonus
                : typeof movedGear.parsedPower === 'number'
                ? movedGear.parsedPower
                : parseCardPower(movedGear.powerVal || movedGear.power) || 0;
            if (bonus !== 0) {
              unit.currentPower = Math.max(0, (unit.currentPower || 0) + bonus);
            }
            syncRoyceTurnPassiveBonus(unit, gameState.activePlayer === ownerKey);
            const readyBlocked =
              typeof unit.cannotReadyUntilTurn === 'number'
                ? gameState.turnNumber < unit.cannotReadyUntilTurn
                : Boolean(unit.cannotReadyUntilNextTurn);
            if (!readyBlocked) {
              unit.isSpent = false;
            }
            gameState.actionLog.unshift(
              readyBlocked
                ? `🌵 [Panam Palmer] Transfiere "${movedGear.name}"${bonus ? ` (+${bonus} Fuerza)` : ''} a "${unit.name}", pero no puede enderezarse (bloqueada).`
                : `🌵 [Panam Palmer] Transfiere "${movedGear.name}"${bonus ? ` (+${bonus} Fuerza)` : ''} a "${unit.name}" y la endereza.`
            );
          }
        } else if (sel.effectType === 'SPEND') {
          unit.isSpent = true;
          if (sel.cannotReady) {
            const casterIsActive = gameState.activePlayer === 'player';
            unit.cannotReadyUntilNextTurn = true;
            unit.cannotReadyUntilTurn = gameState.turnNumber + (casterIsActive ? 2 : 1);
            unit.cannotReadyByPlayerKey = 'player';
          }
          gameState.actionLog.unshift(
            sel.cannotReady
              ? `🧠 [${sel.sourceCardName}] Giró a "${unit.name}" (no podrá enderezarse hasta tu próximo turno).`
              : `✝️ [${sel.sourceCardName}] Giró a la unidad rival "${unit.name}".`
          );
          const remainingReady = (opp.field || []).filter((u) => !u.isSpent);
          if (sel.remainingSpends && sel.remainingSpends > 0 && remainingReady.length > 0) {
            gameState.pendingTargetSelection = {
              ...sel,
              remainingSpends: sel.remainingSpends - 1,
              prompt: `Selecciona otra Unidad rival para girar (${sel.remainingSpends} restante(s)):`
            };
            keepSelectionForMoreSpends = true;
          }
        } else if (sel.effectType === 'PROTECT') {
          unit.cannotBeDefeatedThisTurn = true;
          gameState.actionLog.unshift(`🚗 [${sel.sourceCardName}] "${unit.name}" no podrá ser derrotada en combate este turno.`);
        } else if (sel.effectType === 'BOTTOM_DECK') {
          const idx = targetOwner.field.indexOf(unit);
          const [dead] = targetOwner.field.splice(idx, 1);
          sendUnitToBottomDeck(targetOwner, dead, gameState);
        }
      }
      if (!keepSelectionForMoreSpends) {
        finishTargetSelection();
      } else {
        setGameState({ ...gameState });
      }
    } else if (sel.actionType === 'TARGET_GEAR') {
      const { unitInstanceId, gearInstanceId, ownerKey, isLegend } = targetData;
      const targetOwner = ownerKey === 'player' ? p : opp;
      const unit = isLegend
        ? (targetOwner.legends || []).find((l) => l.instanceId === unitInstanceId)
        : (targetOwner.field || []).find((u) => u.instanceId === unitInstanceId);
      let chainedSelection = null;
      if (unit && unit.gear) {
        const gIdx = unit.gear.findIndex((g) => g.instanceId === gearInstanceId);
        if (gIdx !== -1) {
          const [sacrificed] = unit.gear.splice(gIdx, 1);
          const lostBonus =
            typeof sacrificed.powerBonus === 'number'
              ? sacrificed.powerBonus
              : typeof sacrificed.parsedPower === 'number'
              ? sacrificed.parsedPower
              : parseCardPower(sacrificed.powerVal ?? sacrificed.power ?? 0) || 0;
          if (!isLegend) {
            if (lostBonus > 0) {
              unit.currentPower = Math.max(0, getNumericUnitPower(unit) - lostBonus);
            }
            syncRoyceTurnPassiveBonus(unit, gameState.activePlayer === ownerKey);
            if (gameState.pendingReaction?.attackerUnitId === unit.instanceId) {
              gameState.pendingReaction.attackerPower = unit.currentPower;
            }
          }
          if (!targetOwner.trash) targetOwner.trash = [];
          targetOwner.trash.push(sacrificed);
          gameState.actionLog.unshift(
            `💥 [${sel.sourceCardName}] Destruyó el Gear "${sacrificed.name}" de "${unit.name}"${!isLegend && lostBonus > 0 ? ` (Fuerza actual: ${unit.currentPower})` : ''}.`
          );

          if (sel.gearAction === 'DUMDUM_REWARD') {
            const drawnCards = [];
            for (let i = 0; i < 2 && p.deck && p.deck.length > 0; i++) {
              const d = p.deck.shift();
              d.isJustDrawn = true;
              p.hand.push(d);
              drawnCards.push(d.name);
            }
            gameState.actionLog.unshift(gameState.isPvp ? `💉 [Dum Dum] ${p.name} roba ${drawnCards.length} carta(s).` : `💉 [Dum Dum] Robó ${drawnCards.length} carta(s): ${drawnCards.join(', ')}.`);
          } else if (sel.gearAction === 'GILDED_MATON_REWARD') {
            const eligibleOpp = (opp.field || []).filter((u) => getNumericCost(u) <= 3);
            if (eligibleOpp.length > 0) {
              chainedSelection = {
                actionType: 'TARGET_UNIT',
                sourceCardId: 'CP-038',
                sourceCardName: 'Gilded Matón',
                sourceCardImage: sel.sourceCardImage,
                title: '🔫 GILDED MATÓN // DESTRUIR UNIDAD RIVAL',
                prompt: 'Selecciona una Unidad rival con coste ≤ 3 €$ para destruirla:',
                effectType: 'DEFEAT',
                targetScope: 'RIVAL_UNITS',
                maxCost: 3
              };
            } else {
              gameState.actionLog.unshift(`🔫 [Gilded Matón] El rival no tiene unidades con coste ≤ 3 €$.`);
            }
          } else if (sel.gearAction === 'HEYWOOD_RIPPERDOC_REWARD') {
            const gearCost = getNumericCost(sacrificed);
            const gigVals = new Set((p.gigs || []).map((g) => Number(g.value)));
            if (gigVals.has(gearCost) && p.deck && p.deck.length > 0) {
              const d = p.deck.shift();
              d.isJustDrawn = true;
              p.hand.push(d);
              gameState.actionLog.unshift(gameState.isPvp ? `🩺 [Heywood Ripperdoc] El coste del Gear (${gearCost}) coincide con un Gig de ${p.name}: roba 1 carta.` : `🩺 [Heywood Ripperdoc] El coste del Gear (${gearCost}) coincide con tu Gig: robas "${d.name}".`);
            }
          }
        }
      }
      if (chainedSelection) {
        gameState.pendingTargetSelection = chainedSelection;
        setGameState({ ...gameState });
      } else {
        finishTargetSelection();
      }
    } else if (sel.actionType === 'CALL_LEGEND_FREE') {
      if (targetData?.skip) {
        gameState.actionLog.unshift(
          sel.radioportMode
            ? `📡 [${sel.sourceCardName || 'Arasaka Emergency Radioport'}] Decidiste no mirar ninguna Leyenda boca abajo.`
            : `${sel.sourceCardId === 'CP-133' ? '🐯' : '👑'} [${sel.sourceCardName || 'CALL GRATIS'}] Decidiste no llamar a ninguna Leyenda gratis.`
        );
        finishTargetSelection();
      } else {
        const leg = (p.legends || []).find(
          (l) => l.instanceId === targetData?.legendInstanceId && !l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
        );
        if (sel.radioportMode && leg) {
          const check = isArasakaOrGoSoloLegend(leg);
          const canCallNow = check.eligible && !p.hasCalledLegendThisTurn;
          const matchTags = [check.isArasaka ? 'ARASAKA' : null, check.hasGoSolo ? 'GO SOLO' : null].filter(Boolean).join(' + ');
          const ineligibleReason = p.hasCalledLegendThisTurn
            ? 'Ya has llamado a 1 Leyenda este turno (límite: 1/turno).'
            : 'Esta Leyenda no es ARASAKA ni tiene GO SOLO.';
          delete gameState.pendingTargetSelection;
          gameState.pendingModalChoice = {
            sourceCardId: 'CP-011',
            sourceCardName: 'Arasaka Emergency Radioport',
            sourceCardImage: sel.sourceCardImage,
            peekLegendId: leg.instanceId,
            revealedCards: [leg],
            title: '📡 ARASAKA EMERGENCY RADIOPORT // LEYENDA MIRADA',
            prompt: canCallNow
              ? `Has mirado tu Leyenda boca abajo: "${leg.name}" (${matchTags}). ¿Quieres hacerle CALL gratis ahora?`
              : `Has mirado tu Leyenda boca abajo: "${leg.name}". ${ineligibleReason}`,
            options: [
              {
                id: 'RADIOPORT_CALL_FREE',
                title: `👑 HACER CALL GRATIS A ${String(leg.name || 'LEYENDA').split('//')[0].trim()}`,
                description: canCallNow
                  ? `Voltea boca arriba esta Leyenda (${matchTags}) sin pagar Eddies y dispara su habilidad CALL.`
                  : ineligibleReason,
                isEligible: canCallNow,
                ineligibleReason
              },
              {
                id: 'RADIOPORT_KEEP_DOWN',
                title: '🔒 DEJAR BOCA ABAJO',
                description: 'Mantén esta Leyenda oculta boca abajo en tu zona de mando y continúa.',
                isEligible: true
              }
            ]
          };
          setGameState({ ...gameState });
          return;
        }
        if (leg && !p.hasCalledLegendThisTurn) {
          leg.isFaceUp = true;
          p.hasCalledLegendThisTurn = true;
          const callLog =
            sel.sourceCardId === 'CP-133'
              ? `🐯 [${sel.sourceCardName || "Tyger's Whisper"}] ¡PLAY! Llamas GRATIS a tu Leyenda "${leg.name}" boca arriba.`
              : sel.sourceCardId === 'CP-018'
              ? `👑 [${sel.sourceCardName || 'Chrome Reverie'}] ¡Condición de Gig mínimo! Llamas GRATIS a tu Leyenda "${leg.name}" boca arriba.`
              : `👑 [${sel.sourceCardName || 'CALL GRATIS'}] Llamas GRATIS a tu Leyenda "${leg.name}" boca arriba.`;
          gameState.actionLog.unshift(callLog);
          executeCallLegendTrigger(gameState, 'player', leg);
          setPreviewCard(leg);
          setHoveredCard(leg);
        }
        finishTargetSelection();
      }
    }
  };

  const handleCancelTargetSelection = () => {
    if (!gameState?.pendingTargetSelection) return;
    const sel = gameState.pendingTargetSelection;
    const p = gameState.player;
    const name = sel.sourceCardName || 'Habilidad';
    if (sel.actionType === 'KERRY_REROLL') {
      const gig = (p.gigs || [])[sel.gigIndex];
      if (gig) {
        gameState.actionLog.unshift(`🎸 [Kerry Eurodyne] Mantienes el resultado ${gig.value} en tu ${String(sel.die).toUpperCase()}.`);
        executeKerryGigRollTrigger(gameState, 'player', sel.gigIndex, true);
      }
    } else if (sel.actionType === 'PEACE_OFFERING' && !sel.noDrawBonus) {
      gameState.actionLog.unshift(`ℹ️ [${name}] Omitiste copiar valor de Gig.`);
      const playerVals = (p.gigs || []).map((g) => Number(g.value));
      if (new Set(playerVals).size < playerVals.length && p.deck && p.deck.length > 0) {
        const drawn = p.deck.shift();
        drawn.isJustDrawn = true;
        p.hand.push(drawn);
        gameState.actionLog.unshift(gameState.isPvp ? `🕊️ [Peace Offering] ${p.name} controla un par de Gigs con el mismo valor y roba 1 carta.` : `🕊️ [Peace Offering] ¡Controlas un par de Gigs con el mismo valor! Robas 1 carta: "${drawn.name}".`);
      }
    } else if (sel.actionType === 'ADJUST_GIG') {
      gameState.actionLog.unshift(`ℹ️ [${name}] Ajuste de Gig omitido (0).`);
      if (sel.secondaryEffect && sel.secondaryEffect !== 'JACKIE_MIN_GIG_DRAW') {
        applyAdjustGigSecondaryEffect(sel, null, null);
      }
    } else {
      gameState.actionLog.unshift(`ℹ️ [${name}] Selección de objetivo cancelada.`);
    }
    finishTargetSelection();
  };

  // Robar un dado de Gig específico del rival (al hacer clic sobre él en su barra de Gigs)
  const handleStealSpecificDie = (dieName) => {
    if (guardBlockingPrompt()) return;
    if (!selectedFieldUnit || !canUnitAttack(selectedFieldUnit, gameState.player, gameState, 'GIGS')) return;
    if (!gameState.bot.gigs || gameState.bot.gigs.length === 0) return;
    // Declarar siempre Fase 1 primero (WHEN SPENT / ATTACK) -> Fase 2 (Reacción Rival) -> Fase 4 (Elegir Gigs a robar)
    handlePlayerAttack('GIGS', null, [dieName]);
  };

  // Declarar Blocker inmediatamente durante la Fase de Respuesta del Jugador:
  // Gira al Blocker, redirige el ataque hacia él (incluyendo Chain Blocking consecutivo según reglas 9.7/9.9),
  // dispara sus triggers SPENT y BLOCKER al instante y mantiene abierta la ventana de Reacción.
  const handleSelectBlocker = (blockerUnitId) => {
    if (!gameState?.pendingReaction) return;
    if (gameState.isSpectator || (gameState.isPvp && !hasPvpAuthority)) return;
    if (guardBlockingPrompt()) return;
    const reaction = gameState.pendingReaction;
    if (reaction.blockerUnitId === blockerUnitId) return; // Ya es el bloqueador activo actual

    const botAttacker = (gameState.bot?.field || []).find((u) => u.instanceId === reaction.attackerUnitId);
    if (botAttacker && !canUnitBeBlocked(botAttacker, 'bot', gameState)) return;

    const blocker = (gameState.player?.field || []).find((u) => u.instanceId === blockerUnitId);
    if (!blocker || blocker.isSpent || !hasKeyword(blocker, 'Blocker') || blocker.cannotBlock || blocker.cannotBlockThisTurn) return;

    const prevBlockerName = reaction.blockerName || null;
    pushHistory();
    playBlockIntercept();
    blocker.isSpent = true;
    gameState.pendingReaction = {
      ...reaction,
      blockerUnitId: blocker.instanceId,
      blockerName: blocker.name,
      blockerAlreadyCommitted: true
    };
    (gameState.actionLog = gameState.actionLog || []).unshift(
      prevBlockerName
        ? `🛡️ [CHAIN BLOCK] "${blocker.name}" redirige el ataque de "${reaction.attackerName}" hacia sí misma (relevo de "${prevBlockerName}"). Solo el último Blocker combatirá.`
        : `🛡️ [BLOCKER] "${blocker.name}" bloquea a "${reaction.attackerName}" (¡puedes encadenar otro Blocker o responder con Call / Quick / Habilidades antes de pulsar PASS!).`
    );
    if (gameState.isPvp && pvpSeat && pvpSeat !== 'spectator') {
      gameState.lastPvpActionArrows = {
        batchId: `pvp_blk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        bySeat: pvpSeat,
        arrows: [{
          id: `blk-${Date.now()}`,
          fromAnchor: [blocker.instanceId, 'player-field'],
          toAnchor: [reaction.attackerUnitId, 'bot-field'],
          color: '#FCEE0A',
          dashed: true,
          label: '🛡️ BLOQUEA'
        }]
      };
    }
    executeCardSpentTriggers(gameState, 'player', blocker);
    executeBlockerUsedTrigger(gameState, 'player', blocker);
    setGameState({ ...gameState });
  };

  // Llamar a Leyenda durante la Fase de Respuesta del Jugador (cuesta 1 €$, máx 1 por turno)
  const handleReactionCallLegend = (legendInstanceId) => {
    if (!gameState?.pendingReaction || gameState.player.hasCalledLegendThisTurn) return;
    handleCallLegendAction(legendInstanceId);
  };

  // Jugar una carta Quick desde la mano durante la Fase de Respuesta del Jugador
  const handleReactionPlayQuickCard = (cardInstanceId) => {
    if (!gameState?.pendingReaction) return;
    handlePlayCard(cardInstanceId, null);
  };

  // Resolver el combate pendiente tras la Fase de Respuesta del Jugador
  const handleResolveReactionCombat = async () => {
    if (!gameState?.pendingReaction) return;
    if (gameState.isSpectator || (gameState.isPvp && !hasPvpAuthority)) return;
    if (
      gameState.pendingModalChoice ||
      gameState.pendingCardChoice ||
      gameState.pendingTargetSelection ||
      pendingManualPayment ||
      pendingGearEquip
    ) {
      return;
    }
    setUnitActionMenuId(null);
    setLegendMenuId(null);
    setSelectedHandCard(null);

    // En modo PvP Online, tras finalizar la Reacción del Defensor (Regla 9.7.1: solo el defensor reacciona), resolver combate/asalto
    if (gameState.isPvp) {
      const reaction = gameState.pendingReaction;

      const attKey = reaction.attackerPlayerKey === 'player' ? 'player' : 'bot';
      const defKey = attKey === 'player' ? 'bot' : 'player';
      const attackerUnit = (gameState[attKey]?.field || []).find((u) => u.instanceId === reaction.attackerUnitId);
      if (attackerUnit) {
        if (reaction.targetType === 'GIGS') {
          if (reaction.blockerUnitId) {
            const blocker = (gameState[defKey]?.field || []).find((u) => u.instanceId === reaction.blockerUnitId);
            if (blocker) {
              resolveFight(gameState, attKey, attackerUnit, defKey, blocker);
            } else {
              (gameState.actionLog = gameState.actionLog || []).unshift(
                `🛡️ [FASE 3: COMBATE] "${reaction.blockerName || 'El bloqueador'}" abandonó el campo antes del choque; el asalto fue interceptado y no se roban Gigs.`
              );
            }
            delete attackerUnit.hasTriggeredAttackThisDeclaration;
          } else {
            const defenderGigs = gameState[defKey]?.gigs || [];
            const pvpPassBonus = getAttackPowerBonus(attackerUnit, gameState[attKey]);
            const effectiveAtkPower = Math.max(0, (attackerUnit.currentPower || 0) + pvpPassBonus.bonus);
            const liveGigsToSteal = calculateGigsToSteal(effectiveAtkPower);
            const isAttackerLegend =
              attackerUnit.officialType === 'LEGEND' ||
              attackerUnit.isLegendUnit ||
              Boolean(attackerUnit.isLegend);
            const isGigStealable = (g) => {
              if (gameState[defKey]?.chromeFangProtectionActive && (g.value || 0) > effectiveAtkPower) return false;
              if (gameState[defKey]?.westbrookProtectionActive && isAttackerLegend && (g.value || 0) < effectiveAtkPower) return false;
              return true;
            };
            const stealableEntries = defenderGigs
              .map((gig, idx) => ({ gig, idx }))
              .filter(({ gig }) => isGigStealable(gig));
            const countToSteal = Math.min(liveGigsToSteal, stealableEntries.length);
            const preferredList = Array.isArray(reaction.preferredDice) ? reaction.preferredDice : [];
            const needsManualAttackerChoice =
              countToSteal > 0 &&
              stealableEntries.length > countToSteal &&
              (preferredList.length < countToSteal || Boolean(reaction.hadPhase1Prompt));

            if (needsManualAttackerChoice) {
              gameState.pendingGigTheftState = {
                playerKey: attKey,
                countToSteal,
                selectedDice: [],
                attackerUnitId: attackerUnit.instanceId,
                phase4Ready: true
              };
            } else {
              attackRivalGigs(gameState, attKey, attackerUnit.instanceId, null, preferredList);
            }
          }
        } else if (reaction.targetType === 'UNIT') {
          if (reaction.blockerUnitId) {
            const blocker = (gameState[defKey]?.field || []).find((u) => u.instanceId === reaction.blockerUnitId);
            if (blocker) {
              resolveFight(gameState, attKey, attackerUnit, defKey, blocker);
            } else {
              (gameState.actionLog = gameState.actionLog || []).unshift(
                `🛡️ [FASE 3: COMBATE] "${reaction.blockerName || 'El bloqueador'}" abandonó el campo antes del choque; el ataque fue interceptado y el combate se cancela.`
              );
            }
            delete attackerUnit.hasTriggeredAttackThisDeclaration;
          } else {
            fightRivalUnit(
              gameState,
              attKey,
              attackerUnit.instanceId,
              reaction.targetUnitId,
              null,
              false
            );
          }
        }
      }
      gameState.pendingReaction = null;
      setGameState({ ...gameState });
      return;
    }

    setIsBotThinking(true);
    try {
      await resolvePendingAttackAndContinueBot(
        gameState,
        (updated) => setGameState({ ...updated }),
        botStepPauseEnabledRef.current ? 850 : 1450,
        waitForBotAck
      );
    } catch (err) {
      console.error('Error resolviendo ataque del bot:', err);
    } finally {
      setIsBotThinking(false);
    }
  };

  useEffect(() => {
    const inReaction = Boolean(
      !gameState?.isSpectator &&
      (!gameState?.isPvp || hasPvpAuthority) &&
      isLocalPlayerInReaction(gameState)
    );
    if (!inReaction || showBugReportModal) return;
    const onKey = (e) => {
      if (e.code !== 'Space') return;
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (
        gameState?.pendingModalChoice ||
        gameState?.pendingCardChoice ||
        gameState?.pendingTargetSelection ||
        pendingManualPayment ||
        pendingGearEquip ||
        pendingBotAck
      ) {
        return;
      }
      e.preventDefault();
      handleResolveReactionCombat();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    gameState?.pendingReaction,
    gameState?.pendingModalChoice,
    gameState?.pendingCardChoice,
    gameState?.pendingTargetSelection,
    pendingManualPayment,
    pendingGearEquip,
    pendingBotAck,
    showBugReportModal
  ]);

  // Inicialización segura en el cliente (evita hydration mismatch y render-loop en React 19)
  useEffect(() => {
    setIsClient(true);

    const saved = loadSavedGame();
    if (saved && saved.gameState) {
      setGameState(saved.gameState);
      if (!saved.gameState.isGameOver) {
        setHasResumableMatch(true);
      }
      if (typeof saved.selectedPlayerDeckIdx === 'number') {
        setSelectedPlayerDeckIdx(saved.selectedPlayerDeckIdx);
      }
      if (typeof saved.selectedBotDeckIdx === 'number') {
        setSelectedBotDeckIdx(saved.selectedBotDeckIdx);
      }
      if (saved.activePlayerDeck) {
        setActivePlayerDeck(saved.activePlayerDeck);
      }
      if (saved.activeBotDeck) {
        setActiveBotDeck(saved.activeBotDeck);
      }
      if (Array.isArray(saved.history)) {
        setHistory(saved.history);
      }
      if (saved.seriesState) {
        setSeriesState(saved.seriesState);
      }
    } else {
      const pDeck = availableDecks[0] || { deckList: [], legends: [] };
      const bDeck = availableDecks[1] || availableDecks[0] || { deckList: [], legends: [] };
      const initial = createInitialGameState(pDeck, bDeck, initialCards);
      setGameState(initial);
      setActivePlayerDeck(pDeck);
      setActiveBotDeck(bDeck);
    }

    // Comprobar parámetros de URL (?deck=custom o ?metaDeckId=...): preseleccionar mazo y abrir Sala de Combate sobre el Lobby
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        if (params.get('deck') === 'custom') {
          const rawCustom = localStorage.getItem('cp_tcg_custom_deck');
          if (rawCustom) {
            const parsed = JSON.parse(rawCustom);
            if ((parsed.cards && parsed.cards.length > 0) || (parsed.deckList && parsed.deckList.length > 0)) {
              setActivePlayerDeck(normalizeDeckInput(parsed));
              setDeckSelectorInitialMode('practice');
              setShowDeckSelectorModal(true);
            }
          }
        } else if (params.get('metaDeckId')) {
          const mId = params.get('metaDeckId');
          const found = availableDecks.find((d) => d.id === mId || String(d.id) === mId);
          if (found) {
            setActivePlayerDeck(normalizeDeckInput(found));
            setDeckSelectorInitialMode('practice');
            setShowDeckSelectorModal(true);
          }
        }
      } catch (err) {
        console.warn('Error leyendo parámetros de mazo:', err);
      }
    }
  }, []);

  // Normalizar y clasificar cualquier mazo (sea de CMS o de usuario/Deckbuilder), preservando siempre su banquillo (sideboard)
  const normalizeDeckInput = (deck) => {
    if (!deck) return { name: 'Mazo', legends: [], deckList: [], sideboard: [] };
    let legends = deck.legends || [];
    let cards = deck.deckList || deck.cards || [];
    if (legends.length === 0) {
      legends = cards.filter((c) => isLegendCard(c));
      cards = cards.filter((c) => !isLegendCard(c));
    }
    let rawSideboard = Array.isArray(deck.sideboard) ? deck.sideboard : [];
    // Si el mazo proviene de caché/localStorage antigua sin sideboard, hidratarlo desde userCloudDecks o availableDecks
    if (rawSideboard.length === 0 && (deck.id || deck.name)) {
      const matchCloud = (userCloudDecks || []).find(
        (d) => (deck.id && String(d.id) === String(deck.id)) || (deck.name && d.name === deck.name)
      );
      const matchMeta = (availableDecks || []).find(
        (d) => (deck.id && String(d.id) === String(deck.id)) || (deck.name && d.name === deck.name)
      );
      const sourceWithSide =
        (Array.isArray(matchCloud?.sideboard) && matchCloud.sideboard.length > 0 && matchCloud) ||
        (Array.isArray(matchMeta?.sideboard) && matchMeta.sideboard.length > 0 && matchMeta) ||
        null;
      if (sourceWithSide) {
        rawSideboard = sourceWithSide.sideboard;
      }
    }
    const sideboard = rawSideboard.filter((c) => !isLegendCard(c));
    return {
      id: deck.id,
      name: deck.name || 'Mazo',
      faction: deck.faction || 'Neutral',
      legends: legends.slice(0, 3),
      deckList: cards,
      sideboard
    };
  };

  // Iniciar partida con mazos y avatares específicos seleccionados por el jugador
  const handleStartWithDecks = (
    chosenPlayerDeck,
    chosenBotDeck,
    chosenPlayerAvatar = null,
    chosenBotAvatar = null,
    matchMode = 'practice',
    chosenTowerRival = null
  ) => {
    const normPlayer = normalizeDeckInput(chosenPlayerDeck);
    const towerMatchup =
      matchMode === 'arasaka_tower'
        ? chosenTowerRival
          ? {
              rival: chosenTowerRival,
              isChampionRematch: pickTowerAdventureRival(currentUser?.uid || null).isChampionRematch
            }
          : pickTowerAdventureRival(currentUser?.uid || null)
        : null;
    const activeTowerRival = towerMatchup?.rival || null;
    const resolvedTowerDeck =
      matchMode === 'arasaka_tower' && activeTowerRival?.id
        ? getTowerRivalDeck(activeTowerRival.id)
        : null;
    const normBot = normalizeDeckInput(resolvedTowerDeck || chosenBotDeck);
    const effectiveBotDifficulty =
      matchMode === 'arasaka_tower' && activeTowerRival?.botDifficulty
        ? activeTowerRival.botDifficulty
        : selectedBotDifficulty;
    const resolvedBotAvatar =
      matchMode === 'arasaka_tower' && activeTowerRival
        ? getRivalAsBotAvatar(activeTowerRival)
        : chosenBotAvatar;

    const nextSeries =
      matchMode === 'arasaka_tower'
        ? {
            mode: 'arasaka_tower',
            seriesId: `tower_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            towerRivalId: activeTowerRival?.id || null,
            towerStage: activeTowerRival?.stage || 1,
            towerRivalName: activeTowerRival?.name || null,
            towerBotDifficulty: effectiveBotDifficulty,
            wasChampionRun: Boolean(towerMatchup?.isChampionRematch),
            isFinished: false
          }
        : matchMode === 'ranked_bo3'
        ? {
            mode: 'ranked_bo3',
            seriesId: `bo3_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            playerScore: 0,
            botScore: 0,
            currentGame: 1,
            isFinished: false,
            lastGameWinner: null,
            botChoseStarterForNext: null
          }
        : null;
    setSeriesState(nextSeries);

    setActivePlayerDeck(normPlayer);
    setActiveBotDeck(normBot);

    if (chosenPlayerAvatar) {
      setPlayerAvatar(chosenPlayerAvatar);
      try {
        localStorage.setItem('cyber_sim_player_avatar', JSON.stringify(chosenPlayerAvatar));
      } catch {}
    }
    if (resolvedBotAvatar) {
      setBotAvatar(resolvedBotAvatar);
      try {
        localStorage.setItem('cyber_sim_bot_avatar', JSON.stringify(resolvedBotAvatar));
      } catch {}
    }

    const initial = createInitialGameState(normPlayer, normBot, initialCards, {
      startingPlayer: null,
      isRematch: false,
      botDifficulty: effectiveBotDifficulty
    });

    trackSimulatorEvent('match_start', { mode: matchMode || 'practice' });
    setLastMatchRankingResult(null);
    setShowLobby(false);
    setHasResumableMatch(true);
    setGameState(initial);
    setHistory([]);
    setSelectedHandCard(null);
    setSelectedFieldUnit(null);
    setLegendMenuId(null);
    handleCancelPendingBotAck();
    setHoveredCard(null);
    setPreviewCard(null);
    setHolocall(null);
    setRematchModal(null);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          CP_SIM_STORAGE_KEY,
          JSON.stringify({
            gameState: initial,
            activePlayerDeck: normPlayer,
            activeBotDeck: normBot,
            seriesState: nextSeries,
            history: [],
            savedAt: Date.now()
          })
        );
      } catch {}
    }
  };

  // Inicializar o reiniciar partida (preserva guardado si forceNew es false)
  const handleStartGame = (
    pDeckIdx = selectedPlayerDeckIdx,
    bDeckIdx = selectedBotDeckIdx,
    forceNew = false,
    startingPlayer = null,
    isRematch = false,
    overridePlayerDeck = null,
    overrideBotDeck = null,
    extraLogNote = ''
  ) => {
    handleCancelPendingBotAck();
    if (!forceNew) {
      const saved = loadSavedGame();
      if (saved && saved.gameState) {
        setGameState(saved.gameState);
        if (saved.activePlayerDeck) setActivePlayerDeck(saved.activePlayerDeck);
        if (saved.activeBotDeck) setActiveBotDeck(saved.activeBotDeck);
        if (typeof saved.selectedPlayerDeckIdx === 'number') {
          setSelectedPlayerDeckIdx(saved.selectedPlayerDeckIdx);
        }
        if (typeof saved.selectedBotDeckIdx === 'number') {
          setSelectedBotDeckIdx(saved.selectedBotDeckIdx);
        }
        if (Array.isArray(saved.history)) {
          setHistory(saved.history);
        }
        setSelectedHandCard(null);
        setSelectedFieldUnit(null);
        return;
      }
    }

    // Reconstruye un mazo exacto a partir de las cartas en partida si activePlayerDeck/activeBotDeck faltaran tras recargar
    const reconstructDeckFromSide = (sideState, fallbackName) => {
      if (!sideState) return null;
      const legends = (sideState.legends || []).slice(0, 3).map((l) => ({
        id: l.id,
        slug: l.slug,
        name: l.name,
        image: l.image,
        officialType: 'LEGEND'
      }));
      const mainCards = [];
      const pushCard = (c) => {
        if (!c || c.isLegendUnit || c.officialType === 'LEGEND') return;
        mainCards.push({ id: c.id, slug: c.slug, name: c.name, image: c.image, qty: 1 });
      };
      (sideState.deck || []).forEach(pushCard);
      (sideState.hand || []).forEach(pushCard);
      (sideState.trash || []).forEach(pushCard);
      (sideState.eddies || []).forEach(pushCard);
      (sideState.field || []).forEach((u) => {
        pushCard(u);
        (u.gear || []).forEach(pushCard);
      });
      if (mainCards.length === 0 && legends.length === 0) return null;
      return { name: fallbackName, legends, deckList: mainCards };
    };

    const pDeck =
      (overridePlayerDeck ? normalizeDeckInput(overridePlayerDeck) : null) ||
      activePlayerDeck ||
      (isRematch ? reconstructDeckFromSide(gameState?.player, 'Tu Mazo') : null) ||
      availableDecks[pDeckIdx] ||
      availableDecks[0] || { deckList: [], legends: [] };
    const bDeck =
      (overrideBotDeck ? normalizeDeckInput(overrideBotDeck) : null) ||
      activeBotDeck ||
      (isRematch ? reconstructDeckFromSide(gameState?.bot, 'Mazo Rival') : null) ||
      availableDecks[bDeckIdx] ||
      availableDecks[1] ||
      availableDecks[0] || { deckList: [], legends: [] };

    setActivePlayerDeck(pDeck);
    setActiveBotDeck(bDeck);

    const effectiveBotDiff =
      seriesState?.mode === 'arasaka_tower' && seriesState?.towerBotDifficulty
        ? seriesState.towerBotDifficulty
        : selectedBotDifficulty;
    const initial = createInitialGameState(pDeck, bDeck, initialCards, {
      startingPlayer,
      isRematch,
      botDifficulty: effectiveBotDiff
    });
    if (extraLogNote && Array.isArray(initial.actionLog)) {
      initial.actionLog.unshift(extraLogNote);
    }
    setLastMatchRankingResult(null);
    setShowLobby(false);
    setHasResumableMatch(true);
    setGameState(initial);
    setHistory([]);
    setSelectedHandCard(null);
    setSelectedFieldUnit(null);

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          CP_SIM_STORAGE_KEY,
          JSON.stringify({
            gameState: initial,
            activePlayerDeck: pDeck,
            activeBotDeck: bDeck,
            seriesState,
            selectedPlayerDeckIdx: pDeckIdx,
            selectedBotDeckIdx: bDeckIdx,
            history: [],
            savedAt: Date.now()
          })
        );
      } catch {}
    }
  };

  // Confirmar la elección de quién empieza tras la tirada de D20 inicial
  const handleConfirmStartingPlayer = (starterKey) => {
    if (!gameState || !gameState.pendingFirstPlayerSelection) return;
    const { playerRoll, botRoll, rollWinner } = gameState.pendingFirstPlayerSelection;
    applyStartingPlayer(gameState, starterKey);

    const winnerText = rollWinner === 'player' ? 'Tú' : 'El Rival';
    const starterText = starterKey === 'player' ? 'Netrunner (Tú)' : 'AI Netrunner (Bot)';

    gameState.actionLog.unshift(
      `🎲 [Elección de Primer Turno] Tras la tirada de D20 (${playerRoll} vs ${botRoll}, ganó ${winnerText}), se determinó que el primer turno lo jugará: ${starterText}.`
    );

    delete gameState.pendingFirstPlayerSelection;
    setGameState({ ...gameState });

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(
          CP_SIM_STORAGE_KEY,
          JSON.stringify({
            gameState,
            activePlayerDeck,
            activeBotDeck,
            selectedPlayerDeckIdx,
            selectedBotDeckIdx,
            history,
            savedAt: Date.now()
          })
        );
      } catch {}
    }
  };

  // Volver a tirar los dados D20 para decidir quién empieza (entropía criptográfica uniforme)
  const handleRerollD20 = () => {
    if (!gameState || !gameState.pendingFirstPlayerSelection) return;
    let pRoll = rollSecureD20();
    let bRoll = rollSecureD20();
    while (pRoll === bRoll) {
      bRoll = rollSecureD20();
    }
    const rollWinner = pRoll > bRoll ? 'player' : 'bot';
    const botDecidedStarter = rollWinner === 'bot' ? (rollSecureD20() <= 10 ? 'bot' : 'player') : null;

    setGameState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        pendingFirstPlayerSelection: {
          playerRoll: pRoll,
          botRoll: bRoll,
          rollWinner,
          botDecidedStarter
        }
      };
    });
  };

  // Iniciar Tutorial Interactivo guiado de 3 turnos ("Aprende a Jugar")
  const handleStartTutorial = () => {
    handleCancelPendingBotAck();
    const { gameState: tutState, playerDeck, botDeck } = createTutorialGameState(initialCards);
    setSeriesState(null);
    setActivePlayerDeck(playerDeck);
    setActiveBotDeck(botDeck);
    setLastMatchRankingResult(null);
    setShowLobby(false);
    setHasResumableMatch(false);
    setGameState(tutState);
    setHistory([]);
    setSelectedHandCard(null);
    setSelectedFieldUnit(null);
    setLegendMenuId(null);
    setHoveredCard(null);
    setPreviewCard(null);
    setHolocall(null);
    setRematchModal(null);
    trackSimulatorEvent('match_start', { mode: 'tutorial' });
  };

  // Iniciar nueva partida: abre la sala de preparación de combate para elegir mazos y avatares
  const handleResetGame = (initialMode = 'practice') => {
    setDeckSelectorInitialMode(typeof initialMode === 'string' ? initialMode : 'practice');
    setShowDeckSelectorModal(true);
  };

  // Abrir modal local de Banquillo 1 a 1 (Ranked BO3, Torre Arasaka o Práctica)
  const openLocalSideboardForCurrentDeck = ({
    title,
    subtitle,
    badge,
    confirmLabel,
    onConfirm
  }) => {
    const baseDeck = normalizeDeckInput(
      activePlayerDeck || availableDecks[selectedPlayerDeckIdx] || availableDecks[0] || { deckList: [], legends: [], sideboard: [] }
    );
    setLocalSideboardModal({
      title,
      subtitle,
      badge,
      confirmLabel,
      deck: baseDeck,
      onConfirm
    });
  };

  // Iniciar siguiente partida (Juego 2 o Juego 3) dentro de una serie Ranked BO3 con banquillo inteligente del Bot
  const handleStartNextBO3Game = (starterKey, overrideDeck = null) => {
    if (!seriesState || seriesState.mode !== 'ranked_bo3') return;
    const nextGameNum = Math.min(3, (seriesState.currentGame || 1) + 1);

    // Banquillo automático 1-a-1 del Bot adaptado a las Leyendas del jugador
    let nextBotDeck = activeBotDeck;
    let botSideNote = '';
    try {
      const currentBotBase = normalizeDeckInput(activeBotDeck || availableDecks[selectedBotDeckIdx]);
      const pLegends = gameState?.player?.legends || activePlayerDeck?.legends || [];
      const sbRes = chooseBotSideboardAdjustments(currentBotBase, pLegends, initialCards);
      if (sbRes?.swapsCount > 0 && sbRes.updatedDeck) {
        nextBotDeck = sbRes.updatedDeck;
        botSideNote = `⚙️ [BANQUILLO RIVAL] AI Netrunner ha intercambiado ${sbRes.swapsCount} carta(s) de su banquillo para la Partida ${nextGameNum}/3.`;
      }
    } catch {}

    const updatedSeries = {
      ...seriesState,
      currentGame: nextGameNum,
      botChoseStarterForNext: null
    };
    setSeriesState(updatedSeries);
    handleStartGame(
      selectedPlayerDeckIdx,
      selectedBotDeckIdx,
      true,
      starterKey,
      true,
      overrideDeck,
      nextBotDeck,
      botSideNote
    );
  };

  // Acción directa para llamar a una Leyenda boca arriba gastando 1 €$
  const handleCallLegendAction = (legendInstanceId) => {
    if (!gameState) return;
    if (guardBlockingPrompt()) return;
    const p = gameState.player;

    if (p.hasCalledLegendThisTurn) {
      setHolocall({
        title: 'ACCIÓN YA USADA',
        message: 'Solo puedes llamar a 1 Leyenda boca arriba por turno (límite oficial de Night City).',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
      return;
    }

    const leg = (p.legends || []).find((l) => l.instanceId === legendInstanceId);
    if (!leg) return;
    if (leg.isFaceUp) return;

    // Comprobar si hay 1 €$ disponible (en reserva o en cartas para girar)
    const floating = p.floatingEddies || 0;
    const totalAvail = getTotalAvailableEddies(p);

    if (floating < 1 && totalAvail < 1) {
      setHolocall({
        title: 'EDDIES INSUFICIENTES',
        message: 'Llamar a una Leyenda boca arriba cuesta 1 €$. No tienes Eddies en tu reserva ni cartas disponibles para girar en tu Zona de Eddies.',
        characterName: 'VIKTOR // RIPPERDOC',
        missingEddies: 1,
        type: 'warning'
      });
      return;
    }

    // Nunca automatizar el pago al hacer CALL a una Leyenda: dejar elegir exactamente qué Eddie o Leyenda girar
    if ((p.floatingEddies || 0) < 1) {
      setLegendMenuId(null);
      setPendingManualPayment({
        actionKind: 'CALL_LEGEND',
        legendInstanceId,
        card: {
          name: 'CALL LEYENDA',
          image: '/images/back_leyenda.jpg'
        },
        cost: 1,
        selectedSources: []
      });
      return;
    }

    pushHistory();
    const res = callLegendFaceUp(gameState, 'player', legendInstanceId);
    if (!res.success) {
      setHolocall({
        title: 'FONDOS INSUFICIENTES',
        message: res.reason || 'No se pudo llamar a la Leyenda.',
        characterName: 'VIKTOR // RIPPERDOC',
        type: 'warning'
      });
    } else {
      setPreviewCard(leg);
      setHoveredCard(leg);
    }
    setGameState(JSON.parse(JSON.stringify(gameState)));
  };

  // Autoguardado continuo de la partida en localStorage ante cualquier cambio (solo cuando hay partida activa)
  useEffect(() => {
    if (!gameState || !hasResumableMatch || typeof window === 'undefined') return;
    try {
      localStorage.setItem(
        CP_SIM_STORAGE_KEY,
        JSON.stringify({
          gameState,
          activePlayerDeck,
          activeBotDeck,
          seriesState,
          selectedPlayerDeckIdx,
          selectedBotDeckIdx,
          history: history.slice(-5),
          savedAt: Date.now()
        })
      );
    } catch (err) {
      console.warn('Error al autoguardar en localStorage:', err);
    }
  }, [gameState, activePlayerDeck, activeBotDeck, seriesState, selectedPlayerDeckIdx, selectedBotDeckIdx, history]);

  // Capturar snapshot ligero por turno + keyframes visuales (~300 bytes/frame) para el Replay Visual jugada a jugada
  useEffect(() => {
    if (!gameState || gameState.isSpectator || gameState.isTutorial) return;
    const mId = gameState.matchId || `live_${gameState.roomCode || 'local'}`;
    if (matchTurnSnapshotsRef.current.matchId !== mId) {
      matchTurnSnapshotsRef.current = { matchId: mId, snapshots: [], visualFrames: [], lastLogLen: -1 };
    }
    const store = matchTurnSnapshotsRef.current;
    const snaps = store.snapshots;
    const frames = store.visualFrames || (store.visualFrames = []);
    const tNum = Number(gameState.turnNumber) || 1;
    const actP = gameState.activePlayer === 'bot' ? 'bot' : 'player';
    const nextSnap = {
      turn: tNum,
      activePlayer: actP,
      playerGigs: (gameState.player?.gigs || []).length,
      oppGigs: (gameState.bot?.gigs || []).length,
      playerCred: calculateStreetCred(gameState.player?.gigs || []),
      oppCred: calculateStreetCred(gameState.bot?.gigs || []),
      playerFieldCount: (gameState.player?.field || []).length,
      oppFieldCount: (gameState.bot?.field || []).length,
      playerHandCount: (gameState.player?.hand || []).length
    };
    const last = snaps[snaps.length - 1];
    if (last && last.turn === tNum && last.activePlayer === actP) {
      snaps[snaps.length - 1] = nextSnap;
    } else {
      snaps.push(nextSnap);
    }

    // Capturar keyframe visual compacto cuando avanza el registro de acciones o termina la partida
    const logLen = (gameState.actionLog || []).length;
    const topLog = String((gameState.actionLog || [])[0] || '');
    const isNoiseLog =
      topLog.startsWith('// ====') ||
      topLog.includes('Elige un dado de tu Fixer') ||
      topLog.includes('Esperando respuesta de');
    if ((logLen !== store.lastLogLen || gameState.isGameOver) && !isNoiseLog) {
      store.lastLogLen = logLen;
      const packUnit = (u) => ({
        id: String(u?.id || u?.cardId || ''),
        p: Number(u?.currentPower ?? u?.parsedPower ?? 0) || 0,
        sp: u?.isSpent ? 1 : 0,
        g: (u?.gear || []).map((g) => String(g?.id || g?.cardId || '')).filter(Boolean)
      });
      const packLegend = (l) => ({
        id: String(l?.id || l?.cardId || ''),
        u: l?.isFaceUp ? 1 : 0,
        sp: l?.isSpent ? 1 : 0,
        f: l?.isOnField ? 1 : 0
      });
      const packGig = (g) => ({
        d: String(g?.die || 'd6'),
        v: Number(g?.value) || 1,
        s: g?.stolenFromOpponent ? 1 : 0
      });
      const frame = {
        t: tNum,
        ap: actP === 'bot' ? 'b' : 'p',
        ev: topLog.slice(0, 150) || `Turno ${tNum}`,
        pg: (gameState.player?.gigs || []).map(packGig),
        bg: (gameState.bot?.gigs || []).map(packGig),
        pf: (gameState.player?.field || []).map(packUnit),
        bf: (gameState.bot?.field || []).map(packUnit),
        pl: (gameState.player?.legends || []).slice(0, 3).map(packLegend),
        bl: (gameState.bot?.legends || []).slice(0, 3).map(packLegend),
        pe: (gameState.player?.eddies || []).length,
        be: (gameState.bot?.eddies || []).length,
        ph: (gameState.player?.hand || []).length,
        bh: (gameState.bot?.hand || []).length,
        pt: (gameState.player?.trash || []).length,
        bt: (gameState.bot?.trash || []).length
      };
      const prevF = frames[frames.length - 1];
      if (!prevF || prevF.ev !== frame.ev || prevF.pf.length !== frame.pf.length || prevF.bf.length !== frame.bf.length || prevF.pg.length !== frame.pg.length || prevF.bg.length !== frame.bg.length) {
        frames.push(frame);
        if (frames.length > 75) frames.shift();
      }
    }
  }, [
    gameState?.matchId,
    gameState?.turnNumber,
    gameState?.activePlayer,
    gameState?.actionLog?.length,
    gameState?.player?.gigs?.length,
    gameState?.bot?.gigs?.length,
    gameState?.isGameOver
  ]);

  // Guardar automáticamente cada partida finalizada (IA, Torre Arasaka, Ranked BO3 y Online PvP) en Historial y Replays
  useEffect(() => {
    if (!gameState?.isGameOver || !gameState?.winner || gameState.isSpectator || gameState.isTutorial) return;
    const mId =
      gameState.matchId ||
      `m_${gameState.roomCode || 'ai'}_${gameState.turnNumber}_${gameState.winner}_${(gameState.actionLog || []).length}`;
    if (savedHistoryMatchIdsRef.current.has(mId)) return;
    savedHistoryMatchIdsRef.current.add(mId);

    const mode = gameState.isPvp
      ? 'pvp'
      : seriesState?.mode === 'arasaka_tower'
      ? 'arasaka_tower'
      : seriesState?.mode === 'ranked_bo3'
      ? 'ranked_bo3'
      : 'practice';

    const playerDeckName = gameState.isPvp
      ? pvpRoom?.players?.[pvpSeat]?.deckName || activePlayerDeck?.name || 'Tu Mazo'
      : activePlayerDeck?.name || availableDecks[selectedPlayerDeckIdx]?.name || 'Tu Mazo';

    const oppSeatKey = pvpSeat === 'p1' ? 'p2' : 'p1';
    const opponentName = gameState.isPvp
      ? gameState.bot?.name || pvpRoom?.players?.[oppSeatKey]?.name || 'Rival Online'
      : seriesState?.mode === 'arasaka_tower' && seriesState?.towerRivalName
      ? seriesState.towerRivalName
      : botAvatar?.name?.split('//')[0]?.trim() || 'AI Netrunner';

    const opponentDeckName = gameState.isPvp
      ? pvpRoom?.players?.[oppSeatKey]?.deckName || 'Mazo Rival'
      : activeBotDeck?.name || availableDecks[selectedBotDeckIdx]?.name || 'Mazo Rival';

    const snapshots =
      matchTurnSnapshotsRef.current.matchId === (gameState.matchId || `live_${gameState.roomCode || 'local'}`)
        ? [...matchTurnSnapshotsRef.current.snapshots]
        : [];
    const visualFrames =
      matchTurnSnapshotsRef.current.matchId === (gameState.matchId || `live_${gameState.roomCode || 'local'}`)
        ? [...(matchTurnSnapshotsRef.current.visualFrames || [])]
        : [];

    saveUserMatchHistory(currentUser?.uid || null, {
      id: mId,
      createdAtMs: Date.now(),
      mode,
      result: gameState.winner === 'player' ? 'WIN' : 'LOSS',
      turns: Number(gameState.turnNumber) || 1,
      finalPlayerGigs: (gameState.player?.gigs || []).length,
      finalOppGigs: (gameState.bot?.gigs || []).length,
      finalPlayerCred: calculateStreetCred(gameState.player?.gigs || []),
      finalOppCred: calculateStreetCred(gameState.bot?.gigs || []),
      playerDeckName,
      playerLegends: (gameState.player?.legends || []).slice(0, 3),
      opponentName,
      opponentDeckName,
      opponentLegends: (gameState.bot?.legends || []).slice(0, 3),
      roomCode: gameState.isPvp ? pvpRoomCode || null : null,
      actionLog: gameState.actionLog || [],
      turnSnapshots: snapshots,
      visualFrames
    }).catch(() => {});
  }, [gameState?.isGameOver, gameState?.winner, gameState?.matchId]);

  // Procesar fin de partida en Modo Ranked BO3 (Suizo al mejor de 3):
  // - En Modo Práctica NO puntúa en el Ranking.
  // - En Ranked BO3 actualiza marcador (1-0, 0-1, 1-1) y solo puntúa al cerrar la serie (2-0, 2-1, 1-2, 0-2).
  useEffect(() => {
    if (!gameState?.isGameOver || !gameState?.winner) return;
    if (!seriesState || seriesState.isFinished) return;

    const mId = gameState.matchId || `m_${gameState.turnNumber}_${gameState.winner}`;
    if (recordedMatchIdRef.current === mId) return;
    recordedMatchIdRef.current = mId;

    // A) MODO AVENTURA: CONQUISTA LA TORRE ARASAKA (al conquistar el Piso 11/11 otorga +150 ⭐ en el Ranking Night City)
    if (seriesState.mode === 'arasaka_tower') {
      const playerWonFloor = gameState.winner === 'player';
      const conqueredFullTower =
        playerWonFloor &&
        !seriesState.wasChampionRun &&
        Number(seriesState.towerStage || 1) === TOTAL_TOWER_STAGES;

      if (playerWonFloor) {
        const updatedTower = recordTowerFloorWin(currentUser?.uid || null, seriesState.towerStage || 1);
        setTowerProgressVersion((v) => v + 1);
        if (currentUser?.uid && updatedTower?.saveData) {
          setTowerSyncStatus('syncing');
          saveUserTowerProgress(currentUser.uid, updatedTower.saveData)
            .then((saved) => {
              if (saved) {
                syncTowerProgressWithCloud(currentUser.uid, saved);
                setTowerProgressVersion((v) => v + 1);
                setTowerSyncStatus('synced');
              } else {
                setTowerSyncStatus('error');
              }
            })
            .catch(() => setTowerSyncStatus('error'));
        }
      }
      setSeriesState({
        ...seriesState,
        isFinished: true,
        lastGameWinner: gameState.winner
      });

      if (conqueredFullTower && currentUser?.uid) {
        const publicNick = resolvePublicNickname(userProfile, currentUser);
        const deckName =
          activePlayerDeck?.name ||
          availableDecks[selectedPlayerDeckIdx]?.name ||
          'Mazo Edgerunner';

        recordLeaderboardTowerConquest(
          currentUser.uid,
          {
            nickname: publicNick,
            displayName: publicNick,
            avatarId: userProfile?.avatarId || playerAvatar?.id || 'v-chico',
            avatarImage: userProfile?.avatarImage || ''
          },
          {
            matchId: mId,
            deckName
          }
        )
          .then((res) => {
            if (res && !res.alreadyRecorded) {
              setUserRankingStats(res.savedProfile || res.updatedStats);
              setLastMatchRankingResult(res);
            }
          })
          .catch((err) => {
            console.warn('No se pudo guardar la conquista de la Torre Arasaka en el Ranking:', err);
          });
      }
      return;
    }

    // B) MODO RANKED BO3 (SUIZO)
    if (seriesState.mode !== 'ranked_bo3') return;

    const playerWonGame = gameState.winner === 'player';
    const nextPlayerScore = (seriesState.playerScore || 0) + (playerWonGame ? 1 : 0);
    const nextBotScore = (seriesState.botScore || 0) + (playerWonGame ? 0 : 1);
    const seriesFinished = nextPlayerScore >= 2 || nextBotScore >= 2;
    const botChoseStarterForNext = !seriesFinished && playerWonGame
      ? (Math.random() < 0.5 ? 'bot' : 'player')
      : null;

    const updatedSeries = {
      ...seriesState,
      playerScore: nextPlayerScore,
      botScore: nextBotScore,
      isFinished: seriesFinished,
      lastGameWinner: gameState.winner,
      botChoseStarterForNext
    };
    setSeriesState(updatedSeries);

    if (!seriesFinished || !currentUser?.uid) return;

    const publicNick = resolvePublicNickname(userProfile, currentUser);
    const deckName =
      activePlayerDeck?.name ||
      availableDecks[selectedPlayerDeckIdx]?.name ||
      'Mazo Edgerunner';

    recordLeaderboardMatch(
      currentUser.uid,
      {
        nickname: publicNick,
        displayName: publicNick,
        avatarId: userProfile?.avatarId || playerAvatar?.id || 'v-chico',
        avatarImage: userProfile?.avatarImage || ''
      },
      {
        matchId: seriesState.seriesId || mId,
        isRanked: true,
        won: nextPlayerScore >= 2,
        playerGamesWon: nextPlayerScore,
        botGamesWon: nextBotScore,
        botDifficulty: gameState.botDifficulty || selectedBotDifficulty || 1,
        deckName
      }
    )
      .then((res) => {
        if (res && !res.alreadyRecorded) {
          setUserRankingStats(res.savedProfile || res.updatedStats);
          setLastMatchRankingResult(res);
          if (res.leveledUpBotTo?.level) {
            setSelectedBotDifficulty(res.leveledUpBotTo.level);
          }
        }
      })
      .catch((err) => {
        console.warn('No se pudo guardar la puntuación BO3 en el Ranking:', err);
      });
  }, [gameState?.isGameOver, gameState?.winner, gameState?.matchId, currentUser?.uid]);

  // Limpiar objetivo preseleccionado cuando cambia pendingTargetSelection
  useEffect(() => {
    setStagedTarget(null);
    setPendingGigNumberPick(null);
    clearInvalidTargetAlert();
  }, [gameState?.pendingTargetSelection, pendingGearEquip, pendingManualPayment]);

  // Resaltar temporalmente (2.4s) el borde neón de cartas recién jugadas, Leyendas volteadas o Gears equipados
  useEffect(() => {
    if (!gameState) return;
    const curBotField = new Map((gameState.bot?.field || []).map((u) => [u.instanceId, (u.gear || []).length]));
    const curPlayerField = new Map((gameState.player?.field || []).map((u) => [u.instanceId, (u.gear || []).length]));
    const curBotLegends = new Map((gameState.bot?.legends || []).map((l) => [l.instanceId, Boolean(l.isFaceUp)]));
    const curPlayerLegends = new Map((gameState.player?.legends || []).map((l) => [l.instanceId, Boolean(l.isFaceUp)]));

    const prev = prevBoardSnapshotRef.current;
    prevBoardSnapshotRef.current = {
      matchId: gameState.matchId,
      botField: curBotField,
      playerField: curPlayerField,
      botLegends: curBotLegends,
      playerLegends: curPlayerLegends
    };

    if (!prev || prev.matchId !== gameState.matchId) return;

    const fresh = {};
    for (const [id, gearLen] of curBotField.entries()) {
      if (!prev.botField.has(id)) fresh[id] = '#ff4fd8';
      else if (gearLen > (prev.botField.get(id) || 0)) fresh[id] = '#FCEE0A';
    }
    for (const [id, gearLen] of curPlayerField.entries()) {
      if (!prev.playerField.has(id)) fresh[id] = '#0dfceb';
      else if (gearLen > (prev.playerField.get(id) || 0)) fresh[id] = '#FCEE0A';
    }
    for (const [id, faceUp] of curBotLegends.entries()) {
      if (faceUp && !prev.botLegends.get(id)) fresh[id] = '#FCEE0A';
    }
    for (const [id, faceUp] of curPlayerLegends.entries()) {
      if (faceUp && !prev.playerLegends.get(id)) fresh[id] = '#FCEE0A';
    }

    const ids = Object.keys(fresh);
    if (ids.length === 0) return;
    setRecentHighlights((old) => ({ ...old, ...fresh }));
    const timer = window.setTimeout(() => {
      setRecentHighlights((old) => {
        const next = { ...old };
        for (const id of ids) delete next[id];
        return next;
      });
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [gameState]);

  // Flechas animadas universales cuando el rival juega cualquier carta, programa, gear o habilidad sobre tus cosas
  useEffect(() => {
    if (!gameState) {
      setTransientBotArrows([]);
      lastBotArrowBatchRef.current = null;
      return;
    }
    const batch = gameState.lastBotActionArrows;
    if (!batch || !batch.batchId || !Array.isArray(batch.arrows)) return;
    if (lastBotArrowBatchRef.current === batch.batchId) return;
    lastBotArrowBatchRef.current = batch.batchId;
    setTransientBotArrows(batch.arrows);
    if (batch.arrows.length === 0) return;

    // Resaltar también el borde neón rojo de las unidades del jugador que hayan sido objetivo
    const targetedUnitIds = batch.arrows
      .map((a) => a.targetPlayerUnitId)
      .filter(Boolean);
    if (targetedUnitIds.length > 0) {
      const freshTargetGlow = {};
      for (const uid of targetedUnitIds) freshTargetGlow[uid] = '#FF003C';
      setRecentHighlights((old) => ({ ...old, ...freshTargetGlow }));
      window.setTimeout(() => {
        setRecentHighlights((old) => {
          const next = { ...old };
          for (const uid of targetedUnitIds) {
            if (next[uid] === '#FF003C') delete next[uid];
          }
          return next;
        });
      }, 2500);
    }
  }, [gameState?.lastBotActionArrows?.batchId, gameState?.matchId]);

  // Flechas sincronizadas del rival (o de ambos en modo Espectador) en Multijugador Online PvP
  useEffect(() => {
    if (!gameState?.isPvp) return;
    const batch = gameState.lastPvpActionArrows;
    if (!batch || !batch.batchId || !Array.isArray(batch.arrows)) return;
    if (lastPvpArrowBatchRef.current === batch.batchId) return;
    lastPvpArrowBatchRef.current = batch.batchId;
    if (!isPvpSpectator && batch.bySeat === pvpSeat) return;
    setTransientBotArrows(batch.arrows);
    const targetedUnitIds = batch.arrows.map((a) => a.targetPlayerUnitId).filter(Boolean);
    if (targetedUnitIds.length > 0) {
      const freshTargetGlow = {};
      for (const uid of targetedUnitIds) freshTargetGlow[uid] = '#FF003C';
      setRecentHighlights((old) => ({ ...old, ...freshTargetGlow }));
      window.setTimeout(() => {
        setRecentHighlights((old) => {
          const next = { ...old };
          for (const uid of targetedUnitIds) {
            if (next[uid] === '#FF003C') delete next[uid];
          }
          return next;
        });
      }, 2800);
    }
  }, [gameState?.lastPvpActionArrows?.batchId, gameState?.isPvp, pvpSeat, isPvpSpectator]);

  // Carta jugada en mesa del rival sincronizada en PvP (se queda separada de triggers unos segundos con flechas y vuela a Trash/Fondo)
  useEffect(() => {
    if (!gameState?.isPvp) return;
    const sc = gameState.lastPvpCardShowcase;
    if (!sc || !sc.showcaseId || !sc.card) return;
    if (lastPvpShowcaseIdRef.current === sc.showcaseId) return;
    lastPvpShowcaseIdRef.current = sc.showcaseId;
    if (!isPvpSpectator && sc.bySeat === pvpSeat) return;
    enqueueCardShowcase(sc);
    if (Array.isArray(sc.arrows) && sc.arrows.length > 0) {
      setTransientBotArrows(sc.arrows);
    }
  }, [gameState?.lastPvpCardShowcase?.showcaseId, gameState?.isPvp, pvpSeat, isPvpSpectator]);

  useEffect(() => {
    if (transientBotArrows.length === 0) return;
    if (gameState?.activePlayer === 'player' && (gameState?.pendingGigRoll || gameState?.phase === 'START_GIG_SELECT')) {
      setTransientBotArrows([]);
      return;
    }
    // Mientras la ventana paso a paso del Bot esté abierta (salvo FIN DE TURNO), mantenemos las flechas fijas
    if (pendingBotAck && pendingBotAck.actionType !== 'END_BOT_TURN') return;
    const timeoutMs = pendingBotAck?.actionType === 'END_BOT_TURN' ? 1400 : 2800;
    const timer = window.setTimeout(() => {
      setTransientBotArrows([]);
    }, timeoutMs);
    return () => window.clearTimeout(timer);
  }, [transientBotArrows, pendingBotAck, gameState?.activePlayer, gameState?.pendingGigRoll, gameState?.phase]);

  // Mostrar triggers visuales de Leyendas (Inicio de Turno: Hanako Arasaka, Royce, Kerry; Fin de Turno: Panam)
  useEffect(() => {
    if (!gameState || showLobby) {
      setLegendTriggerToast(null);
      lastLegendTriggerBatchRef.current = null;
      return;
    }
    const batch = gameState.lastLegendTriggerBatch;
    if (!batch || !batch.batchId || !Array.isArray(batch.items) || batch.items.length === 0) return;
    if (lastLegendTriggerBatchRef.current === batch.batchId) return;
    lastLegendTriggerBatchRef.current = batch.batchId;

    setLegendTriggerToast({ batchId: batch.batchId, items: batch.items });

    const anyResolved = batch.items.some((it) => it.didResolveEffect);
    if (anyResolved) {
      playUiConfirm();
    }

    // Iluminar las Leyendas disparadoras directamente en el tablero
    const freshGlow = {};
    for (const it of batch.items) {
      if (it.instanceId) freshGlow[it.instanceId] = it.accent || '#FCEE0A';
    }
    const glowIds = Object.keys(freshGlow);
    if (glowIds.length > 0) {
      setRecentHighlights((old) => ({ ...old, ...freshGlow }));
      window.setTimeout(() => {
        setRecentHighlights((old) => {
          const next = { ...old };
          for (const id of glowIds) delete next[id];
          return next;
        });
      }, 3600);
    }

    if (legendTriggerTimerRef.current) clearTimeout(legendTriggerTimerRef.current);
    const hideMs = anyResolved ? 4600 : 3000;
    legendTriggerTimerRef.current = window.setTimeout(() => {
      setLegendTriggerToast((cur) => (cur?.batchId === batch.batchId ? null : cur));
      legendTriggerTimerRef.current = null;
    }, hideMs);
  }, [gameState?.lastLegendTriggerBatch?.batchId, gameState?.matchId, showLobby]);

  // Audio reactivo: cambio de turno
  useEffect(() => {
    if (!turnBanner || showLobby) return;
    playTurnBanner(Boolean(turnBanner.isPlayer));
  }, [turnBanner?.id, showLobby]);

  // Audio reactivo: Victoria / Derrota
  useEffect(() => {
    if (showLobby || !gameState?.isGameOver || !gameState?.matchId) return;
    if (lastGameOverSfxMatchRef.current === gameState.matchId) return;
    lastGameOverSfxMatchRef.current = gameState.matchId;
    if (gameState.winner === 'player') playVictory();
    else playDefeat();
  }, [gameState?.isGameOver, gameState?.winner, gameState?.matchId, showLobby]);

  // Audio reactivo: eventos del actionLog (tiradas del Bot, despliegues, programas, gears, combates, robos de Gig y robos de carta)
  useEffect(() => {
    if (showLobby || !gameState) {
      prevAudioLogStateRef.current = { matchId: null, len: 0 };
      return;
    }
    const log = gameState.actionLog || [];
    const prev = prevAudioLogStateRef.current;
    if (prev.matchId !== gameState.matchId) {
      prevAudioLogStateRef.current = { matchId: gameState.matchId, len: log.length };
      return;
    }
    const addedCount = log.length - prev.len;
    prevAudioLogStateRef.current = { matchId: gameState.matchId, len: log.length };
    if (addedCount <= 0) return;

    const recent = log.slice(0, Math.min(addedCount, 8)).join(' \n ');
    if (/ASALTO EXITOSO|ROBA\s+\d+\s+Gig|Arrebatas el Gig|roba además tu Gig/i.test(recent)) {
      playGigSteal();
    } else if (/FASE 3: COMBATE|FASE 3: DERROTA|FASE 3: CONTRAATAQUE|Destruyó a la unidad|Destruye a/i.test(recent)) {
      playCombatHit();
    } else if (/¡BLOCKER!|\[BLOCKER\]/i.test(recent)) {
      playBlockIntercept();
    } else if (/FASE 1: DECLARACIÓN DE ATAQUE|FASE 1: ATAQUE OBLIGATORIO/i.test(recent)) {
      playAttackDeclare();
    } else if (/AI Netrunner \(Bot\) lanza su dado/i.test(recent)) {
      playDiceRoll();
    } else if (/llama a su Leyenda|lleva a su Leyenda|Llamas? GRATIS a/i.test(recent)) {
      playCallLegend();
    } else if (/equipa el Gear/i.test(recent)) {
      playGearEquip();
    } else if (/lanza el Programa|¡QUICK!/i.test(recent)) {
      playProgramCast();
    } else if (/despliega a/i.test(recent)) {
      playUnitDeploy();
    } else if (/vende "/i.test(recent)) {
      playSellEddie();
    } else if (/roba \d+ carta/i.test(recent)) {
      playCardDraw();
    }
  }, [gameState?.actionLog?.length, gameState?.matchId, showLobby]);

  // Escáner Kiroshi en vivo: mostrar automáticamente la carta recién jugada por el Bot durante su turno
  useEffect(() => {
    if (showLobby || !gameState || gameState.isGameOver || gameState.activePlayer === 'player') {
      setBotSpotlight(null);
      return;
    }
    const act = gameState.lastBotLiveAction;
    if (!act || !act.id || !act.card) return;
    if (lastBotSpotlightIdRef.current === act.id) return;
    lastBotSpotlightIdRef.current = act.id;
    setBotSpotlight(act);
  }, [gameState?.lastBotLiveAction?.id, gameState?.activePlayer, gameState?.isGameOver, showLobby]);

  useEffect(() => {
    if (!botSpotlight) return;
    if (pendingBotAck && pendingBotAck.actionType !== 'END_BOT_TURN') return;
    const t = window.setTimeout(() => setBotSpotlight(null), 2600);
    return () => window.clearTimeout(t);
  }, [botSpotlight, pendingBotAck]);

  // Turno del bot automático cuando le toque y el jugador ya haya decidido el Mulligan
  // (Pausa durante la Fase de Respuesta si pendingReaction está activo)
  useEffect(() => {
    if (showLobby || !gameState || gameState.isGameOver || !gameState.mulliganDecided || gameState.isPvp || isPvpMode) return;

    if (
      gameState.activePlayer === 'bot' &&
      !gameState.pendingStartPhase &&
      !turnBanner &&
      !isBotThinking &&
      !gameState.pendingReaction &&
      !gameState.pendingModalChoice &&
      !gameState.pendingCardChoice &&
      !gameState.pendingTargetSelection
    ) {
      setIsBotThinking(true);
      runBotTurn(
        gameState,
        (updated) => setGameState({ ...updated }),
        botStepPauseEnabledRef.current ? 850 : 1450,
        waitForBotAck
      )
        .catch((err) => {
          console.error('Error ejecutando turno del bot:', err);
        })
        .finally(() => {
          setIsBotThinking(false);
        });
    }
  }, [
    gameState?.activePlayer,
    gameState?.turnNumber,
    gameState?.pendingStartPhase,
    gameState?.isGameOver,
    gameState?.mulliganDecided,
    gameState?.pendingReaction,
    gameState?.pendingModalChoice,
    gameState?.pendingCardChoice,
    gameState?.pendingTargetSelection,
    isBotThinking,
    turnBanner,
    showLobby
  ]);

  // Pantalla de carga mientras se hidrata en el cliente o se inicializa el estado
  if (!isClient || !gameState) {
    return (
      <div className="min-h-screen bg-[#070a10] text-[#0dfceb] flex flex-col items-center justify-center font-mono gap-3 select-none">
        <div className="flex items-center gap-2.5">
          <span className="w-3 h-3 rounded-full bg-[#0dfceb] animate-ping" />
          <span className="text-sm tracking-widest font-bold uppercase">
            // CARGANDO SIMULADOR NIGHT CITY...
          </span>
        </div>
        <span className="text-[10px] text-gray-500 uppercase tracking-wider">
          SIMULADOR COMUNITARIO // TEMPORADA 1
        </span>
      </div>
    );
  }

  const p = gameState.player;
  const bot = gameState.bot;
  const isMyTurn =
    !gameState.isSpectator &&
    gameState.activePlayer === 'player' &&
    !gameState.isGameOver &&
    gameState.mulliganDecided &&
    !gameState.pendingReaction &&
    (!gameState.isPvp || hasPvpAuthority);
  const inMyReactionWindow = Boolean(
    !gameState.isSpectator &&
    !gameState.isGameOver &&
    (!gameState.isPvp || hasPvpAuthority) &&
    isLocalPlayerInReaction(gameState)
  );
  const playerStreetCred = calculateStreetCred(p.gigs);
  const botStreetCred = calculateStreetCred(bot.gigs);
  const availableEddies = getAvailableEddies(p);
  const unspentEddiesCount = (p.eddies || []).filter((e) => !e.isSpent).length;
  const unspentLegendsCount = (p.legends || []).filter((l) => !l.isSpent).length;
  const totalSpendableCapacity = availableEddies + unspentEddiesCount + unspentLegendsCount;

  const canAttackGigs =
    isMyTurn &&
    selectedFieldUnit &&
    canUnitAttack(selectedFieldUnit, p, gameState, 'GIGS') &&
    bot.gigs &&
    bot.gigs.length > 0;
  const gigsToSteal = canAttackGigs ? calculateGigsToSteal((selectedFieldUnit.currentPower || 0) + getAttackPowerBonus(selectedFieldUnit, p).bonus) : 0;

  // Resolver imagen y texto oficial completo de la carta origen del trigger/habilidad
  const resolveSourceCardMeta = (cardId, cardName, fallbackImage = '') => {
    const cleanId = cardId ? String(cardId).toUpperCase().trim() : '';
    const cleanName = cardName ? String(cardName).toLowerCase().trim() : '';
    const baseCleanName = cleanName.split('//')[0].split(':')[0].trim();
    const match =
      (cleanId && (initialCards || []).find((c) => String(c.id || '').toUpperCase() === cleanId)) ||
      (cleanName &&
        (initialCards || []).find((c) => {
          const cn = String(c.name || '').toLowerCase();
          const cBase = cn.split('//')[0].trim();
          return cn === cleanName || (baseCleanName && (cBase === baseCleanName || cn.startsWith(baseCleanName)));
        })) ||
      null;
    return {
      card: match,
      image: fallbackImage || match?.image || '',
      name: match?.name || cardName || '',
      rulesText: match ? getCardRulesText(match) : ''
    };
  };

  // Helpers para fijación de objetivos DIRECTAMENTE SOBRE EL TABLERO (estilo Capturas 1, 3, 4 y 5)
  const activeTargetSel = isLocalSeatPromptOwner(gameState?.pendingTargetSelection, gameState)
    ? gameState?.pendingTargetSelection || null
    : null;
  const INLINE_TARGET_ACTIONS = new Set([
    'TARGET_UNIT',
    'ADJUST_GIG',
    'PEACE_OFFERING',
    'SWAP_GIGS',
    'STEAL_RIVAL_GIG',
    'CALL_LEGEND_FREE',
    'KERRY_REROLL'
  ]);
  const pendingTriggerQueueList =
    activeTargetSel &&
    (gameState?.pendingTargetSelectionQueue || []).length > 0 &&
    !activeTargetSel._chosenToResolveNow
      ? [activeTargetSel, ...(gameState.pendingTargetSelectionQueue || [])]
      : [];
  const hasOwnPendingCardChoice = isLocalSeatPromptOwner(gameState?.pendingCardChoice, gameState);
  const hasOwnPendingModalChoice = isLocalSeatPromptOwner(gameState?.pendingModalChoice, gameState);
  const hasBlockingChoiceModal = Boolean(hasOwnPendingCardChoice || hasOwnPendingModalChoice);
  const isChoosingTriggerOrder = !hasBlockingChoiceModal && pendingTriggerQueueList.length >= 2;
  const isInlineBoardTargeting = Boolean(!hasBlockingChoiceModal && !isChoosingTriggerOrder && activeTargetSel && INLINE_TARGET_ACTIONS.has(activeTargetSel.actionType));

  const isUnitEligibleForInlineTarget = (unit, ownerKey) => {
    if (!activeTargetSel || activeTargetSel.actionType !== 'TARGET_UNIT') return false;
    if (ownerKey === 'player' && activeTargetSel.targetScope !== 'FRIENDLY_UNITS' && activeTargetSel.targetScope !== 'ALL') return false;
    if (ownerKey === 'bot' && activeTargetSel.targetScope !== 'RIVAL_UNITS' && activeTargetSel.targetScope !== 'ALL') return false;
    const uPower = getNumericUnitPower(unit);
    if (activeTargetSel.maxPower !== undefined && uPower > activeTargetSel.maxPower) return false;
    if (activeTargetSel.maxCost !== undefined && getNumericCost(unit) > activeTargetSel.maxCost) return false;
    if (activeTargetSel.onlyUnequipped && unit.gear && unit.gear.length > 0) return false;
    if (activeTargetSel.onlyEquipped && (!unit.gear || unit.gear.length === 0)) return false;
    if (activeTargetSel.onlyReady && unit.isSpent) return false;
    if (activeTargetSel.onlySpent && !unit.isSpent) return false;
    if (activeTargetSel.excludeInstanceId && unit.instanceId === activeTargetSel.excludeInstanceId) return false;
    return true;
  };

  const isGigEligibleForInlineTarget = (ownerKey, gig, gigIdx) => {
    if (!activeTargetSel) return false;
    const act = activeTargetSel.actionType;
    if (act === 'STEAL_RIVAL_GIG') {
      return ownerKey === 'bot' && (activeTargetSel.eligibleGigIndices || []).includes(gigIdx);
    }
    if (act === 'ADJUST_GIG' || act === 'PEACE_OFFERING' || act === 'SWAP_GIGS') {
      if (activeTargetSel.targetScope === 'FRIENDLY_GIGS' && ownerKey !== 'player') return false;
      if (activeTargetSel.targetScope === 'SPECIFIC_GIG') {
        return activeTargetSel.onlyGig?.owner === ownerKey && activeTargetSel.onlyGig?.gigIndex === gigIdx;
      }
      if (act === 'SWAP_GIGS') {
        if (activeTargetSel.step === 1) return ownerKey === 'player';
        if (activeTargetSel.step === 2) return ownerKey === 'bot';
      }
      if (act === 'PEACE_OFFERING' && activeTargetSel.step === 2) {
        const sameAsStep1 =
          activeTargetSel.selectedTargetGig?.owner === ownerKey &&
          activeTargetSel.selectedTargetGig?.gigIndex === gigIdx;
        if (sameAsStep1) return false;
        if (activeTargetSel.requireOtherPlayerSource && activeTargetSel.selectedTargetGig?.owner === ownerKey) return false;
      }
      return true;
    }
    return false;
  };

  const getUnitInvalidTargetReason = (unit, ownerKey) => {
    const uName = unit?.name || 'Esta unidad';
    if (pendingGearEquip) {
      if (ownerKey === 'bot') {
        return `"${uName}" es del rival. Solo puedes equipar Gear a una Unidad aliada o a una de tus Leyendas boca arriba.`;
      }
      return `"${uName}" no puede recibir este Gear en este momento.`;
    }
    if (pendingManualPayment) {
      return 'Para pagar Eddies debes hacer clic en tu Zona de Eddies o en tus Leyendas disponibles (no en Unidades en campo).';
    }
    if (!activeTargetSel) return '';
    const act = activeTargetSel.actionType;
    if (act === 'CALL_LEGEND_FREE') {
      return 'Debes elegir una de TUS Leyendas boca abajo (no una Unidad en campo).';
    }
    if (['ADJUST_GIG', 'PEACE_OFFERING', 'SWAP_GIGS', 'STEAL_RIVAL_GIG', 'KERRY_REROLL'].includes(act)) {
      return 'Debes elegir un dado de Gig en juego (no una Unidad en campo).';
    }
    if (act === 'TARGET_UNIT') {
      if (ownerKey === 'player' && activeTargetSel.targetScope === 'RIVAL_UNITS') {
        return `"${uName}" es tu unidad. ${activeTargetSel.sourceCardName || 'Esta habilidad'} solo puede hacer objetivo a una unidad del RIVAL.`;
      }
      if (ownerKey === 'bot' && activeTargetSel.targetScope === 'FRIENDLY_UNITS') {
        return `"${uName}" es del rival. ${activeTargetSel.sourceCardName || 'Esta habilidad'} solo puede hacer objetivo a una de TUS unidades.`;
      }
      if (activeTargetSel.excludeInstanceId && unit.instanceId === activeTargetSel.excludeInstanceId) {
        return `"${uName}" no puede hacerse objetivo a sí misma.`;
      }
      if (activeTargetSel.onlySpent && !unit.isSpent) {
        return `"${uName}" está LISTA (sin girar). Solo puedes elegir una unidad GIRADA (Spent).`;
      }
      if (activeTargetSel.onlyReady && unit.isSpent) {
        return `"${uName}" ya está GIRADA (Spent). Solo puedes elegir una unidad LISTA (Ready).`;
      }
      const uPower = getNumericUnitPower(unit);
      if (activeTargetSel.maxPower !== undefined && uPower > activeTargetSel.maxPower) {
        return `"${uName}" tiene fuerza ${uPower}. Solo puedes elegir unidades con fuerza ≤ ${activeTargetSel.maxPower}.`;
      }
      if (activeTargetSel.maxCost !== undefined && getNumericCost(unit) > activeTargetSel.maxCost) {
        return `"${uName}" cuesta ${getNumericCost(unit)} €$. Solo puedes elegir unidades con coste ≤ ${activeTargetSel.maxCost} €$.`;
      }
      if (activeTargetSel.onlyUnequipped && unit.gear && unit.gear.length > 0) {
        return `"${uName}" ya tiene Gear equipado. Solo puedes elegir una unidad SIN Gear.`;
      }
      if (activeTargetSel.onlyEquipped && (!unit.gear || unit.gear.length === 0)) {
        return `"${uName}" no tiene Gear equipado. Solo puedes elegir una unidad CON Gear.`;
      }
    }
    return `"${uName}" no es un objetivo válido para ${activeTargetSel.sourceCardName || 'esta habilidad'}.`;
  };

  const getLegendInvalidTargetReason = (leg, ownerKey) => {
    const legLabel = leg?.isFaceUp ? `"${leg.name}"` : 'Esta Leyenda';
    if (pendingManualPayment) {
      if (ownerKey === 'bot') {
        return 'No puedes usar Leyendas del rival para pagar. Elige tus propios Eddies o Leyendas disponibles.';
      }
      if (leg?.isSpent) {
        return `${legLabel} ya está girada (gastada) este turno. Elige un Eddie o Leyenda disponible.`;
      }
      return 'Esta Leyenda no está disponible para generar Eddies ahora.';
    }
    if (pendingGearEquip) {
      if (ownerKey === 'bot') {
        return 'Solo puedes equipar Gear a una Unidad aliada o a una de TUS Leyendas boca arriba.';
      }
      if (!leg?.isFaceUp) {
        return 'Esta Leyenda está BOCA ABAJO. Solo puedes equipar Gear a Leyendas que ya estén boca arriba.';
      }
      return 'No puedes equipar este Gear a esa Leyenda ahora.';
    }
    if (!activeTargetSel) return '';
    const act = activeTargetSel.actionType;
    if (act === 'CALL_LEGEND_FREE') {
      if (ownerKey === 'bot') {
        return 'Solo puedes hacer objetivo a una de TUS Leyendas boca abajo (no a una del rival).';
      }
      if (leg?.isFaceUp) {
        return `${legLabel} ya está boca arriba. Debes elegir una Leyenda BOCA ABAJO.`;
      }
      if (leg?.isOnField) {
        return `${legLabel} ya está en el campo de batalla. Elige una Leyenda boca abajo.`;
      }
      if (leg?.isRemovedFromGame) {
        return 'Esta Leyenda fue eliminada de la partida. Elige una Leyenda boca abajo.';
      }
    }
    if (act === 'TARGET_UNIT') {
      return 'Debes elegir una UNIDAD en el campo de batalla (no una Leyenda en zona de mando).';
    }
    return 'Debes elegir un dado de GIG en juego (no una Leyenda).';
  };

  const getGigInvalidTargetReason = (ownerKey, gig, gigIdx) => {
    const dieLabel = gig ? `${String(gig.die || '').toUpperCase()} (Valor ${gig.value})` : 'este dado';
    if (pendingGearEquip) {
      return 'No puedes equipar un Gear a un dado de Gig. Elige una Unidad aliada o una Leyenda boca arriba.';
    }
    if (pendingManualPayment) {
      return 'Los dados de Gig no pagan Eddies. Haz clic en tus cartas de la Zona de Eddies o en tus Leyendas disponibles.';
    }
    if (!activeTargetSel) return '';
    const act = activeTargetSel.actionType;
    if (act === 'TARGET_UNIT') {
      return 'Debes elegir una UNIDAD en el campo de batalla (no un dado de Gig).';
    }
    if (act === 'CALL_LEGEND_FREE') {
      return 'Debes elegir una de TUS Leyendas boca abajo (no un dado de Gig).';
    }
    if (act === 'STEAL_RIVAL_GIG') {
      if (ownerKey === 'player') {
        return 'Debes elegir un Gig DEL RIVAL para robarlo.';
      }
      return `El Gig rival ${dieLabel} no cumple la condición para ser robado (ya compartes ese valor).`;
    }
    if (activeTargetSel.targetScope === 'FRIENDLY_GIGS' && ownerKey !== 'player') {
      return 'Esta habilidad solo puede elegir uno de TUS propios Gigs.';
    }
    if (activeTargetSel.targetScope === 'SPECIFIC_GIG') {
      return 'Debes elegir el Gig específico que acaba de activar esta habilidad.';
    }
    if (act === 'SWAP_GIGS') {
      if (activeTargetSel.step === 1 && ownerKey !== 'player') {
        return 'Paso 1/2: primero debes elegir uno de TUS Gigs para intercambiar.';
      }
      if (activeTargetSel.step === 2 && ownerKey !== 'bot') {
        return 'Paso 2/2: ahora debes elegir un Gig DEL RIVAL con el que intercambiarlo.';
      }
    }
    if (act === 'PEACE_OFFERING' && activeTargetSel.step === 2) {
      const sameAsStep1 =
        activeTargetSel.selectedTargetGig?.owner === ownerKey &&
        activeTargetSel.selectedTargetGig?.gigIndex === gigIdx;
      if (sameAsStep1) {
        return 'No puedes elegir el mismo dado de Gig como origen y destino. Elige otro Gig.';
      }
      if (activeTargetSel.requireOtherPlayerSource && activeTargetSel.selectedTargetGig?.owner === ownerKey) {
        return 'Debes copiar el valor de un Gig del OTRO jugador.';
      }
    }
    return `El Gig ${dieLabel} no es un objetivo válido para ${activeTargetSel.sourceCardName || 'esta habilidad'}.`;
  };

  const confirmInlineStagedTarget = (targetOverride = null) => {
    const chosen = targetOverride || stagedTarget;
    if (!activeTargetSel || !chosen) return;
    clearInvalidTargetAlert();
    if (chosen.kind === 'UNIT') {
      setStagedTarget(null);
      handleResolveTargetSelection({ unitInstanceId: chosen.unitInstanceId, ownerKey: chosen.ownerKey });
      return;
    }
    if (chosen.kind === 'LEGEND') {
      setStagedTarget(null);
      handleResolveTargetSelection({ legendInstanceId: chosen.legendInstanceId });
      return;
    }
    if (chosen.kind === 'GIG') {
      const act = activeTargetSel.actionType;
      if (act === 'ADJUST_GIG') {
        const maxDelta = activeTargetSel.maxDelta || 1;
        const needsNumberPicker =
          maxDelta > 1 ||
          (activeTargetSel.canIncrease && activeTargetSel.canDecrease) ||
          Boolean(activeTargetSel.allowZero);
        if (needsNumberPicker) {
          setPendingGigNumberPick({
            gigInfo: { owner: chosen.owner, die: chosen.die, value: chosen.value, gigIndex: chosen.gigIndex },
            maxFace: chosen.maxFace
          });
          return;
        }
        const fixedDelta = activeTargetSel.canIncrease ? maxDelta : -maxDelta;
        setStagedTarget(null);
        handleResolveTargetSelection({
          gigInfo: { owner: chosen.owner, die: chosen.die, value: chosen.value, gigIndex: chosen.gigIndex },
          delta: fixedDelta
        });
        return;
      }
      setStagedTarget(null);
      handleResolveTargetSelection({
        owner: chosen.owner,
        die: chosen.die,
        value: chosen.value,
        gigIndex: chosen.gigIndex
      });
    }
  };

  const handleDiscardSavedMatch = () => {
    try {
      if (typeof window !== 'undefined') {
        localStorage.removeItem(CP_SIM_STORAGE_KEY);
      }
    } catch {}
    setHasResumableMatch(false);
    setSeriesState(null);
    setLastMatchRankingResult(null);
  };

  return (
    <>
      <CyberPvpLobbyModal
        isOpen={Boolean((showPvpLobby || (hasPvpRoom && (!pvpRoom || pvpRoom.status === 'LOBBY'))) && !isPvpMode)}
        isMinimized={pvpLobbyMinimized}
        onMinimize={() => setPvpLobbyMinimized(true)}
        onRestore={() => {
          setPvpLobbyMinimized(false);
          setShowPvpLobby(true);
        }}
        onPlayAlert={() => playUiConfirm()}
        onClose={() => {
          setPvpLobbyMinimized(false);
          setShowPvpLobby(false);
          if (!pvpRoomCode) {
            setPvpInitialUrlCode('');
            clearPvpRoomUrlParam();
          }
        }}
        currentUser={currentUser}
        userProfile={userProfile}
        playerAvatar={playerAvatar}
        selectedDeckName={activePlayerDeck?.name || availableDecks[selectedPlayerDeckIdx]?.name || userCloudDecks[0]?.name || 'Mazo'}
        selectedDeckObj={normalizeDeckInput(activePlayerDeck || availableDecks[selectedPlayerDeckIdx] || userCloudDecks[0] || null)}
        availableDecks={availableDecks.map((d) => normalizeDeckInput(d))}
        userDecks={userCloudDecks.map((d) => normalizeDeckInput(d))}
        selectedDeckId={
          activePlayerDeck?.id
            ? userCloudDecks.some((d) => String(d.id) === String(activePlayerDeck.id))
              ? `user:${activePlayerDeck.id}`
              : `meta:${activePlayerDeck.id}`
            : availableDecks[selectedPlayerDeckIdx]?.id
            ? `meta:${availableDecks[selectedPlayerDeckIdx].id}`
            : userCloudDecks[0]?.id
            ? `user:${userCloudDecks[0].id}`
            : ''
        }
        onSelectDeck={(pickedDeck, sourceType) => {
          const norm = normalizeDeckInput(pickedDeck);
          setActivePlayerDeck(norm);
          if (sourceType === 'meta') {
            const idx = availableDecks.findIndex((d) => String(d.id) === String(pickedDeck?.id));
            if (idx !== -1) setSelectedPlayerDeckIdx(idx);
          }
        }}
        onSelectDeckId={(deckId) => {
          const uMatch = userCloudDecks.find((d) => String(d.id) === String(deckId));
          if (uMatch) {
            setActivePlayerDeck(normalizeDeckInput(uMatch));
            return;
          }
          const idx = availableDecks.findIndex((d) => String(d.id) === String(deckId));
          if (idx !== -1) {
            setSelectedPlayerDeckIdx(idx);
            setActivePlayerDeck(normalizeDeckInput(availableDecks[idx]));
          }
        }}
        activeRoom={pvpRoom}
        mySeat={pvpSeat}
        chatMessages={pvpChatMessages}
        spectators={pvpSpectators}
        initialRoomCodeFromUrl={pvpInitialUrlCode}
        onRoomEntered={(code, seat) => {
          setPvpRoomCode(code);
          setPvpSeat(seat);
          try {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', `${window.location.pathname}?room=${code}`);
            }
          } catch {}
        }}
        onRoomExited={() => {
          setPvpRoomCode(null);
          setPvpSeat(null);
          setPvpRoom(null);
          setPvpLobbyMinimized(false);
          try {
            if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
              window.history.replaceState({}, '', window.location.pathname);
            }
          } catch {}
        }}
        onOpenAuthModal={() => setShowAuthModal(true)}
      />

      {showLobby ? (
        <CyberSimulatorLobby
          currentUser={currentUser}
          userProfile={userProfile}
          userCloudDecks={userCloudDecks}
          userRankingStats={userRankingStats}
          playerAvatar={playerAvatar}
          activePlayerDeck={activePlayerDeck}
          activeBotDeck={activeBotDeck}
          selectedBotDifficulty={selectedBotDifficulty}
          onSelectBotDifficulty={(lvl) => {
            setSelectedBotDifficulty(lvl);
            if (gameState && !gameState.isGameOver) {
              gameState.botDifficulty = lvl;
              setGameState({ ...gameState });
            }
          }}
          resumableMatch={
            hasResumableMatch && gameState && !gameState.isGameOver
              ? {
                  gameState,
                  seriesState,
                  playerDeckName: activePlayerDeck?.name || availableDecks[selectedPlayerDeckIdx]?.name || 'Tu Mazo',
                  botDeckName: activeBotDeck?.name || availableDecks[selectedBotDeckIdx]?.name || 'Rival IA'
                }
              : null
          }
          onResumeMatch={() => setShowLobby(false)}
          onDiscardSavedMatch={handleDiscardSavedMatch}
          onOpenDeckSelector={(mode) => handleResetGame(mode)}
          onOpenPvpLobby={() => {
            setPvpLobbyMinimized(false);
            setShowPvpLobby(true);
          }}
          towerProgressVersion={towerProgressVersion}
          towerSyncStatus={towerSyncStatus}
          onForceSyncTower={() => syncTowerFromServerNow(currentUser?.uid)}
          onTowerProgressReset={() => setTowerProgressVersion((v) => v + 1)}
          onOpenLeaderboard={() => setShowLeaderboardModal(true)}
          onOpenMatchHistory={() => setShowMatchHistoryModal(true)}
          onStartTutorial={handleStartTutorial}
          onOpenMyDecks={() => setShowMyDecksModal(true)}
          onOpenProfile={() => setShowProfileModal(true)}
          onOpenAuthModal={() => setShowAuthModal(true)}
          onOpenRules={() => {
            setHelpModalTab('turn');
            setShowRulesModal(true);
          }}
          onOpenBugReport={() => setShowBugReportModal(true)}
        />
      ) : (
    <div className="min-h-[100dvh] max-h-[100dvh] h-[100dvh] bg-[#060911] text-white font-sans select-none flex flex-col justify-between relative overflow-hidden">
      {/* FONDO ULTRA LIMPIO NIGHT CITY ARENA CON MICRO-REJILLA SUTIL */}
      <div
        className="pointer-events-none fixed inset-0 opacity-[0.06] z-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(13, 252, 235, 0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(13, 252, 235, 0.25) 1px, transparent 1px)',
          backgroundSize: '42px 42px'
        }}
      />

      {/* =====================================================================
          BARRA SUPERIOR: BOTONES CON BORDES AFILADOS Y EFECTO EXTERIOR
          hover:shadow-[0_0_15px_rgba(13,252,235,0.4)]
         ===================================================================== */}
      <header className="lg:hidden relative z-30 bg-[#070a10]/95 border-b border-[#0dfceb]/30 px-2.5 sm:px-3 py-1.5 font-mono text-xs shrink-0 shadow-lg backdrop-blur-md">
        {/* ================= BARRA SUPERIOR MÓVIL / TABLET (< lg) ================= */}
        <div className="flex lg:hidden items-center justify-between gap-1.5 w-full min-w-0">
          {/* Izquierda: Botón Lobby + Turno y Estado compacto */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                handleCancelPendingBotAck();
                setShowLobby(true);
              }}
              className="p-1 bg-[#000000] border border-gray-700 hover:border-[#FCEE0A] text-gray-300 hover:text-[#FCEE0A] cursor-pointer shrink-0"
              title="Volver al Menú Principal del Simulador"
            >
              <Home className="w-3.5 h-3.5" />
            </button>
            <span className="w-2 h-2 rounded-full bg-[#0dfceb] animate-pulse shrink-0" />
            <span className="text-[#0dfceb] font-black text-[11px] whitespace-nowrap">
              T{gameState.turnNumber}
            </span>
            <span
              className={`font-black uppercase px-1.5 py-0.5 text-[9px] sm:text-[10px] whitespace-nowrap ${
                isMyTurn
                  ? 'bg-[#0dfceb] text-[#070a10]'
                  : 'bg-[#FF003C] text-white animate-pulse'
              }`}
            >
              <span className="sm:hidden">{isMyTurn ? 'TU TURNO' : 'RIVAL'}</span>
              <span className="hidden sm:inline">{isMyTurn ? 'FASE PRINCIPAL' : 'TURNO RIVAL'}</span>
            </span>
          </div>

          {/* Derecha: Botones esenciales sin solapamiento */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={history.length === 0 || !isMyTurn}
              onClick={handleUndo}
              style={{ clipPath: CYBER_BUTTON }}
              className="p-1.5 bg-[#000000] border border-[#0dfceb]/40 text-[#0dfceb] disabled:opacity-30 cursor-pointer"
              title="Deshacer"
            >
              <Undo2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setIsHudOpen((prev) => !prev)}
              style={{ clipPath: CYBER_BUTTON }}
              className={`px-2 py-1.5 font-black uppercase flex items-center gap-1 text-[10px] cursor-pointer whitespace-nowrap ${
                isHudOpen
                  ? 'bg-[#0dfceb] text-black shadow-[0_0_12px_rgba(13,252,235,0.6)]'
                  : 'bg-[#000000] border border-[#0dfceb]/50 text-[#0dfceb]'
              }`}
              title="Ver Escáner Kiroshi, Dados y estadísticas"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{isHudOpen ? 'MESA' : 'HUD'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLogModal(true)}
              style={{ clipPath: CYBER_BUTTON }}
              className="px-2 py-1.5 bg-[#000000] border border-[#0dfceb]/40 text-gray-200 hover:border-[#0dfceb] hover:text-[#0dfceb] font-black uppercase text-[10px] cursor-pointer whitespace-nowrap"
              title="Ver registro de jugadas (Log)"
            >
              LOG
            </button>

            <button
              type="button"
              onClick={() => setShowLeaderboardModal(true)}
              style={{ clipPath: CYBER_BUTTON }}
              className="p-1.5 bg-[#FCEE0A]/15 border border-[#FCEE0A] text-[#FCEE0A] hover:bg-[#FCEE0A] hover:text-black cursor-pointer"
              title="Ver Ranking Night City y nivel de dificultad del Bot"
            >
              <Trophy className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setShowBugReportModal(true)}
              style={{ clipPath: CYBER_BUTTON }}
              className="p-1.5 bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C] hover:bg-[#FF003C] hover:text-white cursor-pointer"
              title="Reportar fallo de la Beta (adjunta log automático)"
            >
              <Bug className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => { setHelpModalTab('turn'); setShowRulesModal(true); }}
              style={{ clipPath: CYBER_BUTTON }}
              className="p-1.5 bg-[#000000] border border-gray-700 text-gray-200 cursor-pointer"
              title="Ayuda y Cómo Funciona un Turno"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              style={{ clipPath: CYBER_BUTTON }}
              className={`p-1.5 bg-[#000000] border cursor-pointer transition-all ${
                isFullscreen
                  ? 'border-[#FCEE0A] text-[#FCEE0A] bg-[#FCEE0A]/15'
                  : 'border-[#0dfceb]/50 text-[#0dfceb] hover:text-white hover:border-[#0dfceb]'
              }`}
              title={isFullscreen ? 'Salir de Pantalla Completa' : 'Pantalla Completa'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              style={{ clipPath: CYBER_BUTTON }}
              className="px-2.5 py-1.5 bg-[#FCEE0A] text-[#070a10] font-black uppercase flex items-center gap-1 text-[10px] cursor-pointer shadow-[0_0_12px_rgba(252,238,10,0.4)] whitespace-nowrap"
              title="Abrir Menú del Simulador"
            >
              <Menu className="w-4 h-4" />
              <span>MENÚ</span>
            </button>
          </div>
        </div>

        {/* ================= BARRA SUPERIOR DESKTOP (>= lg) ================= */}
        <div className="hidden lg:flex items-center justify-between gap-2 w-full">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                handleCancelPendingBotAck();
                setShowLobby(true);
              }}
              style={{ clipPath: CYBER_BUTTON }}
              className="px-2 py-1 bg-[#000000] border border-gray-700 hover:border-[#FCEE0A] text-gray-300 hover:text-[#FCEE0A] font-bold text-[10px] uppercase flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              title="Volver a la página inicial del Simulador (tu partida queda guardada)"
            >
              <Home className="w-3.5 h-3.5" />
              <span>INICIO</span>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="w-2 h-2 rounded-full bg-[#0dfceb] animate-pulse shrink-0" />
              <span className="font-black text-white uppercase tracking-wider text-xs whitespace-nowrap flex items-center gap-1.5">
                <span>CYBERPUNK TCG // <span className="text-[#FCEE0A]">SIMULADOR</span></span>
                <span className="px-1.5 py-0.5 bg-[#FF003C] text-white text-[9px] font-black tracking-widest">BETA</span>
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-gray-400 pl-2 border-l border-[#0dfceb]/30 shrink-0">
              <span className="text-[#0dfceb] font-bold whitespace-nowrap">TURNO {gameState.turnNumber}</span>
              <span className="text-gray-700">•</span>
              <span
                className={`font-black uppercase px-2 py-0.5 text-[10px] sm:text-[11px] whitespace-nowrap ${
                  isMyTurn
                    ? 'bg-[#0dfceb] text-[#070a10]'
                    : 'bg-[#FF003C] text-white animate-pulse'
                }`}
              >
                {isMyTurn ? 'FASE PRINCIPAL' : 'TURNO RIVAL'}
              </span>
              {seriesState?.mode === 'arasaka_tower' ? (
                <span
                  className="px-2 py-0.5 bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C] font-black text-[10px] uppercase whitespace-nowrap shadow-[0_0_10px_rgba(255,0,60,0.35)]"
                  title="Modo Aventura: Conquista la Torre Arasaka (11 Pisos)"
                >
                  🗼 TORRE P{seriesState.towerStage || 1}/{TOTAL_TOWER_STAGES} • {(getRivalById(seriesState.towerRivalId)?.shortName || seriesState.towerRivalName || "RIVAL").toUpperCase()}
                </span>
              ) : seriesState?.mode === 'ranked_bo3' ? (
                <span
                  className="px-2 py-0.5 bg-[#FCEE0A]/20 border border-[#FCEE0A] text-[#FCEE0A] font-black text-[10px] uppercase whitespace-nowrap shadow-[0_0_10px_rgba(252,238,10,0.3)]"
                  title="Serie Ranked BO3 (Sistema Suizo al Mejor de 3 — Mazo rival aleatorio)"
                >
                  🏆 BO3 J{seriesState.currentGame}/3 • {seriesState.playerScore}-{seriesState.botScore}
                </span>
              ) : (
                <span
                  className="hidden xl:inline-block px-1.5 py-0.5 bg-gray-900 border border-gray-700 text-gray-400 font-bold text-[9px] uppercase whitespace-nowrap"
                  title="Modo Testeo / Práctica (no cuenta para el Ranking)"
                >
                  🧪 TESTEO
                </span>
              )}
            </div>
          </div>

          {/* Botones de Utilidad limpios */}
          <div className="flex items-center gap-2">
            {/* Botón Deshacer */}
            <button
              type="button"
              disabled={history.length === 0 || !isMyTurn}
              onClick={handleUndo}
              style={{ clipPath: CYBER_BUTTON }}
              className="px-2.5 sm:px-3 py-1.5 bg-[#000000] border border-[#0dfceb]/40 hover:border-[#0dfceb] text-[#0dfceb] font-bold uppercase flex items-center gap-1.5 cursor-pointer text-xs transition-all hover:shadow-[0_0_15px_rgba(13,252,235,0.4)] disabled:opacity-30 disabled:pointer-events-none"
              title="Deshacer la última acción de tu turno"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>DESHACER</span>
            </button>

            {/* Selector de Zoom / Escala de Resolución */}
            <div
              style={{ clipPath: CYBER_BUTTON }}
              className="flex items-center gap-1 px-2 py-1 bg-[#000000] border border-[#0dfceb]/40 text-xs font-mono text-[#0dfceb] shadow-[0_0_8px_rgba(13,252,235,0.15)]"
              title="Ajusta el zoom para que todo el tablero encaje en tu pantalla sin scroll vertical"
            >
              <span className="hidden xl:inline text-[9px] font-bold text-gray-400 uppercase">ZOOM:</span>
              <select
                value={zoomMode}
                onChange={(e) => {
                  setZoomMode(e.target.value);
                  try {
                    localStorage.setItem('cyber_sim_zoom', e.target.value);
                  } catch (err) {}
                }}
                className="bg-transparent text-[#FCEE0A] font-black text-[11px] focus:outline-none cursor-pointer border-none py-0.5"
              >
                <option value="auto" className="bg-[#070a10] text-[#0dfceb]">
                  AUTO ({Math.round(autoScale * 100)}%)
                </option>
                <option value="1" className="bg-[#070a10] text-white">100%</option>
                <option value="0.9" className="bg-[#070a10] text-white">90%</option>
                <option value="0.8" className="bg-[#070a10] text-white">80%</option>
                <option value="0.75" className="bg-[#070a10] text-white">75%</option>
                <option value="0.7" className="bg-[#070a10] text-white">70% (Portátil)</option>
                <option value="0.65" className="bg-[#070a10] text-white">65%</option>
              </select>
            </div>

            {/* Pantalla Completa */}
            <button
              type="button"
              onClick={toggleFullscreen}
              style={{ clipPath: CYBER_BUTTON }}
              className={`p-1.5 bg-[#000000] border cursor-pointer transition-all hover:shadow-[0_0_15px_rgba(13,252,235,0.4)] ${
                isFullscreen
                  ? 'border-[#FCEE0A] text-[#FCEE0A]'
                  : 'border-[#0dfceb]/40 hover:border-[#0dfceb] text-[#0dfceb] hover:text-white'
              }`}
              title={isFullscreen ? 'Salir de Pantalla Completa' : 'Pantalla Completa'}
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>

            {/* Colapsar/Expandir HUD lateral */}
            <button
              type="button"
              onClick={() => {
                setIsKiroshiCollapsed((prev) => {
                  const next = !prev;
                  try {
                    localStorage.setItem('cyber_sim_kiroshi_collapsed', String(next));
                  } catch (err) {}
                  return next;
                });
              }}
              style={{ clipPath: CYBER_BUTTON }}
              className={`flex px-2 sm:px-2.5 py-1.5 font-bold uppercase items-center gap-1.5 cursor-pointer text-xs transition-all ${
                !isKiroshiCollapsed
                  ? 'bg-[#0dfceb]/15 border border-[#0dfceb] text-[#0dfceb] shadow-[0_0_10px_rgba(13,252,235,0.3)]'
                  : 'bg-[#000000] border border-gray-700 text-gray-400 hover:border-[#0dfceb] hover:text-[#0dfceb]'
              }`}
              title={isKiroshiCollapsed ? 'Mostrar Escáner Kiroshi y Logs' : 'Ocultar panel lateral'}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{isKiroshiCollapsed ? 'VER HUD' : 'HUD'}</span>
            </button>

            {/* Botón Ranking Night City + Dificultad Progresiva del Bot */}
            {(() => {
              const diffMeta = getBotDifficultyMeta(gameState?.botDifficulty || selectedBotDifficulty);
              return (
                <button
                  type="button"
                  onClick={() => setShowLeaderboardModal(true)}
                  style={{ clipPath: CYBER_BUTTON }}
                  className="px-2.5 py-1.5 bg-[#FCEE0A]/15 hover:bg-[#FCEE0A] border border-[#FCEE0A] text-[#FCEE0A] hover:text-[#070a10] font-black uppercase flex items-center gap-1.5 cursor-pointer text-xs transition-all shadow-[0_0_12px_rgba(252,238,10,0.25)] whitespace-nowrap"
                  title={`Ver Ranking Night City // Bot actual: ${diffMeta.shortLabel} (+${diffMeta.winPoints} ⭐ por victoria)`}
                >
                  <Trophy className="w-3.5 h-3.5" />
                  <span className="hidden xl:inline">RANKING</span>
                  <span className="text-[9px] px-1 py-0.2 bg-black/70 text-white rounded font-bold">
                    NV.{diffMeta.level}
                  </span>
                </button>
              );
            })()}

            {/* Toggle Pausa Paso a Paso del Bot (OK por jugada) */}
            <button
              type="button"
              onClick={handleToggleBotStepPause}
              style={{ clipPath: CYBER_BUTTON }}
              className={`px-2 py-1.5 font-bold uppercase flex items-center gap-1 cursor-pointer text-[11px] border transition-all whitespace-nowrap ${
                botStepPauseEnabled
                  ? 'bg-[#FCEE0A]/15 border-[#FCEE0A] text-[#FCEE0A] shadow-[0_0_10px_rgba(252,238,10,0.25)]'
                  : 'bg-[#000000] border-gray-700 text-gray-400 hover:border-[#0dfceb] hover:text-[#0dfceb]'
              }`}
              title={
                botStepPauseEnabled
                  ? 'Pausa tras cada jugada del Bot ACTIVADA (pulsa OK para continuar). Clic para modo rápido.'
                  : 'Modo rápido activo (el Bot juega sin pausar). Clic para pausar tras cada jugada del Bot.'
              }
            >
              <Bot className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">{botStepPauseEnabled ? 'PAUSA BOT: ON' : 'BOT RÁPIDO'}</span>
              <span className="xl:hidden">{botStepPauseEnabled ? 'OK' : '⚡'}</span>
            </button>

            {/* Botón Reportar Bug (Fase Beta cerrada) */}
            <button
              type="button"
              onClick={() => setShowBugReportModal(true)}
              style={{ clipPath: CYBER_BUTTON }}
              className="px-2.5 py-1.5 bg-[#FF003C]/15 hover:bg-[#FF003C] border border-[#FF003C]/80 text-[#FF003C] hover:text-white font-black uppercase flex items-center gap-1.5 cursor-pointer text-xs transition-all shadow-[0_0_12px_rgba(255,0,60,0.25)] hover:shadow-[0_0_18px_rgba(255,0,60,0.6)] whitespace-nowrap"
              title="Reportar un fallo de la Beta (captura mesa, logs y errores automáticamente)"
            >
              <Bug className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">REPORTAR BUG</span>
              <span className="xl:hidden">BUG</span>
            </button>

            {/* Único Icono de Ayuda (Fusiona Cómo funciona un turno + Reglas oficiales) */}
            <button
              type="button"
              onClick={() => { setHelpModalTab('turn'); setShowRulesModal(true); }}
              style={{ clipPath: CYBER_BUTTON }}
              className="p-1.5 bg-[#000000] border border-gray-700 hover:border-[#0dfceb] text-gray-300 hover:text-white cursor-pointer transition-all hover:shadow-[0_0_15px_rgba(13,252,235,0.4)]"
              title="Ayuda: Cómo funciona un turno y Reglas oficiales"
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            {/* Menú Desplegable de Usuario Netrunner */}
            <div className="flex items-center">
              <CyberUserDropdown
                currentUser={currentUser}
                userProfile={userProfile}
                userDecksCount={userCloudDecks.length}
                onOpenAuthModal={() => setShowAuthModal(true)}
                onOpenMyDecks={() => setShowMyDecksModal(true)}
                onOpenProfile={() => setShowProfileModal(true)}
                themeColor="#0dfceb"
              />
            </div>

            {/* Botón Nueva Partida (permite elegir mazos al iniciar) */}
            <button
              type="button"
              onClick={handleResetGame}
              style={{ clipPath: CYBER_BUTTON }}
              className="px-2.5 sm:px-3 py-1.5 bg-[#FF003C]/20 hover:bg-[#FF003C] text-[#FF003C] hover:text-white border border-[#FF003C]/60 hover:border-[#FF003C] font-mono font-black uppercase flex items-center gap-1.5 cursor-pointer text-xs transition-all shadow-[0_0_15px_rgba(255,0,60,0.3)] hover:shadow-[0_0_20px_rgba(255,0,60,0.7)] whitespace-nowrap"
              title="Iniciar Nueva Partida y elegir mazos"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>NUEVA PARTIDA</span>
            </button>
          </div>
        </div>
      </header>

      {/* ================= MENÚ DESPLEGABLE MÓVIL (100% ACCESIBLE) ================= */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 z-[100] lg:hidden bg-black/85 backdrop-blur-md flex justify-end font-mono"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 26, stiffness: 260 }}
              onClick={(e) => e.stopPropagation()}
              className="w-[86vw] max-w-xs h-full bg-[#070a10] border-l-2 border-[#0dfceb] p-4 flex flex-col justify-between overflow-y-auto cyber-scrollbar shadow-[-10px_0_40px_rgba(13,252,235,0.25)]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#0dfceb]/30">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0dfceb] animate-pulse" />
                    <span className="font-black text-xs uppercase tracking-wider text-white">
                      CYBERPUNK <span className="text-[#FCEE0A]">MENÚ</span>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1.5 rounded bg-[#FF003C]/20 border border-[#FF003C]/60 text-[#FF003C] hover:bg-[#FF003C] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Bloque de Cuenta / Usuario */}
                <div className="bg-black/70 border border-[#0dfceb]/30 rounded-lg p-3 space-y-2">
                  {currentUser ? (
                    <>
                      <div className="flex items-center gap-2.5 pb-2 border-b border-gray-800">
                        <div className="w-8 h-8 rounded-full bg-[#0dfceb]/20 border border-[#0dfceb] flex items-center justify-center text-[#0dfceb] font-black text-xs">
                          {(userProfile?.username || currentUser.displayName || currentUser.email || 'N')[0].toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs font-black text-white block truncate">
                            {userProfile?.username || currentUser.displayName || 'Netrunner'}
                          </span>
                          <span className="text-[9px] text-gray-400 block truncate">{currentUser.email}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => { setIsMobileMenuOpen(false); setShowMyDecksModal(true); }}
                          className="py-2 px-2 bg-[#0dfceb]/15 border border-[#0dfceb]/50 text-[#0dfceb] font-black text-[10px] uppercase rounded cursor-pointer"
                        >
                          📚 MIS MAZOS ({userCloudDecks.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => { setIsMobileMenuOpen(false); setShowProfileModal(true); }}
                          className="py-2 px-2 bg-gray-900 border border-gray-700 text-gray-200 font-black text-[10px] uppercase rounded cursor-pointer"
                        >
                          👤 PERFIL
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          setIsMobileMenuOpen(false);
                          try { await logoutUser(); } catch (err) {}
                        }}
                        className="w-full py-1.5 bg-[#FF003C]/10 border border-[#FF003C]/40 text-[#FF003C] font-bold text-[10px] uppercase rounded flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>CERRAR SESIÓN</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => { setIsMobileMenuOpen(false); setShowAuthModal(true); }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-[#0dfceb] text-[#070a10] font-black text-xs uppercase flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <User className="w-4 h-4" />
                      <span>ENTRAR / REGISTRARSE</span>
                    </button>
                  )}
                </div>

                {/* Acciones esenciales */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => { setIsMobileMenuOpen(false); setShowMatchHistoryModal(true); }}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="w-full py-2.5 px-3 bg-black border border-[#0dfceb]/50 text-[#0dfceb] font-black text-xs uppercase flex items-center justify-between cursor-pointer"
                  >
                    <span>📊 HISTORIAL Y REPLAYS</span>
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  </button>

                  <button
                    type="button"
                    onClick={() => { setIsMobileMenuOpen(false); setHelpModalTab('turn'); setShowRulesModal(true); }}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="w-full py-2.5 px-3 bg-black border border-[#0dfceb]/40 text-white font-black text-xs uppercase flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2"><HelpCircle className="w-4 h-4 text-[#0dfceb]" /> AYUDA Y TURNO</span>
                    <ChevronRight className="w-4 h-4 text-gray-500" />
                  </button>

                  <div className="p-2.5 bg-black border border-[#0dfceb]/30 rounded flex items-center justify-between">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">ZOOM TABLERO</span>
                    <select
                      value={zoomMode}
                      onChange={(e) => {
                        setZoomMode(e.target.value);
                        try { localStorage.setItem('cyber_sim_zoom', e.target.value); } catch (err) {}
                      }}
                      className="bg-[#070a10] border border-[#0dfceb]/50 text-[#FCEE0A] font-black text-xs px-2 py-1 rounded focus:outline-none"
                    >
                      <option value="auto">AUTO ({Math.round(autoScale * 100)}%)</option>
                      <option value="1">100%</option>
                      <option value="0.9">90%</option>
                      <option value="0.8">80%</option>
                      <option value="0.75">75%</option>
                      <option value="0.7">70%</option>
                      <option value="0.65">65%</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => { toggleSfx(); }}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="w-full py-2.5 px-3 bg-black border border-gray-700 text-gray-200 font-black text-xs uppercase flex items-center justify-between cursor-pointer"
                  >
                    <span>{sfxEnabled ? '🔊 SONIDOS: ACTIVADOS' : '🔇 SONIDOS: SILENCIADOS'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setIsMobileMenuOpen(false); toggleFullscreen(); }}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="w-full py-2.5 px-3 bg-black border border-gray-700 text-gray-200 font-black text-xs uppercase flex items-center justify-between cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      {isFullscreen ? <Minimize2 className="w-4 h-4 text-[#FCEE0A]" /> : <Maximize2 className="w-4 h-4 text-[#0dfceb]" />}
                      {isFullscreen ? 'SALIR PANTALLA COMPLETA' : 'PANTALLA COMPLETA'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Pie del Menú Móvil: Rendirse y Nueva Partida */}
              <div className="pt-4 border-t border-gray-800 space-y-2">
                {gameState && !gameState.isGameOver && !gameState.isSpectator && (
                  <button
                    type="button"
                    onClick={() => { setIsMobileMenuOpen(false); handleConcedeMatch(); }}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="w-full py-2.5 px-3 bg-[#1b0b12] hover:bg-[#FF003C] border border-[#FF003C]/80 text-[#FF003C] hover:text-white font-black text-xs uppercase flex items-center justify-center gap-2 cursor-pointer transition-colors"
                  >
                    <span>🏳️ RENDIRSE EN ESTA PARTIDA</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => { setIsMobileMenuOpen(false); handleResetGame(); }}
                  style={{ clipPath: CYBER_BUTTON }}
                  className="w-full py-2.5 px-3 bg-[#FF003C]/20 hover:bg-[#FF003C] border border-[#FF003C] text-[#FF003C] hover:text-white font-black text-xs uppercase flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>NUEVA PARTIDA</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =====================================================================
          CUERPO PRINCIPAL DEL JUEGO:
          [PANEL IZQUIERDO: HUD DEL JUGADOR Y RIVAL] [CAMPO DE BATALLA CENTRAL]
         ===================================================================== */}
      <div className="relative z-10 flex-1 flex flex-row overflow-hidden w-full min-h-0">
        {/* Backdrop para cerrar el HUD en móviles cuando está abierto */}
        {isHudOpen && (
          <div
            onClick={() => setIsHudOpen(false)}
            className="lg:hidden fixed inset-0 z-35 bg-black/60 backdrop-blur-xs"
          />
        )}

        {/* ===============================================================
            PANEL IZQUIERDO (HUD DEL JUGADOR Y RIVAL):
            - Marcadores de "Eddies"
            - Avatares
            - Dados geométricos (D4 a D20) apilados
            - Contenedores de puntuación con clip-path diagonal
           =============================================================== */}
        <aside
          className={`
            ${isHudOpen ? 'fixed inset-y-0 left-0 z-40 w-80 sm:w-88 shadow-2xl bg-[#070a10] flex lg:hidden' : 'hidden'}
            h-full bg-[#070a10]/95 border-r border-[#0dfceb]/30 p-2 sm:p-2.5 flex-col font-mono shrink-0 overflow-y-auto space-y-1.5 sm:space-y-2 pb-2 cyber-scrollbar
          `}
        >
          {/* Botón de cierre en pantalla móvil */}
          <div className="lg:hidden flex items-center justify-between pb-1.5 border-b border-[#0dfceb]/30">
            <span className="text-xs font-black text-[#0dfceb] uppercase tracking-wider">
              // HUD & DADOS //
            </span>
            <button
              type="button"
              onClick={() => setIsHudOpen(false)}
              className="text-[#FF003C] hover:text-white px-2 py-0.5 border border-[#FF003C]/40 hover:bg-[#FF003C] text-[10px] font-bold rounded cursor-pointer transition-colors"
            >
              ✕ CERRAR
            </button>
          </div>
          {/* SECCIÓN RIVAL (BOT) */}
          <div className="space-y-1.5 border-b border-[#0dfceb]/30 pb-2">
            {/* Avatar del Rival */}
            <div
              style={{ clipPath: CYBER_AVATAR_CLIP }}
              className="flex items-center gap-2 bg-[#000000] border border-[#FF003C]/60 p-1.5 shadow-[0_0_15px_rgba(255,0,60,0.2)]"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 bg-[#FF003C]/20 border border-[#FF003C] flex items-center justify-center shrink-0 overflow-hidden">
                <AvatarDisplay avatar={botAvatar} fallbackType="bot" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase text-white truncate">
                    {isPvpMode
                      ? pvpRoom?.players?.[pvpSeat === 'p2' ? 'p1' : 'p2']?.name || bot?.name || 'Rival'
                      : botAvatar?.name || 'RAY // CORPO BOT'}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#FF003C] animate-pulse" />
                </div>
                <span className="text-[9px] text-gray-400 block truncate font-mono">
                  {isPvpMode ? 'RIVAL ONLINE · PVP' : botAvatar?.title || 'OPONENTE IA • NIGHT CITY'}
                </span>
              </div>
            </div>

            {/* Marcadores de Eddies y Puntuación con clip-path en diagonal */}
            <div className="grid grid-cols-2 gap-1.5">
              {/* Marcador Eddies Rival */}
              <div
                style={{ clipPath: CYBER_CLIP }}
                className="bg-[#000000] border border-[#FF003C]/40 p-1.5"
              >
                <span className="text-[9px] text-gray-400 uppercase block">EDDIES RIVAL</span>
                <span className="text-base font-black text-[#FCEE0A]">
                  {getAvailableEddies(bot)} €$
                </span>
                <span className="text-[8px] text-gray-500 block">
                  MANO: {bot.hand.length}
                </span>
              </div>

              {/* Marcador Street Cred y Gigs Rival */}
              <div
                style={{ clipPath: CYBER_CLIP }}
                className="bg-[#000000] border border-[#FF003C]/40 p-1.5 text-right"
              >
                <span className="text-[9px] text-gray-400 uppercase block">STREET CRED</span>
                <span className="text-base font-black text-[#FF003C]">
                  ⭐ {botStreetCred}
                </span>
                <span className="text-[8px] text-gray-400 block font-bold">
                  GIGS: {bot.gigs.length} / 7
                </span>
              </div>
            </div>
          </div>

          {/* ===============================================================
              ZONA CENTRAL IZQUIERDA: PREVISUALIZACIÓN DE CARTA EN EL HUD
              (Entre el Rival arriba y el Jugador abajo)
             =============================================================== */}
          <div
            className="p-2 bg-[#000000]/95 border border-[#0dfceb]/50 shadow-[0_0_20px_rgba(13,252,235,0.15)] flex flex-col items-center relative transition-all rounded-xl shrink-0"
          >
            {/* Cabecera del Escáner */}
            <div className="w-full flex items-center justify-between pb-1 border-b border-[#0dfceb]/20 text-[9px] text-gray-400 font-bold uppercase tracking-widest mb-1.5">
              <span className="text-[#0dfceb] flex items-center gap-1.5 font-black">
                <span className="w-2 h-2 rounded-full bg-[#0dfceb] animate-ping" />
                ESCÁNER KIROSHI
              </span>
              <span className="text-gray-500 text-[8px]">
                {displayCard ? 'OBJETIVO FIJADO' : 'BUSCANDO CARTA'}
              </span>
            </div>

            {displayCard ? (
              <div className="w-full flex flex-col items-center">
                {/* Carta a Gran Tamaño en el Escáner Kiroshi */}
                <div
                  onClick={() => {
                    if (!displayCard.isCardBackPreview) setInspectedCard(displayCard);
                  }}
                  onContextMenu={(e) => {
                    if (!displayCard.isCardBackPreview) handleCardRightClick(e, displayCard);
                    else e.preventDefault();
                  }}
                  className="relative w-full max-w-[280px] aspect-[7/10] h-auto max-h-[34vh] sm:max-h-[37vh] mx-auto rounded-lg overflow-hidden border-2 border-[#FCEE0A] shadow-[0_0_25px_rgba(252,238,10,0.45)] bg-black cursor-pointer group transition-all duration-200 hover:border-[#0dfceb] hover:shadow-[0_0_35px_rgba(13,252,235,0.6)] shrink-0"
                  title={displayCard.isCardBackPreview ? displayCard.name : 'Clic para ampliar a pantalla completa // Clic derecho para opciones'}
                >
                  <img
                    src={displayCard.image}
                    alt={displayCard.name}
                    className="w-full h-full object-contain bg-black"
                  />



                  {/* Insignia de Gear equipado si tiene */}
                  {displayCard.gear && displayCard.gear.length > 0 && (
                    <div className="absolute top-1.5 right-1.5 px-2 py-0.5 bg-[#FCEE0A] text-black font-mono font-black text-[9px] uppercase shadow-lg rounded border border-black flex items-center gap-1">
                      <span>🔧</span>
                      <span>{displayCard.gear.length} GEAR</span>
                    </div>
                  )}

                  {/* Estado especial sobreimpreso si está gastada o en lag */}
                  {(displayCard.isSpent || displayCard.isLagging) && (
                    <div className="absolute top-1.5 left-1.5 flex flex-col gap-1">
                      {displayCard.isSpent && (
                        <span className="px-1.5 py-0.5 bg-[#FF003C] text-white font-mono font-black text-[8px] uppercase rounded shadow">
                          GASTADA
                        </span>
                      )}
                      {displayCard.isLagging && (
                        <span className="px-1.5 py-0.5 bg-[#FF003C] text-white font-mono font-black text-[8px] uppercase rounded shadow">
                          LAG
                        </span>
                      )}
                    </div>
                  )}

                  {/* Hint al pasar el ratón */}
                  <div className="absolute inset-0 bg-[#0dfceb]/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <span className="px-2.5 py-1 bg-black/90 border border-[#0dfceb] text-[#0dfceb] text-[8px] font-mono font-black uppercase rounded shadow-lg">
                      🔍 CLIC // AMPLIAR
                    </span>
                  </div>
                </div>

                {/* Información detallada opcional desplazada más abajo */}
                <details className="w-full mt-1.5 group border-t border-[#0dfceb]/20 pt-1">
                  <summary className="text-[8px] font-mono font-bold text-gray-400 hover:text-[#0dfceb] cursor-pointer flex items-center justify-between uppercase tracking-wider select-none py-0.5">
                    <span className="flex items-center gap-1">
                      <span>▸</span>
                      <span>DETALLES TÁCTICOS</span>
                    </span>
                    <span className="text-[#0dfceb] text-[8px] font-black">
                      {displayCard.name}
                    </span>
                  </summary>

                  <div className="pt-1.5 space-y-1 text-[8px] font-mono">
                    <div className="flex justify-between items-center text-white font-bold pb-0.5 border-b border-gray-800">
                      <span className="truncate">{displayCard.name}</span>
                      <span className="text-[#0dfceb] shrink-0 font-black">
                        {displayCard.parsedCost !== undefined && displayCard.parsedCost !== null ? `${displayCard.parsedCost} €$` : 'LEYENDA'}
                      </span>
                    </div>

                    {/* Gears equipados */}
                    {displayCard.gear && displayCard.gear.length > 0 && (
                      <div className="bg-[#070a10] border border-[#FCEE0A]/40 rounded p-1 text-[8px] space-y-0.5">
                        <span className="text-[#FCEE0A] font-bold block uppercase">
                          🔧 EQUIPO ANEXADO ({displayCard.gear.length}):
                        </span>
                        {displayCard.gear.map((g, gi) => (
                          <div key={gi} className="flex justify-between text-gray-300">
                            <span className="truncate max-w-[150px]">• {g.name}</span>
                            <span className="text-[#0dfceb] font-bold">{g.powerVal || g.power || ''}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Palabras clave */}
                    {(() => {
                      const kws = getCardKeywordsArray(displayCard);
                      if (kws.length === 0) return null;
                      return (
                        <div className="flex flex-wrap gap-1">
                          {kws.map((kw, idx) => (
                            <span key={idx} className="px-1.5 py-0.2 bg-[#0dfceb]/20 text-[#0dfceb] border border-[#0dfceb]/40 text-[7px] font-bold uppercase rounded">
                              {kw}
                            </span>
                          ))}
                        </div>
                      );
                    })()}

                    {/* Reglas de la carta */}
                    {(() => {
                      const rules = getCardRulesText(displayCard);
                      if (!rules) return null;
                      return (
                        <div className="bg-[#030712] border border-[#0dfceb]/35 rounded p-1 text-[8px] text-gray-300 leading-snug">
                          <div className="flex items-center gap-1 text-[7px] font-bold text-[#0dfceb] uppercase pb-0.5 border-b border-[#0dfceb]/20 mb-0.5">
                            <Sparkles className="w-2 h-2 text-[#FCEE0A]" />
                            <span>TEXTO DE REGLAS:</span>
                          </div>
                          <div className="whitespace-pre-line">{rules}</div>
                        </div>
                      );
                    })()}
                  </div>
                </details>
              </div>
            ) : (
              <div className="w-full max-w-[280px] aspect-[7/10] h-auto max-h-[34vh] sm:max-h-[37vh] mx-auto rounded-lg border border-dashed border-[#0dfceb]/30 bg-[#070a10]/50 flex flex-col items-center justify-center p-3 text-center select-none">
                <div className="w-9 h-9 rounded-full border border-dashed border-[#0dfceb]/50 flex items-center justify-center mb-2 animate-pulse">
                  <span className="text-[#0dfceb] text-lg font-black">⊕</span>
                </div>
                <span className="text-[10px] text-[#0dfceb] uppercase font-black tracking-widest block mb-1">
                  ESCÁNER ACTIVO
                </span>
                <span className="text-[8px] text-gray-400 block max-w-[190px] leading-relaxed">
                  Pasa el cursor sobre cualquier carta en juego, leyendas o mano para escanearla en tamaño grande.
                </span>
              </div>
            )}
          </div>

          {/* ===============================================================
              LOGS DE COMBATE SIEMPRE VISIBLES Y SCROLLEABLES (DEBAJO DEL KIROSHI)
             =============================================================== */}
          <div className="flex-1 min-h-[110px] bg-[#000000]/95 border border-[#0dfceb]/40 rounded-xl p-2 flex flex-col overflow-hidden shadow-[0_0_15px_rgba(13,252,235,0.1)]">
            <div className="flex items-center justify-between pb-1 mb-1 border-b border-[#0dfceb]/25 shrink-0">
              <span className="text-[9px] font-black uppercase tracking-widest text-[#0dfceb] flex items-center gap-1.5">
                <Terminal className="w-3 h-3 text-[#FCEE0A]" />
                <span>LOGS ({gameState.actionLog.length})</span>
              </span>
              <span className="text-[8px] text-gray-500 uppercase">EN VIVO</span>
            </div>
            <div className="flex-1 overflow-y-auto cyber-scrollbar space-y-1 pr-1 text-[9px] sm:text-[10px] leading-snug font-mono">
              {(gameState.actionLog || []).map((entry, idx) => {
                const isHeader = entry.startsWith('//');
                const isCombat = entry.includes('⚔️') || entry.includes('💥') || entry.includes('💀') || entry.includes('🥊');
                const isTrigger = entry.includes('⚡') || entry.includes('🎤') || entry.includes('🌐') || entry.includes('👑') || entry.includes('🛡️');
                return (
                  <div
                    key={idx}
                    className={`py-0.5 px-1 rounded border-l-2 ${
                      isHeader
                        ? 'border-[#FCEE0A] bg-[#FCEE0A]/10 text-[#FCEE0A] font-black text-[8px]'
                        : isCombat
                        ? 'border-[#FF003C] bg-[#FF003C]/10 text-gray-100'
                        : isTrigger
                        ? 'border-[#0dfceb] bg-[#0dfceb]/5 text-gray-200'
                        : 'border-gray-800 text-gray-300'
                    }`}
                  >
                    {entry}
                  </div>
                );
              })}
            </div>
          </div>

          {/* SECCIÓN JUGADOR (TÚ) — SITUADA EN LA PARTE INFERIOR */}
          <div className="space-y-1.5 pt-1 shrink-0">
            {/* Avatar del Jugador */}
            <div
              style={{ clipPath: CYBER_AVATAR_CLIP }}
              className="flex items-center gap-2 bg-[#000000] border border-[#0dfceb]/60 p-1.5 shadow-[0_0_15px_rgba(13,252,235,0.25)]"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 bg-[#0dfceb]/20 border border-[#0dfceb] flex items-center justify-center shrink-0 overflow-hidden">
                <AvatarDisplay avatar={playerAvatar} fallbackType="player" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase text-white truncate">
                    {isPvpMode
                      ? pvpRoom?.players?.[pvpSeat === 'p2' ? 'p2' : 'p1']?.name || p?.name || 'Jugador'
                      : currentUser
                      ? resolvePublicNickname(userProfile, currentUser)
                      : playerAvatar?.name || 'V // NETRUNNER'}
                  </span>
                  <span className="w-2 h-2 rounded-full bg-[#0dfceb] animate-pulse" />
                </div>
                <span className="text-[9px] text-gray-400 block truncate font-mono">
                  {isPvpMode ? 'JUGADOR ONLINE · PVP' : playerAvatar?.title || 'SOLO // MERCENARIO NIGHT CITY'}
                </span>
              </div>
            </div>

            {/* Marcadores de Eddies y Puntuación con clip-path en diagonal */}
            <div className="grid grid-cols-2 gap-1.5">
              {/* Marcador Eddies Jugador */}
              <div
                style={{ clipPath: CYBER_CLIP }}
                className={`bg-[#000000] border p-1.5 transition-all ${
                  availableEddies > 0
                    ? 'border-[#0dfceb] shadow-[0_0_15px_rgba(13,252,235,0.4)]'
                    : 'border-[#0dfceb]/40'
                }`}
                title={`${availableEddies} €$ girados listos para gastar (${unspentEddiesCount + unspentLegendsCount} cartas disponibles para girar)`}
              >
                <span className="text-[9px] text-gray-400 uppercase block font-bold">TUS EDDIES</span>
                <span
                  className={`text-base font-black font-mono transition-colors ${
                    availableEddies > 0
                      ? 'text-[#0dfceb] drop-shadow-[0_0_8px_rgba(13,252,235,0.8)]'
                      : 'text-gray-500'
                  }`}
                >
                  {availableEddies} €$
                </span>
                <span className="text-[8px] text-gray-400 block font-mono">
                  {unspentEddiesCount + unspentLegendsCount > 0
                    ? `${unspentEddiesCount + unspentLegendsCount} POR GIRAR`
                    : '0 DISPONIBLES'}
                </span>
              </div>

              {/* Marcador Street Cred y Gigs Jugador */}
              <div
                style={{ clipPath: CYBER_CLIP }}
                className="bg-[#000000] border border-[#FCEE0A]/50 p-1.5 text-right"
              >
                <span className="text-[9px] text-gray-400 uppercase block">STREET CRED</span>
                <span className="text-base font-black text-[#FCEE0A]">
                  ⭐ {playerStreetCred}
                </span>
                <span className="text-[8px] text-[#0dfceb] block font-bold">
                  GIGS: {p.gigs.length} / 7
                </span>
              </div>
            </div>
          </div>
        </aside>

        {/* FRANJA 1 (DESKTOP): COLUMNA IZQUIERDA COMPACTA — MAZO, TRASH, EDDIES Y PILLS DE JUGADORES */}
        <CyberLeftTelemetryRail
          turnNumber={gameState.turnNumber}
          isMyTurn={isMyTurn}
          isOvertime={Boolean(gameState.overtime)}
          emptyFixerTurns={gameState.consecutiveEmptyFixerTurns || 0}
          bot={bot}
          player={p}
          botAvatar={
            isPvpMode
              ? (() => {
                  const oppKey = pvpSeat === 'p2' ? 'p1' : 'p2';
                  const oppMeta = pvpRoom?.players?.[oppKey];
                  return {
                    id: oppMeta?.avatarId || 'v-chico',
                    name: oppMeta?.name || bot?.name || 'Rival',
                    image: oppMeta?.avatarImage || ''
                  };
                })()
              : botAvatar
          }
          playerAvatar={
            isPvpMode
              ? (() => {
                  const selfKey = pvpSeat === 'p2' ? 'p2' : 'p1';
                  const selfMeta = pvpRoom?.players?.[selfKey];
                  return {
                    id: selfMeta?.avatarId || playerAvatar?.id || 'v-chico',
                    name: selfMeta?.name || p?.name || 'Jugador',
                    image: selfMeta?.avatarImage || playerAvatar?.image || ''
                  };
                })()
              : playerAvatar
          }
          botNick={
            isPvpMode
              ? pvpRoom?.players?.[pvpSeat === 'p2' ? 'p1' : 'p2']?.name || bot?.name || 'Rival'
              : botAvatar?.name || bot?.name || 'Rival IA'
          }
          playerNick={
            isPvpMode
              ? pvpRoom?.players?.[pvpSeat === 'p2' ? 'p2' : 'p1']?.name || p?.name || 'Jugador'
              : currentUser
              ? resolvePublicNickname(userProfile, currentUser)
              : 'NETRUNNER'
          }
          botAvailableEddies={getTotalAvailableEddies(bot)}
          botMaxEddies={(bot.eddies?.length || 0) + (bot.legends || []).filter((l) => !l.isOnField && !l.isRemovedFromGame).length}
          playerAvailableEddies={getTotalAvailableEddies(p)}
          playerMaxEddies={(p.eddies?.length || 0) + (p.legends || []).filter((l) => !l.isOnField && !l.isRemovedFromGame).length}
          modePill={
            isPvpMode
              ? (() => {
                  const s = pvpRoom?.series;
                  const myKey = pvpSeat === 'p2' ? 'p2' : 'p1';
                  const oppKey = myKey === 'p1' ? 'p2' : 'p1';
                  if (s && (s.format === 'bo3' || (pvpRoom?.matchFormat || 'bo3') === 'bo3')) {
                    return `🌐 BO3 ${s.scores?.[myKey] || 0}-${s.scores?.[oppKey] || 0}`;
                  }
                  return '🌐 PVP ONLINE';
                })()
              : seriesState?.mode === 'arasaka_tower'
              ? `🗼 TORRE P${seriesState.towerStage || 1}/${TOTAL_TOWER_STAGES}`
              : seriesState?.mode === 'ranked_bo3'
              ? `🏆 BO3 ${seriesState.playerScore}-${seriesState.botScore}`
              : '🧪 MODO TESTEO'
          }
          onViewBotTrash={() => setViewingTrashModal({ playerKey: 'bot', title: 'DESCARTE DEL RIVAL (TRASH)' })}
          onViewPlayerTrash={() => setViewingTrashModal({ playerKey: 'player', title: 'TUS DESCARTES (TRASH)' })}
          onHoverCard={(c) => {
            setHoveredCard(c);
            if (c) setPreviewCard(c);
          }}
        />

        {/* ===============================================================
            ÁREA DE JUEGO PRINCIPAL: CAMPO DE BATALLA Y DOCK DE MANO INFERIOR
            - Agrupa verticalmente el tapete central y el dock de la mano del jugador
            - Permite que el panel lateral izquierdo (HUD + Escáner Kiroshi + Jugador)
              se extienda completamente de arriba a abajo de la pantalla
           =============================================================== */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          {/* CAMPO DE BATALLA CENTRAL */}
          <main
          style={effectiveScale < 1 ? { zoom: effectiveScale } : undefined}
          onDragOver={(e) => {
            if (!draggingHandCardIdRef.current && !e.dataTransfer?.types?.includes('text/plain')) return;
            e.preventDefault();
            if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
          }}
          onDrop={(e) => {
            const cardId = readDraggedCardId(e);
            resetDragUiState();
            if (!cardId) return;
            e.preventDefault();
            if (cardId.startsWith('legend:')) {
              const legId = cardId.replace(/^legend:/, '');
              const leg = (p.legends || []).find((l) => l.instanceId === legId);
              if (!canLegendDeployToField(leg)) {
                setHolocall({
                  title: 'NO PUEDE DESPLEGARSE',
                  message: `"${leg?.name || 'Esta Leyenda'}" no tiene la palabra clave "Go Solo" o su coste es (-). No puede desplegarse al campo de batalla.`,
                  characterName: 'VIKTOR // RIPPERDOC',
                  type: 'warning'
                });
                return;
              }
              handlePlayLegendToFieldAction(legId, true);
            } else {
              handlePlayCard(cardId);
            }
          }}
          className="flex-1 min-h-0 flex flex-col justify-between overflow-y-auto relative p-1.5 sm:p-2.5 pb-2 gap-1.5 font-mono cyber-scrollbar"
        >
          {/* ===============================================================
              1. SECCIÓN SUPERIOR: TAPETE DEL RIVAL (BOT) — MODO ESPEJO
              - Fila superior (Backline): Leyendas (3 slots a la izquierda) + Zona de Eddies (a la derecha)
              - Barra de Gigs con dados interactivos y Street Cred
              - Campo de Batalla Rival (cartas compactas con hover preview)
              - Columna Derecha: Trash (arriba) y Deck (abajo)
             =============================================================== */}
          <div className="flex gap-2 sm:gap-3 w-full items-stretch">
            {/* 1.A ZONA CENTRAL DEL RIVAL: BACKLINE (LEYENDAS + EDDIES) -> GIGS -> FRONTLINE (CAMPO) */}
            <div className="flex-1 flex flex-col gap-1.5 min-w-0">
              {/* FILA DE CARTAS EN MANO DEL RIVAL — ABANICO LIMPIO ASOMANDO ARRIBA EN DESKTOP */}
              <div className="flex items-center justify-between lg:justify-center px-2.5 lg:px-0 py-1 lg:py-0 lg:-mt-4 bg-[#060b14]/90 lg:bg-transparent border border-[#FF003C]/40 lg:border-0 rounded-xl lg:rounded-none shadow-none">
                <div className="flex lg:hidden items-center gap-1.5 shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF003C] animate-pulse" />
                  <span className="text-[8px] sm:text-[9px] font-mono text-gray-300 uppercase font-black tracking-wider">
                    MANO RIVAL:
                  </span>
                  <span className="text-[8px] sm:text-[9px] font-mono text-[#FF003C] font-bold">
                    {bot.hand.length}
                  </span>
                </div>
                <div className="flex items-start justify-center py-0.5 lg:py-0 overflow-visible max-w-full">
                  {bot.hand.map((_, hIdx) => {
                    const totalBot = bot.hand.length;
                    const midBot = (totalBot - 1) / 2;
                    const offsetBot = hIdx - midBot;
                    const normBot = midBot > 0 ? offsetBot / midBot : 0;
                    const maxBotAngle = totalBot <= 1 ? 0 : Math.min(12, (totalBot - 1) * 2.1);
                    const botAngle = -normBot * maxBotAngle;
                    const botArcY = -(normBot * normBot) * Math.min(7, totalBot * 0.9);
                    const isDeskBot = viewportWidth >= 1024;
                    const botBaseOverlap = isDeskBot ? -10 : -6;
                    const botExtraOverlap = totalBot > 6 ? (totalBot - 6) * (isDeskBot ? 2.6 : 1.1) : 0;
                    const botOverlapPx = hIdx === 0 ? 0 : Math.max(isDeskBot ? -32 : -14, Math.round(botBaseOverlap - botExtraOverlap));
                    return (
                      <div
                        key={hIdx}
                        style={{
                          marginLeft: hIdx === 0 ? 0 : `${botOverlapPx}px`,
                          transform: `translateY(${botArcY.toFixed(1)}px) rotate(${botAngle.toFixed(1)}deg)`,
                          transformOrigin: 'top center'
                        }}
                        className="w-5 sm:w-6 lg:w-11 h-7 sm:h-9 lg:h-12 bg-black border border-[#FCEE0A]/80 rounded-sm shadow-lg shrink-0 relative select-none overflow-hidden transition-all duration-200"
                        title={`Carta #${hIdx + 1} de la mano del rival`}
                      >
                        <img src="/images/back_normal.png" alt="Carta rival" className="w-full h-full object-cover" />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* FILA SUPERIOR (BACKLINE): LEYENDAS + EDDIES RIVAL EN UNA SOLA FILA LIMPIA Y CENTRADA */}
              <div className="h-16 sm:h-18 lg:h-24 xl:h-26 flex gap-2 lg:gap-3 items-center justify-start lg:justify-center w-full">
                {/* LEYENDAS RIVAL (3 SLOTS) */}
                <div className="rounded-2xl lg:rounded-none border border-[#FF003C]/30 lg:border-0 bg-[#060b14]/80 lg:bg-transparent p-1.5 lg:p-0 flex items-center justify-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0">
                  {bot.legends.map((leg, i) => (
                    leg.isOnField ? (
                      <div
                        key={leg.instanceId || i}
                        data-arrow-anchor={leg.instanceId}
                        onClick={() => {
                          const u = (bot.field || []).find(
                            (unit) => unit.legendInstanceId === leg.instanceId || unit.instanceId === leg.unitInstanceId
                          );
                          if (u) {
                            setInspectedCard(u);
                          }
                        }}
                        className="w-10 sm:w-11 md:w-12 lg:w-14 h-14 sm:h-16 md:h-18 lg:h-20 rounded-lg border-2 border-dashed border-[#FF003C] bg-[#FF003C]/10 flex flex-col items-center justify-center p-1 text-center cursor-pointer relative overflow-hidden group hover:border-[#FCEE0A] transition-all"
                        title="Leyenda del Rival en combate (Go Solo)"
                      >
                        <div className="absolute inset-0 bg-cover bg-center opacity-25 filter grayscale" style={{ backgroundImage: `url(${leg.image})` }} />
                        <span className="text-base sm:text-lg animate-pulse z-10">🔥</span>
                        <span className="text-[7px] sm:text-[8px] font-black text-[#FF003C] group-hover:text-[#FCEE0A] uppercase leading-tight font-mono z-10">
                          GO SOLO<br />EN CAMPO
                        </span>
                      </div>
                    ) : leg.isRemovedFromGame ? (
                      <div
                        key={leg.instanceId || i}
                        className="w-10 sm:w-11 md:w-12 lg:w-14 h-14 sm:h-16 md:h-18 lg:h-20 rounded-lg border border-dashed border-gray-700 bg-black/60 flex flex-col items-center justify-center p-1 text-center select-none opacity-50 relative overflow-hidden"
                        title="Leyenda del Rival eliminada de la partida (Removed from the game)"
                      >
                        <div className="absolute inset-0 bg-cover bg-center opacity-10 filter grayscale" style={{ backgroundImage: `url(${leg.image})` }} />
                        <span className="text-sm text-gray-500 z-10">🚫</span>
                        <span className="text-[6.5px] font-bold text-gray-400 uppercase leading-tight font-mono z-10">
                          ELIMINADA<br />EXILIO
                        </span>
                      </div>
                    ) : (
                    <div
                      key={leg.instanceId || i}
                      data-arrow-anchor={leg.instanceId}
                      onMouseEnter={() => {
                        if (leg.isFaceUp) {
                          setHoveredCard(leg);
                          setPreviewCard(leg);
                        } else {
                          setHoveredCard(makeLegendBackPreview('LEYENDA BOCA ABAJO (RIVAL)', leg.isSpent));
                        }
                      }}
                      onMouseLeave={() => setHoveredCard(null)}
                      onClick={(e) => {
                        if (isInlineBoardTargeting || pendingGearEquip || pendingManualPayment) {
                          e.stopPropagation();
                          notifyInvalidTarget(getLegendInvalidTargetReason(leg, 'bot'));
                          return;
                        }
                        if (leg.isFaceUp) setInspectedCard(leg);
                      }}
                      onContextMenu={(e) => {
                        if (leg.isFaceUp) handleCardRightClick(e, leg);
                      }}
                      style={{
                        ...(recentHighlights[leg.instanceId] ? { boxShadow: `0 0 28px ${recentHighlights[leg.instanceId]}`, borderColor: recentHighlights[leg.instanceId] } : {}),
                        ...(leg.gear?.length ? { marginRight: `${leg.gear.length * 13}px` } : {})
                      }}
                      className={`w-11 sm:w-12 lg:w-16 xl:w-17 h-15 sm:h-17 lg:h-22 xl:h-24 rounded-md border transition-all flex flex-col items-center justify-center relative shadow-md ${
                        recentHighlights[leg.instanceId] ? 'ring-2 ring-[#FCEE0A] scale-105 z-20' : leg.isFaceUp
                          ? leg.isSpent
                            ? 'border-[#FF003C]/70 shadow-[0_0_8px_rgba(255,0,60,0.3)] cursor-pointer'
                            : 'border-[#FF003C] shadow-[0_0_12px_rgba(255,0,60,0.5)] cursor-pointer'
                          : leg.isSpent
                          ? 'border-gray-800 opacity-60'
                          : 'border-[#FF003C]/40'
                      }`}
                      title={leg.isFaceUp ? leg.name : 'Leyenda boca abajo del Rival'}
                    >
                      {legendTriggerToast?.items?.some((it) => it.instanceId === leg.instanceId) && (
                        <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1.5 py-0.5 bg-[#FCEE0A] text-[#070a10] font-mono font-black text-[7px] uppercase tracking-wider rounded-sm shadow-[0_0_12px_#FCEE0A] whitespace-nowrap animate-bounce">
                          ⚡ TRIGGER
                        </span>
                      )}

                      {/* Gears equipados a Leyenda Rival: sobresalen por detrás a la derecha */}
                      {leg.gear && leg.gear.length > 0 && leg.gear.map((g, gIdx) => {
                        const gPow = parseCardPower(g.powerVal || g.power) || 0;
                        return (
                          <div
                            key={g.instanceId || `b-leg-gear-${gIdx}`}
                            style={{
                              transform: `translateX(${(gIdx + 1) * 12}px)`,
                              zIndex: Math.max(1, 5 - gIdx)
                            }}
                            onMouseEnter={(e) => {
                              e.stopPropagation();
                              setHoveredCard(g);
                              setPreviewCard(g);
                            }}
                            onMouseLeave={() => {
                              if (leg.isFaceUp) {
                                setHoveredCard(leg);
                                setPreviewCard(leg);
                              } else {
                                setHoveredCard(null);
                              }
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectedCard(g);
                            }}
                            onContextMenu={(e) => handleCardRightClick(e, g)}
                            className="absolute inset-0 rounded-md overflow-hidden border border-[#FF003C]/85 hover:border-[#FCEE0A] bg-black shadow-lg cursor-pointer transition-all"
                            title={`Gear equipado: ${g.name} — Clic para inspeccionar`}
                          >
                            {g.image && (
                              <img src={g.image} alt={g.name} className="w-full h-full object-cover opacity-90 hover:opacity-100" />
                            )}
                            {gPow > 0 && (
                              <span className="absolute bottom-0.5 right-0.5 px-1 bg-[#12070d]/95 border border-[#FF003C] text-white font-mono font-black text-[7px] leading-tight rounded-sm">
                                +{gPow}
                              </span>
                            )}
                          </div>
                        );
                      })}

                      <div
                        className={`relative z-10 w-full h-full transition-transform duration-500 flex items-center justify-center ${
                          leg.isSpent ? 'rotate-[14deg] brightness-75' : ''
                        }`}
                      >
                        <AnimatePresence mode="wait">
                          {leg.isFaceUp ? (
                            <motion.div
                              key={`b-leg-up-${leg.instanceId}`}
                              initial={{ rotateY: -90, opacity: 0.7 }}
                              animate={{ rotateY: 0, opacity: 1 }}
                              exit={{ rotateY: 90, opacity: 0 }}
                              transition={{ duration: 0.35, ease: 'easeOut' }}
                              className="w-full h-full rounded-md overflow-hidden bg-black flex items-center justify-center border border-[#FF003C]/50 shadow"
                            >
                              <img
                                src={leg.image}
                                alt={leg.name}
                                className="w-full h-full object-cover select-none pointer-events-none"
                              />
                            </motion.div>
                          ) : (
                            <motion.div
                              key={`b-leg-down-${leg.instanceId}`}
                              initial={{ rotateY: 90, opacity: 0.7 }}
                              animate={{ rotateY: 0, opacity: 1 }}
                              exit={{ rotateY: -90, opacity: 0 }}
                              transition={{ duration: 0.35, ease: 'easeOut' }}
                              className="w-full h-full rounded-md overflow-hidden"
                            >
                              <CyberCardBack isLegend={true} className="w-full h-full" />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {leg.isSpent && (
                        <div className="lg:hidden absolute bottom-0.5 left-0.5 z-20 pointer-events-none">
                          <span className="px-1 py-0.2 bg-black/90 border border-[#FF003C]/60 text-[#FF003C] font-mono font-black text-[6px] uppercase">
                            GIRADA
                          </span>
                        </div>
                      )}

                      {/* Píldora compacta de Gear equipado */}
                      {leg.gear && leg.gear.length > 0 && (() => {
                        const totalGPow = leg.gear.reduce((sum, g) => sum + (parseCardPower(g.powerVal || g.power) || 0), 0);
                        return (
                          <div className="absolute bottom-0.5 left-0.5 px-1 py-0.2 bg-[#FCEE0A] text-[#070a10] font-mono font-black text-[7px] leading-tight rounded-sm shadow z-20 pointer-events-none">
                            {totalGPow > 0 ? `+${totalGPow}` : `🔧${leg.gear.length}`}
                          </div>
                        );
                      })()}
                    </div>
                  )
                  ))}
                </div>

                {/* ZONA DE EDDIES RIVAL (LIMPIA AL LADO DE SUS LEYENDAS) */}
                <div className="flex-1 lg:flex-none rounded-2xl lg:rounded-none border border-[#FF003C]/30 lg:border-0 bg-[#060b14]/80 lg:bg-transparent p-2 lg:p-0 relative flex items-center overflow-visible">
                  {bot.eddies.length === 0 ? (
                    <div className="lg:hidden text-gray-500 font-mono text-xs select-none pl-2">
                      No Eddies yet.
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-2.5 py-0.5 lg:py-0">
                      {bot.eddies.map((ed, idx) => (
                        <div
                          key={ed.instanceId || idx}
                          onMouseEnter={() => setHoveredCard(makeEddieBackPreview('EDDIE RIVAL (1 €$) // VENDIDA', ed.isSpent))}
                          onMouseLeave={() => setHoveredCard(null)}
                          className="transition-all duration-300 flex items-center justify-center shrink-0 w-11 sm:w-12 lg:w-16 xl:w-17 h-15 sm:h-17 lg:h-22 xl:h-24"
                          title={ed.isSpent ? 'Eddie del rival gastado' : '1 €$ del rival disponible'}
                        >
                          <div
                            className={`w-full h-full rounded-md overflow-hidden border transition-transform duration-300 relative shadow-md ${
                              ed.isSpent
                                ? 'rotate-[14deg] brightness-50 border-gray-800'
                                : 'border-[#FCEE0A]/60 shadow-[0_0_10px_rgba(252,238,10,0.2)]'
                            }`}
                          >
                            <img src="/images/back_normal.png" alt="Eddie rival" className="w-full h-full object-cover" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="lg:hidden absolute bottom-1.5 right-2.5 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#031525]/90 border border-[#FF003C]/60 text-[#FF003C] font-mono text-[10px] font-bold pointer-events-none">
                    <span>€$ {getAvailableEddies(bot)}/{bot.eddies.length + bot.legends.length}</span>
                  </div>
                </div>
              </div>

              {/* BARRA DE GIGS DEL RIVAL (DADOS VISIBLES CON VALOR Y ELECCIÓN AL ASALTAR) */}
              <div
                data-arrow-anchor="bot-gigs"
                className={`lg:hidden px-3 py-1 rounded-xl bg-[#070a10] border transition-all flex items-center justify-between gap-2 relative ${
                  canAttackGigs
                    ? 'border-[#FCEE0A] bg-[#FF003C]/12 shadow-[0_0_24px_rgba(252,238,10,0.4)]'
                    : 'border-[#FF003C]/35'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#FF003C] uppercase tracking-wider flex items-center gap-1.5 shrink-0">
                    <span className="w-2 h-2 rounded-full bg-[#FF003C] animate-pulse" />
                    <span>GIGS RIVAL ({bot.gigs.length}/7):</span>
                  </span>
                  {canAttackGigs ? (
                    <button
                      type="button"
                      onClick={() => {
                        handlePlayerAttack('GIGS', null, []);
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="px-2.5 py-0.5 bg-[#FCEE0A] hover:bg-white text-[#070a10] font-mono font-black text-[10px] sm:text-[11px] uppercase tracking-wider cursor-pointer shadow-[0_0_18px_rgba(252,238,10,0.85)] animate-pulse shrink-0"
                    >
                      ⚔️ ATTACK GIGS ({gigsToSteal})
                    </button>
                  ) : (
                    <span className="text-[9px] font-mono text-gray-500 hidden sm:inline truncate">
                      (Asalta esta zona con una unidad lista para robar dados)
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {bot.gigs.length === 0 ? (
                    <span className="text-[10px] font-mono text-gray-500 italic">
                      Sin Gigs en juego aún
                    </span>
                  ) : (
                    bot.gigs.map((gig, idx) => {
                      const isMobGigEligible = isInlineBoardTargeting && isGigEligibleForInlineTarget('bot', gig, idx);
                      const isMobGigSelected = stagedTarget?.kind === 'GIG' && stagedTarget.owner === 'bot' && stagedTarget.gigIndex === idx;
                      return (
                        <div
                          key={idx}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (isMobGigEligible) {
                              const nextSpec = {
                                kind: 'GIG',
                                owner: 'bot',
                                die: String(gig.die).toLowerCase(),
                                value: gig.value,
                                gigIndex: idx,
                                maxFace: getGigMaxFace(gig)
                              };
                              const act = activeTargetSel?.actionType;
                              const directPicker =
                                act === 'ADJUST_GIG' &&
                                ((activeTargetSel.maxDelta || 1) > 1 ||
                                  (activeTargetSel.canIncrease && activeTargetSel.canDecrease) ||
                                  Boolean(activeTargetSel.allowZero));
                              if (directPicker || isMobGigSelected) {
                                setStagedTarget(nextSpec);
                                confirmInlineStagedTarget(nextSpec);
                              } else {
                                setStagedTarget(nextSpec);
                              }
                            } else if (isInlineBoardTargeting || pendingGearEquip || pendingManualPayment) {
                              notifyInvalidTarget(getGigInvalidTargetReason('bot', gig, idx));
                            } else if (canAttackGigs) {
                              handleStealSpecificDie(gig.die.toLowerCase());
                            }
                          }}
                          className={`transition-all duration-200 ${
                            isMobGigSelected
                              ? 'cursor-pointer scale-115 ring-2 ring-[#FCEE0A] bg-[#FCEE0A]/15 rounded p-0.5'
                              : isMobGigEligible
                              ? 'cursor-pointer hover:scale-120 ring-2 ring-[#0dfceb] bg-[#0dfceb]/15 animate-pulse rounded p-0.5'
                              : canAttackGigs
                              ? 'cursor-pointer hover:scale-120 ring-1 ring-[#FCEE0A]/80 rounded p-0.5'
                              : gig.stolenFrom
                              ? 'ring-2 ring-[#a855f7] bg-[#a855f7]/15 rounded p-0.5 shadow-[0_0_12px_rgba(168,85,247,0.7)]'
                              : ''
                          }`}
                          title={
                            isMobGigEligible
                              ? `¡Haz clic para seleccionar Gig Rival ${gig.die.toUpperCase()} (Valor: ${gig.value})!`
                              : canAttackGigs
                              ? `¡Haz clic para robar este dado ${gig.die.toUpperCase()} (Valor: ${gig.value})!`
                              : `Dado ${gig.die.toUpperCase()} del Rival (Valor: ${gig.value})${gig.stolenFrom ? ' - ¡Robado!' : ''}`
                          }
                        >
                          <CyberDieShape
                            dieType={gig.die}
                            value={gig.value}
                            size={canAttackGigs || isMobGigEligible ? 38 : 34}
                            color={isMobGigSelected ? '#FCEE0A' : isMobGigEligible ? '#0dfceb' : gig.stolenFrom ? '#c084fc' : gig.rolledAtTurn === gameState.turnNumber ? '#FCEE0A' : '#FF003C'}
                            selected={Boolean(canAttackGigs || isMobGigEligible || isMobGigSelected || gig.rolledAtTurn === gameState.turnNumber || gig.stolenFrom)}
                            showProgressBar
                          />
                        </div>
                      );
                    })
                  )}
                  <span className="text-xs font-mono font-black text-[#FCEE0A] ml-1.5">
                    ⭐ {botStreetCred}
                  </span>
                </div>
              </div>
            </div>

            {/* 1.B COLUMNA DERECHA: TRASH DEL RIVAL (SOLO MÓVIL/TABLET) */}
            <div className="flex lg:hidden flex-col justify-end shrink-0 w-13 sm:w-16 md:w-18">
              {/* TRASH RIVAL (ÚLTIMA CARTA JUGADA EN MINIATURA) */}
              {(() => {
                const lastTrashCard = bot.trash && bot.trash.length > 0 ? bot.trash[bot.trash.length - 1] : null;
                return (
                  <div
                    onMouseEnter={() => {
                      if (lastTrashCard) {
                        setHoveredCard(lastTrashCard);
                        setPreviewCard(lastTrashCard);
                      }
                    }}
                    onMouseLeave={() => setHoveredCard(null)}
                    onClick={() => {
                      if (bot.trash.length > 0) {
                        if (lastTrashCard) setPreviewCard(lastTrashCard);
                        setViewingTrashModal({ playerKey: 'bot', title: 'DESCARTE DEL RIVAL (TRASH)' });
                      }
                    }}
                    onContextMenu={(e) => {
                      if (lastTrashCard) {
                        handleCardRightClick(e, lastTrashCard);
                      }
                    }}
                    style={{ clipPath: CYBER_CLIP }}
                    className={`relative w-full aspect-[5/7] rounded-xl overflow-hidden border-2 transition-all select-none ${
                      lastTrashCard
                        ? 'border-[#FF003C] bg-[#070a10] shadow-[0_0_15px_rgba(255,0,60,0.45)] cursor-pointer hover:scale-105 hover:shadow-[0_0_25px_rgba(255,0,60,0.8)] hover:border-[#FCEE0A] group'
                        : 'border-dashed border-[#FF003C]/35 bg-[#060b14]/90 flex flex-col items-center justify-center p-1'
                    }`}
                    title={
                      lastTrashCard
                        ? `Última carta en Descarte Rival: "${lastTrashCard.name}" • Total: ${bot.trash.length} cartas (Clic izq: ver todas // Clic DERECHO: pantalla completa)`
                        : 'Descarte del Rival (Trash vacío - 0 cartas)'
                    }
                  >
                    {lastTrashCard ? (
                      <>
                        {/* Miniatura nítida de la última carta jugada / enviada al descarte */}
                        <img
                          src={lastTrashCard.image}
                          alt={lastTrashCard.name}
                          className="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                        />
                        {/* Viñeta sutil en esquinas para legibilidad de badges */}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75 pointer-events-none" />

                        {/* Badge superior izquierdo: DESCARTE */}
                        <div className="absolute top-1 left-1 px-1 py-0.2 bg-black/90 text-[#FF003C] font-mono font-black text-[6px] sm:text-[7px] uppercase tracking-wider rounded border border-[#FF003C]/60 z-10">
                          DESCARTE
                        </div>

                        {/* Nombre de la carta en la parte inferior */}
                        <div className="absolute bottom-5 inset-x-1 px-1 py-0.5 bg-black/90 rounded text-[6px] sm:text-[7px] font-mono text-white font-bold truncate text-center z-10 border border-[#FF003C]/40">
                          {lastTrashCard.name}
                        </div>

                        {/* Contador de cartas en Trash */}
                        <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/95 text-[#FF003C] border border-[#FF003C] font-mono font-black text-[8px] sm:text-[10px] rounded shadow-[0_0_8px_rgba(255,0,60,0.6)] z-10 flex items-center gap-0.5">
                          <span>🗑️</span>
                          <span>{bot.trash.length}</span>
                        </div>

                        {/* Overlay hover para avisar de clic */}
                        <div className="absolute top-1 right-1 px-1 bg-black/90 text-[#FCEE0A] font-mono text-[6px] uppercase font-bold rounded opacity-0 group-hover:opacity-100 transition-opacity z-10 border border-[#FCEE0A]/40">
                          VER
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="absolute top-1 left-1 px-1 py-0.2 bg-black/80 text-gray-400 font-mono font-black text-[6px] sm:text-[7px] uppercase tracking-wider rounded border border-gray-700">
                          DESCARTE
                        </div>
                        <div className="text-center font-mono text-[8px] sm:text-[9px] font-bold text-gray-500 leading-tight">
                          TRASH
                          <br />
                          VACÍO
                        </div>
                        <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/90 text-gray-500 border border-gray-700 font-mono font-black text-[8px] sm:text-[9px] rounded">
                          0
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>

          {/* ===============================================================
              2. ZONA CENTRAL DE COMBATE (FLANQUEADA POR LOS DADOS DE JUGADOR Y RIVAL)
              - Flanco Izquierdo: Tus Dados GIG (D4 a D20 apilados del Jugador)
              - Zona Central: Frontline Rival -> Selector e Indicador de Fases -> Frontline Jugador
              - Flanco Derecho: Dados GIG Rival (D4 a D20 apilados del Rival)
              - Columna Derecha Extrema: Mazos (Deck Rival arriba y Tu Mazo abajo)
             =============================================================== */}
          <div className="flex gap-1.5 sm:gap-2.5 w-full items-stretch my-0.5">
            {/* 2.A COLUMNA FLANCO IZQUIERDO: TUS DADOS GIG (SOLO MÓVIL/TABLET) */}
            <div
              style={{ clipPath: CYBER_CLIP }}
              className="flex lg:hidden bg-[#070a10]/95 border border-[#0dfceb]/40 rounded-xl p-1 sm:p-1.5 items-center gap-1 shadow-[0_0_15px_rgba(13,252,235,0.2)] select-none shrink-0"
            >
              {/* Texto vertical rotado */}
              <div
                className="text-[7.5px] sm:text-[8.5px] font-mono font-bold text-[#0dfceb] uppercase tracking-wider select-none py-1 flex items-center justify-center shrink-0"
                style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
              >
                <span>• TUS DADOS GIG (D4 A D20) • {p.gigs.length}/7 PARA GANAR</span>
              </div>

              {/* Pila vertical de los 6 dados: D20, D12, D10, D8, D6, D4 */}
              <div className="flex flex-col items-center justify-between h-full gap-1 py-0.5">
                {['d20', 'd12', 'd10', 'd8', 'd6', 'd4'].map((d) => {
                  const activeGig = p.gigs.find((g) => g.die.toLowerCase() === d);
                  const isWaiting = p.fixerDice.includes(d);

                  return (
                    <div
                      key={d}
                      onClick={() => {
                        if (activeTargetSel) {
                          const sel = activeTargetSel;
                          const activeIdx = activeGig ? (p.gigs || []).indexOf(activeGig) : -1;
                          if (sel.actionType === 'PEACE_OFFERING' && activeGig) {
                            handleResolveTargetSelection({ owner: 'player', die: d, value: activeGig.value, gigIndex: activeIdx });
                          } else if (sel.actionType === 'SWAP_GIGS' && sel.step === 1 && activeGig) {
                            handleResolveTargetSelection({ owner: 'player', die: d, value: activeGig.value, gigIndex: activeIdx });
                          }
                        }
                      }}
                      className={`transition-all duration-150 rounded ${
                        activeGig ? 'cursor-pointer hover:scale-115 drop-shadow-[0_0_8px_rgba(13,252,235,0.6)]' : ''
                      }`}
                      title={
                        activeGig
                          ? `Dado ${d.toUpperCase()} (Valor: ${activeGig.value}) - ${activeGig.stolenFrom ? 'Robado del rival' : 'Gig activo'}`
                          : isWaiting
                          ? `Dado ${d.toUpperCase()} en espera en la reserva del Fixer`
                          : `Dado ${d.toUpperCase()}`
                      }
                    >
                      <PolyhedralDie
                        type={d}
                        value={activeGig ? activeGig.value : null}
                        isWaiting={isWaiting}
                        isStolen={Boolean(activeGig?.stolenFrom)}
                        size={22}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2.B ZONA CENTRAL: CAMPO RIVAL -> LÍNEA CENTRAL -> CAMPO JUGADOR */}
            <div className="flex-1 flex flex-col gap-1.5 min-w-0 justify-between">
              {/* FRONTLINE: CAMPO DE BATALLA DEL RIVAL (FIELD) */}
              <div
                data-arrow-anchor="bot-field"
                className="flex-1 rounded-2xl border border-[#FF003C]/25 lg:border-white/5 bg-[#060b14]/60 lg:bg-transparent p-2 pt-3 pb-2 min-h-[120px] sm:min-h-[145px] lg:min-h-[170px] flex items-center relative overflow-x-auto lg:overflow-visible"
              >
                {bot.field.length === 0 && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-mono uppercase tracking-[0.25em] text-gray-600/80">
                    NO RIVAL UNITS
                  </span>
                )}
                <div className="flex items-center gap-2.5 sm:gap-3.5 w-full justify-start lg:justify-center">
                  {bot.field.map((unit) => {
                    const canAttackThisUnit =
                      !isInlineBoardTargeting &&
                      selectedFieldUnit &&
                      canUnitAttack(selectedFieldUnit, p, gameState, 'UNIT') &&
                      (unit.isSpent || selectedFieldUnit.canAttackReadyUnits);
                    const isInlineTargetUnit = isUnitEligibleForInlineTarget(unit, 'bot');
                    const isStagedTargetUnit = stagedTarget?.kind === 'UNIT' && stagedTarget.unitInstanceId === unit.instanceId;
                    const recentColor = recentHighlights[unit.instanceId] || null;

                    return (
                      <div
                        key={unit.instanceId}
                        data-arrow-anchor={unit.instanceId}
                        onMouseEnter={() => {
                          setHoveredCard(unit);
                          setPreviewCard(unit);
                        }}
                        onMouseLeave={() => setHoveredCard(null)}
                        style={{
                          ...(unit.gear?.length ? { marginRight: `${unit.gear.length * 18}px` } : {}),
                          transform: unit.isSpent ? 'rotate(16deg)' : 'rotate(0deg)'
                        }}
                        className="relative transition-all duration-300 flex flex-col items-center justify-center shrink-0 w-18 sm:w-20 md:w-22 lg:w-28 xl:w-32 h-25 sm:h-28 md:h-31 lg:h-39 xl:h-45"
                      >
                        {/* GEARS EQUIPADOS AL RIVAL (Sobresalen por detrás a la derecha estilo carta física) */}
                        {unit.gear && unit.gear.length > 0 && unit.gear.map((g, gIdx) => {
                          const gPow = parseCardPower(g.powerVal || g.power) || 0;
                          return (
                            <div
                              key={g.instanceId || `bot-gear-bg-${gIdx}`}
                              style={{
                                transform: `translateX(${(gIdx + 1) * 18}px)`,
                                zIndex: Math.max(1, 8 - gIdx)
                              }}
                              onMouseEnter={(e) => {
                                e.stopPropagation();
                                setHoveredCard(g);
                                setPreviewCard(g);
                              }}
                              onMouseLeave={() => {
                                setHoveredCard(unit);
                                setPreviewCard(unit);
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectedCard(g);
                              }}
                              onContextMenu={(e) => handleCardRightClick(e, g)}
                              className="absolute inset-0 w-full h-full rounded-md overflow-hidden bg-[#070a10] border-2 border-[#FF003C]/85 shadow-[0_4px_16px_rgba(0,0,0,0.85)] hover:border-[#FCEE0A] hover:brightness-110 transition-all cursor-pointer group pointer-events-auto"
                              title={`Gear equipado en el rival: ${g.name} (${g.powerVal || g.power || 'Gear'}) — Clic para ver`}
                            >
                              {g.image && (
                                <img
                                  src={g.image}
                                  alt={g.name}
                                  className="w-full h-full object-cover object-center opacity-90 group-hover:opacity-100 transition-opacity"
                                />
                              )}
                              {gPow > 0 && (
                                <span className="absolute bottom-1 right-0.5 px-1 py-0.2 bg-[#16070d]/95 border border-[#FF003C] text-white font-mono font-black text-[8px] sm:text-[9px] leading-tight rounded-sm shadow">
                                  +{gPow}
                                </span>
                              )}
                            </div>
                          );
                        })}

                        <motion.div
                          layout
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{
                            opacity: 1,
                            scale: 1,
                            boxShadow: canAttackThisUnit
                              ? [
                                  '0 0 10px rgba(255, 0, 60, 0.5)',
                                  '0 0 25px rgba(255, 0, 60, 0.95)',
                                  '0 0 10px rgba(255, 0, 60, 0.5)'
                                ]
                              : unit.isSpent
                              ? '0 0 12px rgba(255, 0, 60, 0.25)'
                              : '0 0 0px rgba(0,0,0,0)'
                          }}
                          transition={{
                            boxShadow: {
                              repeat: canAttackThisUnit ? Infinity : 0,
                              duration: 1.2
                            }
                          }}
                          whileHover={{ scale: canAttackThisUnit ? 1.08 : 1.04 }}
                          {...getCardTouchZoomHandlers(unit)}
                          onClick={() => {
                            if (wasRecentLongPress()) return;
                            if (isInlineTargetUnit) {
                              clearInvalidTargetAlert();
                              if (isStagedTargetUnit) {
                                confirmInlineStagedTarget({ kind: 'UNIT', unitInstanceId: unit.instanceId, ownerKey: 'bot' });
                              } else {
                                setStagedTarget({ kind: 'UNIT', unitInstanceId: unit.instanceId, ownerKey: 'bot' });
                              }
                              return;
                            }
                            if (isInlineBoardTargeting || pendingGearEquip || pendingManualPayment) {
                              notifyInvalidTarget(getUnitInvalidTargetReason(unit, 'bot'));
                              return;
                            }
                            if (canAttackThisUnit) {
                              clearInvalidTargetAlert();
                              handlePlayerAttack('UNIT', unit.instanceId);
                            } else if (selectedFieldUnit && canUnitAttack(selectedFieldUnit, gameState.player, gameState) && isMyTurn) {
                              const restriction = getUnitAttackRestriction(selectedFieldUnit, gameState.player, gameState, 'UNIT');
                              if (restriction) {
                                notifyInvalidTarget(restriction);
                              } else if (!unit.isSpent && !selectedFieldUnit.canAttackReadyUnits) {
                                notifyInvalidTarget(`"${unit.name}" está LISTA (sin girar). Solo puedes atacar a unidades rivales GIRADAS (Spent) o asaltar sus Gigs.`);
                              } else {
                                notifyInvalidTarget(`"${selectedFieldUnit.name}" no puede atacar a "${unit.name}" en este momento.`);
                              }
                            } else {
                              setInspectedCard(unit);
                            }
                          }}
                          onContextMenu={(e) => handleCardRightClick(e, unit)}
                          style={{
                            clipPath: CYBER_CARD_CLIP,
                            ...(recentColor ? { borderColor: recentColor, boxShadow: `0 0 32px ${recentColor}` } : {})
                          }}
                          className={`w-18 sm:w-20 md:w-22 lg:w-28 xl:w-32 h-25 sm:h-28 md:h-31 lg:h-39 xl:h-45 bg-black rounded-md border-2 transition-all duration-300 cursor-pointer flex flex-col justify-between relative shadow-2xl z-10 overflow-hidden ${
                            isStagedTargetUnit
                              ? 'border-[#FCEE0A] ring-4 ring-[#FCEE0A] shadow-[0_0_30px_rgba(252,238,10,0.95)] scale-105 z-30'
                              : isInlineTargetUnit
                              ? 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_26px_rgba(13,252,235,0.9)] animate-pulse z-20'
                              : activeTargetSel?.actionType === 'TARGET_UNIT'
                              ? 'border-gray-800 opacity-35'
                              : recentColor
                              ? 'ring-2 scale-[1.03] z-20'
                              : canAttackThisUnit
                              ? 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_22px_rgba(13,252,235,0.95)] animate-pulse rotate-[12deg]'
                              : unit.isSpent
                              ? 'border-gray-700 brightness-75 rotate-[14deg]'
                              : 'border-[#FF003C]/80 hover:border-[#FF003C]'
                          }`}
                        >
                          <img
                            src={unit.image}
                            alt={unit.name}
                            className="w-full h-full object-cover object-center"
                          />

                          {/* Icono de escudo limpio en borde izquierdo si tiene Blocker (exacto a capturas) */}
                          {hasKeyword(unit, 'Blocker') && (
                            <div className="pointer-events-none absolute top-1/3 -left-0.5 w-6 h-6 rounded-full bg-[#070a10]/90 border border-[#0dfceb] flex items-center justify-center z-20 shadow-[0_0_10px_rgba(13,252,235,0.6)]">
                              <Shield className="w-3.5 h-3.5 text-[#0dfceb]" />
                            </div>
                          )}

                          {/* Insignia de Poder en vivo (Buff/Debuff + bono pasivo al atacar ej. Saburo +1 / Saul +2) */}
                          {(() => {
                            const pb = getUnitPowerBreakdown(unit);
                            const atkPassive = getAttackPowerBonus(unit, bot);
                            const hasAtkBonus = atkPassive.bonus > 0;
                            if (pb.status === 'base' && !hasAtkBonus) return null;
                            const badgeClass =
                              pb.status === 'debuffed'
                                ? 'bg-[#FF003C] text-white border border-white shadow-[0_0_12px_#FF003C]'
                                : 'bg-[#00FF9C] text-[#070a10] border border-white shadow-[0_0_12px_rgba(0,255,156,0.8)]';
                            return (
                              <>
                                {hasAtkBonus && (
                                  <div
                                    title={`Al atacar: ${atkPassive.notes.join(', ')} (Fuerza atacando: ${pb.currentPower + atkPassive.bonus})`}
                                    className="absolute top-1 right-1 px-1 py-0.5 rounded-sm bg-[#FF003C] text-[#FCEE0A] border border-[#FCEE0A] font-mono font-black text-[8px] leading-none z-20 shadow-[0_0_10px_rgba(255,0,60,0.85)] pointer-events-none"
                                  >
                                    +{atkPassive.bonus} ATK
                                  </div>
                                )}
                                {pb.status !== 'base' && (
                                  <div
                                    title={pb.tooltip}
                                    className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded-sm font-mono font-black text-xs z-20 ${badgeClass}`}
                                  >
                                    {String(pb.currentPower).padStart(2, "0")}
                                  </div>
                                )}
                              </>
                            );
                          })()}

                          {/* Insignias de estado táctico en unidad rival (DEBE ATACAR / CONGELADA) */}
                          {(unit.mustAttackNextTurn || !canUnitBeBlocked(unit, 'bot', gameState) || unit.cannotReadyUntilNextTurn || (typeof unit.cannotReadyUntilTurn === 'number' && gameState.turnNumber < unit.cannotReadyUntilTurn) || unit.cannotAttackUntilNextTurn || (typeof unit.cannotAttackUntilTurn === 'number' && gameState.turnNumber < unit.cannotAttackUntilTurn)) && (
                            <div className="pointer-events-none absolute top-1 left-1 right-1 flex flex-col items-end gap-0.5 z-20">
                              {((typeof unit.cannotReadyUntilTurn === 'number' && gameState.turnNumber < unit.cannotReadyUntilTurn) ||
                                (unit.cannotReadyUntilNextTurn && typeof unit.cannotReadyUntilTurn !== 'number')) && (
                                <span className="px-1 py-0.5 bg-purple-600/95 text-white font-mono font-bold text-[7px] sm:text-[7.5px] uppercase shadow border border-purple-300">
                                  🔒 NO ENDEREZA
                                </span>
                              )}
                              {!canUnitBeBlocked(unit, 'bot', gameState) && !unit.isSpent && (
                                <span className="px-1 py-0.5 bg-cyan-500/95 text-[#070a10] font-mono font-black text-[7px] sm:text-[7.5px] uppercase shadow border border-white/70">
                                  👻 IMBLOQUEABLE
                                </span>
                              )}
                              {unit.mustAttackNextTurn && !unit.isSpent && (
                                <span className="px-1 py-0.5 bg-amber-500 text-black font-mono font-black text-[7px] sm:text-[7.5px] uppercase shadow animate-pulse border border-yellow-200">
                                  💢 DEBE ATACAR
                                </span>
                              )}
                              {((typeof unit.cannotAttackUntilTurn === 'number' && gameState.turnNumber < unit.cannotAttackUntilTurn) ||
                                (unit.cannotAttackUntilNextTurn && typeof unit.cannotAttackUntilTurn !== 'number')) && (
                                <span className="px-1 py-0.5 bg-red-600/95 text-white font-mono font-bold text-[7px] sm:text-[7.5px] uppercase shadow border border-red-300">
                                  🛑 NO ATACA
                                </span>
                              )}
                            </div>
                          )}

                          {/* Sello zZ LAG si acaba de entrar al campo */}
                          {unit.isLagging && !unit.isSpent && (
                            <div className="pointer-events-none absolute inset-0 bg-[#070a10]/45 flex items-center justify-center z-15">
                              <span className="px-1.5 py-0.5 bg-[#070a10]/90 border border-[#0dfceb]/60 text-[#0dfceb] font-mono font-black text-[8px] tracking-widest uppercase shadow">
                                zZ LAG
                              </span>
                            </div>
                          )}

                          {/* Estado: SPENT / OBJETIVO DE ATAQUE */}
                          {unit.isSpent && (
                            <div className="absolute inset-0 bg-black/45 flex items-center justify-center z-20 pointer-events-none">
                              {canAttackThisUnit ? (
                                <span className="px-2 py-0.5 bg-[#0dfceb] text-[#070a10] font-mono font-black text-[9px] uppercase tracking-wider shadow-[0_0_15px_#0dfceb] animate-pulse -rotate-[16deg]">
                                  ⚔️ ATACAR
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 bg-[#070a10]/90 border border-gray-500 text-gray-200 font-mono font-black text-[9px] uppercase tracking-widest shadow -rotate-[16deg]">
                                  SPENT
                                </span>
                              )}
                            </div>
                          )}

                          {/* Píldora compacta de Gear equipado (esquina inferior izquierda) */}
                          {unit.gear && unit.gear.length > 0 && (() => {
                            const totalGPow = unit.gear.reduce((sum, g) => sum + (parseCardPower(g.powerVal || g.power) || 0), 0);
                            return (
                              <div className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-[#FCEE0A] text-[#070a10] font-mono font-black text-[8px] sm:text-[9px] leading-none rounded-sm shadow z-20 flex items-center gap-0.5 pointer-events-none">
                                <span>{totalGPow > 0 ? `⚡ +${totalGPow}` : `🔧 ${unit.gear.length}`}</span>
                              </div>
                            );
                          })()}
                        </motion.div>
                      </div>
                    );
                  })}

                  {/* Slots vacíos de cartas (Rival) */}
                  {Array.from({ length: Math.max(0, 4 - bot.field.length) }).map((_, slotIdx) => (
                    <div
                      key={`bot-slot-${slotIdx}`}
                      className="w-12 sm:w-14 md:w-16 h-17 sm:h-20 md:h-23 rounded-xl border border-[#FF003C]/20 bg-black/25 flex items-center justify-center pointer-events-none shrink-0"
                    />
                  ))}
                </div>
              </div>

              {/* ===============================================================
              2. SEPARADOR CENTRAL LIMPIO (EN DESKTOP LAS FASES ESTÁN ENCIMA DE FINALIZAR TURNO)
             =============================================================== */}
          {/* Desktop: línea divisoria minimalista (+ habilidades activadas ↷ si la unidad seleccionada tiene) */}
          <div className="hidden lg:flex my-0.5 relative items-center justify-center shrink-0 w-full px-4 min-h-[6px]">
            <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-white/15 to-transparent" />
            {selectedFieldUnit && (() => {
              const unitAbilities = [
                ...getCardActivatedAbilities(selectedFieldUnit, 'player', gameState).map((ab) => ({
                  ...ab,
                  _sourceId: selectedFieldUnit.instanceId
                })),
                ...(selectedFieldUnit.gear || []).flatMap((g) =>
                  getCardActivatedAbilities(g, 'player', gameState).map((ab) => ({
                    ...ab,
                    _sourceId: g.instanceId
                  }))
                )
              ];
              if (unitAbilities.length === 0) return null;
              return (
                <div className="absolute z-10 flex items-center gap-1.5 bg-[#070a10]/95 border border-[#0dfceb]/60 px-2.5 py-1 rounded-sm shadow-[0_0_18px_rgba(13,252,235,0.35)]">
                  {unitAbilities.map((ab) => (
                    <button
                      key={`${ab._sourceId}-${ab.id}`}
                      type="button"
                      disabled={!ab.canActivateNow}
                      onClick={() => handleExecuteActivatedAbility(ab._sourceId, ab.id)}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="px-2.5 py-0.5 bg-[#0dfceb] hover:bg-white text-black font-mono font-black text-[11px] uppercase cursor-pointer shadow-[0_0_12px_rgba(13,252,235,0.6)] transition-all disabled:opacity-40 flex items-center gap-1"
                      title={ab.description}
                    >
                      <span>⚡</span>
                      <span>{ab.shortTitle || ab.title}</span>
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>

          {/* Móvil / Tablet: indicador compacto de fases y acciones rápidas (en desktop viven en la columna de Gigs) */}
          <div className="flex lg:hidden my-1 relative items-center justify-center shrink-0 w-full px-2">
            <div className="absolute inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#FCEE0A]/60 to-transparent" />
            <div
              style={{ clipPath: CYBER_CLIP }}
              className="relative z-10 flex flex-wrap items-center justify-center gap-2 bg-[#070a10]/95 border border-[#FCEE0A]/80 px-2.5 py-1 font-mono text-[10px] shadow-[0_0_18px_rgba(252,238,10,0.35)] max-w-full w-fit"
            >
              <span className="text-[#0dfceb] font-black tracking-wider">TURNO {gameState.turnNumber}</span>
              <span
                className={`px-1.5 py-0.5 rounded font-bold ${
                  gameState.pendingGigRoll || gameState.phase === 'START_GIG_SELECT'
                    ? 'bg-[#FCEE0A] text-black font-black animate-pulse'
                    : 'bg-black border border-[#0dfceb]/30 text-gray-400'
                }`}
              >
                {gameState.pendingGigRoll ? '⏳ 1. INICIO' : '✓ 1. INICIO'}
              </span>
              <span className="text-gray-600">➔</span>
              <span
                className={`px-1.5 py-0.5 rounded font-bold flex items-center gap-1 ${
                  isMyTurn && !gameState.pendingGigRoll
                    ? 'bg-[#0dfceb] text-black font-black'
                    : 'bg-black border border-gray-800 text-gray-500'
                }`}
              >
                <Zap className="w-2.5 h-2.5" />
                <span>2. PRINCIPAL</span>
              </span>

              {selectedFieldUnit && (
                <div className="flex items-center gap-1.5">
                  {(() => {
                    const unitAbilities = [
                      ...getCardActivatedAbilities(selectedFieldUnit, 'player', gameState).map((ab) => ({
                        ...ab,
                        _sourceId: selectedFieldUnit.instanceId
                      })),
                      ...(selectedFieldUnit.gear || []).flatMap((g) =>
                        getCardActivatedAbilities(g, 'player', gameState).map((ab) => ({
                          ...ab,
                          _sourceId: g.instanceId
                        }))
                      )
                    ];
                    if (unitAbilities.length === 0) return null;
                    return unitAbilities.map((ab) => (
                      <button
                        key={`mob-${ab._sourceId}-${ab.id}`}
                        type="button"
                        disabled={!ab.canActivateNow}
                        onClick={() => handleExecuteActivatedAbility(ab._sourceId, ab.id)}
                        style={{ clipPath: CYBER_BUTTON }}
                        className="px-2 py-0.5 bg-[#0dfceb] hover:bg-white text-black font-black text-[10px] uppercase cursor-pointer disabled:opacity-40 flex items-center gap-1"
                        title={ab.description}
                      >
                        <span>⚡</span>
                        <span>{ab.shortTitle || ab.title}</span>
                      </button>
                    ));
                  })()}

                  {canUnitAttack(selectedFieldUnit, p, gameState, 'GIGS') && (() => {
                    const atkBonusNow = getAttackPowerBonus(selectedFieldUnit, p);
                    const gigsToStealNow = calculateGigsToSteal((selectedFieldUnit.currentPower || 0) + atkBonusNow.bonus);
                    const hasGigs = bot.gigs.length > 0;
                    return (
                      <button
                        type="button"
                        disabled={!hasGigs}
                        onClick={() => handlePlayerAttack('GIGS', null, [])}
                        style={{ clipPath: CYBER_BUTTON }}
                        className="px-2.5 py-0.5 bg-[#FF003C] hover:bg-[#FCEE0A] hover:text-[#070a10] text-white font-black text-[10px] uppercase animate-pulse cursor-pointer disabled:opacity-40"
                      >
                        {gigsToStealNow > 0
                          ? `⚡ ASALTAR GIGS (${gigsToStealNow})`
                          : '⚡ ASALTAR GIGS (0)'}
                      </button>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

              {/* CAMPO DE BATALLA DEL JUGADOR (FIELD - DROP ZONE PARA DESPLEGAR) */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                  if (!isDragOverField) setIsDragOverField(true);
                }}
                onDragLeave={() => setIsDragOverField(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  const cardId = readDraggedCardId(e);
                  resetDragUiState();
                  if (cardId) {
                    if (cardId.startsWith('legend:')) {
                      const legId = cardId.replace(/^legend:/, '');
                      const leg = (p.legends || []).find((l) => l.instanceId === legId);
                      if (!canLegendDeployToField(leg)) {
                        setHolocall({
                          title: 'NO PUEDE DESPLEGARSE',
                          message: `"${leg?.name || 'Esta Leyenda'}" no tiene la palabra clave "Go Solo" o su coste es (-). No puede desplegarse al campo de batalla.`,
                          characterName: 'VIKTOR // RIPPERDOC',
                          type: 'warning'
                        });
                        return;
                      }
                      handlePlayLegendToFieldAction(legId, true);
                    } else {
                      handlePlayCard(cardId);
                    }
                  }
                }}
                data-arrow-anchor="player-field"
                className={`flex-1 rounded-2xl border transition-all p-2 pt-3 pb-2 min-h-[130px] sm:min-h-[150px] lg:min-h-[175px] flex items-center relative overflow-x-auto lg:overflow-visible ${
                  isDragOverField
                    ? 'border-[#0dfceb] bg-[#0dfceb]/15 shadow-[0_0_35px_rgba(13,252,235,0.45)]'
                    : 'border-[#0dfceb]/25 lg:border-white/5 bg-[#060b14]/60 lg:bg-transparent'
                }`}
              >
                {p.field.length === 0 && (
                  <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[10px] font-mono uppercase tracking-[0.25em] text-gray-600/80">
                    DEPLOY UNITS HERE
                  </span>
                )}
                <div className="flex items-center gap-2.5 sm:gap-3.5 w-full justify-start lg:justify-center">
                  {p.field.map((unit) => {
                    const isSelected = selectedFieldUnit?.instanceId === unit.instanceId;
                    const canAttack = isMyTurn && canUnitAttack(unit, p, gameState);
                    const attackRestriction = (!unit.isSpent && !unit.isLagging) ? getUnitAttackRestriction(unit, p, gameState) : null;
                    const reactionBotAttacker =
                      gameState.pendingReaction?.attackerPlayerKey === 'bot'
                        ? (bot.field || []).find((u) => u.instanceId === gameState.pendingReaction.attackerUnitId)
                        : null;
                    const attackerCanBeBlocked = !reactionBotAttacker || canUnitBeBlocked(reactionBotAttacker, 'bot', gameState);
                    const isEligibleBlocker = Boolean(
                      !gameState.isSpectator &&
                      (!gameState.isPvp || hasPvpAuthority) &&
                      gameState.pendingReaction &&
                      gameState.pendingReaction.attackerPlayerKey === 'bot' &&
                      gameState.pendingReaction.blockerUnitId !== unit.instanceId &&
                      attackerCanBeBlocked &&
                      !unit.isSpent &&
                      !unit.cannotBlock &&
                      !unit.cannotBlockThisTurn &&
                      hasKeyword(unit, 'Blocker')
                    );
                    const isCurrentBlocker = Boolean(
                      gameState.pendingReaction &&
                      gameState.pendingReaction.blockerUnitId === unit.instanceId
                    );
                    const isGearEquipTarget = Boolean(pendingGearEquip);
                    const isStagedGearTarget = pendingGearEquip?.stagedTargetId === unit.instanceId;
                    const isInlineTargetUnit = isUnitEligibleForInlineTarget(unit, 'player') || isGearEquipTarget;
                    const isStagedTargetUnit = (stagedTarget?.kind === 'UNIT' && stagedTarget.unitInstanceId === unit.instanceId) || isStagedGearTarget;
                    const recentColor = recentHighlights[unit.instanceId] || null;

                    return (
                      <div
                        key={unit.instanceId}
                        data-arrow-anchor={unit.instanceId}
                        onMouseEnter={() => {
                          setHoveredCard(unit);
                          setPreviewCard(unit);
                        }}
                        onMouseLeave={() => setHoveredCard(null)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const draggedCardId = readDraggedCardId(e);
                          resetDragUiState();
                          if (draggedCardId && !draggedCardId.startsWith('legend:')) {
                            handlePlayCard(draggedCardId, unit.instanceId);
                          }
                        }}
                        style={{
                          ...(unit.gear?.length ? { marginRight: `${unit.gear.length * 18}px` } : {}),
                          transform: unit.isSpent ? 'rotate(16deg)' : 'rotate(0deg)'
                        }}
                        className="relative transition-all duration-300 flex flex-col items-center justify-center shrink-0 w-18 sm:w-20 md:w-22 lg:w-28 xl:w-32 h-25 sm:h-28 md:h-31 lg:h-39 xl:h-45"
                      >
                        {/* GEARS EQUIPADOS AL JUGADOR (Sobresalen por detrás a la derecha estilo carta física) */}
                        {unit.gear && unit.gear.length > 0 && unit.gear.map((g, gIdx) => {
                          const gPow = parseCardPower(g.powerVal || g.power) || 0;
                          return (
                            <div
                              key={g.instanceId || `player-gear-bg-${gIdx}`}
                              style={{
                                transform: `translateX(${(gIdx + 1) * 18}px)`,
                                zIndex: Math.max(1, 8 - gIdx)
                              }}
                              onMouseEnter={(e) => {
                                e.stopPropagation();
                                setHoveredCard(g);
                                setPreviewCard(g);
                              }}
                              onMouseLeave={() => {
                                setHoveredCard(unit);
                                setPreviewCard(unit);
                              }}
                              onClick={(e) => {
                                e.stopPropagation();
                                const inReact = inMyReactionWindow;
                                const hasGearAct = getCardActivatedAbilities(g, 'player', gameState).length > 0;
                                if (hasGearAct && (isMyTurn || inReact)) {
                                  setUnitActionMenuId((prev) => (prev === unit.instanceId ? null : unit.instanceId));
                                  return;
                                }
                                setInspectedCard(g);
                              }}
                              onContextMenu={(e) => handleCardRightClick(e, g)}
                              className="absolute inset-0 w-full h-full rounded-md overflow-hidden bg-[#070a10] border-2 border-[#FF003C]/85 shadow-[0_4px_18px_rgba(0,0,0,0.85)] hover:border-[#FCEE0A] hover:brightness-110 transition-all cursor-pointer group pointer-events-auto"
                              title={`Gear equipado: ${g.name} (${g.powerVal || g.power || 'Gear'}) — Clic para usar o inspeccionar`}
                            >
                              {g.image && (
                                <img
                                  src={g.image}
                                  alt={g.name}
                                  className="w-full h-full object-cover object-center opacity-90 group-hover:opacity-100 transition-opacity"
                                />
                              )}
                              {gPow > 0 && (
                                <span className="absolute bottom-1 right-0.5 px-1 py-0.2 bg-[#16070d]/95 border border-[#FF003C] text-white font-mono font-black text-[8px] sm:text-[9px] leading-tight rounded-sm shadow">
                                  +{gPow}
                                </span>
                              )}
                            </div>
                          );
                        })}

                        <motion.div
                          layout
                          initial={{ opacity: 0, scale: 0.8 }}
                          animate={{
                            opacity: 1,
                            scale: 1,
                            boxShadow: isCurrentBlocker
                              ? '0 0 30px rgba(13, 252, 235, 0.95), inset 0 0 15px rgba(13, 252, 235, 0.4)'
                              : isEligibleBlocker
                              ? [
                                  '0 0 10px rgba(13, 252, 235, 0.5)',
                                  '0 0 25px rgba(13, 252, 235, 0.95)',
                                  '0 0 10px rgba(13, 252, 235, 0.5)'
                                ]
                              : isSelected
                              ? '0 0 30px rgba(252, 238, 10, 0.95), inset 0 0 15px rgba(252, 238, 10, 0.4)'
                              : canAttack
                              ? [
                                  '0 0 10px rgba(13, 252, 235, 0.4)',
                                  '0 0 25px rgba(252, 238, 10, 0.85)',
                                  '0 0 10px rgba(13, 252, 235, 0.4)'
                                ]
                              : unit.isSpent
                              ? '0 0 15px rgba(13, 252, 235, 0.25)'
                              : '0 0 0px rgba(0,0,0,0)'
                          }}
                          transition={{
                            boxShadow: {
                              repeat: (canAttack && !isSelected) || isEligibleBlocker ? Infinity : 0,
                              duration: 1.8,
                              ease: 'easeInOut'
                            }
                          }}
                          whileHover={{ scale: canAttack || isEligibleBlocker ? 1.08 : 1.03, y: -3 }}
                          onClick={() => {
                            if (wasRecentLongPress()) return;
                            if (isGearEquipTarget) {
                              clearInvalidTargetAlert();
                              if (isStagedGearTarget) {
                                const { cardInstanceId } = pendingGearEquip;
                                setPendingGearEquip(null);
                                handlePlayCard(cardInstanceId, unit.instanceId);
                              } else {
                                setPendingGearEquip((prev) => (prev ? { ...prev, stagedTargetId: unit.instanceId } : null));
                              }
                              return;
                            }
                            if (isInlineTargetUnit) {
                              clearInvalidTargetAlert();
                              if (isStagedTargetUnit) {
                                confirmInlineStagedTarget({ kind: 'UNIT', unitInstanceId: unit.instanceId, ownerKey: 'player' });
                              } else {
                                setStagedTarget({ kind: 'UNIT', unitInstanceId: unit.instanceId, ownerKey: 'player' });
                              }
                              return;
                            }
                            if (isInlineBoardTargeting || pendingManualPayment) {
                              notifyInvalidTarget(getUnitInvalidTargetReason(unit, 'player'));
                              return;
                            }
                            if (inMyReactionWindow) {
                              if (isEligibleBlocker || isCurrentBlocker) {
                                handleSelectBlocker(unit.instanceId);
                                return;
                              }
                            }
                            const ownUnitAbilities = getCardActivatedAbilities(unit, 'player', gameState);
                            const ownGearAbilities = (unit.gear || []).flatMap((g) =>
                              getCardActivatedAbilities(g, 'player', gameState)
                            );
                            const hasAnyUnitAbility = ownUnitAbilities.length + ownGearAbilities.length > 0;

                            const inReactionWin = inMyReactionWindow;
                            if ((isMyTurn && (hasAnyUnitAbility || !canAttack)) || (inReactionWin && hasAnyUnitAbility)) {
                              setSelectedFieldUnit(null);
                              setUnitActionMenuId((prev) => (prev === unit.instanceId ? null : unit.instanceId));
                            } else if (canAttack) {
                              setUnitActionMenuId(null);
                              setSelectedFieldUnit(isSelected ? null : unit);
                            } else {
                              setInspectedCard(unit);
                            }
                          }}
                          {...getCardTouchZoomHandlers(unit)}
                          onContextMenu={(e) => handleCardRightClick(e, unit)}
                          style={{
                            clipPath: CYBER_CARD_CLIP,
                            ...(recentColor ? { borderColor: recentColor, boxShadow: `0 0 32px ${recentColor}` } : {})
                          }}
                          className={`w-18 sm:w-20 md:w-22 lg:w-28 xl:w-32 h-25 sm:h-28 md:h-31 lg:h-39 xl:h-45 bg-black rounded-md border-2 transition-all duration-300 cursor-pointer flex flex-col justify-between relative z-10 shadow-2xl overflow-hidden ${
                            isStagedTargetUnit
                              ? 'border-[#FCEE0A] ring-4 ring-[#FCEE0A] shadow-[0_0_30px_rgba(252,238,10,0.95)] scale-105 z-30'
                              : isInlineTargetUnit
                              ? 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_26px_rgba(13,252,235,0.9)] animate-pulse z-20'
                              : activeTargetSel?.actionType === 'TARGET_UNIT'
                              ? 'border-gray-800 opacity-35'
                              : recentColor
                              ? 'ring-2 scale-[1.03] z-20'
                              : isCurrentBlocker
                              ? 'border-[#0dfceb] ring-4 ring-[#0dfceb] -translate-y-2 scale-105'
                              : isEligibleBlocker
                              ? 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_24px_rgba(13,252,235,0.8)] animate-pulse hover:border-white'
                              : isSelected || unitActionMenuId === unit.instanceId
                              ? 'border-[#FCEE0A] ring-2 ring-[#FCEE0A] -translate-y-2 scale-105 z-20'
                              : canAttack
                              ? 'border-[#0dfceb] hover:border-[#FCEE0A]'
                              : unit.isSpent
                              ? 'border-gray-700 brightness-75 rotate-[14deg]'
                              : 'border-gray-800'
                          }`}
                        >
                          <img
                            src={unit.image}
                            alt={unit.name}
                            className="w-full h-full object-cover object-center"
                          />

                          {/* Badges de Palabras Clave Oficiales (Jugador) */}
                          <div className="absolute top-1 left-1 flex flex-col gap-0.5 z-10 pointer-events-none">
                            {isCurrentBlocker && (
                              <span className="px-1 py-0.5 bg-[#0dfceb] text-black font-mono font-black text-[7px] sm:text-[8px] uppercase shadow animate-bounce">
                                🛡️ BLOQUEANDO
                              </span>
                            )}
                            {isEligibleBlocker && !isCurrentBlocker && (
                              <span className="px-1 py-0.5 bg-[#0dfceb] text-black font-mono font-black text-[7px] sm:text-[8px] uppercase shadow">
                                🛡️ CLIC BLOQUEO
                              </span>
                            )}
                            {hasKeyword(unit, 'Blocker') && !isCurrentBlocker && !isEligibleBlocker && (
                              <span className="w-6 h-6 rounded-full bg-[#070a10]/90 border border-[#0dfceb] flex items-center justify-center shadow-[0_0_10px_rgba(13,252,235,0.5)]">
                                <Shield className="w-3.5 h-3.5 text-[#0dfceb]" />
                              </span>
                            )}
                            {!canUnitBeBlocked(unit, 'player', gameState) && !unit.isSpent && (
                              <span className="px-1 py-0.5 bg-cyan-400 text-[#070a10] font-mono font-black text-[7px] sm:text-[7.5px] uppercase shadow-[0_0_10px_#0dfceb] border border-white">
                                👻 IMBLOQUEABLE
                              </span>
                            )}
                            {unit.cannotBeDefeatedThisTurn && (
                              <span className="px-1 py-0.5 bg-[#0dfceb] text-[#070a10] font-mono font-black text-[7px] sm:text-[7.5px] uppercase shadow-[0_0_10px_#0dfceb] border border-white">
                                🛡️ INMUNE
                              </span>
                            )}
                            {unit.mustAttackNextTurn && !unit.isSpent && (
                              <span className="px-1 py-0.5 bg-amber-500 text-black font-mono font-black text-[7px] sm:text-[7.5px] uppercase shadow animate-pulse border border-yellow-200">
                                💢 DEBE ATACAR
                              </span>
                            )}
                            {attackRestriction && !unit.isSpent && !unit.isLagging && (
                              <span className="px-1 py-0.5 bg-red-600/90 text-white font-mono font-bold text-[7px] sm:text-[7.5px] uppercase shadow tracking-wider border border-red-400">
                                🚫 NO ATACA
                              </span>
                            )}
                          </div>

                          {/* Sello visual zZ LAG centrado sobre la unidad */}
                          {unit.isLagging && !unit.isSpent && (
                            <div className="pointer-events-none absolute inset-0 bg-[#070a10]/50 flex items-center justify-center z-15">
                              <span className="px-1.5 py-0.5 bg-[#070a10]/90 border border-[#0dfceb]/70 text-[#0dfceb] font-mono font-black text-[9px] tracking-widest uppercase shadow-[0_0_10px_rgba(13,252,235,0.45)]">
                                zZ LAG
                              </span>
                            </div>
                          )}

                          {/* Sello visual NO ATTACK centrado sobre unidades que no pueden atacar (exacto al vídeo) */}
                          {attackRestriction && !unit.isSpent && !unit.isLagging && (
                            <div className="pointer-events-none absolute inset-0 bg-[#070a10]/45 flex items-center justify-center z-15">
                              <span className="px-1.5 py-0.5 bg-[#070a10]/92 border border-[#FF003C]/80 text-white font-mono font-black text-[8.5px] tracking-wider uppercase shadow-[0_0_12px_rgba(255,0,60,0.45)]">
                                🚫 NO ATTACK
                              </span>
                            </div>
                          )}

                          {/* Píldora compacta de Gear equipado (esquina inferior izquierda, estilo Minotaur +2) */}
                          {unit.gear && unit.gear.length > 0 && (() => {
                            const totalGPow = unit.gear.reduce((sum, g) => sum + (parseCardPower(g.powerVal || g.power) || 0), 0);
                            return (
                              <div className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-[#FCEE0A] text-[#070a10] font-mono font-black text-[8px] sm:text-[9px] leading-none rounded-sm shadow z-20 flex items-center gap-0.5 pointer-events-none">
                                <span>{totalGPow > 0 ? `⚡ +${totalGPow}` : `🔧 ${unit.gear.length}`}</span>
                              </div>
                            );
                          })()}

                          {/* Insignia de Poder en vivo (Buff/Debuff + bono pasivo al atacar ej. Saburo +1 / Saul +2) */}
                          {(() => {
                            const pb = getUnitPowerBreakdown(unit);
                            const atkPassive = getAttackPowerBonus(unit, p);
                            const hasAtkBonus = atkPassive.bonus > 0;
                            if (pb.status === 'base' && !hasAtkBonus) return null;
                            const badgeClass =
                              pb.status === 'debuffed'
                                ? 'bg-[#FF003C] text-white border border-white shadow-[0_0_12px_#FF003C]'
                                : 'bg-[#00FF9C] text-[#070a10] border border-white shadow-[0_0_12px_rgba(0,255,156,0.8)]';
                            return (
                              <>
                                {hasAtkBonus && (
                                  <div
                                    title={`Al atacar: ${atkPassive.notes.join(', ')} (Fuerza atacando: ${pb.currentPower + atkPassive.bonus})`}
                                    className="absolute top-1 right-1 px-1 py-0.5 rounded-sm bg-[#FF003C] text-[#FCEE0A] border border-[#FCEE0A] font-mono font-black text-[8px] leading-none z-20 shadow-[0_0_10px_rgba(255,0,60,0.85)] pointer-events-none"
                                  >
                                    +{atkPassive.bonus} ATK
                                  </div>
                                )}
                                {pb.status !== 'base' && (
                                  <div
                                    title={pb.tooltip}
                                    className={`absolute bottom-1 right-1 px-1.5 py-0.5 rounded-sm font-mono font-black text-xs z-20 ${badgeClass}`}
                                  >
                                    {String(pb.currentPower).padStart(2, "0")}
                                  </div>
                                )}
                              </>
                            );
                          })()}

                          {/* Estado: SPENT */}
                          {unit.isSpent && (
                            <div className="absolute inset-0 bg-black/45 flex items-center justify-center z-20 pointer-events-none">
                              <span className="px-2 py-0.5 bg-[#070a10]/90 border border-gray-500 text-gray-200 font-mono font-black text-[9px] uppercase tracking-widest shadow -rotate-[16deg]">
                                SPENT
                              </span>
                            </div>
                          )}
                        </motion.div>
                      </div>
                    );
                  })}

                  {/* Slots vacíos de cartas (diseño idéntico al playmat de referencia) */}
                  {Array.from({ length: Math.max(0, 4 - p.field.length) }).map((_, slotIdx) => (
                    <div
                      key={`p-slot-${slotIdx}`}
                      className="w-13 sm:w-15 md:w-18 lg:w-20 h-18 sm:h-22 md:h-25 lg:h-28 rounded-xl border border-[#0dfceb]/20 bg-black/25 flex items-center justify-center pointer-events-none shrink-0"
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* 2.C COLUMNA FLANCO DERECHO: DADOS GIG RIVAL (SOLO MÓVIL/TABLET) */}
            <div
              style={{ clipPath: CYBER_CLIP }}
              className="flex lg:hidden bg-[#070a10]/95 border border-[#FF003C]/40 rounded-xl p-1 sm:p-1.5 items-center gap-1 shadow-[0_0_15px_rgba(255,0,60,0.2)] select-none shrink-0"
            >
              {/* Pila vertical de los 6 dados rivales: D20, D12, D10, D8, D6, D4 */}
              <div className="flex flex-col items-center justify-between h-full gap-1 py-0.5">
                {['d20', 'd12', 'd10', 'd8', 'd6', 'd4'].map((d) => {
                  const activeGig = bot.gigs.find((g) => g.die.toLowerCase() === d);
                  const isWaiting = bot.fixerDice.includes(d);

                  return (
                    <div
                      key={d}
                      onClick={() => {
                        const activeIdx = activeGig ? (bot.gigs || []).indexOf(activeGig) : -1;
                        if (activeGig && isInlineBoardTargeting && isGigEligibleForInlineTarget('bot', activeGig, activeIdx)) {
                          const nextSpec = {
                            kind: 'GIG',
                            owner: 'bot',
                            die: d,
                            value: activeGig.value,
                            gigIndex: activeIdx,
                            maxFace: getGigMaxFace(activeGig)
                          };
                          setStagedTarget(nextSpec);
                          confirmInlineStagedTarget(nextSpec);
                        } else if (canAttackGigs && activeGig) {
                          handleStealSpecificDie(d);
                        }
                      }}
                      className={`transition-all duration-150 rounded ${
                        canAttackGigs && activeGig
                          ? 'cursor-pointer hover:scale-125 ring-2 ring-[#FF003C] hover:ring-[#FCEE0A] p-0.5 animate-pulse'
                          : activeGig
                          ? 'cursor-pointer hover:scale-115 drop-shadow-[0_0_8px_rgba(255,0,60,0.6)]'
                          : ''
                      }`}
                      title={
                        activeGig
                          ? `Dado ${d.toUpperCase()} del Rival (Valor: ${activeGig.value}) - ${canAttackGigs ? '¡Clic para robar este dado!' : 'Activo'}`
                          : isWaiting
                          ? `Dado ${d.toUpperCase()} del rival en reserva`
                          : `Dado ${d.toUpperCase()} del rival`
                      }
                    >
                      <PolyhedralDie
                        type={d}
                        value={activeGig ? activeGig.value : null}
                        isWaiting={isWaiting}
                        isStolen={Boolean(activeGig?.stolenFrom)}
                        colorScheme="red"
                        size={22}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Texto vertical rotado en el lateral derecho */}
              <div
                className="text-[7.5px] sm:text-[8.5px] font-mono font-bold text-[#FF003C] uppercase tracking-wider select-none py-1 flex items-center justify-center shrink-0"
                style={{ writingMode: 'vertical-rl' }}
              >
                <span>• DADOS GIG RIVAL (D4 A D20) • {bot.gigs.length} ACTIVOS</span>
              </div>
            </div>

            {/* 2.D COLUMNA DERECHA EXTREMA: DECK RIVAL Y TU MAZO (SOLO MÓVIL/TABLET) */}
            <div className="flex lg:hidden flex-col justify-between gap-1.5 sm:gap-2 shrink-0 w-13 sm:w-16 md:w-18">
              {/* DECK RIVAL (MAZO CON REVERSO AMARILLO OFICIAL Y CONTADOR NEÓN) */}
              <div
                onMouseEnter={() => setHoveredCard(makeDeckBackPreview('DECK RIVAL', bot.deck.length))}
                onMouseLeave={() => setHoveredCard(null)}
                style={{ clipPath: CYBER_CLIP }}
                className="relative w-full aspect-[5/7] rounded-xl overflow-hidden border-2 border-[#FF003C]/50 bg-[#070a10] shadow-md select-none group transition-transform hover:scale-105 cursor-pointer"
                title={`Mazo del Rival (Deck): ${bot.deck.length} cartas restantes`}
              >
                <img
                  src="/images/back_normal.png"
                  alt="Mazo Rival"
                  className="w-full h-full object-cover pointer-events-none opacity-90"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(45deg, #000 0, #000 2px, transparent 0, transparent 6px)'
                  }}
                />
                <div className="absolute top-1 left-1 px-1 py-0.2 bg-black/90 text-[#FF003C] font-mono font-black text-[6px] sm:text-[7px] uppercase tracking-wider rounded border border-[#FF003C]/40">
                  DECK RIVAL
                </div>
                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/90 text-[#39FF14] border border-[#39FF14]/50 font-mono font-black text-[10px] sm:text-xs rounded shadow-[0_0_8px_rgba(57,255,20,0.6)]">
                  {bot.deck.length}
                </div>
              </div>
              {/* DECK JUGADOR (MAZO CON REVERSO AMARILLO OFICIAL Y CONTADOR NEÓN) */}
              <div
                onMouseEnter={() => setHoveredCard(makeDeckBackPreview('TU MAZO', p.deck.length))}
                onMouseLeave={() => setHoveredCard(null)}
                style={{ clipPath: CYBER_CLIP }}
                className="relative w-full aspect-[5/7] rounded-xl overflow-hidden border-2 border-[#0dfceb]/50 bg-[#070a10] shadow-md select-none group transition-transform hover:scale-105 cursor-pointer"
                title={`Tu Mazo (Deck): ${p.deck.length} cartas restantes`}
              >
                <img
                  src="/images/back_normal.png"
                  alt="Tu Mazo"
                  className="w-full h-full object-cover pointer-events-none opacity-90"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
                <div
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(45deg, #000 0, #000 2px, transparent 0, transparent 6px)'
                  }}
                />
                <div className="absolute top-1 left-1 px-1 py-0.2 bg-black/90 text-[#FCEE0A] font-mono font-black text-[6px] sm:text-[7px] uppercase tracking-wider rounded border border-[#FCEE0A]/40">
                  TU MAZO
                </div>
                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/90 text-[#39FF14] border border-[#39FF14]/50 font-mono font-black text-[10px] sm:text-xs rounded shadow-[0_0_8px_rgba(57,255,20,0.6)]">
                  {p.deck.length}
                </div>
              </div>
            </div>
          </div>

          {/* ===============================================================
              3. SECCIÓN INFERIOR: TAPETE DEL JUGADOR (TÚ)
              - Barra de Gigs del Jugador con Street Cred
              - Backline: Leyendas (3 slots a la izquierda) + Zona de Eddies (a la derecha)
              - Columna Derecha: Trash del Jugador
             =============================================================== */}
          <div className="flex gap-2 sm:gap-3 w-full items-stretch">
            {/* 3.A ZONA CENTRAL DEL JUGADOR: GIGS -> BACKLINE (LEYENDAS + EDDIES) */}
            <div className="flex-1 flex flex-col gap-1.5 min-w-0">
              {/* BARRA DE GIGS DEL JUGADOR (SOLO MÓVIL/TABLET) */}
              <div
                data-arrow-anchor="player-gigs"
                className={`lg:hidden px-3 py-1 rounded-xl bg-[#070a10] border transition-all flex items-center justify-between ${
                  gameState?.pendingReaction?.attackerPlayerKey === 'bot' && gameState.pendingReaction.targetType === 'GIGS' && !gameState.pendingReaction.blockerUnitId
                    ? 'border-[#FF003C] bg-[#FF003C]/10 shadow-[0_0_24px_rgba(255,0,60,0.45)]'
                    : 'border-[#0dfceb]/35'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#0dfceb] uppercase tracking-wider flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#0dfceb] animate-pulse" />
                    <span>TUS GIGS ({p.gigs.length}/7):</span>
                  </span>
                  <span className="text-[9px] font-mono text-gray-400 hidden sm:inline">
                    {p.gigs.length >= 7
                      ? '¡7 GIGS ALCANZADOS! ¡VICTORIA!'
                      : `Consigue ${7 - p.gigs.length} más para ganar la partida`}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {p.gigs.length === 0 ? (
                    <span className="text-[10px] font-mono text-gray-500 italic">
                      Sin Gigs en juego aún (tira un dado al inicio del turno)
                    </span>
                  ) : (
                    p.gigs.map((gig, idx) => (
                      <div
                        key={idx}
                        className={`transition-transform hover:scale-110 ${gig.stolenFrom ? 'ring-2 ring-[#a855f7] bg-[#a855f7]/15 rounded p-0.5 shadow-[0_0_12px_rgba(168,85,247,0.7)]' : ''}`}
                        title={`Dado ${gig.die.toUpperCase()} (Valor: ${gig.value})${gig.stolenFrom ? ' - ¡Robado al Rival!' : ''}`}
                      >
                        <CyberDieShape
                          dieType={gig.die}
                          value={gig.value}
                          size={34}
                          color={gig.stolenFrom ? '#c084fc' : gig.rolledAtTurn === gameState.turnNumber ? '#FCEE0A' : '#0dfceb'}
                          selected={Boolean(gig.rolledAtTurn === gameState.turnNumber || gig.stolenFrom)}
                          showProgressBar
                        />
                      </div>
                    ))
                  )}
                  <span className="text-xs font-mono font-black text-[#FCEE0A] ml-1.5">
                    ⭐ {playerStreetCred}
                  </span>
                </div>
              </div>

              {/* FILA INFERIOR (BACKLINE): LEYENDAS + EDDIES + BOTÓN "+" (SE ILUMINA EN CIAN AL PAGAR EN MODO MANUAL) */}
              <div className={`h-16 sm:h-18 lg:h-24 xl:h-26 flex gap-2 lg:gap-3 items-center justify-start lg:justify-center w-full transition-all ${pendingManualPayment ? "ring-2 ring-[#0dfceb] bg-[#0dfceb]/10 shadow-[0_0_34px_rgba(13,252,235,0.65)] rounded-xl px-2 py-1 relative z-45" : ""}`}>
                {/* 1. LEYENDAS JUGADOR (3 SLOTS) */}
                <div className={`rounded-2xl lg:rounded-none border border-[#0dfceb]/30 lg:border-0 bg-[#060b14]/80 lg:bg-transparent p-1.5 lg:p-0 flex items-center justify-center gap-1.5 sm:gap-2 lg:gap-2.5 shrink-0 ${
                  legendMenuId ? 'relative z-40' : ''
                }`}>
                  {p.legends.map((leg, i) => {
                    const isTurn1Penalty = leg.isSpent && gameState.turnNumber === 1 && i < 2;
                    const isMenuOpen = legendMenuId === leg.instanceId;
                    const legRiotTax = getRivalRiotShieldCount(gameState, 'player') * 2;
                    const legCost = getGoSoloEffectiveCost(gameState, 'player', leg, true);
                    const hasGoSoloKw = hasKeyword(leg, 'Go Solo');
                    const canDeploy = canLegendDeployToField(leg);

                    if (leg.isOnField) {
                      return (
                        <div
                          key={leg.instanceId || i}
                          onClick={() => {
                            const u = (p.field || []).find(
                              (unit) => unit.legendInstanceId === leg.instanceId || unit.instanceId === leg.unitInstanceId
                            );
                            if (u) {
                              setSelectedFieldUnit(u);
                              setInspectedCard(u);
                            }
                          }}
                          className="w-10 sm:w-11 md:w-12 lg:w-14 h-14 sm:h-16 md:h-18 lg:h-20 rounded-lg border-2 border-dashed border-[#0dfceb] bg-[#0dfceb]/10 flex flex-col items-center justify-center p-1 text-center cursor-pointer relative overflow-hidden group hover:border-[#FCEE0A] transition-all shadow-[0_0_12px_rgba(13,252,235,0.3)]"
                          title="Tu Leyenda está combatiendo en el campo de batalla como Unidad (Go Solo)"
                        >
                          <div className="absolute inset-0 bg-cover bg-center opacity-25 filter grayscale" style={{ backgroundImage: `url(${leg.image})` }} />
                          <span className="text-base sm:text-lg animate-pulse z-10">🔥</span>
                          <span className="text-[7px] sm:text-[8px] font-black text-[#0dfceb] group-hover:text-[#FCEE0A] uppercase leading-tight font-mono z-10">
                            GO SOLO<br />EN CAMPO
                          </span>
                        </div>
                      );
                    }

                    if (leg.isRemovedFromGame) {
                      return (
                        <div
                          key={leg.instanceId || i}
                          className="w-10 sm:w-11 md:w-12 lg:w-14 h-14 sm:h-16 md:h-18 lg:h-20 rounded-lg border border-dashed border-gray-700 bg-black/60 flex flex-col items-center justify-center p-1 text-center select-none opacity-50 relative overflow-hidden"
                          title="Leyenda eliminada de la partida (Removed from the game)"
                        >
                          <div className="absolute inset-0 bg-cover bg-center opacity-10 filter grayscale" style={{ backgroundImage: `url(${leg.image})` }} />
                          <span className="text-sm text-gray-500 z-10">🚫</span>
                          <span className="text-[6.5px] font-bold text-gray-400 uppercase leading-tight font-mono z-10">
                            ELIMINADA<br />EXILIO
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={leg.instanceId || i}
                        data-legend-slot="true"
                        className={`relative flex flex-col items-center ${
                          isMenuOpen ? 'z-50' : ''
                        }`}
                      >
                        {/* VENTANA FLOTANTE PEQUEÑA ENCIMA DE LA LEYENDA (ELECCIÓN HACER CALL O SACAR EDDIE) */}
                        {isMenuOpen && (
                          <div
                            ref={legendMenuRef}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => e.stopPropagation()}
                            style={{ clipPath: CYBER_CLIP }}
                            className={`absolute bottom-[calc(100%+8px)] ${
                              i === 0
                                ? 'left-0'
                                : i === 2
                                ? 'right-0'
                                : 'left-1/2 -translate-x-1/2'
                            } z-50 w-56 sm:w-64 bg-[#070a10]/98 border-2 border-[#0dfceb] p-3 shadow-[0_0_35px_rgba(13,252,235,0.7)] backdrop-blur-md font-mono select-none`}
                          >
                            {/* Cabecera del Popover */}
                            <div className="flex items-center justify-between pb-1 mb-2 border-b border-[#0dfceb]/30 text-[9px]">
                              <span className="font-black uppercase text-[#0dfceb] tracking-wider truncate max-w-[140px]">
                                {leg.isFaceUp ? (leg.name || 'LEYENDA') : `LEYENDA #${i + 1} (BOCA ABAJO)`}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLegendMenuId(null);
                                }}
                                className="text-gray-400 hover:text-white px-1 font-bold cursor-pointer"
                                title="Cerrar"
                              >
                                ✕
                              </button>
                            </div>

                            {/* Opción 1: HACER CALL // DAR LA VUELTA */}
                            {!leg.isFaceUp && (
                              <button
                                type="button"
                                disabled={p.hasCalledLegendThisTurn}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLegendMenuId(null);
                                  handleCallLegendAction(leg.instanceId);
                                }}
                                className={`w-full py-2 px-2.5 mb-1.5 text-left flex items-center justify-between rounded text-[10px] sm:text-[11px] font-black uppercase transition-all ${
                                  p.hasCalledLegendThisTurn
                                    ? 'bg-gray-900 text-gray-500 border border-gray-800 cursor-not-allowed opacity-60'
                                    : availableEddies > 0
                                    ? 'bg-[#0dfceb] text-black border border-[#0dfceb] shadow-[0_0_15px_rgba(13,252,235,0.6)] cursor-pointer hover:bg-white hover:scale-[1.02]'
                                    : 'bg-[#0dfceb]/25 hover:bg-[#0dfceb] text-[#0dfceb] hover:text-black border border-[#0dfceb]/70 shadow-[0_0_10px_rgba(13,252,235,0.3)] cursor-pointer hover:scale-[1.02]'
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span>👑</span>
                                  <span>HACER CALL (DAR LA VUELTA)</span>
                                </span>
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                  availableEddies > 0 ? 'bg-black text-[#0dfceb]' : 'bg-black/60 text-[#0dfceb]'
                                }`}>
                                  1 €$
                                </span>
                              </button>
                            )}

                            {/* Mensaje de límite de 1 Call por turno */}
                            {!leg.isFaceUp && p.hasCalledLegendThisTurn && (
                              <div className="text-[8px] text-[#FF003C] font-mono text-center pb-1">
                                Ya has llamado a 1 Leyenda este turno (límite: 1/turno).
                              </div>
                            )}

                            {/* Habilidades de Leyenda y Gears equipados activadas (↷) */}
                            {leg.isFaceUp && !leg.isSpent && (() => {
                              const legAbilities = [
                                ...getCardActivatedAbilities(leg, 'player', gameState).map((ab) => ({
                                  ...ab,
                                  _isGear: false,
                                  _sourceId: leg.instanceId
                                })),
                                ...(leg.gear || []).flatMap((g) =>
                                  getCardActivatedAbilities(g, 'player', gameState).map((ab) => ({
                                    ...ab,
                                    _isGear: true,
                                    _sourceId: g.instanceId
                                  }))
                                )
                              ];
                              if (legAbilities.length === 0) return null;
                              return (
                                <div className="flex flex-col gap-1 mb-1.5">
                                  {legAbilities.map((ab) => (
                                    <button
                                      key={`${ab._sourceId}-${ab.id}`}
                                      type="button"
                                      disabled={!ab.canActivateNow}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setLegendMenuId(null);
                                        const inReactionWin = inMyReactionWindow;
                                        if (ab._isGear) {
                                          handleExecuteActivatedAbility(ab._sourceId, ab.id, inReactionWin);
                                        } else {
                                          handleActivateLegendAbility(leg.instanceId, ab.id, inReactionWin);
                                        }
                                      }}
                                      title={ab.description}
                                      className={`w-full py-1.5 px-2 text-left flex flex-col rounded text-[10px] font-black uppercase transition-all border ${
                                        !ab.canActivateNow
                                          ? 'bg-gray-900/80 text-gray-500 border-gray-800 cursor-not-allowed opacity-60'
                                          : 'bg-[#0dfceb]/20 hover:bg-[#0dfceb] text-[#0dfceb] hover:text-black border-[#0dfceb]/60 shadow-[0_0_12px_rgba(13,252,235,0.3)] cursor-pointer hover:scale-[1.02]'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between w-full">
                                        <span className="flex items-center gap-1.5 truncate max-w-[80%]">
                                          <span>⚡</span>
                                          <span className="truncate">{ab.title}</span>
                                        </span>
                                        <span className="text-[9px] font-bold px-1 py-0.2 bg-black/60 rounded text-[#0dfceb]">
                                          {ab.costEddie > 0 ? (ab.costEddie + ' €$') : '↷'}
                                        </span>
                                      </div>
                                      {ab.disabledReason && !ab.canActivateNow && (
                                        <span className="text-[8px] text-[#FF003C] font-normal normal-case tracking-tight mt-0.5">
                                          {ab.disabledReason}
                                        </span>
                                      )}
                                    </button>
                                  ))}
                                </div>
                              );
                            })()}

                            {/* Opción ACTIVAR GO SOLO (arriba, igual que las habilidades activadas de otras leyendas) */}
                            {isMyTurn && leg.isFaceUp && canDeploy && (
                              <div className="mb-1.5 flex flex-col gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLegendMenuId(null);
                                    handlePlayLegendToFieldAction(leg.instanceId, true);
                                  }}
                                  className="w-full py-1.5 px-2 text-left rounded text-[10px] font-black uppercase transition-all bg-gradient-to-r from-[#FF003C] to-[#FCEE0A] text-black shadow-[0_0_14px_rgba(255,0,60,0.5)] cursor-pointer hover:scale-[1.02] hover:brightness-110 flex flex-col gap-0.5 border border-[#FF003C]"
                                >
                                  <div className="flex items-center justify-between w-full">
                                    <span className="flex items-center gap-1.5">
                                      <span>🔥</span>
                                      <span>ACTIVAR GO SOLO</span>
                                    </span>
                                    <span className="text-[9px] font-black px-1.5 py-0.2 rounded bg-black text-[#FCEE0A]">
                                      {legCost} €$
                                    </span>
                                  </div>
                                  <span className="text-[8px] font-sans text-black/90 font-bold lowercase tracking-tight">
                                    {legRiotTax > 0 ? `entra lista y sin lag • +${legRiotTax}€$ por Riot Shield rival` : 'entra lista y sin lag • ataca ya'}
                                  </span>
                                </button>
                              </div>
                            )}

                            {/* Resumen visual de Gears equipados en esta Leyenda */}
                            {leg.isFaceUp && Array.isArray(leg.gear) && leg.gear.length > 0 && (
                              <div className="mb-1.5 p-1.5 rounded bg-black/70 border border-[#FCEE0A]/40 space-y-1">
                                <div className="text-[8px] font-black uppercase tracking-wider text-[#FCEE0A]">
                                  🔧 EQUIPO EN LEYENDA ({leg.gear.length})
                                </div>
                                {leg.gear.map((g, gi) => (
                                  <button
                                    key={g.instanceId || `leg-menu-gear-${gi}`}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setLegendMenuId(null);
                                      setInspectedCard(g);
                                    }}
                                    className="w-full text-left px-1.5 py-0.5 rounded bg-[#0c1220] hover:bg-[#162033] border border-[#FCEE0A]/30 text-[9px] text-white flex items-center justify-between gap-1 cursor-pointer"
                                  >
                                    <span className="truncate">{g.name}</span>
                                    <span className="text-[8px] text-[#0dfceb] shrink-0">VER</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Opción 2: SACAR EDDIE (si está enderezada) */}
                            {!leg.isSpent && (
                              <button
                                type="button"
                                disabled={isTurn1Penalty}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLegendMenuId(null);
                                  if (isTurn1Penalty) return;
                                  handleToggleLegend(leg.instanceId);
                                }}
                                className={`w-full py-1.5 px-2 text-left flex items-center justify-between rounded text-[10px] font-black uppercase transition-all ${
                                  isTurn1Penalty
                                    ? 'bg-gray-900 text-gray-500 border border-gray-800 cursor-not-allowed'
                                    : 'bg-[#FCEE0A]/20 hover:bg-[#FCEE0A] text-[#FCEE0A] hover:text-black border border-[#FCEE0A]/60 shadow-[0_0_10px_rgba(252,238,10,0.3)] cursor-pointer hover:scale-[1.02]'
                                }`}
                              >
                                <span className="flex items-center gap-1.5">
                                  <span>💶</span>
                                  <span>SACAR EDDIE</span>
                                </span>
                                <span className="text-[9px] font-bold">+1 €$</span>
                              </button>
                            )}

                            {/* Aviso informativo si tiene penalización de Turno 1 */}
                            {isTurn1Penalty && (
                              <div className="text-[9px] text-gray-400 italic text-center py-1.5 px-2 bg-black/60 rounded border border-gray-800 mb-1 leading-tight">
                                ⚠️ Penalización T1: Comienza girada.<br />
                                <span className="text-[#0dfceb] not-italic font-bold">¡Pero SÍ puedes hacer Call para darle la vuelta!</span>
                              </div>
                            )}

                            {/* Estado si está girada */}
                            {leg.isSpent && !isTurn1Penalty && (
                              <div className="text-[9px] text-gray-400 italic text-center py-1.5 px-2 bg-black/60 rounded border border-gray-800 mb-1 leading-tight">
                                Girada. <span className="text-[#FCEE0A] not-italic font-bold">Usa DESHACER</span> si te has equivocado.
                              </div>
                            )}

                            {/* Opción 4: Inspeccionar carta en grande (sólo si ya está boca arriba) */}
                            {leg.isFaceUp && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLegendMenuId(null);
                                  setInspectedCard(leg);
                                }}
                                className="w-full mt-1.5 py-1 px-2 text-center text-[9px] font-bold text-gray-400 hover:text-white hover:bg-gray-800 rounded transition-colors cursor-pointer border border-gray-800 hover:border-gray-600"
                              >
                                🔍 Ver en grande
                              </button>
                            )}

                            {/* Flecha indicadora hacia la carta */}
                            <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 bg-[#070a10] border-r-2 border-b-2 border-[#0dfceb] rotate-45 pointer-events-none" />
                          </div>
                        )}

                        {/* Carta de Leyenda */}
                        <div
                          data-arrow-anchor={leg.instanceId}
                          draggable={Boolean(leg.isFaceUp && canDeploy && !leg.isOnField && !leg.isRemovedFromGame && !hasBlockingChoicePrompt())}
                          onDragStart={(e) => {
                            const payload = `legend:${leg.instanceId}`;
                            draggingHandCardIdRef.current = payload;
                            try {
                              e.dataTransfer.effectAllowed = 'move';
                              e.dataTransfer.setData('text/plain', payload);
                            } catch {}
                          }}
                          onDragEnd={() => resetDragUiState()}
                          onMouseEnter={() => {
                            if (leg.isFaceUp) {
                              setHoveredCard(leg);
                              setPreviewCard(leg);
                            } else {
                              setHoveredCard(makeLegendBackPreview('TU LEYENDA BOCA ABAJO', leg.isSpent));
                            }
                          }}
                          onMouseLeave={() => setHoveredCard(null)}
                          onContextMenu={(e) => {
                            if (leg.isFaceUp) {
                              handleCardRightClick(e, leg);
                            }
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const draggedCardId = readDraggedCardId(e);
                            resetDragUiState();
                            if (draggedCardId && !draggedCardId.startsWith('legend:')) {
                              handlePlayCard(draggedCardId, leg.instanceId);
                            }
                          }}
                          {...(leg.isFaceUp ? getCardTouchZoomHandlers(leg) : {})}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (wasRecentLongPress()) return;
                            if (pendingManualPayment) {
                              if (!leg.isSpent && !leg.isOnField && !leg.isRemovedFromGame) {
                                clearInvalidTargetAlert();
                                toggleManualPaymentSource('legend', leg.instanceId);
                              } else {
                                notifyInvalidTarget(getLegendInvalidTargetReason(leg, 'player'));
                              }
                              return;
                            }
                            if (isInlineBoardTargeting) {
                              if (
                                activeTargetSel?.actionType === 'CALL_LEGEND_FREE' &&
                                !leg.isFaceUp &&
                                !leg.isOnField &&
                                !leg.isRemovedFromGame
                              ) {
                                clearInvalidTargetAlert();
                                if (stagedTarget?.kind === 'LEGEND' && stagedTarget.legendInstanceId === leg.instanceId) {
                                  confirmInlineStagedTarget({ kind: 'LEGEND', legendInstanceId: leg.instanceId });
                                } else {
                                  setStagedTarget({ kind: 'LEGEND', legendInstanceId: leg.instanceId });
                                }
                              } else {
                                notifyInvalidTarget(getLegendInvalidTargetReason(leg, 'player'));
                              }
                              return;
                            }
                            if (pendingGearEquip) {
                              if (leg.isFaceUp && !leg.isOnField && !leg.isRemovedFromGame) {
                                clearInvalidTargetAlert();
                                if (pendingGearEquip.stagedTargetId === leg.instanceId) {
                                  const { cardInstanceId } = pendingGearEquip;
                                  setPendingGearEquip(null);
                                  handlePlayCard(cardInstanceId, leg.instanceId);
                                } else {
                                  setPendingGearEquip((prev) => (prev ? { ...prev, stagedTargetId: leg.instanceId } : null));
                                }
                              } else {
                                notifyInvalidTarget(getLegendInvalidTargetReason(leg, 'player'));
                              }
                              return;
                            }
                            if (leg.isFaceUp) {
                              setHoveredCard(leg);
                              setPreviewCard(leg);
                            }
                            const inReactionWin = inMyReactionWindow;
                            if (!isMyTurn && !inReactionWin) {
                              if (leg.isFaceUp) {
                                setInspectedCard(leg);
                              }
                              return;
                            }
                            setLegendMenuId((prev) => (prev === leg.instanceId ? null : leg.instanceId));
                          }}
                          style={{
                            ...(recentHighlights[leg.instanceId] ? { boxShadow: `0 0 28px ${recentHighlights[leg.instanceId]}`, borderColor: recentHighlights[leg.instanceId] } : {}),
                            ...(leg.gear?.length ? { marginRight: `${leg.gear.length * 13}px` } : {})
                          }}
                          className={`w-11 sm:w-12 lg:w-16 xl:w-17 h-15 sm:h-17 lg:h-22 xl:h-24 rounded-md border transition-all cursor-pointer flex flex-col items-center justify-center relative shadow-md group ${
                            pendingManualPayment && !leg.isSpent && !leg.isOnField && !leg.isRemovedFromGame
                              ? (pendingManualPayment.selectedSources || []).some((s) => s.kind === 'legend' && s.instanceId === leg.instanceId)
                                ? 'border-2 border-[#FCEE0A] ring-2 ring-[#FCEE0A] shadow-[0_0_24px_rgba(252,238,10,0.9)] -translate-y-1.5 rotate-[10deg] z-30'
                                : 'border-2 border-[#0dfceb] shadow-[0_0_20px_rgba(13,252,235,0.85)] hover:border-white hover:-translate-y-1 z-20'
                              : isInlineBoardTargeting && activeTargetSel?.actionType === 'CALL_LEGEND_FREE' && !leg.isFaceUp && !leg.isOnField && !leg.isRemovedFromGame
                              ? stagedTarget?.kind === 'LEGEND' && stagedTarget.legendInstanceId === leg.instanceId
                                ? 'border-[#FCEE0A] ring-4 ring-[#FCEE0A] shadow-[0_0_28px_rgba(252,238,10,0.95)] scale-110 z-30'
                                : 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_24px_rgba(13,252,235,0.9)] animate-pulse z-20'
                              : pendingGearEquip && leg.isFaceUp && !leg.isOnField && !leg.isRemovedFromGame
                              ? pendingGearEquip.stagedTargetId === leg.instanceId
                                ? 'border-[#FCEE0A] ring-4 ring-[#FCEE0A] shadow-[0_0_28px_rgba(252,238,10,0.95)] scale-110 z-30'
                                : 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_24px_rgba(13,252,235,0.9)] animate-pulse z-20'
                              : inMyReactionWindow && !leg.isFaceUp && !p.hasCalledLegendThisTurn && getTotalAvailableEddies(p) >= 1
                              ? 'border-2 border-[#0dfceb] shadow-[0_0_16px_rgba(13,252,235,0.65)] hover:border-white z-20'
                              : recentHighlights[leg.instanceId] ? 'ring-2 ring-[#FCEE0A] scale-105 z-20' : isMenuOpen
                              ? 'border-[#0dfceb] ring-2 ring-[#0dfceb] shadow-[0_0_18px_rgba(13,252,235,0.6)]'
                              : leg.isFaceUp
                              ? leg.isSpent
                                ? 'border-[#FCEE0A]/70 shadow-[0_0_8px_rgba(252,238,10,0.3)]'
                                : 'border-[#FCEE0A] hover:border-[#0dfceb] shadow-[0_0_14px_rgba(252,238,10,0.5)]'
                              : leg.isSpent
                              ? 'border-[#0dfceb]/30 opacity-70 hover:border-[#0dfceb]'
                              : 'border-[#0dfceb]/50 hover:border-[#FCEE0A] shadow-[0_0_8px_rgba(13,252,235,0.2)]'
                          }`}
                          title={
                            isTurn1Penalty
                              ? 'Penalización Turno 1: Esta leyenda empieza gastada por ir primero.'
                              : leg.isSpent
                              ? availableEddies > 0
                                ? 'Leyenda girada (+1 €$ en reserva). Clic para opciones'
                                : 'Leyenda consumida este turno en cartas'
                              : leg.isFaceUp
                              ? `${leg.name} (Clic para opciones: Sacar Eddie o Ver)`
                              : 'Leyenda boca abajo (Clic para opciones: Hacer Call o Sacar Eddie)'
                          }
                        >
                          {legendTriggerToast?.items?.some((it) => it.instanceId === leg.instanceId) && (
                            <span className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-40 px-1.5 py-0.5 bg-[#FCEE0A] text-[#070a10] font-mono font-black text-[7px] uppercase tracking-wider rounded-sm shadow-[0_0_12px_#FCEE0A] whitespace-nowrap animate-bounce">
                              ⚡ TRIGGER
                            </span>
                          )}

                          {/* Gears equipados a tu Leyenda: sobresalen por detrás a la derecha (estilo Johnny + Radioport) */}
                          {leg.gear && leg.gear.length > 0 && leg.gear.map((g, gIdx) => {
                            const gPow = parseCardPower(g.powerVal || g.power) || 0;
                            return (
                              <div
                                key={g.instanceId || `p-leg-gear-${gIdx}`}
                                style={{
                                  transform: `translateX(${(gIdx + 1) * 12}px)`,
                                  zIndex: Math.max(1, 5 - gIdx)
                                }}
                                onMouseEnter={(e) => {
                                  e.stopPropagation();
                                  setHoveredCard(g);
                                  setPreviewCard(g);
                                }}
                                onMouseLeave={() => {
                                  if (leg.isFaceUp) {
                                    setHoveredCard(leg);
                                    setPreviewCard(leg);
                                  } else {
                                    setHoveredCard(null);
                                  }
                                }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const inReact = inMyReactionWindow;
                                  const hasGearAct = getCardActivatedAbilities(g, 'player', gameState).length > 0;
                                  if (hasGearAct && leg.isFaceUp && (isMyTurn || inReact)) {
                                    setLegendMenuId((prev) => (prev === leg.instanceId ? null : leg.instanceId));
                                    return;
                                  }
                                  setInspectedCard(g);
                                }}
                                onContextMenu={(e) => handleCardRightClick(e, g)}
                                className="absolute inset-0 rounded-md overflow-hidden border border-[#FCEE0A]/85 hover:border-[#0dfceb] bg-black shadow-lg cursor-pointer transition-all"
                                title={`Gear equipado en Leyenda: ${g.name} — Clic para usar o inspeccionar`}
                              >
                                {g.image && (
                                  <img src={g.image} alt={g.name} className="w-full h-full object-cover opacity-90 hover:opacity-100" />
                                )}
                                {gPow > 0 && (
                                  <span className="absolute bottom-0.5 right-0.5 px-1 bg-[#12070d]/95 border border-[#FF003C] text-white font-mono font-black text-[7px] leading-tight rounded-sm">
                                    +{gPow}
                                  </span>
                                )}
                              </div>
                            );
                          })}

                          <div
                            className={`relative z-10 w-full h-full transition-transform duration-300 flex items-center justify-center ${
                              leg.isSpent ? 'rotate-[14deg] brightness-55' : ''
                            }`}
                          >
                            <AnimatePresence mode="wait">
                              {leg.isFaceUp ? (
                                <motion.div
                                  key={`p-leg-up-${leg.instanceId}`}
                                  initial={{ rotateY: -90, opacity: 0.7 }}
                                  animate={{ rotateY: 0, opacity: 1 }}
                                  exit={{ rotateY: 90, opacity: 0 }}
                                  transition={{ duration: 0.35, ease: 'easeOut' }}
                                  className="w-full h-full rounded-md overflow-hidden bg-black flex items-center justify-center border border-[#FCEE0A]/60 shadow"
                                >
                                  <img
                                    src={leg.image}
                                    alt={leg.name}
                                    className="w-full h-full object-cover select-none pointer-events-none"
                                  />
                                </motion.div>
                              ) : (
                                <motion.div
                                  key={`p-leg-down-${leg.instanceId}`}
                                  initial={{ rotateY: 90, opacity: 0.7 }}
                                  animate={{ rotateY: 0, opacity: 1 }}
                                  exit={{ rotateY: -90, opacity: 0 }}
                                  transition={{ duration: 0.35, ease: 'easeOut' }}
                                  className="w-full h-full rounded-md overflow-hidden"
                                >
                                  <CyberCardBack isLegend={true} className="w-full h-full" />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          {leg.isSpent && (
                            <div className="lg:hidden absolute bottom-0.5 left-0.5 z-20 pointer-events-none">
                              <span className="px-1 py-0.2 bg-black/90 border border-[#FCEE0A]/60 text-[#FCEE0A] font-mono font-black text-[6px] uppercase">
                                {isTurn1Penalty ? 'T1' : 'GIRADA'}
                              </span>
                            </div>
                          )}

                          {/* Píldora compacta de Gear equipado (esquina inferior izquierda) */}
                          {leg.gear && leg.gear.length > 0 && (() => {
                            const totalGPow = leg.gear.reduce((sum, g) => sum + (parseCardPower(g.powerVal || g.power) || 0), 0);
                            return (
                              <div className="absolute bottom-0.5 left-0.5 px-1 py-0.2 bg-[#FCEE0A] text-[#070a10] font-mono font-black text-[7px] leading-tight rounded-sm shadow z-20 pointer-events-none">
                                {totalGPow > 0 ? `+${totalGPow}` : `🔧${leg.gear.length}`}
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* 2. ZONA DE EDDIES JUGADOR + SLOT "+" AMARILLO (EXACTO A LAS CAPTURAS) */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
                    if (!isDragOverEddies) setIsDragOverEddies(true);
                  }}
                  onDragLeave={() => setIsDragOverEddies(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const cardId = readDraggedCardId(e);
                    resetDragUiState();
                    if (cardId && !cardId.startsWith('legend:')) handleSellCard(cardId);
                  }}
                  className={`flex-1 lg:flex-none rounded-2xl lg:rounded-none border lg:border-0 transition-all relative flex items-center gap-2 lg:gap-2.5 p-2 lg:p-0 overflow-visible ${
                    isDragOverEddies
                      ? 'border-[#FCEE0A] bg-[#FCEE0A]/15 lg:bg-transparent'
                      : 'border-[#0dfceb]/30 bg-[#060b14]/80 lg:bg-transparent'
                  }`}
                >
                  {/* Cartas vendidas como Eddies */}
                  {p.eddies.map((ed, idx) => (
                    <div
                      key={ed.instanceId || idx}
                      onMouseEnter={() => setHoveredCard(makeEddieBackPreview('TU EDDIE (1 €$) // CARTA VENDIDA', ed.isSpent))}
                      onMouseLeave={() => setHoveredCard(null)}
                      onClick={() => {
                        if (pendingManualPayment) {
                          if (!ed.isSpent) {
                            clearInvalidTargetAlert();
                            toggleManualPaymentSource('eddie', ed.instanceId);
                          } else {
                            notifyInvalidTarget('Este Eddie ya está girado (gastado) este turno. Elige un Eddie o Leyenda disponible.');
                          }
                          return;
                        }
                        if (isInlineBoardTargeting || pendingGearEquip) {
                          notifyInvalidTarget('Los Eddies no son un objetivo válido para esta acción.');
                          return;
                        }
                        handleToggleEddie(ed.instanceId);
                      }}
                      onContextMenu={(e) => handleCardRightClick(e, ed)}
                      className="transition-all duration-300 flex items-center justify-center shrink-0 cursor-pointer w-11 sm:w-12 lg:w-16 xl:w-17 h-15 sm:h-17 lg:h-22 xl:h-24"
                      title={pendingManualPayment && !ed.isSpent ? 'Clic para usar este Eddie para pagar' : ed.isSpent ? 'Eddie gastado este turno' : '1 €$ disponible'}
                    >
                      <div
                        className={`w-full h-full rounded-md overflow-hidden border transition-all duration-200 relative shadow-md ${
                          pendingManualPayment && !ed.isSpent
                            ? (pendingManualPayment.selectedSources || []).some((s) => s.kind === 'eddie' && s.instanceId === ed.instanceId)
                              ? 'border-2 border-[#FCEE0A] ring-2 ring-[#FCEE0A] shadow-[0_0_24px_rgba(252,238,10,0.9)] -translate-y-1.5 rotate-[10deg]'
                              : 'border-2 border-[#0dfceb] shadow-[0_0_20px_rgba(13,252,235,0.85)] hover:border-white hover:-translate-y-1'
                            : ed.isSpent
                            ? 'rotate-[14deg] brightness-50 border-gray-800'
                            : 'border-[#0dfceb]/80 hover:border-[#FCEE0A] hover:scale-105 shadow-[0_0_12px_rgba(13,252,235,0.3)]'
                        }`}
                      >
                        <img src="/images/back_normal.png" alt="Tu Eddie" className="w-full h-full object-cover" />
                      </div>
                    </div>
                  ))}

                  {/* Slot amarillo "+" para arrastrar o clicar y vender 1 carta vendible por turno */}
                  {!p.hasSoldThisTurn && (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedHandCard && isMyTurn && isCardVendible(selectedHandCard)) {
                          handleSellCard(selectedHandCard.instanceId);
                        }
                      }}
                      className={`w-11 sm:w-12 lg:w-16 xl:w-17 h-15 sm:h-17 lg:h-22 xl:h-24 rounded-md border border-dashed flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isDragOverEddies || (selectedHandCard && isMyTurn && isCardVendible(selectedHandCard))
                          ? 'border-[#FCEE0A] bg-[#FCEE0A]/15 text-[#FCEE0A] shadow-[0_0_18px_rgba(252,238,10,0.45)] animate-pulse'
                          : 'border-[#FCEE0A]/35 bg-[#FCEE0A]/[0.03] text-[#FCEE0A]/60 hover:border-[#FCEE0A] hover:text-[#FCEE0A]'
                      }`}
                      title="Arrastra una carta vendible aquí (o selecciónala y haz clic en +) para venderla por +1 €$"
                    >
                      <span className="text-xl font-black leading-none">+</span>
                    </button>
                  )}
                </div>
                {false && (<div>
                  {p.eddies.length === 0 ? (
                    <div>
                      {isDragOverEddies ? (
                        <span>
                        </span>
                      ) : (
                        <span>No Eddies yet.</span>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 py-0.5 pr-24 overflow-x-auto w-full">
                      {p.eddies.map((ed, idx) => (
                        <div
                          key={ed.instanceId || idx}
                          onMouseEnter={() => setHoveredCard(makeEddieBackPreview('TU EDDIE (1 €$) // CARTA VENDIDA', ed.isSpent))}
                          onMouseLeave={() => setHoveredCard(null)}
                          onClick={() => handleToggleEddie(ed.instanceId)}
                          onContextMenu={(e) => handleCardRightClick(e, ed)}
                          className={`transition-all duration-300 flex items-center justify-center shrink-0 cursor-pointer ${
                            ed.isSpent ? 'w-16 sm:w-20 h-10 sm:h-12 my-0.5' : 'w-10 sm:w-12 h-14 sm:h-16'
                          }`}
                          title={
                            ed.isSpent
                              ? availableEddies > 0
                                ? 'Eddie girado (+1 €$ en reserva). Clic para enderezar (-1 €$)'
                                : 'Eddie consumido este turno en cartas'
                              : '1 €$ disponible. Haz clic para girar 90° y añadir +1 €$ a Tus Eddies'
                          }
                        >
                          <div
                            className={`w-10 sm:w-12 h-14 sm:h-16 rounded-md overflow-hidden border transition-transform duration-300 relative shadow-md ${
                              ed.isSpent
                                ? availableEddies > 0
                                  ? 'rotate-90 border-[#0dfceb] opacity-80 shadow-[0_0_10px_rgba(13,252,235,0.3)]'
                                  : 'rotate-90 opacity-40 border-gray-800'
                                : 'border-[#0dfceb] hover:border-[#FCEE0A] hover:scale-105 shadow-[0_0_10px_rgba(13,252,235,0.4)]'
                            }`}
                          >
                            <CyberCardBack className="w-full h-full" />
                            <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                              <span
                                className={`font-mono font-black text-[8px] px-1 bg-black/90 ${
                                  ed.isSpent
                                    ? availableEddies > 0
                                      ? '-rotate-90 text-[#0dfceb]'
                                      : '-rotate-90 text-gray-500'
                                    : 'text-[#FCEE0A]'
                                }`}
                              >
                                {ed.isSpent ? (availableEddies > 0 ? '+1 €$' : 'USADO') : 'GIRAR 1€$'}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Badge inferior derecho: Eddies X/Y Ⓐ exactamente como en la imagen */}
                  <div
                    className="absolute bottom-1.5 right-2.5 flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#031525]/90 border border-[#00F0FF]/60 text-[#00F0FF] font-mono text-[10px] sm:text-xs font-bold shadow-[0_0_10px_rgba(0,240,255,0.25)] select-none pointer-events-none"
                    title={`${availableEddies} €$ girados listos para gastar`}
                  >
                    <span>Eddies {availableEddies}/{p.eddies.length + p.legends.length}</span>
                    <span>Ⓐ</span>
                  </div>
                </div>)}
              </div>
            </div>

            {/* 3.B COLUMNA DERECHA DEL JUGADOR: TRASH JUGADOR (SOLO MÓVIL/TABLET) */}
            <div className="flex lg:hidden flex-col justify-start shrink-0 w-13 sm:w-16 md:w-18">
              {/* TRASH JUGADOR (ÚLTIMA CARTA JUGADA EN MINIATURA) */}
              {(() => {
                const lastTrashCard = p.trash && p.trash.length > 0 ? p.trash[p.trash.length - 1] : null;
                return (
                  <div
                    onMouseEnter={() => {
                      if (lastTrashCard) {
                        setHoveredCard(lastTrashCard);
                        setPreviewCard(lastTrashCard);
                      }
                    }}
                    onMouseLeave={() => setHoveredCard(null)}
                    onClick={() => {
                      if (p.trash.length > 0) {
                        if (lastTrashCard) setPreviewCard(lastTrashCard);
                        setViewingTrashModal({ playerKey: 'player', title: 'TUS DESCARTES (TRASH)' });
                      }
                    }}
                    onContextMenu={(e) => {
                      if (lastTrashCard) {
                        handleCardRightClick(e, lastTrashCard);
                      }
                    }}
                    style={{ clipPath: CYBER_CLIP }}
                    className={`relative w-full aspect-[5/7] rounded-xl overflow-hidden border-2 transition-all select-none ${
                      lastTrashCard
                        ? 'border-[#0dfceb] bg-[#070a10] shadow-[0_0_15px_rgba(13,252,235,0.45)] cursor-pointer hover:scale-105 hover:shadow-[0_0_25px_rgba(13,252,235,0.8)] hover:border-[#FCEE0A] group'
                        : 'border-dashed border-[#0dfceb]/35 bg-[#060b14]/90 flex flex-col items-center justify-center p-1'
                    }`}
                    title={
                      lastTrashCard
                        ? `Última carta en tus Descartes: "${lastTrashCard.name}" • Total: ${p.trash.length} cartas (Clic izq: ver todas // Clic DERECHO: pantalla completa)`
                        : 'Tus Descartes (Trash vacío - 0 cartas)'
                    }
                  >
                    {lastTrashCard ? (
                      <>
                        {/* Miniatura nítida de la última carta jugada / enviada al descarte */}
                        <img
                          src={lastTrashCard.image}
                          alt={lastTrashCard.name}
                          className="w-full h-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
                        />
                        {/* Viñeta sutil en esquinas para legibilidad de badges */}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75 pointer-events-none" />

                        {/* Badge superior izquierdo: DESCARTE */}
                        <div className="absolute top-1 left-1 px-1 py-0.2 bg-black/90 text-[#0dfceb] font-mono font-black text-[6px] sm:text-[7px] uppercase tracking-wider rounded border border-[#0dfceb]/60 z-10">
                          DESCARTE
                        </div>

                        {/* Nombre de la carta en la parte inferior */}
                        <div className="absolute bottom-5 inset-x-1 px-1 py-0.5 bg-black/90 rounded text-[6px] sm:text-[7px] font-mono text-white font-bold truncate text-center z-10 border border-[#0dfceb]/40">
                          {lastTrashCard.name}
                        </div>

                        {/* Contador de cartas en Trash */}
                        <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/95 text-[#0dfceb] border border-[#0dfceb] font-mono font-black text-[8px] sm:text-[10px] rounded shadow-[0_0_8px_rgba(13,252,235,0.6)] z-10 flex items-center gap-0.5">
                          <span>🗑️</span>
                          <span>{p.trash.length}</span>
                        </div>

                        {/* Overlay hover para avisar de clic */}
                        <div className="absolute top-1 right-1 px-1 bg-black/90 text-[#FCEE0A] font-mono text-[6px] uppercase font-bold rounded opacity-0 group-hover:opacity-100 transition-opacity z-10 border border-[#FCEE0A]/40">
                          VER
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="absolute top-1 left-1 px-1 py-0.2 bg-black/80 text-gray-400 font-mono font-black text-[6px] sm:text-[7px] uppercase tracking-wider rounded border border-gray-700">
                          DESCARTE
                        </div>
                        <div className="text-center font-mono text-[8px] sm:text-[9px] font-bold text-gray-500 leading-tight">
                          TRASH
                          <br />
                          VACÍO
                        </div>
                        <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/90 text-gray-500 border border-gray-700 font-mono font-black text-[8px] sm:text-[9px] rounded">
                          0
                        </div>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
</main>

        {/* =====================================================================
            ZONA INFERIOR (MANO Y ACCIONES):
            - Contenedor flexible en la parte inferior para la mano del jugador
            - Dock horizontal responsivo que se adapta a cualquier resolución
           ===================================================================== */}
        <footer className="relative z-30 shrink-0 bg-transparent font-mono overflow-visible pb-[max(0.15rem,env(safe-area-inset-bottom))]">
          <div className="w-full px-1.5 sm:px-4 pt-0 pb-0.5 lg:pb-1">
          {/* Barra Compacta Flotante sobre la Mano (z-[90] por encima de cualquier carta en abanico para que NUNCA se tapen los botones) */}
          <div className={`relative z-[90] flex flex-wrap items-center justify-between lg:justify-center gap-1.5 text-xs mb-2.5 sm:mb-3 px-1 pointer-events-auto ${selectedHandCard ? '' : 'lg:hidden'}`}>
            {!selectedHandCard && (
              <div className="flex lg:hidden items-center justify-between gap-2 w-full">
                <div className="flex items-center gap-1.5 bg-[#070a10]/85 border border-[#0dfceb]/35 backdrop-blur-md px-2 py-1 rounded">
                  <span className="text-gray-300 font-bold uppercase tracking-wider text-[10px]">
                    <strong className={`font-mono ${getTotalAvailableEddies(p) > 0 ? 'text-[#0dfceb]' : 'text-gray-400'}`}>€$ {getTotalAvailableEddies(p)}</strong>
                    {availableEddies > 0 && (
                      <span className="text-[9px] text-[#FCEE0A] ml-1">({availableEddies}⚡)</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !autoPayEddies;
                      setAutoPayEddies(next);
                      try {
                        localStorage.setItem('cp_sim_auto_pay', String(next));
                      } catch {}
                    }}
                    className={`px-1.5 py-0.5 rounded border text-[9px] font-black uppercase tracking-wider cursor-pointer transition-all ${
                      autoPayEddies
                        ? 'bg-[#FCEE0A]/15 border-[#FCEE0A] text-[#FCEE0A]'
                        : 'bg-black border-gray-700 text-gray-400'
                    }`}
                  >
                    {autoPayEddies ? '⚡ AUTO' : '✋ MAN'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={(!isMyTurn && !inMyReactionWindow) || hasBlockingChoicePrompt()}
                  onClick={() => {
                    if (guardBlockingPrompt()) return;
                    if (inMyReactionWindow) {
                      handleResolveReactionCombat();
                      return;
                    }
                    const forcedAttacker = (gameState.player?.field || []).find((u) => {
                      if (!u.mustAttackNextTurn) return false;
                      const canHitGigs = canUnitAttack(u, gameState.player, gameState, 'GIGS') && (gameState.bot?.gigs || []).length > 0;
                      const canHitUnit = canUnitAttack(u, gameState.player, gameState, 'UNIT') && (gameState.bot?.field || []).some((bu) => bu.isSpent || u.canAttackReadyUnits);
                      return canHitGigs || canHitUnit;
                    });
                    if (forcedAttacker) {
                      setHolocall({
                        title: '💢 ATAQUE OBLIGATORIO PENDIENTE',
                        characterName: 'KIROSHI OS // PROTOCOLO DE COMBATE',
                        message: `"${forcedAttacker.name}" está provocada (Evelyn Parker / Mox Inciters) y DEBE atacar este turno antes de que puedas pasar turno.`,
                        type: 'warning'
                      });
                      return;
                    }
                    setSelectedHandCard(null);
                    setSelectedFieldUnit(null);
                    setHistory([]);
                    passTurn(gameState, { deferStartPhase: !gameState.isPvp });
                    setGameState({ ...gameState });
                  }}
                  style={{ clipPath: CYBER_BUTTON }}
                  className={`px-4 py-1.5 font-mono font-black text-[11px] uppercase tracking-wider cursor-pointer transition-all disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center gap-1 ${
                    inMyReactionWindow
                      ? 'bg-[#0dfceb] hover:bg-white text-[#070a10] shadow-[0_0_20px_rgba(13,252,235,0.8)]'
                      : 'bg-[#FCEE0A] hover:bg-[#0dfceb] text-[#070a10] shadow-[0_0_18px_rgba(252,238,10,0.65)]'
                  }`}
                >
                  {inMyReactionWindow ? 'PASS ⚡' : 'END TURN ➔'}
                </button>
              </div>
            )}

            {selectedHandCard && (
              <div className="relative z-[90] flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 w-full lg:w-auto bg-[#070b14]/96 border border-[#FCEE0A]/65 backdrop-blur-md px-2.5 sm:px-3.5 py-1.5 rounded-md shadow-[0_8px_28px_rgba(0,0,0,0.92)]">
                <span className="text-[#FCEE0A] font-bold text-[11px] sm:text-xs truncate max-w-[160px] sm:max-w-[200px]">
                  {selectedHandCard.name} ({selectedHandCard.parsedCost} €$)
                </span>

                {(() => {
                  const cardType = getCardType(selectedHandCard);
                  const isProgram = cardType === 'PROGRAM';
                  const isGear = cardType === 'GEAR';
                  const hasAnyGearTarget =
                    p.field.length > 0 ||
                    (p.legends || []).some((l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame);
                  const baseCardCost = selectedHandCard.parsedCost || 0;
                  const cardCost = getEffectiveCardCost(selectedHandCard, p, gameState);
                  const hasDiscount = cardCost < baseCardCost;
                  const inReactionWin = inMyReactionWindow;
                  const isSelectedQuick = hasKeyword(selectedHandCard, 'Quick');
                  const canPlayInWindow = isMyTurn || (inReactionWin && isSelectedQuick);
                  const effectiveEddiesPool = getTotalAvailableEddies(p);
                  const canAfford = effectiveEddiesPool >= cardCost;
                  const missingEddies = Math.max(0, cardCost - effectiveEddiesPool);
                  const canPlay = canPlayInWindow && canAfford && (!isGear || hasAnyGearTarget);

                  let actionLabel = `JUGAR (${cardCost} €$)`;
                  if (!canPlayInWindow) {
                    actionLabel = inReactionWin ? 'SOLO QUICK' : 'ESPERA TURNO';
                  } else if (!canAfford) {
                    actionLabel = `FALTAN ${missingEddies} €$`;
                  } else if (isProgram) {
                    const quickTag = inReactionWin && isSelectedQuick ? '⚡ QUICK ' : '';
                    actionLabel = hasDiscount
                      ? `${quickTag}LANZAR (${cardCost} €$, antes ${baseCardCost})`
                      : `${quickTag}LANZAR (${cardCost} €$)`;
                  } else if (isGear) {
                    actionLabel = hasAnyGearTarget
                      ? `${inReactionWin && isSelectedQuick ? '⚡ QUICK ' : ''}EQUIPAR (${cardCost} €$) — OBJETIVO`
                      : 'SIN OBJETIVO';
                  } else if (inReactionWin && isSelectedQuick) {
                    actionLabel = `⚡ QUICK (${cardCost} €$)`;
                  }

                  return (
                    <button
                      type="button"
                      disabled={hasBlockingChoicePrompt() || !canPlayInWindow || (isGear && canAfford && !hasAnyGearTarget)}
                      onClick={() => {
                        if (guardBlockingPrompt()) return;
                        if (!canPlayInWindow) return;
                        if (!canAfford) {
                          setHolocall({
                            title: 'EDDIES INSUFICIENTES',
                            message: `¡Atención, Netrunner! Necesitas ${cardCost} €$ para jugar "${selectedHandCard.name}", pero solo tienes ${availableEddies} €$ girados. Te faltan ${missingEddies} €$. Haz clic en tus cartas de la Zona de Eddies o Leyendas para girarlas antes de jugar.`,
                            characterName: 'VIKTOR // RIPPERDOC',
                            missingEddies,
                            type: 'warning'
                          });
                          return;
                        }
                        handlePlayCard(selectedHandCard.instanceId, null);
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className={`px-3 py-1.5 lg:py-1 min-h-[34px] lg:min-h-0 font-black text-[11px] sm:text-xs uppercase cursor-pointer transition-all shadow-md ${
                        !canAfford
                          ? 'bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C] hover:bg-[#FF003C] hover:text-white animate-pulse'
                          : isProgram
                          ? 'bg-[#0dfceb] hover:bg-white text-[#070a10] shadow-[0_0_15px_rgba(13,252,235,0.4)]'
                          : isGear
                          ? 'bg-[#FCEE0A] hover:bg-white text-[#070a10] shadow-[0_0_15px_rgba(252,238,10,0.4)]'
                          : 'bg-[#0dfceb] hover:bg-[#FCEE0A] text-[#070a10] shadow-[0_0_15px_rgba(13,252,235,0.4)]'
                      }`}
                      title={
                        !canAfford
                          ? `Te faltan ${missingEddies} €$. Haz clic para ver detalles o gira cartas de Eddies/Leyendas`
                          : isProgram
                          ? 'Lanza este programa: se descuentan los Eddies girados y va a Trash'
                          : isGear
                          ? 'Equipa este Gear al objetivo seleccionado'
                          : 'Despliega esta Unidad en el campo de batalla'
                      }
                    >
                      {actionLabel}
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setIsDragOverEddies(true);
                  }}
                  onDragLeave={() => setIsDragOverEddies(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const cardId = readDraggedCardId(e);
                    resetDragUiState();
                    if (cardId && !cardId.startsWith('legend:')) handleSellCard(cardId);
                  }}
                  disabled={hasBlockingChoicePrompt() || !isMyTurn || p.hasSoldThisTurn || !isCardVendible(selectedHandCard)}
                  onClick={() => {
                    handleSellCard(selectedHandCard.instanceId);
                  }}
                  style={{ clipPath: CYBER_BUTTON }}
                  className={`px-2.5 sm:px-3 py-1.5 lg:py-1 min-h-[34px] lg:min-h-0 font-black text-[11px] sm:text-xs uppercase cursor-pointer disabled:opacity-30 transition-colors shadow-[0_0_15px_rgba(252,238,10,0.4)] ${
                    isDragOverEddies
                      ? 'bg-white text-black animate-pulse'
                      : !isCardVendible(selectedHandCard)
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                      : 'bg-[#FCEE0A] hover:bg-white text-[#070a10]'
                  }`}
                  title={
                    !isCardVendible(selectedHandCard)
                      ? 'Esta carta no tiene Sell Tag (Solo se venden Programas, Gears y MT0D12 Flathead)'
                      : p.hasSoldThisTurn
                      ? 'Ya has vendido una carta este turno'
                      : 'Vender carta a la Zona de Eddies (+1 €$)'
                  }
                >
                  {!isCardVendible(selectedHandCard) ? 'NO VENDIBLE' : 'VENDER (+1 €$)'}
                </button>

                <button
                  type="button"
                  onClick={() => setInspectedCard(selectedHandCard)}
                  className="px-2 py-1.5 lg:p-1 min-h-[34px] lg:min-h-0 bg-[#000000] border border-gray-700 hover:border-white text-gray-300 cursor-pointer flex items-center gap-1 text-[10px] font-bold uppercase"
                  title="Ver en grande"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="lg:hidden">HD</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedHandCard(null)}
                  className="text-gray-400 hover:text-white px-1.5 py-1 min-h-[34px] lg:min-h-0 text-xs"
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          {/* MANO COMPLETA EN ABANICO CURVO DINÁMICO (100% VISIBLE EN MÓVIL, TABLET Y PC SIN CORTES NI SCROLL) */}
          <div className="flex items-end justify-center min-w-0 w-full">
            <div
              ref={handContainerRef}
              data-arrow-anchor="player-hand"
              onMouseLeave={() => setHoveredHandIdx(null)}
              className="w-full min-w-0 flex items-end justify-center overflow-visible pt-2 sm:pt-3 pb-0.5 px-1 sm:px-3"
            >
              {(() => {
                const totalHand = p.hand.length;
                const isDesk = viewportWidth >= 1024;
                const cardWidthPx =
                  viewportWidth >= 1280
                    ? 112
                    : viewportWidth >= 1024
                    ? 96
                    : viewportWidth >= 768
                    ? 96
                    : viewportWidth >= 640
                    ? 86
                    : 76;
                const effectiveContainerW =
                  handContainerWidth > 0
                    ? handContainerWidth
                    : Math.max(280, viewportWidth - (isDesk ? 360 : 12));
                const usableW = Math.max(cardWidthPx + 20, effectiveContainerW - (isDesk ? 48 : 12));
                const baseOverlapPx =
                  totalHand <= 4
                    ? isDesk ? -8 : -6
                    : totalHand <= 6
                    ? isDesk ? -14 : -12
                    : isDesk ? -20 : -18;
                const preferredStep = cardWidthPx + baseOverlapPx;
                const fitStep = totalHand > 1 ? (usableW - cardWidthPx) / (totalHand - 1) : cardWidthPx;
                const minStep = Math.max(16, Math.round(cardWidthPx * 0.22));
                const effectiveStep =
                  totalHand > 1 ? Math.max(minStep, Math.min(preferredStep, fitStep)) : cardWidthPx;
                const dynamicOverlapPx = totalHand > 1 ? Math.round(effectiveStep - cardWidthPx) : 0;
                const midHand = (totalHand - 1) / 2;
                const maxHalfAngle =
                  totalHand <= 1
                    ? 0
                    : totalHand <= 6
                    ? (totalHand - 1) * (isDesk ? 1.9 : 1.55)
                    : Math.max(4.5, (isDesk ? 10.5 : 8.5) - (totalHand - 6) * 0.35);
                const maxArcDrop =
                  totalHand <= 1
                    ? 0
                    : totalHand <= 6
                    ? Math.min(isDesk ? 12 : 10, (totalHand - 1) * 1.9)
                    : Math.max(4, (isDesk ? 12 : 9) - (totalHand - 6) * 0.5);
                const selectedHandIdx = selectedHandCard
                  ? p.hand.findIndex((c) => c.instanceId === selectedHandCard.instanceId)
                  : -1;
                const activeFocusIdx = hoveredHandIdx !== null ? hoveredHandIdx : selectedHandIdx >= 0 ? selectedHandIdx : null;
                const hoverSpreadAmount =
                  dynamicOverlapPx < -16 ? Math.min(isDesk ? 34 : 26, Math.max(0, Math.abs(dynamicOverlapPx) - 10)) : 0;

                return p.hand.map((card, cardIdx) => {
                if (gameState.isSpectator) {
                  return (
                    <div
                      key={card.instanceId || cardIdx}
                      style={{ marginLeft: cardIdx === 0 ? 0 : `${dynamicOverlapPx}px` }}
                      className="relative w-[76px] sm:w-[86px] md:w-24 lg:w-24 xl:w-28 h-[106px] sm:h-[120px] md:h-34 lg:h-34 xl:h-39 rounded-md overflow-hidden border border-[#0dfceb]/40 shadow-lg shrink-0 transition-all duration-200"
                      title={`Carta oculta en mano de ${p.name} (Modo Espectador)`}
                    >
                      <CyberCardBack isLegend={false} className="w-full h-full" />
                    </div>
                  );
                }
                const isSelected = selectedHandCard?.instanceId === card.instanceId;
                const handPool = getTotalAvailableEddies(p);
                const handEffCost = getEffectiveCardCost(card, p, gameState);
                const canAfford = handPool >= handEffCost;
                const isJustDrawn = Boolean(card.isJustDrawn);
                const isTurnDraw = isJustDrawn && card.justDrawnKind === 'turn';
                const isExtraDraw = isJustDrawn && card.justDrawnKind !== 'turn';
                const handCardType = getCardType(card);
                const isPlayableReactionQuick = Boolean(
                  inMyReactionWindow &&
                  hasKeyword(card, 'Quick') &&
                  canAfford
                );
                const offset = cardIdx - midHand;
                const normOffset = midHand > 0 ? offset / midHand : 0;
                const fanAngle = normOffset * maxHalfAngle;
                const fanArcY = normOffset * normOffset * maxArcDrop;
                const hoverSpreadX =
                  activeFocusIdx !== null && cardIdx > activeFocusIdx ? hoverSpreadAmount : 0;

                const canDragThisCard = Boolean(
                  !hasBlockingChoicePrompt() &&
                  (isMyTurn || isPlayableReactionQuick)
                );

                return (
                  <motion.div
                    key={card.instanceId}
                    animate={{
                      rotate: isSelected ? 0 : fanAngle,
                      x: hoverSpreadX,
                      y: isSelected ? -12 : fanArcY,
                      scale: isSelected ? 1.1 : 1,
                      marginLeft: cardIdx === 0 ? 0 : dynamicOverlapPx
                    }}
                    whileHover={isDesk ? { rotate: 0, x: 0, y: -16, scale: 1.12, zIndex: 45 } : undefined}
                    whileTap={{ scale: 0.97 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                    onMouseEnter={() => {
                      setHoveredHandIdx(cardIdx);
                      setHoveredCard(card);
                      setPreviewCard(card);
                      if (card.isJustDrawn) {
                        delete card.isJustDrawn;
                        delete card.justDrawnKind;
                        pvpLocalUiOnlyRef.current = true;
                        setGameState((prev) => ({ ...prev }));
                      }
                    }}
                    onMouseLeave={() => {
                      setHoveredCard(null);
                      setHoveredHandIdx((prev) => (prev === cardIdx ? null : prev));
                    }}
                    onClick={() => {
                      if (wasRecentLongPress()) return;
                      setSelectedHandCard(isSelected ? null : card);
                      setPreviewCard(card);
                      if (card.isJustDrawn) {
                        delete card.isJustDrawn;
                        delete card.justDrawnKind;
                        pvpLocalUiOnlyRef.current = true;
                        setGameState((prev) => ({ ...prev }));
                      }
                    }}
                    {...getCardTouchZoomHandlers(card)}
                    onContextMenu={(e) => handleCardRightClick(e, card)}
                    style={{
                      clipPath: CYBER_CARD_CLIP,
                      transformOrigin: 'bottom center',
                      zIndex: isSelected ? 40 : cardIdx + 1
                    }}
                    className={`w-[76px] sm:w-[86px] md:w-24 lg:w-24 xl:w-28 h-[106px] sm:h-[120px] md:h-34 lg:h-34 xl:h-39 bg-black rounded-md border ${canDragThisCard ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} shrink-0 relative shadow-2xl overflow-hidden ${
                      isSelected
                        ? 'border-2 border-[#FCEE0A] shadow-[0_0_28px_rgba(252,238,10,0.9)]'
                        : isExtraDraw
                        ? 'border-2 border-[#e879f9] shadow-[0_0_24px_rgba(232,121,249,0.95)] animate-pulse'
                        : isTurnDraw
                        ? 'border-2 border-[#0dfceb] shadow-[0_0_22px_rgba(13,252,235,0.95)] animate-pulse'
                        : isPlayableReactionQuick
                        ? 'border-2 border-[#0dfceb] shadow-[0_0_24px_rgba(13,252,235,0.9)] hover:border-white'
                        : canAfford && isMyTurn
                        ? handCardType === 'UNIT'
                          ? 'border-2 border-[#0dfceb] shadow-[0_0_16px_rgba(13,252,235,0.5)] hover:border-white'
                          : 'border-2 border-[#FCEE0A] shadow-[0_0_16px_rgba(252,238,10,0.45)] hover:border-white'
                        : 'border-gray-800 opacity-75'
                    }`}
                    title="Arrastra esta carta al campo para jugarla (Unidades, Programas y Gears) o a Eddies para venderla, o haz clic para seleccionarla"
                  >
                    {/* Wrapper nativo HTML5 drag-and-drop (separado de motion.div para evitar conflictos con Framer Motion y permitir arrastrar Programas, Unidades y Gears) */}
                    <div
                      draggable={canDragThisCard}
                      onDragStart={(e) => {
                        if (!canDragThisCard) {
                          e.preventDefault();
                          return;
                        }
                        if (card.isJustDrawn) {
                          delete card.isJustDrawn;
                          delete card.justDrawnKind;
                        }
                        draggingHandCardIdRef.current = card.instanceId;
                        try {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', card.instanceId);
                        } catch {}
                        setSelectedHandCard(card);
                      }}
                      onDragEnd={() => {
                        resetDragUiState();
                      }}
                      className="w-full h-full relative"
                    >
                    <img
                      src={card.image}
                      alt={card.name}
                      draggable={false}
                      className="w-full h-full object-cover object-center pointer-events-none select-none"
                    />

                    {/* Badge destacado de carta recién robada (Turno en Cian vs Extra en Magenta) o Quick jugable en Fase de Reacción */}
                    {isPlayableReactionQuick ? (
                      <div className="absolute top-0 inset-x-0 bg-[#0dfceb] text-[#070a10] text-[7px] sm:text-[8px] font-black uppercase tracking-wider text-center py-0.5 z-20 shadow-[0_0_10px_#0dfceb] pointer-events-none">
                        ⚡ QUICK ({handEffCost}€$)
                      </div>
                    ) : isExtraDraw ? (
                      <div className="absolute top-0 inset-x-0 bg-[#d946ef] text-white text-[7px] sm:text-[8px] font-black uppercase tracking-wider text-center py-0.5 z-20 shadow-[0_0_12px_#e879f9] animate-bounce pointer-events-none">
                        ✨ EXTRA
                      </div>
                    ) : isTurnDraw ? (
                      <div className="absolute top-0 inset-x-0 bg-[#0dfceb] text-[#070a10] text-[7px] sm:text-[8px] font-black uppercase tracking-wider text-center py-0.5 z-20 shadow-[0_0_10px_#0dfceb] animate-bounce pointer-events-none">
                        📥 TURNO
                      </div>
                    ) : null}
                    </div>
                  </motion.div>
                );
                });
              })()}
            </div>
          </div>
        </div>
      </footer>
    </div>

        {/* FRANJA 3 (DESKTOP): COLUMNA DE GIGS + FIXER + BOTÓN PROTAGONISTA END TURN / PASS */}
        <CyberRightGigsRail
          turnNumber={gameState.turnNumber || 1}
          botGigs={bot.gigs || []}
          botStreetCred={botStreetCred}
          botFixerDice={bot.fixerDice || []}
          playerGigs={p.gigs || []}
          playerStreetCred={playerStreetCred}
          playerFixerDice={p.fixerDice || []}
          eligiblePlayerDice={getEligibleFixerDice(p.fixerDice || [])}
          canRollFixerNow={Boolean(gameState.mulliganDecided && isMyTurn && (gameState.pendingGigRoll || gameState.phase === 'START_GIG_SELECT') && !rollingAnimation)}
          onRollFixerDie={(d) => triggerDiceRoll(d)}
          canAttackGigs={Boolean(canAttackGigs)}
          gigsToSteal={gigsToSteal}
          onAttackGigs={() => {
            if (!selectedFieldUnit) return;
            handlePlayerAttack('GIGS', null, []);
          }}
          onStealSpecificDie={(d) => handleStealSpecificDie(d)}
          isMyTurn={isMyTurn}
          isPendingGigRoll={Boolean(gameState.pendingGigRoll || gameState.phase === 'START_GIG_SELECT')}
          hasSoldThisTurn={Boolean(p.hasSoldThisTurn)}
          hasCalledLegendThisTurn={Boolean(p.hasCalledLegendThisTurn)}
          isBotThinking={isBotThinking}
          isResolving={Boolean(
            isInlineBoardTargeting ||
            isChoosingTriggerOrder ||
            pendingGearEquip ||
            pendingManualPayment ||
            pendingGigTheft ||
            gameState?.pendingModalChoice ||
            gameState?.pendingCardChoice
          )}
          hasPendingReaction={inMyReactionWindow}
          hasBlockerAssigned={Boolean(gameState?.pendingReaction?.blockerUnitId)}
          canUndo={Boolean(
            history.length > 0 &&
            !gameState?.isGameOver &&
            !gameState?.isSpectator &&
            (!gameState?.isPvp || hasPvpAuthority) &&
            (isMyTurn ||
              inMyReactionWindow ||
              isLocalSeatPromptOwner(gameState?.pendingTargetSelection, gameState) ||
              isLocalSeatPromptOwner(gameState?.pendingCardChoice, gameState) ||
              isLocalSeatPromptOwner(gameState?.pendingModalChoice, gameState))
          )}
          onUndo={handleUndo}
          targetGigInfo={
            isInlineBoardTargeting || pendingGearEquip || pendingManualPayment
              ? {
                  isBotGigEligible: (gig, idx) => isInlineBoardTargeting && isGigEligibleForInlineTarget('bot', gig, idx),
                  isPlayerGigEligible: (gig, idx) => isInlineBoardTargeting && isGigEligibleForInlineTarget('player', gig, idx),
                  selectedGig: stagedTarget?.kind === 'GIG' ? stagedTarget : null,
                  onInvalidGig: (owner, gig, idx) => {
                    notifyInvalidTarget(getGigInvalidTargetReason(owner, gig, idx));
                  },
                  onSelectGig: (owner, gig, idx) => {
                    clearInvalidTargetAlert();
                    const nextSpec = {
                      kind: 'GIG',
                      owner,
                      die: String(gig.die).toLowerCase(),
                      value: gig.value,
                      gigIndex: idx,
                      maxFace: getGigMaxFace(gig)
                    };
                    const act = activeTargetSel?.actionType;
                    const opensNumberPickerDirectly =
                      act === 'ADJUST_GIG' &&
                      ((activeTargetSel.maxDelta || 1) > 1 ||
                        (activeTargetSel.canIncrease && activeTargetSel.canDecrease) ||
                        Boolean(activeTargetSel.allowZero));
                    if (
                      opensNumberPickerDirectly ||
                      (stagedTarget?.kind === 'GIG' && stagedTarget.owner === owner && stagedTarget.gigIndex === idx)
                    ) {
                      setStagedTarget(nextSpec);
                      confirmInlineStagedTarget(nextSpec);
                    } else {
                      setStagedTarget(nextSpec);
                    }
                  }
                }
              : null
          }
          onPrimaryAction={() => {
            if (guardBlockingPrompt()) return;
            if (inMyReactionWindow) {
              handleResolveReactionCombat();
              return;
            }
            const forcedAttacker = (gameState.player?.field || []).find((u) => {
              if (!u.mustAttackNextTurn) return false;
              const canHitGigs = canUnitAttack(u, gameState.player, gameState, 'GIGS') && (gameState.bot?.gigs || []).length > 0;
              const canHitUnit = canUnitAttack(u, gameState.player, gameState, 'UNIT') && (gameState.bot?.field || []).some((bu) => bu.isSpent || u.canAttackReadyUnits);
              return canHitGigs || canHitUnit;
            });
            if (forcedAttacker) {
              setHolocall({
                title: '💢 ATAQUE OBLIGATORIO PENDIENTE',
                characterName: 'KIROSHI OS // PROTOCOLO DE COMBATE',
                message: `"${forcedAttacker.name}" está provocada y DEBE atacar este turno antes de que puedas pasar turno.`,
                type: 'warning'
              });
              return;
            }
            setSelectedHandCard(null);
            setSelectedFieldUnit(null);
            setHistory([]);
            passTurn(gameState, { deferStartPhase: !gameState.isPvp });
            setGameState({ ...gameState });
          }}
        />

        {/* FRANJA 4 (DESKTOP): PANEL LATERAL DERECHO FIJO — GAME LOG + CARDS + HOVER ZOOM */}
        <CyberRightSidebar
          modeTitle={
            isPvpMode
              ? `SALA ${pvpRoomCode} • ${isPvpSpectator ? '👁️ ESPECTADOR' : pvpSeat?.toUpperCase()}`
              : seriesState?.mode === 'arasaka_tower'
              ? `PISO ${seriesState.towerStage || 1}/${TOTAL_TOWER_STAGES} • ${(seriesState.towerRivalName || "JEFE").toUpperCase()}`
              : seriesState?.mode === 'ranked_bo3'
              ? `RANKED BO3 • J${seriesState.currentGame}/3 (${seriesState.playerScore}-${seriesState.botScore})`
              : 'SINGLE GAME'
          }
          modeBadge={
            isPvpMode
              ? `ONLINE PVP · 👁️ ${pvpSpectators.length}`
              : seriesState?.mode === 'arasaka_tower'
              ? 'CONQUISTA LA TORRE ARASAKA'
              : seriesState?.mode === 'ranked_bo3'
              ? 'NIGHT CITY RANKED'
              : 'MODO TESTEO'
          }
          pvpChatProps={
            isPvpMode && pvpRoomCode
              ? {
                  roomCode: pvpRoomCode,
                  messages: pvpChatMessages,
                  currentUser: currentUser
                    ? {
                        uid: currentUser.uid,
                        displayName:
                          userProfile?.displayName ||
                          currentUser.displayName ||
                          currentUser.email?.split('@')[0] ||
                          'Netrunner',
                        email: currentUser.email || ''
                      }
                    : null,
                  mySeat: pvpSeat || 'spectator',
                  allowSpectatorChat: pvpRoom?.allowSpectatorChat !== false
                }
              : null
          }
          botLegends={bot.legends || []}
          onHoverCard={setHoveredCard}
          isFullscreen={isFullscreen}
          onToggleFullscreen={toggleFullscreen}
          sfxEnabled={sfxEnabled}
          onToggleSfx={toggleSfx}
          actionLog={gameState.actionLog || []}
          hoveredCard={hoveredCard}
          botSpotlight={botSpotlight}
          displayCard={rawDisplayCard}
          onInspectCard={(c) => setInspectedCard(c)}
          autoPayEddies={autoPayEddies}
          onToggleAutoPay={() => {
            const next = !autoPayEddies;
            setAutoPayEddies(next);
            try {
              localStorage.setItem('cp_sim_auto_pay', String(next));
            } catch {}
          }}
          botStepPauseEnabled={botStepPauseEnabled}
          onToggleBotPause={() => {
            const next = !botStepPauseEnabled;
            setBotStepPauseEnabled(next);
            botStepPauseEnabledRef.current = next;
          }}
          canUndo={Boolean(
            history.length > 0 &&
            !gameState?.isGameOver &&
            !gameState?.isSpectator &&
            (!gameState?.isPvp || hasPvpAuthority) &&
            (isMyTurn ||
              inMyReactionWindow ||
              isLocalSeatPromptOwner(gameState?.pendingTargetSelection, gameState) ||
              isLocalSeatPromptOwner(gameState?.pendingCardChoice, gameState) ||
              isLocalSeatPromptOwner(gameState?.pendingModalChoice, gameState))
          )}
          onUndo={handleUndo}
          canConcede={Boolean(gameState && !gameState.isGameOver && !gameState.isSpectator && (!isPvpMode || pvpRoom?.status === 'PLAYING'))}
          onConcede={handleConcedeMatch}
          onGoHome={() => {
            handleCancelPendingBotAck();
            setShowLobby(true);
          }}
          onOpenRules={() => {
            setHelpModalTab('turn');
            setShowRulesModal(true);
          }}
          onOpenLeaderboard={() => setShowLeaderboardModal(true)}
          onOpenDeckSelector={() => handleResetGame()}
          onOpenBugReport={() => setShowBugReportModal(true)}
        />
  </div>

      {/* =====================================================================
          MENÚS DESPLEGABLES / FLOTANTES (Fondo Translúcido y font-mono)
         ===================================================================== */}

      {/* BARRA SUPERIOR FLOTANTE PVP (ESPECTADOR / ESPERANDO RIVAL / TEMPORIZADOR 120s ANTI-AFK / RENDIRSE) */}
      {isPvpMode && !showLobby && pvpRoom?.status === 'PLAYING' && !gameState.isGameOver && (() => {
        const anchorMs = Number(pvpRoom?.turnAuthorityChangedAtMs || pvpRoom?.updatedAtMs || pvpNowMs);
        const remMs = Math.max(0, PVP_INACTIVITY_TIMEOUT_MS - Math.max(0, pvpNowMs - anchorMs));
        const remSec = Math.ceil(remMs / 1000);
        const mm = String(Math.floor(remSec / 60)).padStart(2, '0');
        const ss = String(remSec % 60).padStart(2, '0');
        const isWarning = remSec <= PVP_TIMEOUT_WARNING_SEC && remSec > 0;
        const isExpired = remSec <= 0;
        const oppSeatKey = pvpSeat === 'p1' ? 'p2' : 'p1';
        const oppLastSeen = Number(pvpRoom?.players?.[oppSeatKey]?.lastSeenAt || 0);
        const oppDisconnected = !isPvpSpectator && oppLastSeen > 0 && pvpNowMs - oppLastSeen > 45_000;

        const handleClaimTimeout = async () => {
          if (pvpClaimingTimeout || !pvpRoomCode || !pvpSeat) return;
          setPvpClaimingTimeout(true);
          try {
            await claimPvpTimeoutVictory(pvpRoomCode, pvpSeat);
          } catch (err) {
            setHolocall({
              title: '⏱️ TEMPORIZADOR ANTI-AFK',
              characterName: 'KIROSHI OS // ÁRBITRO PVP',
              message: err?.message || 'No se pudo reclamar la victoria todavía.',
              type: 'warning'
            });
          } finally {
            setPvpClaimingTimeout(false);
          }
        };

        return (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-[48] pointer-events-none font-mono select-none max-w-[96vw]">
          <div className={`pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-md bg-[#070b14]/94 border backdrop-blur-md text-[10px] transition-colors ${
            isWarning && hasPvpAuthority
              ? 'border-[#FF003C] shadow-[0_0_28px_rgba(255,0,60,0.6)]'
              : 'border-[#c084fc]/60 shadow-[0_0_24px_rgba(192,132,252,0.3)]'
          }`}>
            {/* Temporizador de inactividad 120s */}
            <span
              className={`px-1.5 py-0.5 rounded-sm font-black tracking-wider border ${
                isExpired
                  ? 'bg-[#FF003C] border-[#FF003C] text-white animate-pulse'
                  : isWarning
                  ? 'bg-[#FF003C]/25 border-[#FF003C] text-[#FF003C] animate-pulse'
                  : 'bg-black/80 border-[#0dfceb]/40 text-[#0dfceb]'
              }`}
              title="Temporizador de inactividad por turno/reacción (120 segundos). Se reinicia con cada jugada."
            >
              ⏱️ {mm}:{ss}
            </span>

            {isPvpSpectator ? (
              <>
                <span className="px-1.5 py-0.5 bg-[#FCEE0A] text-black font-black rounded-sm">👁️ ESPECTADOR</span>
                <span className="text-gray-200 font-bold">
                  {p.name} vs {bot.name} ({pvpSpectators.length} viendo)
                </span>
                <button
                  type="button"
                  onClick={handleExitPvpSession}
                  className="ml-1 px-2 py-0.5 bg-[#1b0b12] hover:bg-[#FF003C] border border-[#FF003C]/60 text-[#FF003C] hover:text-white font-black uppercase rounded cursor-pointer transition-colors"
                >
                  SALIR
                </button>
              </>
            ) : !hasPvpAuthority ? (
              <>
                <span className="w-2 h-2 rounded-full bg-[#FF003C] animate-ping" />
                <span className="text-[#FCEE0A] font-black uppercase">
                  {gameState.pendingReaction
                    ? `Esperando reacción de ${bot.name}...`
                    : gameState.pendingCardChoice || gameState.pendingModalChoice || gameState.pendingTargetSelection
                    ? `Esperando decisión de ${bot.name}...`
                    : `Turno de ${bot.name}...`}
                </span>
                {oppDisconnected && (
                  <span className="px-1.5 py-0.5 bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C] font-black rounded-sm animate-pulse">
                    ⚠️ RIVAL DESCONECTADO
                  </span>
                )}
                {isExpired && (
                  <button
                    type="button"
                    disabled={pvpClaimingTimeout}
                    onClick={handleClaimTimeout}
                    className="px-2.5 py-0.5 bg-[#00FF9C] hover:bg-white text-black font-black uppercase rounded cursor-pointer shadow-[0_0_16px_rgba(0,255,156,0.75)] animate-pulse disabled:opacity-50"
                  >
                    {pvpClaimingTimeout ? 'VERIFICANDO...' : '🏆 RECLAMAR VICTORIA (RIVAL AFK)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleConcedeMatch}
                  className="ml-1 px-2 py-0.5 bg-[#1b0b12] hover:bg-[#FF003C] border border-[#FF003C]/60 text-[#FF003C] hover:text-white font-black uppercase rounded cursor-pointer transition-colors"
                >
                  🏳️ RENDIRSE
                </button>
              </>
            ) : (
              <>
                <span className={`w-2 h-2 rounded-full ${isWarning || isExpired ? 'bg-[#FF003C] animate-ping' : 'bg-[#0dfceb] animate-pulse'}`} />
                <span className={`${isWarning || isExpired ? 'text-[#FF003C] animate-pulse' : 'text-[#0dfceb]'} font-black uppercase`}>
                  {isExpired
                    ? '⚠️ ¡TIEMPO AGOTADO! ACTÚA YA O EL RIVAL PUEDE RECLAMAR VICTORIA'
                    : isWarning
                    ? `⚠️ ¡QUEDAN ${remSec}s! ES TU TURNO`
                    : `ONLINE · SALA ${pvpRoomCode}${pvpSpectators.length > 0 ? ` · 👁️ ${pvpSpectators.length}` : ''}`}
                </span>
                {oppDisconnected && (
                  <span className="px-1.5 py-0.5 bg-[#FF003C]/20 border border-[#FF003C] text-[#FF003C] font-black rounded-sm animate-pulse">
                    ⚠️ RIVAL DESCONECTADO
                  </span>
                )}
                {pvpRoom?.allowSpectators && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        const url = `${window.location.origin}${window.location.pathname}?room=${pvpRoomCode}`;
                        navigator.clipboard?.writeText(url);
                        setPvpLinkCopied(true);
                        window.setTimeout(() => setPvpLinkCopied(false), 2000);
                      } catch {}
                    }}
                    className="px-1.5 py-0.5 bg-[#0dfceb]/10 hover:bg-[#0dfceb] border border-[#0dfceb]/50 text-[#0dfceb] hover:text-black font-black uppercase rounded cursor-pointer transition-colors"
                    title="Copiar enlace directo para invitar espectadores"
                  >
                    {pvpLinkCopied ? '✓ COPIADO' : '📋 INVITAR'}
                  </button>
                )}
                {pvpSyncError && <span className="text-[#FF003C] font-bold">({pvpSyncError})</span>}
                <button
                  type="button"
                  onClick={handleConcedeMatch}
                  className="ml-1 px-2 py-0.5 bg-[#1b0b12] hover:bg-[#FF003C] border border-[#FF003C]/60 text-[#FF003C] hover:text-white font-black uppercase rounded cursor-pointer transition-colors"
                >
                  🏳️ RENDIRSE
                </button>
              </>
            )}
          </div>
        </div>
        );
      })()}

      {/* NOTIFICACIÓN DESTACADA DE ELECCIÓN DE PRIMER TURNO EN PVP ONLINE */}
      {isPvpMode && pvpStarterBanner && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[88] w-[92vw] max-w-xl pointer-events-none font-mono select-none">
          {(() => {
            const iGoFirst = !isPvpSpectator && pvpStarterBanner.starterSeat === pvpSeat;
            const accent = iGoFirst ? '#0dfceb' : '#FCEE0A';
            return (
              <motion.div
                key={pvpStarterBanner.id}
                initial={{ opacity: 0, y: -24, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -16 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                style={{
                  clipPath: CYBER_CLIP,
                  borderColor: accent,
                  boxShadow: `0 0 42px ${accent}66, 0 16px 40px rgba(0,0,0,0.9)`
                }}
                className="pointer-events-auto bg-[#070b14]/97 backdrop-blur-md border-2 px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 text-left">
                  <div className="flex flex-wrap items-center gap-2 mb-0.5">
                    <span
                      className="px-2 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-widest text-black"
                      style={{ backgroundColor: accent }}
                    >
                      🎲 ORDEN DE SALIDA DECIDIDO
                    </span>
                    <span className="text-[10px] text-gray-400 uppercase font-bold">
                      {pvpStarterBanner.context === 'BO3'
                        ? `PARTIDA ${pvpStarterBanner.gameNumber}/3`
                        : 'INICIO DE PARTIDA'}
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-black text-white uppercase tracking-wide">
                    {isPvpSpectator
                      ? `⚡ SALE PRIMERO: ${pvpStarterBanner.starterName}`
                      : iGoFirst
                      ? '⚡ ¡TÚ SALES PRIMERO EN ESTA PARTIDA!'
                      : `🛡️ ${pvpStarterBanner.starterName} SALE PRIMERO`}
                  </div>
                  <p className="text-[11px] text-gray-300 font-sans mt-0.5">
                    <strong className="text-[#FCEE0A]">{pvpStarterBanner.chosenByName}</strong> ha elegido quién juega el Turno 1.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPvpStarterBanner(null)}
                  className="text-gray-400 hover:text-white text-sm font-black px-2 py-1 cursor-pointer shrink-0"
                  title="Cerrar aviso"
                >
                  ✕
                </button>
              </motion.div>
            );
          })()}
        </div>
      )}

      {/* OVERLAY PVP FASE D20 (SINCRONIZADO ENTRE AMBOS JUGADORES Y ESPECTADORES) */}
      {isPvpMode && pvpRoom?.status === 'D20' && pvpRoom?.d20 && (
        <div className="fixed inset-0 z-[65] bg-[#050810]/94 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none">
          <div style={{ clipPath: CYBER_CLIP }} className="max-w-lg w-full bg-[#070b14] border-2 border-[#FCEE0A] p-6 text-center space-y-5 shadow-[0_0_60px_rgba(252,238,10,0.35)]">
            <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0dfceb]">
              🌐 DUELO D20 DE INICIATIVA · SALA {pvpRoomCode}
            </div>
            <div className="grid grid-cols-2 gap-4 items-center">
              <div className="bg-[#0b1222] border border-[#0dfceb]/50 rounded-lg p-4">
                <div className="text-xs font-black text-[#0dfceb] uppercase truncate">{pvpRoom.players?.p1?.name || 'P1'}</div>
                <div className="text-4xl font-black text-white mt-2">{pvpRoom.d20.p1Roll}</div>
              </div>
              <div className="bg-[#190912] border border-[#FF003C]/50 rounded-lg p-4">
                <div className="text-xs font-black text-[#FF003C] uppercase truncate">{pvpRoom.players?.p2?.name || 'P2'}</div>
                <div className="text-4xl font-black text-white mt-2">{pvpRoom.d20.p2Roll}</div>
              </div>
            </div>
            {pvpRoom.d20.rollWinner === pvpSeat ? (
              <div className="space-y-3">
                <p className="text-xs text-[#FCEE0A] font-black uppercase">
                  🏆 ¡Has ganado la tirada D20! Elige quién juega primero:
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => submitPvpStarterChoice(pvpRoomCode, pvpSeat, pvpSeat, initialCards)}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="px-5 py-2.5 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase cursor-pointer"
                  >
                    ⚡ SALGO PRIMERO
                  </button>
                  <button
                    type="button"
                    onClick={() => submitPvpStarterChoice(pvpRoomCode, pvpSeat, pvpSeat === 'p1' ? 'p2' : 'p1', initialCards)}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="px-5 py-2.5 bg-[#FCEE0A] hover:bg-white text-black font-black text-xs uppercase cursor-pointer"
                  >
                    🛡️ SALE EL RIVAL
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-300">
                ⏳ Esperando a que <strong className="text-[#FCEE0A]">{pvpRoom.players?.[pvpRoom.d20.rollWinner]?.name || 'el ganador'}</strong> decida quién sale primero...
              </p>
            )}
          </div>
        </div>
      )}

      {/* OVERLAY PVP FASE MULLIGAN INDEPENDIENTE (AMBOS DECIDEN ANTES DE TURNO 1) */}
      {isPvpMode && pvpRoom?.status === 'MULLIGAN' && (
        <div className="fixed inset-0 z-[65] bg-[#050810]/94 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none">
          <div className="max-w-5xl w-full text-center space-y-5">
            <div className="space-y-1.5">
              <span className="px-3 py-0.5 bg-[#c084fc] text-black text-[10px] font-black uppercase tracking-widest rounded-sm">
                🌐 MULLIGAN ONLINE · SALA {pvpRoomCode}
              </span>
              <h2 className="text-2xl sm:text-3xl font-black text-[#FCEE0A] uppercase tracking-[0.16em]">
                {isPvpSpectator ? 'ESPERANDO MULLIGAN' : 'TU MANO INICIAL'}
              </h2>
            </div>

            {(() => {
              const starterSeatNow =
                pvpRoom?.starterAnnouncement?.starterSeat ||
                pvpRoom?.d20?.chosenStarter ||
                pvpRoom?.series?.nextStarter ||
                pvpRoom?.canonicalState?.activePlayer ||
                null;
              if (!starterSeatNow) return null;
              const iGoFirst = !isPvpSpectator && starterSeatNow === pvpSeat;
              const starterNameNow =
                pvpRoom?.starterAnnouncement?.starterName ||
                pvpRoom?.players?.[starterSeatNow]?.name ||
                starterSeatNow.toUpperCase();
              const chooserNameNow = pvpRoom?.starterAnnouncement?.chosenByName || null;
              return (
                <div
                  style={{ clipPath: CYBER_CLIP }}
                  className={`mx-auto max-w-2xl px-4 py-3 border-2 shadow-2xl flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4 ${
                    iGoFirst
                      ? 'bg-[#0dfceb]/15 border-[#0dfceb] shadow-[0_0_32px_rgba(13,252,235,0.4)]'
                      : 'bg-[#FF003C]/15 border-[#FF003C] shadow-[0_0_32px_rgba(255,0,60,0.35)]'
                  }`}
                >
                  <span
                    className={`px-2.5 py-1 rounded-sm text-[11px] font-black uppercase tracking-widest shrink-0 ${
                      iGoFirst ? 'bg-[#0dfceb] text-black' : 'bg-[#FF003C] text-white'
                    }`}
                  >
                    {isPvpSpectator
                      ? `⚡ SALE PRIMERO: ${starterNameNow}`
                      : iGoFirst
                      ? '⚡ ¡SALES TÚ PRIMERO!'
                      : `🛡️ SALE PRIMERO: ${starterNameNow}`}
                  </span>
                  <span className="text-xs text-gray-100 font-sans text-center sm:text-left">
                    {chooserNameNow && (
                      <>
                        <strong className="text-[#FCEE0A]">{chooserNameNow}</strong> ha elegido el orden de salida.{' '}
                      </>
                    )}
                    {isPvpSpectator
                      ? `${starterNameNow} jugará el Turno 1 con sus 2 Leyendas izquierdas giradas.`
                      : iGoFirst
                      ? 'Empezarás el Turno 1 (tus 2 Leyendas izquierdas comienzan giradas).'
                      : 'Jugarás en segundo lugar (todas tus Leyendas comienzan listas).'}
                  </span>
                </div>
              );
            })()}

            {isPvpSpectator ? (
              <p className="text-xs text-gray-300">
                👁️ Los jugadores están decidiendo si conservan su mano inicial o hacen Mulligan...
              </p>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 justify-items-center py-2">
                  {(p.hand || []).map((c) => (
                    <div
                      key={c.instanceId}
                      onClick={() => setInspectedCard(c)}
                      className="w-32 sm:w-36 md:w-full max-w-[165px] aspect-[5/7] bg-black rounded-lg border border-white/20 hover:border-[#FCEE0A] relative overflow-hidden shadow-2xl transition-all hover:scale-105 cursor-pointer"
                    >
                      <img src={c.image} alt={c.name} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>

                {pvpRoom?.players?.[pvpSeat]?.mulliganChoice &&
                pvpRoom.players[pvpSeat].mulliganChoice !== 'PENDING' ? (
                  <p className="text-xs text-[#0dfceb] font-black uppercase animate-pulse">
                    ✓ Decisión enviada ({pvpRoom.players[pvpSeat].mulliganChoice === 'KEEP' ? 'MANO CONSERVADA' : 'MULLIGAN'}). Esperando a tu rival...
                  </p>
                ) : (
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => submitPvpMulliganChoice(pvpRoomCode, pvpSeat, 'MULLIGAN')}
                      className="px-7 py-2.5 bg-[#0b1220] border border-[#0dfceb]/60 hover:border-white text-[#0dfceb] hover:text-white font-black text-xs uppercase tracking-widest rounded-sm cursor-pointer transition-colors"
                    >
                      MULLIGAN
                    </button>
                    <button
                      type="button"
                      onClick={() => submitPvpMulliganChoice(pvpRoomCode, pvpSeat, 'KEEP')}
                      className="px-8 py-2.5 bg-[#FCEE0A] hover:bg-white text-[#070a10] font-black text-xs uppercase tracking-widest rounded-sm cursor-pointer shadow-[0_0_24px_rgba(252,238,10,0.5)] transition-colors"
                    >
                      CONSERVAR MANO
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* OVERLAY PVP FASE BANQUILLO / SIDEBOARD ENTRE PARTIDAS BO3 */}
      {isPvpMode && pvpRoom?.status === 'SIDEBOARD' && (
        <CyberPvpSideboardModal
          room={pvpRoom}
          mySeat={pvpSeat}
          allCards={initialCards}
          onSubmitSideboard={(updatedDeck) => submitPvpSideboard(pvpRoomCode, pvpSeat, updatedDeck, initialCards)}
          onCancelSideboardReady={() => cancelPvpSideboardReady(pvpRoomCode, pvpSeat)}
          onSubmitStarter={(starterSeat) => submitPvpNextGameStarter(pvpRoomCode, pvpSeat, starterSeat, initialCards)}
          onInspectCard={(c) => setInspectedCard(c)}
          onLeaveSeries={() => {
            setCyberConfirmModal({
              title: '🏳️ ABANDONAR SERIE BO3',
              message: '¿Seguro que quieres abandonar esta serie BO3 online? Contará como derrota.',
              confirmLabel: '🏳️ ABANDONAR',
              cancelLabel: 'CANCELAR',
              danger: true,
              onConfirm: () => handleExitPvpSession()
            });
          }}
        />
      )}

      {/* 0. MODAL DE TIRADA DE D20 INICIAL (ELECCIÓN DE PRIMER TURNO - ANIMACIÓN DADOS AMARILLO Y ROJO) */}
      {gameState?.pendingFirstPlayerSelection && (
        <CyberD20RollModal
          selection={gameState.pendingFirstPlayerSelection}
          onConfirmStarter={handleConfirmStartingPlayer}
          onReroll={handleRerollD20}
        />
      )}

      {/* 1. MODAL MINIMALISTA DE OPENING HAND (MULLIGAN — SOLO MODO IA; PVP TIENE SU PROPIO OVERLAY SINCRONIZADO) */}
      {!isPvpMode && !gameState.mulliganDecided && !gameState.pendingFirstPlayerSelection && (
        <div className="fixed inset-0 z-50 bg-[#050810]/88 backdrop-blur-md flex items-center justify-center p-4 font-mono">
          <div className="max-w-5xl w-full text-center space-y-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5">
                <span
                  className={`px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest rounded-sm ${
                    gameState.activePlayer === 'player'
                      ? 'bg-[#0dfceb] text-[#070a10]'
                      : 'bg-[#FF003C] text-white'
                  }`}
                >
                  {gameState.activePlayer === 'player' ? 'SALES PRIMERO' : 'SALES SEGUNDO'}
                </span>
                <span className="px-2.5 py-0.5 bg-white/10 text-gray-200 text-[10px] font-black uppercase tracking-widest rounded-sm">
                  {seriesState?.mode === 'ranked_bo3' ? `MEJOR DE 3 • J${seriesState.currentGame}/3` : seriesState?.mode === 'arasaka_tower' ? `TORRE PISO ${seriesState.towerStage || 1}/11` : 'PARTIDA ÚNICA'}
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-[#FCEE0A] uppercase tracking-[0.18em] drop-shadow-[0_0_15px_rgba(252,238,10,0.45)]">
                MANO INICIAL
              </h2>
            </div>

            {/* 6 cartas grandes en fila limpia */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 justify-items-center py-2">
              {p.hand.map((c) => (
                <div
                  key={c.instanceId}
                  onClick={() => setInspectedCard(c)}
                  className="w-32 sm:w-36 md:w-full max-w-[165px] aspect-[5/7] bg-black rounded-lg border border-white/20 hover:border-[#FCEE0A] relative overflow-hidden shadow-2xl transition-all hover:scale-105 cursor-pointer"
                >
                  <img src={c.image} alt={c.name} className="w-full h-full object-cover" />
                </div>
              ))}
            </div>

            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    mulliganHand(gameState, 'player');
                    setGameState({ ...gameState });
                  }}
                  className="px-7 py-2.5 bg-[#0b1220] border border-[#0dfceb]/60 hover:border-white text-[#0dfceb] hover:text-white font-black text-xs uppercase tracking-widest rounded-sm cursor-pointer transition-colors"
                >
                  MULLIGAN
                </button>
                <button
                  type="button"
                  onClick={() => {
                    keepHand(gameState, 'player');
                    setGameState({ ...gameState });
                  }}
                  className="px-8 py-2.5 bg-[#FCEE0A] hover:bg-white text-[#070a10] font-black text-xs uppercase tracking-widest rounded-sm cursor-pointer shadow-[0_0_24px_rgba(252,238,10,0.5)] transition-colors"
                >
                  CONSERVAR MANO
                </button>
              </div>
              <p className="text-[11px] text-gray-500 font-sans">
                Mulligan baraja tu mano entera de vuelta al mazo y roba 6 cartas nuevas.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. MODAL MINIMALISTA DE SELECCIÓN DE DADO FIXER (inmediato tras Mulligan en Turno 1; en turnos posteriores espera al enderezado) */}
      {gameState.mulliganDecided &&
        isMyTurn &&
        !gameState.pendingStartPhase &&
        (gameState.pendingGigRoll || gameState.phase === 'START_GIG_SELECT') &&
        p.fixerDice.length > 0 &&
        !rollingAnimation &&
        !turnBanner &&
        !delayingFixerModal &&
        (Number(gameState.turnNumber || 1) === 1 ||
          prevTurnBannerKeyRef.current === `${gameState.matchId}-${gameState.turnNumber}-${gameState.activePlayer}`) && (
        <div className="fixed inset-0 z-[52] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 font-mono">
          <div
            style={{ clipPath: CYBER_CLIP }}
            className="max-w-lg w-full bg-[#070c16]/96 border border-[#0dfceb]/50 p-5 sm:p-6 text-center space-y-5 shadow-[0_0_50px_rgba(0,0,0,0.85)]"
          >
            <div className="text-left space-y-0.5 border-b border-white/10 pb-3">
              <span className="text-[9px] text-[#FCEE0A] uppercase tracking-widest block font-bold">
                ELIGE UN DADO • FASE DE INICIO
              </span>
              <h3 className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
                GANA UN GIG: ELIGE UN DADO DEL FIXER
              </h3>
            </div>

            <div className="space-y-2">
              <span className="text-[9px] text-gray-500 uppercase tracking-widest block">TU FIXER</span>
              <div className="flex flex-wrap items-center justify-center gap-4 py-2">
                {p.fixerDice.map((d) => {
                  const isD20Disabled = p.fixerDice.length > 1 && d.toLowerCase() === 'd20';
                  return (
                    <button
                      key={d}
                      type="button"
                      disabled={isD20Disabled}
                      onClick={() => triggerDiceRoll(d)}
                      className={`p-2 rounded transition-all ${
                        isD20Disabled
                          ? 'opacity-25 cursor-not-allowed'
                          : 'cursor-pointer hover:scale-115 active:scale-95'
                      }`}
                      title={
                        isD20Disabled
                          ? 'El D20 siempre es el último dado en tirarse'
                          : `Clic para lanzar ${d.toUpperCase()} y ganar un nuevo Gig`
                      }
                    >
                      <CyberDieShape
                        dieType={d}
                        size={72}
                        color="#0dfceb"
                        dimmed={isD20Disabled}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. ANIMACIÓN POLIÉDRICA CYBERPUNK AL LANZAR DADO (RESULTADO ALEATORIO) */}
      {rollingAnimation && (
        <div className="fixed inset-0 z-50 bg-[#000000]/85 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none">
          <div
            style={{ clipPath: CYBER_CLIP }}
            className="max-w-md w-full bg-[#070a10] border-2 border-[#FCEE0A] p-8 flex flex-col items-center justify-center space-y-6 shadow-[0_0_70px_rgba(252,238,10,0.55)] text-center relative overflow-hidden"
          >
            {/* Rayos láser animados */}
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#0dfceb] to-transparent top-0 animate-pulse" />
            <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#FCEE0A] to-transparent bottom-0 animate-pulse" />

            <span className="text-[10px] text-[#0dfceb] uppercase tracking-widest font-bold">
              {rollingAnimation.isFinished ? '// DADO FIJADO //' : '// LANZANDO DADO EN EL FIXER //'}
            </span>

            {/* Dado girando a toda velocidad con números aleatorios parpadeando */}
            <motion.div
              animate={
                rollingAnimation.isFinished
                  ? { rotate: 0, scale: [1.3, 1], y: [-12, 0] }
                  : {
                      rotate: [0, 90, 180, 270, 360],
                      scale: [0.95, 1.15, 0.95, 1.1, 1],
                      y: [0, -10, 5, -5, 0]
                    }
              }
              transition={
                rollingAnimation.isFinished
                  ? { duration: 0.45, type: 'spring' }
                  : { repeat: Infinity, duration: 0.45, ease: 'linear' }
              }
              className="my-3 relative flex items-center justify-center"
            >
              <PolyhedralDie
                type={rollingAnimation.dieType}
                value={rollingAnimation.currentValue}
                size={144}
                isWaiting={false}
                isStolen={false}
              />
            </motion.div>

            <div className="space-y-1">
              <h4 className="text-4xl font-black uppercase tracking-wider text-white">
                {rollingAnimation.dieType.toUpperCase()}:{' '}
                <span
                  className={
                    rollingAnimation.isFinished
                      ? 'text-[#FCEE0A] drop-shadow-[0_0_20px_#FCEE0A]'
                      : 'text-[#0dfceb]'
                  }
                >
                  {rollingAnimation.currentValue}
                </span>
              </h4>
              <span className="text-xs block font-bold text-gray-400">
                {rollingAnimation.isFinished
                  ? `⭐ ¡${rollingAnimation.finalValue} Credibilidad sumada a tus Gigs!`
                  : `Generando entropía cuántica de Night City...`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 2. MODAL FLOTANTE DE INSPECCIÓN HD CON VOLTEO ANVERSO / REVERSO (SIEMPRE POR ENCIMA DE CUALQUIER MODAL INTERACTIVO) */}
      {inspectedCard && (() => {
        const isLeg = isLegendCard(inspectedCard);
        const backSrc = isLeg ? '/images/back_leyenda.jpg' : '/images/back_normal.png';

        return (
          <div
            className="fixed inset-0 z-[95] bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 font-mono select-none"
            onClick={() => {
              setInspectedCard(null);
              setIsInspectedFlipped(false);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-xl w-auto max-h-[96vh] flex flex-col bg-[#070a10]/98 border-2 border-[#0dfceb] p-3 sm:p-4 space-y-2 relative shadow-[0_0_60px_rgba(13,252,235,0.45)] backdrop-blur-md"
            >
              <div className="flex items-center justify-between border-b border-[#0dfceb]/30 pb-2 gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-gray-400 uppercase truncate">
                      {inspectedCard.isLegendUnit ? '👑 LEYENDA • UNIDAD (EN CAMPO)' : isLeg ? '👑 LEYENDA' : inspectedCard.officialType || inspectedCard.cardType || 'UNIDAD / GEAR / PROGRAMA'}
                    </span>
                    <span className="text-[9px] px-1.5 py-0.2 bg-[#0dfceb]/20 border border-[#0dfceb]/50 text-[#0dfceb] font-black uppercase rounded">
                      PANTALLA COMPLETA
                    </span>
                  </div>
                  <span className="text-xs sm:text-sm text-[#0dfceb] font-black uppercase truncate block">
                    {inspectedCard.name}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsInspectedFlipped(!isInspectedFlipped)}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="px-2.5 py-1 bg-[#FCEE0A] hover:bg-white text-[#070a10] font-black text-[10px] uppercase cursor-pointer transition-all shadow"
                    title="Girar carta para ver el reverso oficial"
                  >
                    {isInspectedFlipped ? 'VER ANVERSO' : 'VER REVERSO'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setInspectedCard(null);
                      setIsInspectedFlipped(false);
                    }}
                    className="p-1 px-2 bg-[#000000] border border-gray-700 hover:border-white text-gray-300 hover:text-white cursor-pointer font-bold text-xs"
                    title="Cerrar (ESC)"
                  >
                    ✕ ESC
                  </button>
                </div>
              </div>

              <div
                className="w-full flex-1 flex items-center justify-center py-1 cursor-pointer select-none overflow-hidden"
                onClick={() => setIsInspectedFlipped(!isInspectedFlipped)}
                title="Haz clic para voltear la carta // Pulsa ESC para cerrar"
              >
                <img
                  src={isInspectedFlipped ? backSrc : inspectedCard.image}
                  alt={isInspectedFlipped ? 'Reverso oficial' : inspectedCard.name}
                  className="max-h-[76vh] sm:max-h-[82vh] w-auto max-w-full object-contain rounded-md transition-transform duration-200 hover:scale-[1.01] shadow-[0_0_35px_rgba(0,0,0,0.95)]"
                />
              </div>

              <div className="text-center text-[10px] text-gray-400 border-t border-gray-900 pt-1.5 flex items-center justify-between">
                <span>
                  Reverso:{' '}
                  <strong className={isLeg ? 'text-[#FCEE0A]' : 'text-[#0dfceb]'}>
                    {isLeg ? 'LEYENDA (DORADO)' : 'NORMAL (UNIDADES, GEARS, PROGRAMAS)'}
                  </strong>
                </span>
                <span className="text-gray-500">[Clic para girar • ESC para cerrar]</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 2.1. VISOR FLOTANTE DE HOVER EN GRANDE POR ENCIMA DE MODALES INTERACTIVOS (ELECCIONES, TRASH, RIVER WARD, ETC.) */}
      {!inspectedCard &&
        hoveredCard?.image &&
        (hasOwnPendingCardChoice ||
          hasOwnPendingModalChoice ||
          Boolean(pendingLegendGearModal) ||
          Boolean(viewingTrashModal) ||
          Boolean(pendingGigTheft)) && (
          <div className="fixed left-3 xl:left-6 top-1/2 -translate-y-1/2 z-[85] pointer-events-none hidden lg:flex flex-col w-64 xl:w-72 bg-[#070a10]/96 border-2 border-[#0dfceb] p-2.5 shadow-[0_0_45px_rgba(13,252,235,0.45)] backdrop-blur-md font-mono select-none rounded-sm">
            <div className="flex items-center justify-between gap-2 border-b border-[#0dfceb]/35 pb-1.5 mb-2">
              <span className="text-[11px] font-black text-[#0dfceb] uppercase truncate">
                {hoveredCard.name || 'Carta'}
              </span>
              <span className="text-[8px] font-black text-[#FCEE0A] uppercase shrink-0">
                KIROSHI ZOOM
              </span>
            </div>
            <div className="w-full aspect-[7/10] bg-black rounded overflow-hidden border border-white/15">
              <img
                src={hoveredCard.image}
                alt={hoveredCard.name || 'Carta'}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[9px] text-gray-400">
              <span className="uppercase truncate">
                {hoveredCard.officialType || hoveredCard.cardType || 'CARTA'}
              </span>
              <span className="text-[#FCEE0A] font-bold shrink-0">Clic der: HD</span>
            </div>
          </div>
        )}

      {/* 3. MODAL FLOTANTE DE REGISTRO DE COMBATE (TERMINAL NETWATCH) */}
      {showLogModal && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/85 backdrop-blur-md flex items-center justify-center p-4 font-mono text-xs"
          onClick={() => setShowLogModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ clipPath: CYBER_CLIP }}
            className="max-w-2xl w-full bg-[#070a10]/95 border-2 border-[#0dfceb] p-6 space-y-4 max-h-[80vh] flex flex-col backdrop-blur-md shadow-[0_0_50px_rgba(13,252,235,0.35)]"
          >
            <div className="flex items-center justify-between border-b border-[#0dfceb]/30 pb-3">
              <span className="font-bold text-[#FCEE0A] uppercase flex items-center gap-2">
                <Terminal className="w-4 h-4 text-[#0dfceb]" />
                <span>REGISTRO DE COMBATE // TERMINAL NETWATCH</span>
              </span>
              <button
                type="button"
                onClick={() => setShowLogModal(false)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-2 cyber-scrollbar font-mono text-xs">
              {gameState.actionLog.length === 0 ? (
                <span className="text-gray-600 italic">No hay acciones registradas aún.</span>
              ) : (
                gameState.actionLog.map((logItem, idx) => {
                  const isObj = typeof logItem === 'object' && logItem !== null;
                  const text = isObj ? logItem.text : String(logItem || '');
                  const time = isObj && logItem.timestamp ? logItem.timestamp : null;
                  const isPlayer = text.includes('Netrunner') || text.includes('(Tú)') || text.includes('Jugador 1') || (isObj && logItem.player === 'player');
                  const isBot = text.includes('Rival') || text.includes('Bot') || text.includes('Jugador 2') || (isObj && logItem.player === 'bot');
                  const colorClass = isPlayer
                    ? 'text-[#0dfceb]'
                    : isBot
                    ? 'text-[#FF003C]'
                    : text.includes('//') || text.includes('==')
                    ? 'text-gray-500 font-bold'
                    : 'text-[#FCEE0A]';

                  return (
                    <div
                      key={isObj ? logItem.id || idx : idx}
                      className="flex items-start gap-2 py-1 px-1.5 border-b border-gray-900/60 hover:bg-white/[0.02] rounded transition-colors"
                    >
                      <span className="text-gray-600 text-[10px] shrink-0 font-mono select-none pt-0.5">
                        {time ? `[${time}]` : `[#${gameState.actionLog.length - idx}]`}
                      </span>
                      <span className={`break-words leading-relaxed ${colorClass}`}>
                        {text}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. MODAL FLOTANTE DE FINAL DE PARTIDA (SOPORTA AVENTURA TORRE ARASAKA, RANKED BO3, ONLINE PVP Y TESTEO) */}
      {gameState.isGameOver && !(isPvpMode && pvpRoom?.status === 'SIDEBOARD') && (() => {
        const isTowerAdventure = seriesState?.mode === 'arasaka_tower';
        const isBO3 = seriesState?.mode === 'ranked_bo3';
        const isBO3InProgress = isBO3 && !seriesState.isFinished;
        const isBO3Finished = isBO3 && seriesState.isFinished;
        const playerWonSeries = isBO3Finished && seriesState.playerScore >= 2;
        const nextGameNumber = Math.min(3, (seriesState?.currentGame || 1) + 1);
        const playerWonThisGame = gameState.winner === 'player';
        const towerRival = isTowerAdventure
          ? getRivalById(seriesState?.towerRivalId) || getRivalByStage(seriesState?.towerStage || 1)
          : null;
        const nextTowerRival =
          isTowerAdventure && playerWonThisGame && towerRival && !seriesState?.wasChampionRun && towerRival.stage < TOTAL_TOWER_STAGES
            ? getRivalByStage(towerRival.stage + 1)
            : null;
        const justConqueredTower =
          isTowerAdventure && playerWonThisGame && towerRival && !seriesState?.wasChampionRun && towerRival.stage === TOTAL_TOWER_STAGES;

        return (
          <div className="fixed inset-0 z-50 bg-[#000000]/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-mono overflow-y-auto">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 12 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              style={{ clipPath: CYBER_CLIP }}
              className={`${isTowerAdventure && towerRival ? 'max-w-lg' : 'max-w-md'} w-full max-h-[94vh] overflow-y-auto cyber-scrollbar bg-[#070a10]/98 border-2 p-5 sm:p-6 text-center space-y-4 backdrop-blur-md ${
                (isBO3Finished ? playerWonSeries : playerWonThisGame)
                  ? 'border-[#FCEE0A] shadow-[0_0_65px_rgba(252,238,10,0.5)]'
                  : 'border-[#FF003C] shadow-[0_0_65px_rgba(255,0,60,0.5)]'
              }`}
            >
              {/* Cabecera Torre Arasaka si es Modo Aventura */}
              {isTowerAdventure && towerRival && (
                <div className="bg-black border border-[#FF003C]/70 px-3.5 py-2 rounded flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black text-[#FF003C] uppercase truncate">
                    🗼 CONQUISTA LA TORRE ARASAKA
                  </span>
                  <span className="text-xs font-black tracking-wider text-[#FCEE0A] shrink-0">
                    PISO {towerRival.stage}/{TOTAL_TOWER_STAGES} • {towerRival.shortName.toUpperCase()}
                  </span>
                </div>
              )}

              {/* Marcador BO3 si es Ranked */}
              {isBO3 && (
                <div className="bg-black border border-[#FCEE0A]/60 px-3.5 py-2 rounded flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black text-[#FCEE0A] uppercase truncate">
                    🏆 SERIE RANKED BO3
                  </span>
                  <span className="text-base sm:text-lg font-black tracking-widest text-white shrink-0">
                    <span className="text-[#0dfceb]">TÚ {seriesState.playerScore}</span>
                    {' — '}
                    <span className="text-[#FF003C]">{seriesState.botScore} BOT</span>
                  </span>
                </div>
              )}

              {/* PANTALLA ARCADE STREET FIGHTER II (MODO AVENTURA TORRE ARASAKA) */}
              {isTowerAdventure && towerRival ? (
                <div className="space-y-3">
                  <div className="relative mx-auto w-48 h-48 sm:w-56 sm:h-56">
                    <div
                      className={`w-full h-full overflow-hidden border-4 relative bg-black ${
                        playerWonThisGame
                          ? 'border-[#FCEE0A] shadow-[0_0_35px_rgba(252,238,10,0.45)]'
                          : 'border-[#FF003C] shadow-[0_0_35px_rgba(255,0,60,0.55)]'
                      }`}
                    >
                      <img
                        src={playerWonThisGame ? towerRival.defeatedImage : towerRival.okImage}
                        alt={towerRival.name}
                        className="w-full h-full object-cover object-top"
                      />
                      {/* Scanlines arcade sutiles */}
                      <div
                        className="pointer-events-none absolute inset-0 opacity-20"
                        style={{
                          backgroundImage:
                            'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 3px)'
                        }}
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />
                      <div className="absolute bottom-1.5 inset-x-2 flex items-center justify-between text-[9px] font-black uppercase">
                        <span className="text-white truncate">{towerRival.name}</span>
                        <span className={playerWonThisGame ? 'text-[#FF003C]' : 'text-[#00FF9C]'}>
                          {playerWonThisGame ? 'K.O.' : 'VICTORIOSO'}
                        </span>
                      </div>
                    </div>

                    {/* Sello Arcade YOU WIN! / YOU LOSE */}
                    <motion.div
                      initial={{ scale: 1.5, rotate: -10, opacity: 0 }}
                      animate={{ scale: 1, rotate: -4, opacity: 1 }}
                      transition={{ delay: 0.12, type: 'spring', stiffness: 260, damping: 16 }}
                      className={`absolute -top-3 -right-4 sm:-right-7 px-3.5 py-1 border-2 font-black text-lg sm:text-2xl tracking-widest uppercase shadow-2xl ${
                        playerWonThisGame
                          ? 'bg-[#FCEE0A] text-[#070a10] border-white shadow-[0_0_25px_rgba(252,238,10,0.9)]'
                          : 'bg-[#FF003C] text-white border-[#FCEE0A] shadow-[0_0_25px_rgba(255,0,60,0.9)]'
                      }`}
                    >
                      {playerWonThisGame ? 'YOU WIN!' : 'YOU LOSE'}
                    </motion.div>
                  </div>

                  <div>
                    <h2
                      className={`text-xl sm:text-2xl font-black uppercase tracking-wider ${
                        playerWonThisGame ? 'text-[#FCEE0A]' : 'text-[#FF003C]'
                      }`}
                    >
                      {playerWonThisGame ? '¡YOU WIN!' : 'YOU LOSE'}
                    </h2>
                    <p className="text-[11px] text-gray-400 uppercase mt-0.5">
                      {towerRival.name} // {towerRival.title}
                    </p>
                  </div>

                  {/* Frase estilo Street Fighter II del personaje */}
                  <div
                    className={`p-3 rounded border text-left text-xs leading-relaxed italic ${
                      playerWonThisGame
                        ? 'bg-black/90 border-[#0dfceb]/50 text-gray-200'
                        : 'bg-[#FF003C]/10 border-[#FF003C]/60 text-gray-100'
                    }`}
                  >
                    <span
                      className={`not-italic text-[9px] font-black uppercase block mb-1 ${
                        playerWonThisGame ? 'text-[#0dfceb]' : 'text-[#FF003C]'
                      }`}
                    >
                      {towerRival.name} DICE:
                    </span>
                    {playerWonThisGame ? towerRival.defeatQuote : towerRival.winQuote}
                  </div>

                  {/* Desbloqueo del Siguiente Piso o Conquista Total de la Torre Arasaka */}
                  {justConqueredTower && (
                    <div className="p-3 bg-[#FCEE0A]/15 border-2 border-[#FCEE0A] rounded space-y-2 shadow-[0_0_25px_rgba(252,238,10,0.3)]">
                      <span className="text-xs font-black uppercase text-[#FCEE0A] block">
                        👑 ¡HAS CONQUISTADO LA TORRE ARASAKA (11/11)!
                      </span>
                      <p className="text-[11px] text-gray-200 font-sans">
                        Has derrotado a los 11 iconos de Night City, incluida V en la azotea. ¡Eres una Leyenda de la Torre Arasaka!
                      </p>
                      {currentUser?.uid ? (
                        <div className="pt-1.5 border-t border-[#FCEE0A]/30 space-y-1">
                          <div className="flex items-center justify-center gap-2 flex-wrap">
                            <span className="px-2 py-0.5 bg-[#FCEE0A] text-black font-black text-[11px] uppercase">
                              +{ARASAKA_TOWER_CONQUEST_POINTS} ⭐ STREET CRED
                            </span>
                            <span className="px-2 py-0.5 bg-[#FF003C]/25 border border-[#FF003C] text-[#FCEE0A] font-black text-[10px] uppercase">
                              🗼 INSIGNIA TORRE DESBLOQUEADA
                            </span>
                          </div>
                          {lastMatchRankingResult?.isTowerConquest && lastMatchRankingResult?.rankUp && (
                            <span className="text-[10px] font-black uppercase text-[#0dfceb] block">
                              ⚡ ¡ASCENSO DE RANGO: {lastMatchRankingResult.rankUp.emoji} {lastMatchRankingResult.rankUp.name}!
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setShowLeaderboardModal(true)}
                            className="mt-1 px-3 py-1 bg-black/80 hover:bg-[#0dfceb] border border-[#0dfceb] text-[#0dfceb] hover:text-black font-black text-[10px] uppercase tracking-wider cursor-pointer transition-colors"
                          >
                            🏆 VER RANKING NIGHT CITY
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] text-[#0dfceb] pt-1 border-t border-[#FCEE0A]/30">
                          Inicia sesión para registrar tus +{ARASAKA_TOWER_CONQUEST_POINTS} ⭐ y tu insignia 🗼 en el Ranking Night City.
                        </p>
                      )}
                    </div>
                  )}

                  {nextTowerRival && (
                    <div className="p-2.5 bg-black/90 border border-[#00FF9C]/60 rounded flex items-center gap-3 text-left">
                      <div className="w-11 h-11 rounded border border-[#00FF9C] overflow-hidden bg-black shrink-0">
                        <img
                          src={nextTowerRival.okImage}
                          alt={nextTowerRival.name}
                          className="w-full h-full object-cover object-top"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="text-[9px] font-black uppercase text-[#00FF9C] block">
                          ⚡ ¡PISO SUPERADO! SIGUIENTE RIVAL DESBLOQUEADO:
                        </span>
                        <span className="text-xs font-black uppercase text-white block truncate">
                          PISO {nextTowerRival.stage}/{TOTAL_TOWER_STAGES}: {nextTowerRival.name}
                        </span>
                        <span className="text-[10px] text-gray-400 block truncate font-sans">
                          {nextTowerRival.title}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Botones de Acción de la Torre Arasaka */}
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleResetGame('arasaka_tower')}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-3.5 bg-[#FF003C] hover:bg-[#FCEE0A] text-white hover:text-black font-black text-xs uppercase tracking-widest cursor-pointer shadow-[0_0_22px_rgba(255,0,60,0.55)] flex items-center justify-center gap-2 transition-colors"
                    >
                      <Swords className="w-4 h-4" />
                      <span>
                        {nextTowerRival
                          ? `🗼 SUBIR AL PISO ${nextTowerRival.stage}/11: ${nextTowerRival.shortName.toUpperCase()} ➔`
                          : !playerWonThisGame
                          ? `⚔️ REVANCHA CONTRA ${towerRival.shortName.toUpperCase()} (PISO ${towerRival.stage}/11) ➔`
                          : '🗼 NUEVO RETO EN LA TORRE ARASAKA ➔'}
                      </span>
                    </button>
                    {!playerWonThisGame && (
                      <button
                        type="button"
                        onClick={() => {
                          openLocalSideboardForCurrentDeck({
                            title: `BANQUILLO CONTRA ${towerRival.name.toUpperCase()} (PISO ${towerRival.stage}/11)`,
                            subtitle: 'Intercambia tus 7 cartas de banquillo 1 a 1 y vuelve a asaltar este piso al instante.',
                            badge: '🗼 TORRE ARASAKA // BANQUILLO',
                            confirmLabel: `⚔️ ASALTAR PISO ${towerRival.stage}/11`,
                            onConfirm: (updatedDeck) => {
                              const normUpdated = normalizeDeckInput(updatedDeck);
                              setActivePlayerDeck(normUpdated);
                              setLocalSideboardModal(null);
                              handleStartWithDecks(
                                normUpdated,
                                activeBotDeck,
                                playerAvatar,
                                botAvatar,
                                'arasaka_tower',
                                towerRival
                              );
                            }
                          });
                        }}
                        style={{ clipPath: CYBER_BUTTON }}
                        className="w-full py-2.5 bg-[#FCEE0A]/15 hover:bg-[#FCEE0A] border border-[#FCEE0A] text-[#FCEE0A] hover:text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all"
                      >
                        ⚙️ AJUSTAR BANQUILLO Y REVANCHA CONTRA {towerRival.shortName.toUpperCase()}
                      </button>
                    )}
                    {justConqueredTower && (
                      <button
                        type="button"
                        onClick={() => {
                          const resetTower = resetTowerRun(currentUser?.uid || null);
                          if (currentUser?.uid && resetTower?.saveData) {
                            saveUserTowerProgress(currentUser.uid, resetTower.saveData).catch(() => {});
                          }
                          setTowerProgressVersion((v) => v + 1);
                          handleResetGame('arasaka_tower');
                        }}
                        style={{ clipPath: CYBER_BUTTON }}
                        className="w-full py-2.5 bg-[#FCEE0A]/15 hover:bg-[#FCEE0A] border border-[#FCEE0A] text-[#FCEE0A] hover:text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all"
                      >
                        🔄 REINICIAR TORRE DESDE PISO 1 (PEPE NAJARRO)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          if (typeof window !== 'undefined') {
                            localStorage.removeItem(CP_SIM_STORAGE_KEY);
                          }
                        } catch {}
                        setSeriesState(null);
                        setHasResumableMatch(false);
                        setShowLobby(true);
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-black/85 border border-gray-700 hover:border-[#FCEE0A] text-gray-300 hover:text-[#FCEE0A] font-black text-xs uppercase tracking-widest cursor-pointer transition-all"
                    >
                      🏠 VOLVER AL MENÚ PRINCIPAL DEL SIMULADOR
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <span className="text-4xl block">
                    {isBO3Finished
                      ? playerWonSeries ? '🏆' : '💀'
                      : playerWonThisGame ? '⚡' : '💀'}
                  </span>
                  <h2
                    className={`text-xl sm:text-2xl font-black uppercase ${
                      (isBO3Finished ? playerWonSeries : playerWonThisGame) ? 'text-[#FCEE0A]' : 'text-[#FF003C]'
                    }`}
                  >
                    {isBO3Finished
                      ? playerWonSeries
                        ? `¡SERIE BO3 GANADA (${seriesState.playerScore}-${seriesState.botScore})!`
                        : `SERIE BO3 PERDIDA (${seriesState.playerScore}-${seriesState.botScore})`
                      : isBO3InProgress
                      ? playerWonThisGame
                        ? `¡GANASTE LA PARTIDA ${seriesState.currentGame}!`
                        : `PERDISTE LA PARTIDA ${seriesState.currentGame}`
                      : playerWonThisGame
                      ? '¡VICTORIA EN NIGHT CITY!'
                      : 'DERROTA // PLANO PLANO'}
                  </h2>
                  <p className="text-xs text-gray-300 leading-relaxed">
                    {isBO3InProgress
                      ? seriesState.playerScore === 1 && seriesState.botScore === 1
                        ? 'Empate 1-1 en la serie. ¡Todo se decide en la Partida 3 con los mismos mazos!'
                        : `Primero en llegar a 2 victorias gana la serie Ranked. Continúa a la Partida ${nextGameNumber}/3 con los mismos mazos.`
                      : playerWonThisGame
                      ? `Has alcanzado el control de ${p.gigs.length} Gigs activos.`
                      : `El rival ha alcanzado ${bot.gigs.length} Gigs activos antes que tú.`}
                  </p>
                </div>
              )}

              {/* CASO A: ENTRE PARTIDAS DE UNA SERIE BO3 (BANQUILLO 1 A 1 + EL PERDEDOR ELIGE QUIÉN SALE PRIMERO) */}
              {isBO3InProgress && (
                <div className="space-y-3 pt-1">
                  <div className="bg-black/90 border border-[#FCEE0A]/60 p-3 rounded flex flex-wrap items-center justify-between gap-2 text-left">
                    <div>
                      <span className="text-[10px] font-black text-[#FCEE0A] uppercase block">
                        ⚙️ BANQUILLO BO3 (PARTIDA {nextGameNumber}/3)
                      </span>
                      <span className="text-[10px] text-gray-300 font-sans">
                        {seriesState?.sideboardAdjustedForGame === nextGameNumber
                          ? `✓ Banquillo ajustado para la Partida ${nextGameNumber}/3.`
                          : 'Puedes intercambiar cartas 1 a 1 con tus 7 cartas de banquillo antes de empezar.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        openLocalSideboardForCurrentDeck({
                          title: `BANQUILLO BO3 · PREPARACIÓN PARTIDA ${nextGameNumber}/3`,
                          subtitle: 'Regla oficial: intercambia cartas 1 a 1 manteniendo exactamente el mismo tamaño de mazo y banquillo.',
                          badge: `🏆 RANKED BO3 (${seriesState.playerScore}-${seriesState.botScore})`,
                          confirmLabel: `✓ GUARDAR PARA PARTIDA ${nextGameNumber}/3`,
                          onConfirm: (updatedDeck) => {
                            const normUpdated = normalizeDeckInput(updatedDeck);
                            setActivePlayerDeck(normUpdated);
                            setSeriesState((prev) =>
                              prev ? { ...prev, sideboardAdjustedForGame: nextGameNumber } : prev
                            );
                            setLocalSideboardModal(null);
                          }
                        });
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="px-3.5 py-2 bg-[#FCEE0A]/20 hover:bg-[#FCEE0A] border border-[#FCEE0A] text-[#FCEE0A] hover:text-black font-black text-[10px] uppercase cursor-pointer transition-all shrink-0"
                    >
                      {seriesState?.sideboardAdjustedForGame === nextGameNumber
                        ? '✓ EDITAR BANQUILLO'
                        : '⚙️ AJUSTAR BANQUILLO'}
                    </button>
                  </div>

                  {!playerWonThisGame ? (
                    <div className="bg-black/90 border border-[#0dfceb]/50 p-3.5 rounded space-y-2.5">
                      <span className="text-[10px] font-black text-[#0dfceb] uppercase block">
                        REGLA SUIZA BO3 // AL PERDER, TÚ ELIGES QUIÉN SALE EN LA PARTIDA {nextGameNumber}/3:
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleStartNextBO3Game('player')}
                          style={{ clipPath: CYBER_BUTTON }}
                          className="py-3 px-3 bg-[#FCEE0A] hover:bg-white text-black font-black text-xs uppercase cursor-pointer shadow-[0_0_15px_rgba(252,238,10,0.5)]"
                        >
                          ⚡ SALIR YO PRIMERO
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStartNextBO3Game('bot')}
                          style={{ clipPath: CYBER_BUTTON }}
                          className="py-3 px-3 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase cursor-pointer shadow-[0_0_15px_rgba(13,252,235,0.45)]"
                        >
                          🛡️ QUE SALGA EL BOT
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="bg-black/90 border border-[#FCEE0A]/50 p-3 rounded text-xs text-gray-200">
                        <span className="text-[10px] font-black text-[#FCEE0A] uppercase block mb-1">
                          DECISIÓN DEL RIVAL PARA LA PARTIDA {nextGameNumber}/3:
                        </span>
                        {seriesState.botChoseStarterForNext === 'bot'
                          ? '🤖 El rival ha elegido salir ÉL primero en la siguiente partida.'
                          : '🤝 El rival te cede el turno: sales TÚ primero en la siguiente partida.'}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleStartNextBO3Game(seriesState.botChoseStarterForNext || 'bot')}
                        style={{ clipPath: CYBER_BUTTON }}
                        className="w-full py-3.5 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-widest cursor-pointer shadow-[0_0_20px_rgba(13,252,235,0.65)]"
                      >
                        ▶ CONTINUAR A PARTIDA {nextGameNumber}/3
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setCyberConfirmModal({
                        title: '⚠️ ABANDONAR SERIE RANKED BO3',
                        message: '¿Seguro que quieres abandonar esta serie Ranked BO3 sin completarla? No puntuará en el ranking.',
                        confirmLabel: 'ABANDONAR SERIE',
                        cancelLabel: 'SEGUIR JUGANDO',
                        danger: true,
                        onConfirm: () => {
                          setSeriesState(null);
                          handleResetGame('practice');
                        }
                      });
                    }}
                    className="w-full py-1.5 text-[10px] text-gray-500 hover:text-[#FF003C] uppercase cursor-pointer"
                  >
                    Abandonar serie (no puntúa)
                  </button>
                </div>
              )}

              {/* CASO B: FIN DE SERIE RANKED BO3 (2-0, 2-1, 1-2, 0-2) */}
              {isBO3Finished && (
                <>
                  {lastMatchRankingResult && (
                    <div className="bg-black/90 border border-[#FCEE0A]/60 p-3.5 rounded space-y-2 text-left">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-black uppercase text-[#0dfceb]">
                          🏆 PUNTOS STREET CRED ({lastMatchRankingResult.seriesScore || `${seriesState.playerScore}-${seriesState.botScore}`})
                        </span>
                        <span
                          className={`text-sm font-black ${
                            lastMatchRankingResult.pointsDelta >= 0 ? 'text-[#00FF9C]' : 'text-[#FF003C]'
                          }`}
                        >
                          {lastMatchRankingResult.pointsDelta >= 0
                            ? `+${lastMatchRankingResult.pointsDelta} ⭐`
                            : `${lastMatchRankingResult.pointsDelta} ⭐`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-gray-300">
                        <span>
                          Total: <strong className="text-[#FCEE0A]">{lastMatchRankingResult.updatedStats?.points ?? 0} ⭐</strong>
                          {lastMatchRankingResult.rankAfter ? ` (${lastMatchRankingResult.rankAfter.emoji} ${lastMatchRankingResult.rankAfter.name})` : ''}
                        </span>
                        {lastMatchRankingResult.cleanSweepBonus > 0 && (
                          <span className="text-[#00FF9C] font-black">
                            ⚡ +{lastMatchRankingResult.cleanSweepBonus} BONUS 2-0
                          </span>
                        )}
                        {lastMatchRankingResult.streakBonus > 0 && (
                          <span className="text-[#FF003C] font-black">
                            🔥 +{lastMatchRankingResult.streakBonus} BONUS RACHA
                          </span>
                        )}
                      </div>
                      {lastMatchRankingResult.leveledUpBotTo && (
                        <div className="p-2 bg-[#FF003C]/20 border border-[#FF003C] rounded text-[10px] text-white font-bold">
                          ⚠️ ¡NIVEL DE AMENAZA AUMENTADO! Has desbloqueado al Bot en modo {' '}
                          <span className="text-[#FCEE0A] uppercase">{lastMatchRankingResult.leveledUpBotTo.shortLabel}</span> {' '}
                          (2-0: +{lastMatchRankingResult.leveledUpBotTo.sweepPoints} ⭐).
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleResetGame('ranked_bo3')}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-3.5 bg-[#FCEE0A] hover:bg-white text-black font-black text-xs uppercase tracking-widest cursor-pointer shadow-[0_0_20px_rgba(252,238,10,0.55)] flex items-center justify-center gap-2"
                    >
                      <Swords className="w-4 h-4" />
                      <span>NUEVA SERIE RANKED BO3 (RIVAL ALEATORIO)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLeaderboardModal(true)}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-[#0dfceb]/15 hover:bg-[#0dfceb] border border-[#0dfceb] text-[#0dfceb] hover:text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all flex items-center justify-center gap-2"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>VER RANKING NIGHT CITY</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          if (typeof window !== 'undefined') {
                            localStorage.removeItem(CP_SIM_STORAGE_KEY);
                          }
                        } catch {}
                        setSeriesState(null);
                        setHasResumableMatch(false);
                        setShowLobby(true);
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-black/85 border border-gray-700 hover:border-[#FCEE0A] text-gray-300 hover:text-[#FCEE0A] font-black text-xs uppercase tracking-widest cursor-pointer transition-all"
                    >
                      🏠 VOLVER AL MENÚ PRINCIPAL DEL SIMULADOR
                    </button>
                  </div>
                </>
              )}

              {/* CASO D: PARTIDA MULTIJUGADOR ONLINE PVP */}
              {isPvpMode && (() => {
                const oppSeatKey = pvpSeat === 'p1' ? 'p2' : 'p1';
                const myKey = pvpSeat === 'p2' ? 'p2' : 'p1';
                const oppKey = myKey === 'p1' ? 'p2' : 'p1';
                const ser = pvpRoom?.series;
                const isBo3 = (pvpRoom?.matchFormat || ser?.format || 'bo3') === 'bo3';
                const rivalWantsRematch = !isPvpSpectator && Boolean(pvpRoom?.rematchVotes?.[oppSeatKey] && !pvpRoom?.rematchVotes?.[pvpSeat]);
                const iRequestedRematch = !isPvpSpectator && Boolean(pvpRoom?.rematchVotes?.[pvpSeat]);
                const rivalDeclined = !isPvpSpectator && pvpRoom?.rematchDeclinedBy === oppSeatKey;
                return (
                  <div className="space-y-2.5 pt-1">
                    <div className="bg-black/85 border border-[#c084fc]/50 p-2.5 rounded text-[10px] text-gray-300 space-y-1">
                      <div>
                        🌐 <strong className="text-[#c084fc]">{isBo3 ? 'SERIE ONLINE BO3' : 'DUELO ONLINE PVP'}</strong> — Sala <strong className="text-[#FCEE0A]">{pvpRoomCode}</strong> ({p.name} vs {bot.name})
                      </div>
                      {isBo3 && ser?.scores && (
                        <div className="text-xs font-black text-[#FCEE0A]">
                          MARCADOR FINAL BO3: {p.name} {ser.scores[myKey] || 0} - {ser.scores[oppKey] || 0} {bot.name}
                        </div>
                      )}
                    </div>

                    {/* ALERTA DESTACADA DE SOLICITUD DE REVANCHA DEL RIVAL */}
                    {rivalWantsRematch && (
                      <div className="bg-[#0d1924] border-2 border-[#FCEE0A] p-3 rounded-lg space-y-2.5 shadow-[0_0_28px_rgba(252,238,10,0.45)] animate-pulse">
                        <div className="text-xs font-black text-[#FCEE0A] uppercase tracking-wider">
                          🔥 ¡{bot.name} TE RETA A UNA REVANCHA!
                        </div>
                        <p className="text-[11px] text-gray-200 font-sans">
                          ¿Aceptas jugar una nueva {isBo3 ? 'serie al Mejor de 3 (BO3)' : 'partida'} en esta sala?
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => requestPvpRematch(pvpRoomCode, pvpSeat)}
                            style={{ clipPath: CYBER_BUTTON }}
                            className="py-2.5 px-3 bg-[#00FF9C] hover:bg-white text-black font-black text-xs uppercase cursor-pointer shadow-[0_0_18px_rgba(0,255,156,0.5)]"
                          >
                            ✅ ACEPTAR REVANCHA
                          </button>
                          <button
                            type="button"
                            onClick={() => declinePvpRematch(pvpRoomCode, pvpSeat)}
                            style={{ clipPath: CYBER_BUTTON }}
                            className="py-2.5 px-3 bg-[#1c0a12] hover:bg-[#FF003C] border border-[#FF003C] text-[#FF003C] hover:text-white font-black text-xs uppercase cursor-pointer"
                          >
                            ✕ RECHAZAR
                          </button>
                        </div>
                      </div>
                    )}

                    {rivalDeclined && (
                      <div className="bg-[#1b0a11] border border-[#FF003C]/60 px-3 py-2 rounded text-[11px] text-[#FF003C] font-bold">
                        ❌ {bot.name} ha rechazado la revancha.
                      </div>
                    )}

                    {!isPvpSpectator && !rivalWantsRematch && (
                      <button
                        type="button"
                        disabled={iRequestedRematch}
                        onClick={() => requestPvpRematch(pvpRoomCode, pvpSeat)}
                        style={{ clipPath: CYBER_BUTTON }}
                        className={`w-full py-3 font-black text-xs uppercase tracking-widest transition-all ${
                          iRequestedRematch
                            ? 'bg-[#0dfceb]/20 border border-[#0dfceb]/60 text-[#0dfceb] cursor-default'
                            : 'bg-[#0dfceb] hover:bg-white text-black cursor-pointer shadow-[0_0_20px_rgba(13,252,235,0.65)]'
                        }`}
                      >
                        {iRequestedRematch
                          ? `⏳ REVANCHA ENVIADA A ${bot.name.toUpperCase()} (ESPERANDO RESPUESTA...)`
                          : '🔄 SOLICITAR REVANCHA EN ESTA SALA'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleExitPvpSession}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-black/85 border border-gray-700 hover:border-[#FCEE0A] text-gray-300 hover:text-[#FCEE0A] font-black text-xs uppercase tracking-widest cursor-pointer transition-all"
                    >
                      🚪 FINALIZAR SALA Y VOLVER AL LOBBY
                    </button>
                  </div>
                );
              })()}

              {/* CASO C: MODO TESTEO / PRÁCTICA (NO PUNTÚA EN RANKING) */}
              {!isPvpMode && !isBO3 && !isTowerAdventure && (
                <>
                  <div className="bg-black/85 border border-gray-800 p-2.5 rounded text-[10px] text-gray-400">
                    🧪 <strong className="text-[#0dfceb]">MODO PRÁCTICA / TESTEO</strong> — Esta partida no cuenta para el Ranking. Para puntuar, inicia una serie <strong className="text-[#FCEE0A]">Ranked BO3</strong>.
                  </div>
                  <div className="space-y-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleResetGame('ranked_bo3')}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-[#FCEE0A]/15 hover:bg-[#FCEE0A] border border-[#FCEE0A] text-[#FCEE0A] hover:text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all flex items-center justify-center gap-2"
                    >
                      <Trophy className="w-4 h-4" />
                      <span>🏆 JUGAR SERIE RANKED BO3 (PUNTÚA)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const botWantsToGoFirst = Math.random() < 0.5;
                        const starter = botWantsToGoFirst ? 'bot' : 'player';
                        setRematchModal({
                          isOpen: true,
                          botWantsToGoFirst,
                          starter
                        });
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-3 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all shadow-[0_0_20px_rgba(13,252,235,0.65)] flex items-center justify-center gap-2"
                    >
                      <Swords className="w-4 h-4" />
                      <span>⚔️ SOLICITAR REVANCHA (MISMOS MAZOS)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        openLocalSideboardForCurrentDeck({
                          title: 'BANQUILLO DE PRÁCTICA // REVANCHA',
                          subtitle: 'Intercambia cartas 1 a 1 con tus 7 cartas de banquillo y lanza la revancha inmediata.',
                          badge: '🧪 MODO TESTEO // BANQUILLO',
                          confirmLabel: '⚔️ GUARDAR Y EMPEZAR REVANCHA',
                          onConfirm: (updatedDeck) => {
                            const normUpdated = normalizeDeckInput(updatedDeck);
                            setActivePlayerDeck(normUpdated);
                            setLocalSideboardModal(null);
                            const starter = Math.random() < 0.5 ? 'bot' : 'player';
                            handleStartGame(selectedPlayerDeckIdx, selectedBotDeckIdx, true, starter, true, normUpdated);
                          }
                        });
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-[#0dfceb]/15 hover:bg-[#0dfceb] border border-[#0dfceb] text-[#0dfceb] hover:text-black font-black text-xs uppercase tracking-widest cursor-pointer transition-all flex items-center justify-center gap-2"
                    >
                      <span>⚙️ REVANCHA CON BANQUILLO (7 CARTAS)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        try {
                          if (typeof window !== 'undefined') {
                            localStorage.removeItem(CP_SIM_STORAGE_KEY);
                          }
                        } catch {}
                        setRematchModal(null);
                        handleResetGame('practice');
                      }}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="w-full py-2.5 bg-black/80 border border-gray-700 hover:border-[#FCEE0A] text-gray-400 hover:text-[#FCEE0A] font-black text-xs uppercase tracking-widest cursor-pointer transition-all"
                    >
                      🔄 NUEVA PARTIDA (ELEGIR MODO Y MAZOS)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          if (typeof window !== 'undefined') {
                            localStorage.removeItem(CP_SIM_STORAGE_KEY);
                          }
                        } catch {}
                        setRematchModal(null);
                        setHasResumableMatch(false);
                        setShowLobby(true);
                      }}
                      className="w-full py-2 text-[11px] text-gray-400 hover:text-[#0dfceb] font-bold uppercase cursor-pointer transition-colors"
                    >
                      🏠 VOLVER AL MENÚ PRINCIPAL DEL SIMULADOR
                    </button>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        );
      })()}

      {/* 5.1. MODAL DE REVANCHA ACEPTADA POR EL RIVAL (LA IA ELIGE QUIÉN SALE) */}
      {rematchModal?.isOpen && (
        <div className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none">
          <motion.div
            initial={{ scale: 0.94, opacity: 0, y: 15 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            style={{ clipPath: CYBER_CLIP }}
            className="max-w-lg w-full bg-[#070a10]/98 border-2 border-[#0dfceb] p-6 text-center space-y-5 shadow-[0_0_60px_rgba(13,252,235,0.45)]"
          >
            <div className="flex items-center justify-center gap-2">
              <span className="w-3 h-3 bg-[#0dfceb] rounded-full animate-ping" />
              <span className="text-xs font-black uppercase tracking-widest text-[#0dfceb]">
                REVANCHA // NIGHT CITY
              </span>
            </div>

            <div className="space-y-2">
              <span className="text-4xl block">⚔️</span>
              <h3 className="text-2xl font-black text-white uppercase tracking-wider">
                ¡EL RIVAL HA ACEPTADO LA REVANCHA!
              </h3>
              <p className="text-xs text-gray-300 leading-relaxed">
                El rival acepta volver a enfrentarse a ti. En Cyberpunk TCG, en la revancha <strong>es el oponente (la IA) quien elige quién empieza el primer turno</strong>.
              </p>
            </div>

            {/* Decisión de la IA */}
            <div className="p-4 rounded border-2 border-[#FCEE0A]/60 bg-[#FCEE0A]/10 space-y-2 text-left">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-[#FCEE0A] text-black font-black text-[9px] uppercase rounded">
                  DECISIÓN DEL RIVAL (IA)
                </span>
                <span className="text-xs font-black text-white uppercase">
                  {rematchModal.botWantsToGoFirst ? 'EL RIVAL SALE PRIMERO' : 'EL RIVAL TE CEDE EL TURNO (SALES TÚ)'}
                </span>
              </div>
              <p className="text-xs text-gray-200">
                {rematchModal.botWantsToGoFirst
                  ? '🤖 "Esta vez tomaré la iniciativa desde el primer turno. Salgo yo primero."'
                  : '🤝 "Adelante, Netrunner. Te concedo el primer turno de nuevo. Veamos qué tienes preparado."'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                const starter = rematchModal.starter;
                setRematchModal(null);
                try {
                  if (typeof window !== 'undefined') {
                    localStorage.removeItem(CP_SIM_STORAGE_KEY);
                  }
                } catch {}
                handleStartGame(selectedPlayerDeckIdx, selectedBotDeckIdx, true, starter, true);
              }}
              style={{ clipPath: CYBER_BUTTON }}
              className="w-full py-3.5 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-widest cursor-pointer shadow-[0_0_20px_rgba(13,252,235,0.7)] transition-all"
            >
              🚀 COMENZAR REVANCHA
            </button>
          </motion.div>
        </div>
      )}

      {/* PROYECCIÓN HOLOGRÁFICA HUD ORIGINAL AL CAMBIAR DE TURNO (DISEÑO PROPIO KIROSHI/NETWATCH) */}
      <AnimatePresence>
        {turnBanner && (() => {
          const accent = turnBanner.isPlayer ? '#0dfceb' : '#FF003C';
          const clipOct = 'polygon(18px 0, 100% 0, 100% calc(100% - 18px), calc(100% - 18px) 100%, 0 100%, 0 18px)';
          return (
            <motion.div
              key={`turn-banner-${turnBanner.turnNumber}-${turnBanner.isPlayer ? 'p' : 'b'}`}
              initial={{ opacity: 0, scale: 0.9, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 1.04, y: 8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="fixed left-1/2 top-[46%] -translate-x-1/2 -translate-y-1/2 z-[60] pointer-events-none select-none font-mono w-[88vw] max-w-md"
            >
              <div
                style={{
                  filter: turnBanner.isPlayer
                    ? 'drop-shadow(0 0 26px rgba(13,252,235,0.45)) drop-shadow(0 16px 36px rgba(0,0,0,0.9))'
                    : 'drop-shadow(0 0 26px rgba(255,0,60,0.48)) drop-shadow(0 16px 36px rgba(0,0,0,0.9))'
                }}
                className="relative"
              >
                {/* Esquinas tácticas de mira Kiroshi */}
                <span className="absolute -top-1.5 -left-1.5 w-4 h-4 border-t-2 border-l-2 z-20" style={{ borderColor: accent }} />
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 border-t-2 border-r-2 z-20" style={{ borderColor: accent }} />
                <span className="absolute -bottom-1.5 -left-1.5 w-4 h-4 border-b-2 border-l-2 z-20" style={{ borderColor: accent }} />
                <span className="absolute -bottom-1.5 -right-1.5 w-4 h-4 border-b-2 border-r-2 z-20" style={{ borderColor: accent }} />

                {/* Marco octogonal translúcido con barrido láser */}
                <div style={{ clipPath: clipOct, background: `linear-gradient(135deg, ${accent}, rgba(255,255,255,0.18), ${accent})` }} className="p-[1.5px]">
                  <div
                    style={{
                      clipPath: clipOct,
                      backgroundImage:
                        'repeating-linear-gradient(0deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 4px)'
                    }}
                    className={`relative overflow-hidden px-6 py-4 flex flex-col items-center justify-center text-center backdrop-blur-md ${
                      turnBanner.isPlayer ? 'bg-[#04101a]/94' : 'bg-[#16050c]/94'
                    }`}
                  >
                    {/* Barrido holográfico animado */}
                    <motion.div
                      initial={{ x: '-140%' }}
                      animate={{ x: '220%' }}
                      transition={{ duration: 0.75, ease: 'easeInOut' }}
                      className="absolute inset-y-0 w-1/3 skew-x-[-24deg] pointer-events-none"
                      style={{
                        background: `linear-gradient(90deg, transparent, ${turnBanner.isPlayer ? 'rgba(13,252,235,0.22)' : 'rgba(255,0,60,0.24)'}, transparent)`
                      }}
                    />

                    {/* Micro-cabecera técnica */}
                    <span
                      className="text-[10px] font-black uppercase tracking-[0.3em] mb-1 opacity-90"
                      style={{ color: accent }}
                    >
                      {turnBanner.isPlayer
                        ? `// ENLACE NEURAL · TURNO ${String(turnBanner.turnNumber || 1).padStart(2, '0')} //`
                        : `// SEÑAL HOSTIL · TURNO ${String(turnBanner.turnNumber || 1).padStart(2, '0')} //`}
                    </span>

                    {/* Título principal */}
                    <span
                      className="text-2xl sm:text-3xl font-black uppercase tracking-[0.22em] text-white"
                      style={{
                        textShadow: turnBanner.isPlayer
                          ? '0 0 18px rgba(13,252,235,0.85)'
                          : '0 0 18px rgba(255,0,60,0.9)'
                      }}
                    >
                      {turnBanner.isPlayer ? 'TU TURNO' : 'TURNO DEL RIVAL'}
                    </span>

                    {/* Línea de pulso central que se expande */}
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.35, ease: 'easeOut' }}
                      className="w-40 h-[2px] mt-2 origin-center rounded-full"
                      style={{ backgroundColor: accent, boxShadow: `0 0 10px ${accent}` }}
                    />

                    {/* Subtítulo táctico */}
                    <span className="text-[9px] text-gray-300/85 uppercase tracking-[0.22em] mt-1.5">
                      {turnBanner.isPlayer
                        ? 'SISTEMAS ACTIVOS · FASE DE INICIO'
                        : 'PROTOCOLO DEFENSIVO · REACCIÓN LISTA'}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      {/* FLECHAS SVG ANIMADAS DE ATAQUE Y BLOQUEO EN TIEMPO REAL SOBRE EL TABLERO */}
      {(() => {
        const activeArrows = [];
        const r = gameState?.pendingReaction;
        if (r && r.attackerPlayerKey === 'bot') {
          const hasBlocker = Boolean(r.blockerUnitId);
          activeArrows.push({
            id: 'bot-attack-arrow',
            fromAnchor: [r.attackerUnitId, 'bot-field', 'bot-pill'],
            toAnchor: hasBlocker
              ? [r.blockerUnitId, 'player-field']
              : r.targetType === 'GIGS'
              ? ['player-gigs', 'player-field']
              : [r.targetUnitId, 'player-field'],
            color: '#FF003C',
            dashed: true,
            label: hasBlocker ? '🛡️ BLOQUEADO' : null
          });
        } else if (r && r.attackerPlayerKey === 'player') {
          const hasBlocker = Boolean(r.blockerUnitId);
          activeArrows.push({
            id: 'player-attack-arrow',
            fromAnchor: [r.attackerUnitId, 'player-field', 'player-pill'],
            toAnchor: hasBlocker
              ? [r.blockerUnitId, 'bot-field']
              : r.targetType === 'GIGS'
              ? ['bot-gigs', 'bot-field']
              : [r.targetUnitId, 'bot-field'],
            color: hasBlocker ? '#FCEE0A' : '#0dfceb',
            dashed: true,
            label: hasBlocker ? '🛡️ BLOQUEADO' : '⚔️ ATACANDO'
          });
        }
        if (isInlineBoardTargeting && stagedTarget?.kind === 'UNIT' && stagedTarget.unitInstanceId) {
          const shortSrc = String(activeTargetSel?.sourceCardName || 'OBJETIVO').split('//')[0].trim().slice(0, 18);
          activeArrows.push({
            id: 'player-inline-target-arrow',
            fromAnchor: [activeTargetSel?.sourceUnitId, 'staged-play-card', 'player-trash', 'player-field', 'player-pill'].filter(Boolean),
            toAnchor: [stagedTarget.unitInstanceId, stagedTarget.ownerKey === 'bot' ? 'bot-field' : 'player-field'],
            color: '#0dfceb',
            dashed: false,
            label: `🎯 ${shortSrc}`
          });
        }
        if (isInlineBoardTargeting && stagedTarget?.kind === 'LEGEND' && stagedTarget.legendInstanceId) {
          const shortSrc = String(activeTargetSel?.sourceCardName || 'CALL').split('//')[0].trim().slice(0, 18);
          activeArrows.push({
            id: 'player-inline-legend-arrow',
            fromAnchor: [activeTargetSel?.sourceUnitId, 'staged-play-card', 'player-trash', 'player-field', 'player-pill'].filter(Boolean),
            toAnchor: [stagedTarget.legendInstanceId, 'player-field'],
            color: '#FCEE0A',
            dashed: false,
            label: `👑 ${shortSrc}`
          });
        }
        if (isInlineBoardTargeting && stagedTarget?.kind === 'GIG') {
          const shortSrc = String(activeTargetSel?.sourceCardName || 'GIG').split('//')[0].trim().slice(0, 18);
          const gigAnchor = `${stagedTarget.owner}-gig-${stagedTarget.gigIndex}`;
          activeArrows.push({
            id: 'player-inline-gig-arrow',
            fromAnchor: [activeTargetSel?.sourceUnitId, 'staged-play-card', 'player-trash', 'player-field', 'player-pill'].filter(Boolean),
            toAnchor: [gigAnchor, stagedTarget.owner === 'bot' ? 'bot-gigs' : 'player-gigs'],
            color: '#0dfceb',
            dashed: false,
            label: `🎲 ${shortSrc}`
          });
        }
        if (pendingGearEquip?.stagedTargetId) {
          const shortGear = String(pendingGearEquip.card?.name || 'GEAR').split('//')[0].trim().slice(0, 18);
          activeArrows.push({
            id: 'player-gear-equip-arrow',
            fromAnchor: ['player-field', 'player-pill'],
            toAnchor: [pendingGearEquip.stagedTargetId, 'player-field'],
            color: '#FCEE0A',
            dashed: false,
            label: `🔧 ${shortGear}`
          });
        }
        if (
          transientBotArrows.length > 0 &&
          !rollingAnimation &&
          !(isMyTurn && (gameState?.pendingGigRoll || gameState?.phase === 'START_GIG_SELECT'))
        ) {
          for (const bArr of transientBotArrows) {
            // Si hay un ataque del bot en curso (pendingReaction), nunca mezclar flechas
            // residuales de otra carta/copia anterior con el ataque actual.
            if (r && r.attackerPlayerKey === 'bot' && r.attackerUnitId) {
              const fromList = Array.isArray(bArr.fromAnchor) ? bArr.fromAnchor : [bArr.fromAnchor];
              const sameAttacker =
                bArr.sourceInstanceId === r.attackerUnitId || fromList.includes(r.attackerUnitId);
              if (!sameAttacker) continue;
            }
            activeArrows.push(bArr);
          }
        }
        const selectedBelongsToPlayer = Boolean(
          selectedFieldUnit && (p.field || []).some((u) => u.instanceId === selectedFieldUnit.instanceId)
        );
        const liveAttackAnchor =
          isMyTurn &&
          selectedBelongsToPlayer &&
          canUnitAttack(selectedFieldUnit, p, gameState) &&
          !isInlineBoardTargeting &&
          !pendingGearEquip &&
          !gameState?.pendingTargetSelection &&
          !gameState?.pendingCardChoice &&
          !gameState?.pendingModalChoice &&
          !gameState?.pendingReaction &&
          !gameState?.isGameOver
            ? selectedFieldUnit.instanceId
            : null;
        return (
          <>
            <CyberCardPlayStage
              showcase={activeCardShowcase}
              holdUntilResolved={Boolean(
                activeCardShowcase &&
                (gameState?.pendingTargetSelection || gameState?.pendingCardChoice || gameState?.pendingModalChoice)
              )}
              onInspectCard={(cardObj) => {
                if (!cardObj) return;
                const full =
                  (initialCards || []).find((c) => c.id && cardObj.id && String(c.id).toUpperCase() === String(cardObj.id).toUpperCase()) ||
                  cardObj;
                setInspectedCard(full);
              }}
              onComplete={(id) => {
                completeCardShowcase(id);
              }}
            />
            <CyberAttackArrowOverlay
              arrows={activeArrows}
              liveFromAnchor={liveAttackAnchor}
              liveColor="#0dfceb"
            />
          </>
        );
      })()}

      {/* MODAL DE CONFIRMACIÓN IN-APP (REEMPLAZA window.confirm PARA NO SALIR NUNCA DE PANTALLA COMPLETA) */}
      {cyberConfirmModal && (
        <div className="fixed inset-0 z-[95] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 font-mono select-none">
          <div
            style={{ clipPath: CYBER_CLIP }}
            className={`max-w-md w-full bg-[#070b14] border-2 p-5 space-y-4 shadow-2xl ${
              cyberConfirmModal.danger ? 'border-[#FF003C] shadow-[0_0_40px_rgba(255,0,60,0.4)]' : 'border-[#0dfceb] shadow-[0_0_40px_rgba(13,252,235,0.4)]'
            }`}
          >
            <h3 className={`text-sm font-black uppercase tracking-wider ${cyberConfirmModal.danger ? 'text-[#FF003C]' : 'text-[#0dfceb]'}`}>
              {cyberConfirmModal.title || 'CONFIRMAR ACCIÓN'}
            </h3>
            <p className="text-xs text-gray-200 font-sans leading-relaxed">
              {cyberConfirmModal.message}
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setCyberConfirmModal(null)}
                className="px-4 py-2 rounded bg-gray-900 hover:bg-gray-800 border border-white/15 text-gray-300 text-xs font-black uppercase cursor-pointer"
              >
                {cyberConfirmModal.cancelLabel || 'CANCELAR'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = cyberConfirmModal.onConfirm;
                  setCyberConfirmModal(null);
                  if (fn) fn();
                }}
                style={{ clipPath: CYBER_BUTTON }}
                className={`px-5 py-2 text-xs font-black uppercase cursor-pointer ${
                  cyberConfirmModal.danger
                    ? 'bg-[#FF003C] hover:bg-white text-white hover:text-black'
                    : 'bg-[#FCEE0A] hover:bg-white text-black'
                }`}
              >
                {cyberConfirmModal.confirmLabel || 'CONFIRMAR'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MENÚ CONTEXTUAL FLOTANTE DE UNIDAD (ATTACK + HABILIDADES ↷ CON EXPLICACIÓN SI NO ESTÁN DISPONIBLES) */}
      {(() => {
        const inReactionWin = inMyReactionWindow;
        if (!unitActionMenuId || !gameState || gameState.isGameOver || (!isMyTurn && !inReactionWin)) return null;
        const menuUnit = (p.field || []).find((u) => u.instanceId === unitActionMenuId);
        if (!menuUnit) return null;

        const menuCanAttack = isMyTurn && canUnitAttack(menuUnit, p, gameState);
        const menuRestriction = !menuUnit.isSpent && !menuUnit.isLagging ? getUnitAttackRestriction(menuUnit, p, gameState) : null;
        let menuAttackDisabledReason = null;
        if (!menuCanAttack) {
          if (menuUnit.isSpent) menuAttackDisabledReason = 'Ya está girada (Spent) este turno.';
          else if (menuUnit.isLagging) menuAttackDisabledReason = 'Tiene Lag (recién desplegada); podrá atacar el próximo turno.';
          else if (menuRestriction) menuAttackDisabledReason = menuRestriction;
          else if ((bot.gigs || []).length === 0 && !(bot.field || []).some((u) => u.isSpent || menuUnit.canAttackReadyUnits)) {
            menuAttackDisabledReason = 'No hay Gigs ni unidades rivales válidas que atacar.';
          } else {
            menuAttackDisabledReason = 'Esta unidad no puede atacar ahora mismo.';
          }
        }

        const menuAbilities = [
          ...getCardActivatedAbilities(menuUnit, 'player', gameState).map((ab) => ({
            ...ab,
            sourceCardInstanceId: menuUnit.instanceId,
            sourceLabel: null
          })),
          ...(menuUnit.gear || []).flatMap((g) =>
            getCardActivatedAbilities(g, 'player', gameState).map((ab) => ({
              ...ab,
              sourceCardInstanceId: g.instanceId,
              sourceLabel: g.name
            }))
          )
        ];

        return (
          <CyberUnitActionPopover
            unit={menuUnit}
            canAttack={menuCanAttack}
            attackDisabledReason={menuAttackDisabledReason}
            abilities={menuAbilities}
            onAttack={(u) => {
              setUnitActionMenuId(null);
              setSelectedFieldUnit(u);
            }}
            onActivateAbility={(sourceCardInstanceId, abilityId) => {
              setUnitActionMenuId(null);
              handleExecuteActivatedAbility(sourceCardInstanceId, abilityId, inReactionWin);
            }}
            onInspect={(u) => setInspectedCard(u)}
            onClose={() => setUnitActionMenuId(null)}
          />
        );
      })()}

      {/* MODAL DE ORDEN DE RESOLUCIÓN DE MÚLTIPLES TRIGGERS SIMULTÁNEOS (CHOOSE WHAT TO RESOLVE) */}
      {isChoosingTriggerOrder && (
        <CyberResolveQueueModal
          items={pendingTriggerQueueList}
          onPickIndex={(pickedIdx) => {
            const all = [gameState.pendingTargetSelection, ...(gameState.pendingTargetSelectionQueue || [])];
            const chosen = all[pickedIdx];
            if (!chosen) return;
            const rest = all.filter((_, i) => i !== pickedIdx);
            gameState.pendingTargetSelection = { ...chosen, _chosenToResolveNow: true };
            gameState.pendingTargetSelectionQueue = rest;
            setStagedTarget(null);
            setGameState({ ...gameState });
          }}
        />
      )}

      {/* VENTANA CENTRAL COMPACTA DE TRIGGERS Y OBJETIVOS SOBRE EL TABLERO */}
      {isInlineBoardTargeting && !pendingGigNumberPick && (() => {
        const meta = resolveSourceCardMeta(
          activeTargetSel.sourceCardId,
          activeTargetSel.sourceCardName || activeTargetSel.title,
          activeTargetSel.sourceCardImage
        );
        const inspectPayload = meta.card || (meta.image ? { name: meta.name, image: meta.image, text: meta.rulesText } : null);
        const isKerryReroll = activeTargetSel.actionType === 'KERRY_REROLL';
        const hasAdjustSkip = activeTargetSel.actionType === 'ADJUST_GIG' && activeTargetSel.allowZero;
        const hasLegendSkip = activeTargetSel.actionType === 'CALL_LEGEND_FREE' && activeTargetSel.allowSkip;
        const hasUnitSkip = activeTargetSel.actionType === 'TARGET_UNIT' && activeTargetSel.allowSkip;
        const hasOptionalSkip = Boolean(hasAdjustSkip || hasLegendSkip || hasUnitSkip);
        const stepActionLabel = isKerryReroll
          ? `TIRADA ${String(activeTargetSel.die || 'D20').toUpperCase()} (${activeTargetSel.rolledValue}/${activeTargetSel.maxFace})`
          : activeTargetSel.step
          ? `PASO ${activeTargetSel.step}/2 · ELIGE OBJETIVO`
          : 'ELIGE OBJETIVO';

        return (
          <CyberInlineTargetBar
            cardImage={meta.image}
            cardName={meta.name || activeTargetSel.sourceCardName || activeTargetSel.title}
            actionLabel={stepActionLabel}
            rulesText={meta.rulesText}
            promptText={activeTargetSel.prompt}
            errorMessage={invalidTargetAlert?.message || ''}
            errorKey={invalidTargetAlert?.seq || 0}
            selectedCount={stagedTarget ? 1 : 0}
            requiredCount={1}
            showCounter={!isKerryReroll}
            canConfirm={Boolean(stagedTarget)}
            confirmLabel="CONFIRMAR"
            onConfirm={isKerryReroll ? null : () => confirmInlineStagedTarget()}
            secondaryLabel={hasOptionalSkip ? 'OMITIR' : null}
            onSecondary={
              hasAdjustSkip
                ? () => handleResolveTargetSelection({ gigInfo: null, delta: 0 })
                : hasLegendSkip || hasUnitSkip
                ? () => handleResolveTargetSelection({ skip: true })
                : null
            }
            cancelLabel={!isKerryReroll && !hasOptionalSkip ? 'CANCELAR' : null}
            onCancel={!isKerryReroll && !hasOptionalSkip ? handleCancelTargetSelection : null}
            onInspectCard={() => {
              if (inspectPayload) setInspectedCard(inspectPayload);
            }}
            onHoverCard={(entering) => {
              if (entering && inspectPayload) {
                setHoveredCard(inspectPayload);
                setPreviewCard(inspectPayload);
              } else if (!entering) {
                setHoveredCard(null);
              }
            }}
            customActions={
              isKerryReroll ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleResolveTargetSelection({ reroll: false })}
                    className="px-3 py-1.5 bg-[#151c29] hover:bg-[#0dfceb] border border-[#0dfceb]/60 text-[#0dfceb] hover:text-black text-[10px] sm:text-[11px] font-black uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors"
                  >
                    MANTENER ({activeTargetSel.rolledValue})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResolveTargetSelection({ reroll: true })}
                    className="px-3.5 py-1.5 bg-[#FCEE0A] hover:bg-white text-[#070a10] text-[10px] sm:text-[11px] font-black uppercase tracking-wider rounded-[2px] cursor-pointer shadow-[0_0_16px_rgba(252,238,10,0.6)] transition-all"
                  >
                    🎲 REPETIR
                  </button>
                </>
              ) : null
            }
          />
        );
      })()}

      {/* MODAL MINIMALISTA CHOOSE A NUMBER (ESTILO CAPTURA 4 — LA LLORONA / ADJUST GIG) */}
      <CyberNumberPickerModal
        isOpen={Boolean(pendingGigNumberPick && activeTargetSel)}
        sourceCardName={activeTargetSel?.sourceCardName || activeTargetSel?.title || ""}
        sourceCardImage={
          resolveSourceCardMeta(
            activeTargetSel?.sourceCardId,
            activeTargetSel?.sourceCardName || activeTargetSel?.title,
            activeTargetSel?.sourceCardImage
          ).image
        }
        prompt={activeTargetSel?.prompt || ""}
        gigLabel={
          pendingGigNumberPick
            ? `${String(pendingGigNumberPick.gigInfo.die || '').toUpperCase()} (${
                pendingGigNumberPick.gigInfo.owner === 'bot' ? 'DEL RIVAL' : 'TUYO'
              })`
            : ""
        }
        currentValue={pendingGigNumberPick?.gigInfo?.value || 1}
        maxFace={pendingGigNumberPick?.maxFace || 6}
        canIncrease={Boolean(activeTargetSel?.canIncrease)}
        canDecrease={Boolean(activeTargetSel?.canDecrease)}
        maxDelta={activeTargetSel?.maxDelta || 1}
        allowZero={Boolean(activeTargetSel?.allowZero)}
        onCancel={() => setPendingGigNumberPick(null)}
        onConfirm={(chosenDelta) => {
          const info = pendingGigNumberPick?.gigInfo;
          setPendingGigNumberPick(null);
          setStagedTarget(null);
          handleResolveTargetSelection({ gigInfo: info, delta: chosenDelta });
        }}
      />

      {/* BARRA INLINE DE EQUIPAR GEAR: MISMA VENTANA COMPACTA CENTRAL */}
      {pendingGearEquip && (() => {
        const gCard = pendingGearEquip.card;
        const gRules = gCard ? getCardRulesText(gCard) : '';
        return (
          <CyberInlineTargetBar
            cardImage={gCard?.image || ''}
            cardName={gCard?.name || 'GEAR'}
            actionLabel={`EQUIPAR (${pendingGearEquip.cost} €$) · ELIGE OBJETIVO`}
            rulesText={gRules}
            promptText="Haz clic en la Unidad aliada o Leyenda boca arriba iluminada para equipar este Gear."
            errorMessage={invalidTargetAlert?.message || ''}
            errorKey={invalidTargetAlert?.seq || 0}
            selectedCount={pendingGearEquip.stagedTargetId ? 1 : 0}
            requiredCount={1}
            canConfirm={Boolean(pendingGearEquip.stagedTargetId)}
            confirmLabel="CONFIRMAR"
            cancelLabel="CANCELAR"
            onCancel={() => setPendingGearEquip(null)}
            onConfirm={() => {
              const { cardInstanceId, stagedTargetId } = pendingGearEquip;
              if (!stagedTargetId) return;
              setPendingGearEquip(null);
              handlePlayCard(cardInstanceId, stagedTargetId);
            }}
            onInspectCard={() => {
              if (gCard) setInspectedCard(gCard);
            }}
            onHoverCard={(entering) => {
              if (entering && gCard) {
                setHoveredCard(gCard);
                setPreviewCard(gCard);
              } else if (!entering) {
                setHoveredCard(null);
              }
            }}
          />
        );
      })()}

      {/* VISOR VISUAL DE TRIGGERS DE LEYENDAS (INICIO / FIN DE TURNO: HANAKO ARASAKA, ROYCE, KERRY, PANAM) */}
      {legendTriggerToast && Array.isArray(legendTriggerToast.items) && legendTriggerToast.items.length > 0 && !turnBanner && (
        <div className="fixed left-1/2 top-[11%] sm:top-[12%] -translate-x-1/2 z-[58] w-[92vw] max-w-[560px] pointer-events-none font-mono select-none flex flex-col gap-2">
          {legendTriggerToast.items.map((item) => {
            const isPlayerTrig = item.playerKey === 'player';
            const borderAccent = item.didResolveEffect ? '#FCEE0A' : '#0dfceb';
            const ownerBadgeClass = isPlayerTrig
              ? 'bg-[#0dfceb]/20 text-[#0dfceb] border-[#0dfceb]/60'
              : 'bg-[#FF003C]/20 text-[#FF003C] border-[#FF003C]/60';
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: -14, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ duration: 0.24, ease: 'easeOut' }}
                style={{
                  clipPath: CYBER_CLIP,
                  borderColor: borderAccent,
                  boxShadow: item.didResolveEffect
                    ? '0 0 32px rgba(252, 238, 10, 0.5), 0 12px 30px rgba(0,0,0,0.85)'
                    : '0 0 22px rgba(13, 252, 235, 0.35), 0 10px 26px rgba(0,0,0,0.85)'
                }}
                className="pointer-events-auto bg-[#070b14]/96 backdrop-blur-md border-2 px-3.5 py-2.5 flex items-center gap-3"
              >
                {item.cardImage && (
                  <button
                    type="button"
                    onClick={() => {
                      const side = gameState?.[item.playerKey];
                      const found =
                        (side?.legends || []).find((l) => l.instanceId === item.instanceId) ||
                        (side?.field || []).find((u) => u.instanceId === item.instanceId);
                      if (found) setInspectedCard(found);
                    }}
                    title="Clic para inspeccionar Leyenda"
                    className="w-11 h-15 rounded border border-[#FCEE0A]/80 overflow-hidden bg-black shrink-0 cursor-pointer hover:scale-105 transition-transform shadow-[0_0_14px_rgba(252,238,10,0.4)]"
                  >
                    <img src={item.cardImage} alt={item.cardName} className="w-full h-full object-cover" />
                  </button>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 mb-0.5">
                    <span
                      className={`px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-sm ${
                        item.didResolveEffect
                          ? 'bg-[#FCEE0A] text-[#070a10]'
                          : 'bg-[#0dfceb]/20 text-[#0dfceb] border border-[#0dfceb]/60'
                      }`}
                    >
                      ⚡ TRIGGER · {item.phaseLabel || 'INICIO DE TURNO'}
                    </span>
                    <span className={`px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider rounded-sm border ${ownerBadgeClass}`}>
                      👑 {isPlayerTrig ? 'TU LEYENDA' : 'LEYENDA RIVAL'}
                    </span>
                  </div>
                  <div className="text-xs sm:text-[13px] font-black text-white uppercase tracking-wide truncate">
                    {item.icon ? `${item.icon} ` : ''}{String(item.cardName || 'LEYENDA').replace(/\s*\/\/\s*/g, ': ')}
                  </div>
                  <p className="text-[11px] sm:text-xs text-gray-200 font-sans leading-snug mt-0.5">
                    {item.summary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setLegendTriggerToast(null)}
                  className="self-start text-gray-400 hover:text-white text-xs font-black px-1.5 py-0.5 cursor-pointer shrink-0"
                  title="Cerrar aviso"
                >
                  ✕
                </button>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* AVISO FLOTANTE NO BLOQUEANTE PARA OBJETIVOS NO VÁLIDOS (CUANDO NO HAY BARRA INLINE ABIERTA) */}
      {invalidTargetAlert && !isInlineBoardTargeting && !pendingGearEquip && (
        <div className="fixed left-1/2 top-[39%] -translate-x-1/2 -translate-y-1/2 z-[62] w-[92vw] max-w-[540px] pointer-events-none font-mono select-none">
          <motion.div
            key={invalidTargetAlert.seq}
            initial={{ opacity: 0, y: -8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, x: [0, -5, 5, -3, 3, 0], scale: 1 }}
            transition={{ duration: 0.28 }}
            style={{ clipPath: CYBER_BUTTON }}
            className="bg-[#1a050b]/95 border-2 border-[#FF003C] px-4 py-2.5 shadow-[0_0_28px_rgba(255,0,60,0.65)] flex items-center gap-2.5"
          >
            <span className="text-base shrink-0">⚠️</span>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-widest text-[#FF003C]">
                OBJETIVO NO VÁLIDO
              </div>
              <p className="text-xs text-white font-sans font-semibold leading-snug">
                {invalidTargetAlert.message}
              </p>
            </div>
          </motion.div>
        </div>
      )}

      {/* BARRA INTERACTIVA DE PAGO MANUAL "PAY X €$" (EXACTA A CAPTURA DE KERRY) */}
      {pendingManualPayment && (() => {
        const pickedCount = (pendingManualPayment.selectedSources || []).length;
        const paidNow = availableEddies + pickedCount;
        const needed = pendingManualPayment.cost;
        const isReadyToPay = paidNow >= needed;
        const actionPrompt =
          pendingManualPayment.actionKind === 'CALL_LEGEND'
            ? 'Haz clic en 1 Eddie o Leyenda iluminado abajo para hacer CALL a tu Leyenda.'
            : pendingManualPayment.actionKind === 'GO_SOLO'
            ? `Haz clic en ${needed} Eddie(s) o Leyenda(s) iluminados abajo para activar GO SOLO con ${pendingManualPayment.card?.name}.`
            : pendingManualPayment.actionKind === 'ALT_TRASH_PROGRAM'
            ? `Haz clic en ${needed} Eddie(s) o Leyenda(s) iluminados abajo para jugar ${pendingManualPayment.card?.name} desde tu Basura.`
            : `Haz clic en ${needed} Eddie(s) o Leyenda(s) iluminados abajo para jugar ${pendingManualPayment.card?.name}.`;
        return (
          <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[55] w-[92vw] max-w-xl pointer-events-auto font-mono select-none">
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className="bg-[#070c16]/96 border border-[#FCEE0A]/85 rounded-md px-3.5 py-2.5 shadow-[0_0_45px_rgba(0,0,0,0.92)] backdrop-blur-md flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {pendingManualPayment.card?.image && (
                  <div className="w-9 h-12 rounded border border-[#FCEE0A]/60 overflow-hidden bg-black shrink-0">
                    <img src={pendingManualPayment.card.image} alt={pendingManualPayment.card.name} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="min-w-0">
                  <span className="text-xs font-black uppercase text-[#FCEE0A] tracking-wider block">
                    PAY {needed} €${' '}
                    {pendingManualPayment.actionKind === 'CALL_LEGEND'
                      ? '• CALL LEYENDA'
                      : pendingManualPayment.actionKind === 'GO_SOLO'
                      ? '• GO SOLO'
                      : pendingManualPayment.actionKind === 'ALT_TRASH_PROGRAM'
                      ? '• ALT BASURA'
                      : ''}
                  </span>
                  <p className="text-[11px] text-gray-300 font-sans truncate">
                    {actionPrompt}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-black text-white px-1">
                  <span className={isReadyToPay ? "text-[#00FF9C]" : "text-[#FCEE0A]"}>{Math.min(paidNow, needed)}</span>/{needed}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const restore = pendingManualPayment.restoreCardChoice;
                    setPendingManualPayment(null);
                    if (restore && gameState) {
                      gameState.pendingCardChoice = restore;
                      setGameState({ ...gameState });
                    }
                  }}
                  className="px-2.5 py-1.5 bg-black border border-gray-700 hover:border-white text-gray-300 hover:text-white text-[10px] font-bold uppercase rounded-sm cursor-pointer"
                >
                  CANCEL
                </button>
                <button
                  type="button"
                  disabled={!isReadyToPay}
                  onClick={confirmManualPayment}
                  className={`px-4 py-1.5 text-xs font-black uppercase tracking-wider rounded-sm transition-all ${
                    isReadyToPay
                      ? 'bg-[#FCEE0A] hover:bg-white text-[#070a10] cursor-pointer shadow-[0_0_18px_rgba(252,238,10,0.75)]'
                      : 'bg-white/10 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  PAY
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 5.6. MODAL INTERACTIVO DE ELECCIÓN DE CARTAS (TRIGGERS: SKETCHY RIPPER, VIKTOR VEKTOR, THREE MOUTHS, ETC.) */}
      {hasOwnPendingCardChoice && gameState?.pendingCardChoice && (() => {
        const choice = gameState.pendingCardChoice;
        const eligibleIds = new Set(choice.eligibleIds || []);
        const hasEligible = eligibleIds.size > 0;
        const selectedIds = choice.selectedIds || [];

        return (
          <div className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-mono select-none">
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-2xl w-full bg-[#070a10]/98 border-2 border-[#0dfceb] p-4 sm:p-5 space-y-4 shadow-[0_0_60px_rgba(13,252,235,0.45)] relative max-h-[90vh] overflow-y-auto cyber-scrollbar"
            >
              {/* Cabecera */}
              <div className="flex items-center justify-between border-b border-[#0dfceb]/40 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-[#0dfceb] rounded-full animate-ping" />
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#0dfceb]">
                    {choice.title}
                  </span>
                </div>
                <span className="text-[10px] text-[#FCEE0A] uppercase font-bold tracking-widest">
                  ELECCIÓN INTERACTIVA
                </span>
              </div>

              {/* Instrucciones */}
              <div className="bg-[#000000] border border-[#0dfceb]/40 p-3 rounded flex items-center gap-3">
                {choice.sourceCardImage && (
                  <div
                    onMouseEnter={() => setHoveredCard({ name: choice.sourceCardName, image: choice.sourceCardImage })}
                    onMouseLeave={() => setHoveredCard(null)}
                    onClick={() => handleCardRightClick(null, { name: choice.sourceCardName, image: choice.sourceCardImage })}
                    onContextMenu={(e) => handleCardRightClick(e, { name: choice.sourceCardName, image: choice.sourceCardImage })}
                    className="w-12 h-16 rounded border border-[#0dfceb] overflow-hidden shrink-0 bg-black cursor-pointer hover:scale-105 transition-transform"
                    title="Clic para ver carta en PANTALLA COMPLETA"
                  >
                    <img src={choice.sourceCardImage} alt={choice.sourceCardName} className="w-full h-full object-cover" />
                  </div>
                )}
                <div>
                  <p className="text-xs text-white leading-relaxed">
                    {choice.prompt}
                  </p>
                  <span className="text-[9px] text-[#0dfceb] block mt-1">
                    Criterio: <strong className="text-[#FCEE0A]">{choice.filterDescription || 'Requisito de carta'}</strong> • Máx: {choice.maxChoices}
                  </span>
                </div>
              </div>

              {/* Selector dividido DRAW / BOTTOM OF DECK (exacto al vídeo de referencia 02m52s) */}
              {(choice.cards || []).length > 0 ? (() => {
                const togglePickCard = (card) => {
                  if (!eligibleIds.has(card.instanceId)) return;
                  const already = selectedIds.includes(card.instanceId);
                  let next;
                  if (already) {
                    next = selectedIds.filter((id) => id !== card.instanceId);
                  } else if (selectedIds.length >= choice.maxChoices) {
                    next = choice.maxChoices === 1 ? [card.instanceId] : selectedIds;
                  } else {
                    next = [...selectedIds, card.instanceId];
                  }
                  pvpLocalUiOnlyRef.current = true;
                  setGameState((prev) => ({
                    ...prev,
                    pendingCardChoice: {
                      ...prev.pendingCardChoice,
                      selectedIds: next
                    }
                  }));
                };

                const selectedCardsList = (choice.cards || []).filter((c) => selectedIds.includes(c.instanceId));
                const remainingCardsList = (choice.cards || []).filter((c) => !selectedIds.includes(c.instanceId));
                const isHandDiscard =
                  choice.type === 'FORCED_DISCARD_HAND' ||
                  choice.type === 'OVERWATCH_DISCARD_1' ||
                  choice.destination === 'TRASH';
                const topZoneLabel =
                  choice.destination === 'FIELD'
                    ? 'DESPLEGAR AL CAMPO'
                    : isHandDiscard
                    ? '🗑️ DESCARTAR AL TRASH'
                    : 'ROBAR A MANO';
                const bottomZoneLabel =
                  choice.remainingDestination === 'TRASH'
                    ? 'ENVIAR AL TRASH'
                    : choice.remainingDestination === 'HAND' || isHandDiscard
                    ? 'CONSERVAR EN TU MANO'
                    : 'FONDO DEL MAZO • Orden aleatorio';

                const renderChoiceCard = (card, inTopZone) => {
                  const isEligible = eligibleIds.has(card.instanceId);
                  return (
                    <div
                      key={card.instanceId}
                      onMouseEnter={() => {
                        setHoveredCard(card);
                        setPreviewCard(card);
                      }}
                      onMouseLeave={() => setHoveredCard(null)}
                      {...getCardTouchZoomHandlers(card)}
                      onClick={() => {
                        if (wasRecentLongPress()) return;
                        togglePickCard(card);
                      }}
                      onContextMenu={(e) => handleCardRightClick(e, card)}
                      title={
                        isEligible
                          ? 'Clic izq para mover de zona // Clic derecho para ampliar'
                          : 'Esta carta no cumple el criterio'
                      }
                      className={`relative w-24 sm:w-28 aspect-[7/10] rounded overflow-hidden border-2 transition-all duration-150 flex flex-col justify-between ${
                        !isEligible
                          ? 'border-gray-800 opacity-55 cursor-not-allowed grayscale-[45%]'
                          : inTopZone
                          ? 'border-[#FCEE0A] ring-2 ring-[#FCEE0A]/80 shadow-[0_0_20px_rgba(252,238,10,0.65)] cursor-pointer hover:scale-105'
                          : 'border-white/25 hover:border-[#0dfceb] cursor-pointer hover:scale-105'
                      }`}
                    >
                      <img src={card.image} alt={card.name} className="w-full h-full object-cover" />
                      {!isEligible && (
                        <div className="absolute top-1 inset-x-1 flex justify-center">
                          <span className="px-1.5 py-0.5 bg-[#FF003C] text-white text-[8px] font-black uppercase rounded shadow">
                            NOT ALLOWED
                          </span>
                        </div>
                      )}
                      {choice.type === 'OVERWATCH_DISCARD_1' && (() => {
                        const cCost = getNumericCost(card);
                        const hits = (bot.field || []).filter((u) => u.isSpent && getNumericCost(u) <= cCost).length;
                        return (
                          <div className="absolute top-1 left-1 z-10">
                            <span
                              className={`px-1 py-0.5 font-black text-[7.5px] rounded shadow border ${
                                hits > 0
                                  ? 'bg-[#061820]/95 border-[#0dfceb] text-[#0dfceb]'
                                  : 'bg-[#1a1006]/95 border-amber-500/70 text-amber-300'
                              }`}
                            >
                              {cCost}€$ • 🎯{hits}
                            </span>
                          </div>
                        );
                      })()}
                      {inTopZone && (
                        <div className="absolute top-1 right-1 z-10">
                          <span className="px-1.5 py-0.5 bg-[#FCEE0A] text-[#070a10] font-black text-[8px] rounded shadow">
                            ✓
                          </span>
                        </div>
                      )}
                      <div className="absolute bottom-0 inset-x-0 bg-black/90 px-1 py-0.5 border-t border-white/10 text-center">
                        <span className="text-[8px] font-bold text-white uppercase truncate block">
                          {card.name}
                        </span>
                      </div>
                    </div>
                  );
                };

                return (
                  <div className="space-y-3 py-1">
                    {/* Zona superior dorada: DRAW X/Y */}
                    <div className="rounded border border-[#FCEE0A]/65 bg-[#0b101b]/80 p-3 min-h-[126px] space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest">
                        <span className="text-[#FCEE0A]">
                          {topZoneLabel} <span className="text-white">{selectedCardsList.length}/{choice.maxChoices}</span>
                        </span>
                        <span className="text-gray-500 text-[9px]">
                          {selectedCardsList.length === 0 ? 'Haz clic abajo para añadir aquí' : 'Clic en una carta para devolverla'}
                        </span>
                      </div>
                      {selectedCardsList.length > 0 ? (
                        <div className="flex flex-wrap items-center justify-center gap-2.5">
                          {selectedCardsList.map((c) => renderChoiceCard(c, true))}
                        </div>
                      ) : (
                        <div className="h-20 border border-dashed border-white/10 rounded flex items-center justify-center text-[10px] text-gray-600 uppercase tracking-widest">
                          Sin cartas seleccionadas
                        </div>
                      )}
                    </div>

                    {/* Zona inferior: BOTTOM OF DECK */}
                    <div className="rounded border border-white/15 bg-black/55 p-3 space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-gray-400">
                        <span>
                          {bottomZoneLabel} <span className="text-white">{remainingCardsList.length}/{(choice.cards || []).length}</span>
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2.5">
                        {remainingCardsList.map((c) => renderChoiceCard(c, false))}
                      </div>
                    </div>
                  </div>
                );
              })() : (
                <div className="p-6 text-center border border-dashed border-gray-700 rounded bg-black/40 my-2">
                  <p className="text-sm text-[#FF003C] font-bold uppercase tracking-wider">⚠️ ZONA SIN CARTAS DISPONIBLES</p>
                  <p className="text-xs text-gray-400 mt-1">El efecto del trigger se ha disparado correctamente, pero no hay cartas disponibles en el mazo o zona para examinar.</p>
                </div>
              )}

              {/* Botón de Confirmación */}
              <div className="sticky bottom-0 -mx-4 sm:-mx-5 px-4 sm:px-5 pt-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-[#070a10]/98 border-t border-[#0dfceb]/30 flex flex-wrap items-center justify-between gap-2 z-20">
                <span className="text-[10px] text-gray-400">
                  {selectedIds.length} de {choice.maxChoices} seleccionada(s)
                </span>
                {(() => {
                  const minReq = typeof choice.minChoices === 'number' ? choice.minChoices : 1;
                  const mustPickMore = hasEligible && selectedIds.length < minReq;
                  const isDiscardModal =
                    choice.type === 'FORCED_DISCARD_HAND' ||
                    choice.type === 'TAKEMURA_BLOCKER_LOOT' ||
                    choice.type === 'OVERWATCH_DISCARD_1';
                  return (
                    <button
                      type="button"
                      disabled={mustPickMore}
                      onClick={() => handleResolveCardChoice(selectedIds)}
                      style={{ clipPath: CYBER_BUTTON }}
                      className={`px-5 py-2.5 min-h-[42px] sm:min-h-0 font-mono font-black text-xs uppercase transition-all cursor-pointer ${
                        mustPickMore
                          ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700'
                          : isDiscardModal && selectedIds.length > 0
                          ? 'bg-[#FF003C] hover:bg-white text-white hover:text-black shadow-[0_0_20px_rgba(255,0,60,0.75)]'
                          : 'bg-[#0dfceb] hover:bg-white text-black shadow-[0_0_20px_rgba(13,252,235,0.7)]'
                      }`}
                    >
                      {hasEligible && selectedIds.length > 0
                        ? choice.type === 'FORCED_DISCARD_HAND'
                          ? `🗑️ DESCARTAR (${selectedIds.length})`
                          : choice.type === 'OVERWATCH_DISCARD_1'
                          ? `🎯 DESCARTAR Y APUNTAR`
                          : choice.type === 'TAKEMURA_BLOCKER_LOOT'
                          ? `🗑️ DESCARTAR Y ROBAR 1`
                          : choice.type === 'PANAM_CHOOSE_GEAR_TO_MOVE'
                          ? `🌵 MOVER ESTE GEAR`
                          : `${choice.destination === 'FIELD' ? 'DESPLEGAR AL CAMPO' : 'AÑADIR A LA MANO'} (${selectedIds.length})`
                        : mustPickMore
                        ? `SELECCIONA ${minReq} CARTA(S)`
                        : hasEligible && minReq === 0
                        ? 'OMITIR // CONTINUAR'
                        : (choice.cards || []).length === 0
                        ? 'CONTINUAR (0 CARTAS)'
                        : 'NO HAY COINCIDENCIAS // CONTINUAR'}
                    </button>
                  );
                })()}
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 5.6.b. MODAL INTERACTIVO DE ELECCIÓN DE EFECTO (MODAL TRIGGERS: DEXTER, DUM DUM, MUAMAR, PADRE, WAKAKO, PYRAMID, ETC.) */}
      {hasOwnPendingModalChoice && gameState?.pendingModalChoice && (() => {
        const choice = gameState.pendingModalChoice;
        const options = choice.options || [];
        const hasAnyEligible = options.some((opt) => opt.isEligible);

        return (
          <div className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-mono select-none">
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-xl w-full bg-[#070a10]/98 border-2 border-[#0dfceb] p-5 space-y-4 shadow-[0_0_60px_rgba(13,252,235,0.45)] relative max-h-[90vh] overflow-y-auto cyber-scrollbar"
            >
              {/* Cabecera */}
              <div className="flex items-center justify-between border-b border-[#0dfceb]/40 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-[#0dfceb] rounded-full animate-ping" />
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#0dfceb]">
                    {choice.title}
                  </span>
                </div>
                <span className="text-[10px] text-[#FCEE0A] uppercase font-bold tracking-widest">
                  TRIGGER DISPARADO
                </span>
              </div>

              {/* Tarjeta origen e Instrucción */}
              <div className="bg-[#000000] border border-[#0dfceb]/40 p-3 rounded flex items-center gap-3">
                {choice.sourceCardImage && (
                  <div
                    onMouseEnter={() => setHoveredCard({ name: choice.sourceCardName, image: choice.sourceCardImage })}
                    onMouseLeave={() => setHoveredCard(null)}
                    onClick={() => handleCardRightClick(null, { name: choice.sourceCardName, image: choice.sourceCardImage })}
                    onContextMenu={(e) => handleCardRightClick(e, { name: choice.sourceCardName, image: choice.sourceCardImage })}
                    className="w-14 h-20 rounded border border-[#0dfceb] overflow-hidden shrink-0 bg-black cursor-pointer hover:scale-105 transition-transform"
                    title="Clic para ver carta en PANTALLA COMPLETA"
                  >
                    <img src={choice.sourceCardImage} alt={choice.sourceCardName} className="w-full h-full object-cover" />
                  </div>
                )}
                <div>
                  <h4 className="text-xs font-black text-[#FCEE0A] uppercase">{choice.sourceCardName}</h4>
                  <p className="text-xs text-white leading-relaxed mt-1">
                    {choice.prompt}
                  </p>
                  <span className="text-[9px] text-gray-400 block mt-1">
                    Haz clic en una opción elegible para ejecutarla. Si una opción carece de objetivos válidos, se mostrará atenuada en gris.
                  </span>
                </div>
              </div>

              {/* Cartas reveladas del mazo (ej: Fool on the Hill) */}
              {Array.isArray(choice.revealedCards) && choice.revealedCards.length > 0 && (
                <div className="bg-black/70 border border-[#FCEE0A]/40 rounded p-3 space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[#FCEE0A] block">
                    CARTAS REVELADAS ({choice.revealedCards.length})
                  </span>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {choice.revealedCards.map((rc, rIdx) => (
                      <div
                        key={rc.instanceId || rIdx}
                        onMouseEnter={() => {
                          setHoveredCard(rc);
                          setPreviewCard(rc);
                        }}
                        onMouseLeave={() => setHoveredCard(null)}
                        onClick={() => setInspectedCard(rc)}
                        onContextMenu={(e) => handleCardRightClick(e, rc)}
                        className="flex flex-col items-center gap-1 cursor-pointer group w-24 sm:w-28"
                        title="Clic para ampliar carta"
                      >
                        <div className="w-24 h-34 sm:w-28 sm:h-40 rounded border-2 border-[#FCEE0A]/70 group-hover:border-[#0dfceb] overflow-hidden bg-black shadow-lg transition-transform group-hover:scale-105">
                          <img src={rc.image} alt={rc.name} className="w-full h-full object-cover" />
                        </div>
                        <span className="text-[9px] font-bold text-white text-center leading-tight line-clamp-2">
                          {rc.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Lista de Opciones estilo 01 / 02 en cuadrícula limpia (exacto a captura) */}
              <div className={`grid grid-cols-1 ${options.length === 2 ? "sm:grid-cols-2" : ""} gap-3 py-1`}>
                {options.map((opt, idx) => {
                  const isEligible = opt.isEligible;
                  const numLabel = String(idx + 1).padStart(2, "0");
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!isEligible}
                      onClick={() => {
                        if (isEligible) handleResolveModalChoice(opt.id);
                      }}
                      className={`p-4 rounded border text-left transition-all flex flex-col justify-between gap-2 ${
                        isEligible
                          ? 'border-[#0dfceb]/45 hover:border-[#FCEE0A] bg-[#0a111f] hover:bg-[#0dfceb]/10 cursor-pointer group'
                          : 'border-white/10 bg-black/40 opacity-40 cursor-not-allowed grayscale'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start gap-2">
                          <span className="text-xs font-black text-[#FCEE0A] shrink-0">
                            {numLabel}
                          </span>
                          <span className="text-xs font-black text-white uppercase group-hover:text-[#FCEE0A] leading-snug transition-colors">
                            {opt.title}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400 font-sans leading-snug">
                          {opt.description}
                        </p>
                        {!isEligible && (
                          <span className="inline-block text-[9px] text-[#FF003C] font-bold">
                            ⚠️ {opt.ineligibleReason || 'Sin objetivos válidos'}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Pie con botón de omisión si ninguna opción es aplicable */}
              <div className="pt-2 border-t border-[#0dfceb]/30 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">
                  {hasAnyEligible ? 'Selecciona una opción activa para continuar' : 'Ninguna opción tiene objetivos válidos'}
                </span>
                {!hasAnyEligible && (
                  <button
                    type="button"
                    onClick={() => {
                      delete gameState.pendingModalChoice;
                      setGameState({ ...gameState });
                    }}
                    style={{ clipPath: CYBER_BUTTON }}
                    className="px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white font-mono font-black text-xs uppercase cursor-pointer border border-gray-600"
                  >
                    CONTINUAR SIN EFECTO
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 5.7. MODAL INTERACTIVO PARA ELEGIR GIGS A ROBAR DEL RIVAL (FASE 4 OFICIAL) */}
      {pendingGigTheft && (() => {
        const { countToSteal, selectedDice, attackerUnit, attackerUnitId, phase4Ready } = pendingGigTheft;
        const availableGigs = bot.gigs || [];
        const isAttackerLegend =
          attackerUnit?.officialType === 'LEGEND' ||
          attackerUnit?.isLegendUnit ||
          Boolean(attackerUnit?.isLegend);
        const isGigStealable = (g) => {
          if (bot?.chromeFangProtectionActive && (g.value || 0) > (attackerUnit?.currentPower || 0)) return false;
          if (bot?.westbrookProtectionActive && isAttackerLegend && (g.value || 0) < (attackerUnit?.currentPower || 0)) return false;
          return true;
        };
        const stealableTotal = availableGigs.filter(isGigStealable).length;
        const requiredSelection = Math.min(countToSteal, stealableTotal);
        const canConfirmSteal = requiredSelection > 0 ? selectedDice.length === requiredSelection : true;

        return (
          <div className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-mono select-none">
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-xl w-full bg-[#070a10]/98 border-2 border-[#FCEE0A] p-5 space-y-4 shadow-[0_0_60px_rgba(252,238,10,0.5)] relative max-h-[90vh] overflow-y-auto cyber-scrollbar"
            >
              {/* Cabecera */}
              <div className="flex items-center justify-between border-b border-[#FCEE0A]/40 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-[#FCEE0A] rounded-full animate-ping" />
                  <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#FCEE0A]">
                    ⚡ ASALTO A LOS GIGS DEL RIVAL
                  </span>
                </div>
                <span className="text-[10px] text-[#FF003C] uppercase font-bold tracking-widest">
                  FASE 4 // ROBO DE GIGS
                </span>
              </div>

              {/* Resumen */}
              <div className="bg-[#000000] border border-[#FCEE0A]/40 p-3 rounded flex items-center gap-3">
                <div
                  onClick={() => handleCardRightClick(null, attackerUnit)}
                  onContextMenu={(e) => handleCardRightClick(e, attackerUnit)}
                  className="w-12 h-16 rounded border border-[#FF003C] overflow-hidden shrink-0 bg-black cursor-pointer hover:scale-105 transition-transform"
                  title="Clic para ver atacante en PANTALLA COMPLETA"
                >
                  <img src={attackerUnit.image} alt={attackerUnit.name} className="w-full h-full object-cover" />
                </div>
                <div>
                  <span className="text-xs text-white font-bold block uppercase">
                    {attackerUnit.name} (Fuerza {attackerUnit.currentPower})
                  </span>
                  <p className="text-[11px] text-gray-300 mt-0.5">
                    Sin bloqueador rival. Según tu poder actual, arrebatas <strong className="text-[#FCEE0A]">{requiredSelection} Gig(s)</strong> al rival.
                  </p>
                  <span className="text-[9px] text-[#0dfceb] block mt-1">
                    Haz clic en los dados que deseas llevarte a tu área ({selectedDice.length}/{requiredSelection} seleccionados):
                  </span>
                </div>
              </div>

              {/* Grid de Dados del Rival */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 py-3 justify-items-center">
                {availableGigs.map((gig, idx) => {
                  const dieKey = gig.die.toLowerCase();
                  const dieSpec = { id: gig.id || `bot-idx-${idx}`, die: dieKey, value: gig.value };
                  const stealable = isGigStealable(gig);
                  const isSelected = stealable && selectedDice.some((d) =>
                    typeof d === 'object' ? d.id === dieSpec.id : d === dieKey
                  );

                  return (
                    <div
                      key={gig.id || idx}
                      onClick={() => {
                        if (!stealable) return;
                        let next;
                        if (isSelected) {
                          next = selectedDice.filter((d) =>
                            typeof d === 'object' ? d.id !== dieSpec.id : d !== dieKey
                          );
                        } else {
                          if (selectedDice.length >= requiredSelection) {
                            next = requiredSelection === 1 ? [dieSpec] : selectedDice;
                          } else {
                            next = [...selectedDice, dieSpec];
                          }
                        }
                        setPendingGigTheft((prev) => ({
                          ...prev,
                          selectedDice: next
                        }));
                      }}
                      className={`p-3 rounded-xl border-2 transition-all flex flex-col items-center gap-2 w-full bg-[#000000] ${
                        !stealable
                          ? 'border-gray-900 opacity-45 cursor-not-allowed'
                          : isSelected
                          ? 'border-[#0dfceb] bg-[#0dfceb]/15 shadow-[0_0_20px_rgba(13,252,235,0.7)] scale-105 cursor-pointer'
                          : 'border-gray-800 hover:border-[#FCEE0A] hover:bg-[#FCEE0A]/5 cursor-pointer'
                      }`}
                    >
                      <CyberDieShape
                        dieType={dieKey}
                        value={gig.value}
                        size={64}
                        color={!stealable ? '#4b5563' : isSelected ? '#FCEE0A' : '#0dfceb'}
                        selected={isSelected}
                        showLabelBelow
                      />
                      <div className="text-center">
                        <span className="text-xs font-black text-white uppercase block">
                          {gig.die.toUpperCase()}
                        </span>
                        <span className="text-[10px] text-[#FCEE0A] font-bold block">
                          VALOR: {gig.value}
                        </span>
                      </div>
                      <span className={`text-[8px] font-black px-2 py-0.5 rounded uppercase ${
                        !stealable
                          ? 'bg-red-950/70 text-red-300 border border-red-700/40'
                          : isSelected
                          ? 'bg-[#0dfceb] text-black font-black'
                          : 'bg-gray-800 text-gray-400'
                      }`}>
                        {!stealable ? '🔒 PROTEGIDO' : isSelected ? '✓ SELECCIONADO' : 'ELEGIR'}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Botones de acción */}
              <div className="pt-2 border-t border-[#FCEE0A]/40 flex items-center justify-between gap-2">
                {phase4Ready ? (
                  <span className="text-[10px] text-gray-400 uppercase font-bold">
                    Ataque confirmado (Fase 4)
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setPendingGigTheft(null)}
                    className="px-3 py-1.5 text-xs text-gray-400 hover:text-white font-bold uppercase cursor-pointer"
                  >
                    ✕ CANCELAR
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canConfirmSteal}
                  onClick={() => {
                    const chosen = [...selectedDice];
                    const isPhase4 = Boolean(phase4Ready);
                    const unitId = attackerUnitId || attackerUnit?.instanceId;
                    setPendingGigTheft(null);
                    if (isPhase4 && unitId) {
                      delete gameState.pendingGigTheftState;
                      attackRivalGigs(gameState, 'player', unitId, null, chosen);
                      setSelectedFieldUnit(null);
                      setGameState({ ...gameState });
                    } else {
                      handlePlayerAttack('GIGS', null, chosen);
                    }
                  }}
                  style={{ clipPath: CYBER_BUTTON }}
                  className={`px-5 py-2 font-mono font-black text-xs uppercase transition-all ${
                    !canConfirmSteal
                      ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700'
                      : 'bg-[#FCEE0A] hover:bg-white text-black shadow-[0_0_20px_rgba(252,238,10,0.8)] cursor-pointer'
                  }`}
                >
                  {canConfirmSteal
                    ? `⚡ ROBAR ${selectedDice.length} GIG(S)`
                    : `ELIGE ${requiredSelection - selectedDice.length} GIG(S) MÁS`}
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 5.8. PANEL COMPACTO DE INSPECCIÓN DE TRASH (SIN TAPAR EL ESCÁNER KIROSHI) */}
      {viewingTrashModal && (() => {
        const targetPlayer = gameState[viewingTrashModal.playerKey || 'bot'];
        const trashList = targetPlayer?.trash || [];
        const isBot = viewingTrashModal.playerKey === 'bot';

        return (
          <div
            className={`fixed inset-y-0 right-0 z-40 ${
              isKiroshiCollapsed ? 'left-0' : 'left-0 lg:left-72 xl:left-80 2xl:left-88'
            } bg-[#000000]/55 backdrop-blur-[2px] flex items-center justify-end p-2.5 sm:p-4 font-mono select-none`}
            onClick={() => {
              setHoveredCard(null);
              setViewingTrashModal(null);
            }}
          >
            <motion.div
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              onClick={(e) => e.stopPropagation()}
              style={{ clipPath: CYBER_CLIP }}
              className={`w-full max-w-md lg:max-w-lg bg-[#070a10]/96 border-2 ${
                isBot ? 'border-[#FF003C] shadow-[0_0_40px_rgba(255,0,60,0.4)]' : 'border-[#0dfceb] shadow-[0_0_40px_rgba(13,252,235,0.4)]'
              } p-3 sm:p-4 space-y-3 relative max-h-[82vh] flex flex-col`}
            >
              {/* Cabecera */}
              <div className="flex items-center justify-between border-b border-gray-800 pb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${isBot ? 'bg-[#FF003C]' : 'bg-[#0dfceb]'} animate-pulse`} />
                  <div className="min-w-0">
                    <h3 className={`text-xs sm:text-sm font-black uppercase truncate ${isBot ? 'text-[#FF003C]' : 'text-[#0dfceb]'}`}>
                      {viewingTrashModal.title} ({trashList.length})
                    </h3>
                    <span className="text-[9px] text-gray-400 block font-mono truncate">
                      Pasa el ratón para ver en Escáner Kiroshi • Clic para ampliar
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setHoveredCard(null);
                    setViewingTrashModal(null);
                  }}
                  className="p-1 px-2.5 bg-[#000000] border border-gray-700 hover:border-white text-gray-300 hover:text-white cursor-pointer font-bold text-[10px] shrink-0"
                >
                  ✕ CERRAR
                </button>
              </div>

              {/* Grid compacto de miniaturas del Trash (última carta primero) */}
              <div className="flex-1 overflow-y-auto pr-1 cyber-scrollbar">
                {trashList.length === 0 ? (
                  <div className="py-8 text-center text-gray-500 font-mono text-xs">
                    El cementerio está vacío. No hay cartas jugadas ni destruidas todavía.
                  </div>
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                    {[...trashList].reverse().map((card, revIdx) => {
                      const originalNum = trashList.length - revIdx;
                      return (
                        <div
                          key={card.instanceId || `trash-${originalNum}`}
                          onMouseEnter={() => {
                            setHoveredCard(card);
                            setPreviewCard(card);
                          }}
                          onMouseLeave={() => setHoveredCard(null)}
                          onClick={() => setInspectedCard(card)}
                          onContextMenu={(e) => handleCardRightClick(e, card)}
                          className={`relative aspect-[7/10] rounded overflow-hidden border transition-all duration-150 cursor-pointer group bg-black hover:scale-105 hover:z-10 shadow ${
                            isBot ? 'border-[#FF003C]/45 hover:border-[#FCEE0A]' : 'border-[#0dfceb]/45 hover:border-[#FCEE0A]'
                          }`}
                          title={`#${originalNum} ${card.name} — Hover: Escáner Kiroshi | Clic: Pantalla completa`}
                        >
                          <img src={card.image} alt={card.name} className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/50 pointer-events-none" />
                          <div className="absolute top-0.5 left-0.5 px-1 bg-black/85 text-[7px] text-[#FCEE0A] rounded font-black z-10">
                            #{originalNum}
                          </div>
                          <div className="absolute bottom-0.5 inset-x-0.5 text-center z-10">
                            <span className="text-[7px] font-black text-white uppercase truncate block leading-tight">
                              {card.name}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 5.9. MODAL DE ACTIVACIÓN DE RIVER WARD: EQUIPAR GEAR GRATIS */}
      {pendingLegendGearModal && (() => {
        const { eligibleGears, selectedGearId, selectedTargetUnitId } = pendingLegendGearModal;
        const p = gameState.player;
        const friendlyUnits = p.field || [];
        const friendlyFaceUpLegends = (p.legends || []).filter(
          (l) => l.isFaceUp && !l.isOnField && !l.isRemovedFromGame
        );

        return (
          <div
            className="fixed inset-0 z-50 bg-[#000000]/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 font-mono select-none"
            onClick={() => setPendingLegendGearModal(null)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              onClick={(e) => e.stopPropagation()}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-2xl w-full bg-[#070a10]/98 border-2 border-[#0dfceb] p-4 sm:p-6 space-y-4 shadow-[0_0_60px_rgba(13,252,235,0.45)] relative max-h-[90vh] overflow-y-auto cyber-scrollbar"
            >
              <div className="flex items-center justify-between border-b border-[#0dfceb]/40 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 bg-[#0dfceb] rounded-full animate-ping" />
                  <span className="text-sm font-black uppercase text-[#0dfceb]">
                    🔫 RIVER WARD // EQUIPAR GEAR GRATIS (COSTE ≤ 2 €$)
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingLegendGearModal(null)}
                  className="p-1 px-2.5 bg-black border border-gray-700 hover:border-white text-gray-300 text-xs font-bold"
                >
                  ✕ CANCELAR
                </button>
              </div>

              <p className="text-xs text-gray-300 leading-relaxed">
                Habilidad activada de River Ward (↷): Puedes jugar gratis un Gear de coste 2 o menos desde tu mano y equiparlo a cualquiera de tus Unidades o Leyendas boca arriba.
              </p>

              {/* Paso 1: Seleccionar Gear de la Mano */}
              <div>
                <span className="text-[10px] text-[#FCEE0A] font-black uppercase block mb-1.5">
                  1. SELECCIONA EL GEAR DE TU MANO (COSTE ≤ 2 €$):
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {eligibleGears.map((g) => {
                    const isSelected = selectedGearId === g.instanceId;
                    return (
                      <div
                        key={g.instanceId}
                        onClick={() =>
                          setPendingLegendGearModal((prev) => ({
                            ...prev,
                            selectedGearId: g.instanceId
                          }))
                        }
                        onMouseEnter={() => {
                          setHoveredCard(g);
                          setPreviewCard(g);
                        }}
                        onMouseLeave={() => setHoveredCard(null)}
                        onContextMenu={(e) => handleCardRightClick(e, g)}
                        className={`p-2 rounded border-2 transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-[#0dfceb]/15 border-[#0dfceb] shadow-[0_0_15px_rgba(13,252,235,0.6)]'
                            : 'bg-black/60 border-gray-800 hover:border-gray-600'
                        }`}
                        title="Clic izq para seleccionar // Clic DERECHO para ver en PANTALLA COMPLETA"
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <img src={g.image} alt={g.name} className="w-10 h-14 object-cover rounded border border-gray-700 shrink-0" />
                          <div className="min-w-0">
                            <span className="text-[10px] font-black text-white uppercase block truncate">{g.name}</span>
                            <span className="text-[9px] text-[#0dfceb] block">Coste: {g.costNum || g.parsedCost || 0} €$</span>
                            <span className="text-[9px] text-[#FCEE0A] block font-bold">{g.powerVal || g.power || '+Fuerza'}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Paso 2: Seleccionar Unidad Amiga o Leyenda Boca Arriba a Equipar */}
              <div className="space-y-3">
                <span className="text-[10px] text-[#FCEE0A] font-black uppercase block">
                  2. SELECCIONA LA UNIDAD O LEYENDA BOCA ARRIBA OBJETIVO:
                </span>
                {friendlyUnits.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-[#0dfceb] font-bold uppercase block">Unidades en tu campo</span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {friendlyUnits.map((u) => {
                        const isSelected = selectedTargetUnitId === u.instanceId;
                        return (
                          <div
                            key={u.instanceId}
                            onClick={() =>
                              setPendingLegendGearModal((prev) => ({
                                ...prev,
                                selectedTargetUnitId: u.instanceId
                              }))
                            }
                            onMouseEnter={() => {
                              setHoveredCard(u);
                              setPreviewCard(u);
                            }}
                            onMouseLeave={() => setHoveredCard(null)}
                            onContextMenu={(e) => handleCardRightClick(e, u)}
                            className={`p-2 rounded border-2 transition-all cursor-pointer flex items-center gap-2 ${
                              isSelected
                                ? 'bg-[#0dfceb]/15 border-[#0dfceb] shadow-[0_0_15px_rgba(13,252,235,0.6)]'
                                : 'bg-black/60 border-gray-800 hover:border-gray-600'
                            }`}
                            title="Clic izq para seleccionar // Clic DERECHO para ver en PANTALLA COMPLETA"
                          >
                            <img src={u.image} alt={u.name} className="w-10 h-14 object-cover rounded border border-gray-700 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[10px] font-black text-white uppercase block truncate">{u.name}</span>
                              <span className="text-[9px] text-[#FCEE0A] font-bold block">⚡ Fuerza: {u.currentPower}</span>
                              <span className="text-[8px] text-gray-400 block">{u.gear?.length || 0} Gears equipados</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {friendlyFaceUpLegends.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[9px] text-[#FCEE0A] font-bold uppercase block">👑 Leyendas boca arriba</span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {friendlyFaceUpLegends.map((legCard) => {
                        const isSelected = selectedTargetUnitId === legCard.instanceId;
                        return (
                          <div
                            key={legCard.instanceId}
                            onClick={() =>
                              setPendingLegendGearModal((prev) => ({
                                ...prev,
                                selectedTargetUnitId: legCard.instanceId
                              }))
                            }
                            onMouseEnter={() => {
                              setHoveredCard(legCard);
                              setPreviewCard(legCard);
                            }}
                            onMouseLeave={() => setHoveredCard(null)}
                            onContextMenu={(e) => handleCardRightClick(e, legCard)}
                            className={`p-2 rounded border-2 transition-all cursor-pointer flex items-center gap-2 ${
                              isSelected
                                ? 'bg-[#FCEE0A]/15 border-[#FCEE0A] shadow-[0_0_15px_rgba(252,238,10,0.6)]'
                                : 'bg-black/60 border-gray-800 hover:border-gray-600'
                            }`}
                            title="Clic izq para seleccionar // Clic DERECHO para ver en PANTALLA COMPLETA"
                          >
                            <img src={legCard.image} alt={legCard.name} className="w-10 h-14 object-cover rounded border border-[#FCEE0A]/60 shrink-0" />
                            <div className="min-w-0">
                              <span className="text-[8px] font-black text-[#FCEE0A] uppercase block">👑 LEYENDA</span>
                              <span className="text-[10px] font-black text-white uppercase block truncate">{legCard.name}</span>
                              <span className="text-[8px] text-gray-400 block">{legCard.gear?.length || 0} Gears equipados</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Botón de Confirmar */}
              <div className="pt-2 border-t border-[#0dfceb]/30 flex justify-end">
                <button
                  type="button"
                  disabled={!selectedGearId || !selectedTargetUnitId}
                  onClick={handleConfirmRiverWardEquip}
                  style={{ clipPath: CYBER_BUTTON }}
                  className="px-5 py-2 bg-[#0dfceb] hover:bg-white text-black font-black uppercase text-xs transition-all shadow-[0_0_20px_rgba(13,252,235,0.7)] cursor-pointer disabled:opacity-40 disabled:pointer-events-none"
                >
                  ⚡ EQUIPAR GRATIS Y GIRAR A RIVER WARD
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 5.10. MODAL UNIVERSAL DE SELECCIÓN DE OBJETIVOS (KIROSHI TARGETING SYSTEM) */}
      {activeTargetSel && !isInlineBoardTargeting && !isChoosingTriggerOrder && (() => {
        const sel = activeTargetSel;
        const playerGigs = gameState.player.gigs || [];
        const botGigs = gameState.bot.gigs || [];
        const playerUnits = gameState.player.field || [];
        const botUnits = gameState.bot.field || [];

        // Para selección de Gears (en Unidades y Leyendas)
        const getGearPowerVal = (g) => {
          if (!g) return 0;
          if (typeof g.powerBonus === 'number' && !Number.isNaN(g.powerBonus)) return g.powerBonus;
          if (typeof g.parsedPower === 'number' && !Number.isNaN(g.parsedPower)) return g.parsedPower;
          return parseCardPower(g.powerVal ?? g.power ?? 0) || 0;
        };
        const matchesGearFilter = (g) =>
          sel.maxGearPower === undefined || getGearPowerVal(g) <= sel.maxGearPower;
        const allPlayerGears = [];
        playerUnits.forEach((u) => {
          (u.gear || []).forEach((g) => {
            if (matchesGearFilter(g)) {
              allPlayerGears.push({ gear: g, unit: u, ownerKey: 'player', isLegend: false, gearPower: getGearPowerVal(g) });
            }
          });
        });
        (gameState.player.legends || []).forEach((l) => {
          (l.gear || []).forEach((g) => {
            if (matchesGearFilter(g)) {
              allPlayerGears.push({ gear: g, unit: l, ownerKey: 'player', isLegend: true, gearPower: getGearPowerVal(g) });
            }
          });
        });
        const allBotGears = [];
        botUnits.forEach((u) => {
          (u.gear || []).forEach((g) => {
            if (matchesGearFilter(g)) {
              allBotGears.push({ gear: g, unit: u, ownerKey: 'bot', isLegend: false, gearPower: getGearPowerVal(g) });
            }
          });
        });
        (gameState.bot.legends || []).forEach((l) => {
          (l.gear || []).forEach((g) => {
            if (matchesGearFilter(g)) {
              allBotGears.push({ gear: g, unit: l, ownerKey: 'bot', isLegend: true, gearPower: getGearPowerVal(g) });
            }
          });
        });

        return (
          <div className="fixed inset-0 z-50 bg-[#000000]/92 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 font-mono select-none">
            <motion.div
              initial={{ scale: 0.94, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-3xl w-full bg-[#070a10]/98 border-2 border-[#0dfceb] p-5 sm:p-6 space-y-4 shadow-[0_0_60px_rgba(13,252,235,0.45)] relative max-h-[90vh] overflow-y-auto cyber-scrollbar"
            >
              {/* Cabecera Kiroshi */}
              <div className="flex items-center justify-between border-b border-[#0dfceb]/40 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-3.5 h-3.5 bg-[#0dfceb] rounded-full animate-ping" />
                  <div>
                    <span className="text-xs sm:text-sm font-black uppercase tracking-wider text-[#0dfceb] block">
                      🎯 SISTEMA DE FIJACIÓN DE OBJETIVOS // KIROSHI OPTICS
                    </span>
                    <span className="text-[10px] text-gray-400 font-mono">
                      {sel.title}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#FCEE0A] text-black font-black text-[9px] uppercase tracking-wider rounded">
                    {sel.step ? `PASO ${sel.step} DE 2` : 'OBJETIVO'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCancelTargetSelection}
                    className="p-1 px-2.5 bg-black border border-gray-700 hover:border-red-500 hover:text-red-400 text-gray-400 text-xs font-bold transition-colors cursor-pointer"
                  >
                    ✕ ESC
                  </button>
                </div>
              </div>

              {/* Banner de la Carta Origen e Instrucción de Objetivo */}
              <div className="bg-[#000000] border border-[#0dfceb]/40 p-3 rounded flex items-center gap-3.5 shadow-inner">
                {sel.sourceCardImage && (
                  <div
                    onClick={() => setInspectedCard({ name: sel.sourceCardName, image: sel.sourceCardImage })}
                    className="w-14 sm:w-16 aspect-[7/10] rounded border border-[#0dfceb] overflow-hidden shrink-0 bg-black cursor-pointer hover:scale-105 transition-transform"
                    title="Clic para ver carta en pantalla completa"
                  >
                    <img src={sel.sourceCardImage} alt={sel.sourceCardName} className="w-full h-full object-cover" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-black text-[#FCEE0A] uppercase truncate">
                    {sel.sourceCardName}
                  </h4>
                  <p className="text-xs sm:text-sm text-white font-bold leading-relaxed mt-1">
                    {sel.prompt}
                  </p>
                  <span className="text-[9px] text-[#0dfceb] block mt-1 font-mono">
                    Haz clic sobre cualquiera de los objetivos resaltados a continuación para fijar tu elección.
                  </span>
                </div>
              </div>

              {/* SECCIÓN 1A: KERRY EURODYNE — REPETIR TIRADA DE GIG (CP-058) */}
              {sel.actionType === 'KERRY_REROLL' && (
                <div className="bg-[#000000]/90 border border-[#FCEE0A]/50 rounded-xl p-5 flex flex-col items-center gap-4">
                  <div className="flex items-center gap-4">
                    <PolyhedralDie
                      type={String(sel.die || 'd20').toLowerCase()}
                      value={sel.rolledValue}
                      isWaiting={false}
                      size={68}
                    />
                    <div>
                      <span className="text-sm font-black text-[#FCEE0A] uppercase block">
                        {String(sel.die || 'D20').toUpperCase()} — RESULTADO: {sel.rolledValue} / {sel.maxFace}
                      </span>
                      <span className="text-[11px] text-gray-300 block mt-1">
                        {sel.rolledValue === 1 || sel.rolledValue === sel.maxFace
                          ? `✨ ¡Es un valor ${sel.rolledValue === 1 ? 'MÍNIMO' : 'MÁXIMO'}! Al mantenerlo robarás ${sel.die === 'd20' ? '3 cartas' : '1 carta'}.`
                          : `Si repites y obtienes 1 o ${sel.maxFace}, robarás ${sel.die === 'd20' ? '3 cartas' : '1 carta'}.`}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-3 w-full">
                    <button
                      type="button"
                      onClick={() => handleResolveTargetSelection({ reroll: false })}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="px-5 py-2.5 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase cursor-pointer shadow-[0_0_20px_rgba(13,252,235,0.5)] transition-all"
                    >
                      ✓ MANTENER RESULTADO ({sel.rolledValue})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleResolveTargetSelection({ reroll: true })}
                      style={{ clipPath: CYBER_BUTTON }}
                      className="px-5 py-2.5 bg-[#FCEE0A] hover:bg-white text-black font-black text-xs uppercase cursor-pointer shadow-[0_0_20px_rgba(252,238,10,0.6)] transition-all"
                    >
                      🎲 VOLVER A TIRAR {String(sel.die || 'D20').toUpperCase()} (1 VEZ)
                    </button>
                  </div>
                </div>
              )}

              {/* SECCIÓN 1B: ROBO EXTRA DE GIG RIVAL (CP-039 GORILLA ARMS) */}
              {sel.actionType === 'STEAL_RIVAL_GIG' && (
                <div className="bg-[#000000]/80 border border-[#FF003C]/50 rounded-xl p-3 space-y-2">
                  <div className="flex items-center justify-between pb-1 border-b border-[#FF003C]/20">
                    <span className="text-[11px] font-black uppercase text-[#FF003C] flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#FF003C]" />
                      <span>GIGS DEL RIVAL ({botGigs.length}) — ELIGE 1 CON VALOR NO COMPARTIDO:</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {botGigs.map((gig, gIdx) => {
                      const dieKey = gig.die.toLowerCase();
                      const isEligible = (sel.eligibleGigIndices || []).includes(gIdx);
                      return (
                        <div
                          key={`steal-b-gig-${gIdx}`}
                          onClick={() => {
                            if (isEligible) {
                              handleResolveTargetSelection({ owner: 'bot', die: dieKey, value: gig.value, gigIndex: gIdx });
                            }
                          }}
                          className={`p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-2 bg-[#050912] ${
                            isEligible
                              ? 'border-[#FCEE0A] hover:bg-[#FCEE0A]/15 cursor-pointer hover:scale-105 shadow-[0_0_16px_rgba(252,238,10,0.4)]'
                              : 'border-gray-800 opacity-35 cursor-not-allowed'
                          }`}
                        >
                          <PolyhedralDie type={dieKey} value={gig.value} isWaiting={false} isStolen={Boolean(gig.stolenFrom)} size={54} />
                          <div className="text-center">
                            <span className="text-xs font-black text-white uppercase block">{gig.die.toUpperCase()}</span>
                            <span className="text-[11px] text-[#FF003C] font-black block">VALOR: {gig.value}</span>
                          </div>
                          <span className={`text-[8px] font-black px-2 py-0.5 rounded uppercase mt-0.5 ${
                            isEligible ? 'bg-[#FCEE0A] text-black' : 'bg-gray-800 text-gray-400'
                          }`}>
                            {isEligible ? '🦾 ROBAR ESTE GIG' : 'VALOR COMPARTIDO'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SECCIÓN 1C: SELECCIÓN DE GIGS / DADOS (PEACE OFFERING, PADRE, ADJUST GIG, SWAP GIGS) */}
              {(sel.actionType === 'PEACE_OFFERING' || sel.actionType === 'ADJUST_GIG' || sel.actionType === 'SWAP_GIGS') && (
                <div className="space-y-4 py-1">
                  {/* TUS GIGS */}
                  {!(sel.targetScope === 'SPECIFIC_GIG' && sel.onlyGig?.owner !== 'player') && (
                    <div className="bg-[#000000]/80 border border-[#0dfceb]/40 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-[#0dfceb]/20">
                        <span className="text-[11px] font-black uppercase text-[#0dfceb] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#0dfceb]" />
                          <span>TUS GIGS EN JUEGO ({playerGigs.length}):</span>
                        </span>
                        <span className="text-[9px] text-gray-400">Aliados</span>
                      </div>

                      {playerGigs.length === 0 ? (
                        <span className="text-xs text-gray-500 italic block py-2">No tienes Gigs en juego actualmente.</span>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {playerGigs.map((gig, gIdx) => {
                            if (sel.targetScope === 'SPECIFIC_GIG' && sel.onlyGig?.gigIndex !== gIdx) return null;
                            const dieKey = gig.die.toLowerCase();
                            const maxFace = getGigMaxFace(gig);
                            const isSelectedTarget =
                              (sel.selectedTargetGig?.owner === 'player' && sel.selectedTargetGig?.gigIndex === gIdx) ||
                              (sel.selectedFriendlyGig?.owner === 'player' && sel.selectedFriendlyGig?.gigIndex === gIdx);
                            const isDisabledInStep2 =
                              (sel.actionType === 'PEACE_OFFERING' && sel.step === 2 && (isSelectedTarget || (sel.requireOtherPlayerSource && sel.selectedTargetGig?.owner === 'player'))) ||
                              (sel.actionType === 'SWAP_GIGS' && sel.step === 2);

                            return (
                              <div
                                key={`p-gig-${gIdx}`}
                                className={`p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-2 bg-[#050912] ${
                                  isSelectedTarget
                                    ? 'border-[#0dfceb] bg-[#0dfceb]/20 shadow-[0_0_20px_rgba(13,252,235,0.7)] scale-105'
                                    : isDisabledInStep2
                                    ? 'border-gray-800 opacity-35 cursor-not-allowed'
                                    : 'border-gray-800 hover:border-[#FCEE0A] hover:bg-[#FCEE0A]/10 cursor-pointer hover:scale-105 shadow-md'
                                }`}
                                onClick={() => {
                                  if (isDisabledInStep2) return;
                                  if (sel.actionType === 'PEACE_OFFERING') {
                                    handleResolveTargetSelection({ owner: 'player', die: dieKey, value: gig.value, gigIndex: gIdx });
                                  } else if (sel.actionType === 'SWAP_GIGS' && sel.step === 1) {
                                    handleResolveTargetSelection({ owner: 'player', die: dieKey, value: gig.value, gigIndex: gIdx });
                                  }
                                }}
                              >
                                <PolyhedralDie
                                  type={dieKey}
                                  value={gig.value}
                                  isWaiting={false}
                                  isStolen={Boolean(gig.stolenFrom)}
                                  size={54}
                                />
                                <div className="text-center">
                                  <span className="text-xs font-black text-white uppercase block">
                                    {gig.die.toUpperCase()}
                                  </span>
                                  <span className="text-[11px] text-[#FCEE0A] font-black block">
                                    VALOR: {gig.value}/{maxFace}
                                  </span>
                                </div>

                                {sel.actionType === 'ADJUST_GIG' ? (
                                  <div className="flex flex-wrap items-center gap-1 pt-1 w-full justify-center">
                                    {sel.canDecrease && Array.from({ length: sel.maxDelta || 1 }).map((_, di) => {
                                      const step = di + 1;
                                      const canDo = gig.value > 1 && (gig.value - step >= 1 || step === 1);
                                      const nextVal = Math.max(1, gig.value - step);
                                      return (
                                        <button
                                          key={`dec-${di}`}
                                          type="button"
                                          disabled={!canDo || nextVal === gig.value}
                                          title={`Bajar a ${nextVal}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleResolveTargetSelection({ gigInfo: { owner: 'player', die: dieKey, value: gig.value, gigIndex: gIdx }, delta: -step });
                                          }}
                                          className="px-2 py-1 bg-[#FF003C] hover:bg-white text-white hover:text-black font-black text-[10px] rounded transition-all cursor-pointer shadow disabled:opacity-25 disabled:cursor-not-allowed"
                                        >
                                          -{step}
                                        </button>
                                      );
                                    })}
                                    {sel.canIncrease && Array.from({ length: sel.maxDelta || 1 }).map((_, di) => {
                                      const step = di + 1;
                                      const nextVal = Math.min(maxFace, gig.value + step);
                                      const redundant = step > 1 && Math.min(maxFace, gig.value + step - 1) === nextVal;
                                      const canDo = gig.value < maxFace && !redundant;
                                      return (
                                        <button
                                          key={`inc-${di}`}
                                          type="button"
                                          disabled={!canDo}
                                          title={`Subir a ${nextVal}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleResolveTargetSelection({ gigInfo: { owner: 'player', die: dieKey, value: gig.value, gigIndex: gIdx }, delta: step });
                                          }}
                                          className="px-2 py-1 bg-[#0dfceb] hover:bg-white text-black font-black text-[10px] rounded transition-all cursor-pointer shadow disabled:opacity-25 disabled:cursor-not-allowed"
                                        >
                                          +{step}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span className={`text-[8px] font-black px-2 py-0.5 rounded uppercase mt-0.5 ${
                                    isSelectedTarget ? 'bg-[#0dfceb] text-black' : 'bg-gray-800 text-gray-300'
                                  }`}>
                                    {isSelectedTarget
                                      ? (sel.actionType === 'SWAP_GIGS' ? '✓ TU GIG ELEGIDO' : '✓ MODIFICANDO')
                                      : isDisabledInStep2
                                      ? (sel.requireOtherPlayerSource ? 'ELIGE DEL RIVAL' : 'PASO 2: RIVAL')
                                      : (sel.actionType === 'PEACE_OFFERING' && sel.step === 2 ? '📋 COPIAR VALOR' : '🎯 ELEGIR ESTE GIG')}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* GIGS DEL RIVAL */}
                  {sel.targetScope !== 'FRIENDLY_GIGS' && !(sel.targetScope === 'SPECIFIC_GIG' && sel.onlyGig?.owner !== 'bot') && (
                    <div className="bg-[#000000]/80 border border-[#FF003C]/40 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-[#FF003C]/20">
                        <span className="text-[11px] font-black uppercase text-[#FF003C] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#FF003C]" />
                          <span>GIGS DEL RIVAL ({botGigs.length}):</span>
                        </span>
                        <span className="text-[9px] text-gray-400">Oponente</span>
                      </div>

                      {botGigs.length === 0 ? (
                        <span className="text-xs text-gray-500 italic block py-2">El rival no tiene Gigs en juego actualmente.</span>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {botGigs.map((gig, gIdx) => {
                            if (sel.targetScope === 'SPECIFIC_GIG' && sel.onlyGig?.gigIndex !== gIdx) return null;
                            const dieKey = gig.die.toLowerCase();
                            const maxFace = getGigMaxFace(gig);
                            const isSelectedTarget = sel.selectedTargetGig?.owner === 'bot' && sel.selectedTargetGig?.gigIndex === gIdx;
                            const isDisabledInStep =
                              (sel.actionType === 'SWAP_GIGS' && sel.step === 1) ||
                              (sel.actionType === 'PEACE_OFFERING' && sel.step === 2 && (isSelectedTarget || (sel.requireOtherPlayerSource && sel.selectedTargetGig?.owner === 'bot')));

                            return (
                              <div
                                key={`b-gig-${gIdx}`}
                                className={`p-3 rounded-lg border-2 transition-all flex flex-col items-center gap-2 bg-[#050912] ${
                                  isSelectedTarget
                                    ? 'border-[#0dfceb] bg-[#0dfceb]/20 shadow-[0_0_20px_rgba(13,252,235,0.7)] scale-105'
                                    : isDisabledInStep
                                    ? 'border-gray-800 opacity-35 cursor-not-allowed'
                                    : 'border-gray-800 hover:border-[#FF003C] hover:bg-[#FF003C]/10 cursor-pointer hover:scale-105 shadow-md'
                                }`}
                                onClick={() => {
                                  if (isDisabledInStep) return;
                                  if (sel.actionType === 'PEACE_OFFERING') {
                                    handleResolveTargetSelection({ owner: 'bot', die: dieKey, value: gig.value, gigIndex: gIdx });
                                  } else if (sel.actionType === 'SWAP_GIGS' && sel.step === 2) {
                                    handleResolveTargetSelection({ owner: 'bot', die: dieKey, value: gig.value, gigIndex: gIdx });
                                  }
                                }}
                              >
                                <PolyhedralDie
                                  type={dieKey}
                                  value={gig.value}
                                  isWaiting={false}
                                  isStolen={Boolean(gig.stolenFrom)}
                                  size={54}
                                />
                                <div className="text-center">
                                  <span className="text-xs font-black text-white uppercase block">
                                    {gig.die.toUpperCase()}
                                  </span>
                                  <span className="text-[11px] text-[#FF003C] font-black block">
                                    VALOR: {gig.value}/{maxFace}
                                  </span>
                                </div>

                                {sel.actionType === 'ADJUST_GIG' ? (
                                  <div className="flex flex-wrap items-center gap-1 pt-1 w-full justify-center">
                                    {sel.canDecrease && Array.from({ length: sel.maxDelta || 1 }).map((_, di) => {
                                      const step = di + 1;
                                      const canDo = gig.value > 1 && (gig.value - step >= 1 || step === 1);
                                      const nextVal = Math.max(1, gig.value - step);
                                      return (
                                        <button
                                          key={`dec-${di}`}
                                          type="button"
                                          disabled={!canDo || nextVal === gig.value}
                                          title={`Bajar a ${nextVal}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleResolveTargetSelection({ gigInfo: { owner: 'bot', die: dieKey, value: gig.value, gigIndex: gIdx }, delta: -step });
                                          }}
                                          className="px-2 py-1 bg-[#FF003C] hover:bg-white text-white hover:text-black font-black text-[10px] rounded transition-all cursor-pointer shadow disabled:opacity-25 disabled:cursor-not-allowed"
                                        >
                                          -{step}
                                        </button>
                                      );
                                    })}
                                    {sel.canIncrease && Array.from({ length: sel.maxDelta || 1 }).map((_, di) => {
                                      const step = di + 1;
                                      const nextVal = Math.min(maxFace, gig.value + step);
                                      const redundant = step > 1 && Math.min(maxFace, gig.value + step - 1) === nextVal;
                                      const canDo = gig.value < maxFace && !redundant;
                                      return (
                                        <button
                                          key={`inc-${di}`}
                                          type="button"
                                          disabled={!canDo}
                                          title={`Subir a ${nextVal}`}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleResolveTargetSelection({ gigInfo: { owner: 'bot', die: dieKey, value: gig.value, gigIndex: gIdx }, delta: step });
                                          }}
                                          className="px-2 py-1 bg-[#0dfceb] hover:bg-white text-black font-black text-[10px] rounded transition-all cursor-pointer shadow disabled:opacity-25 disabled:cursor-not-allowed"
                                        >
                                          +{step}
                                        </button>
                                      );
                                    })}
                                  </div>
                                ) : (
                                  <span className={`text-[8px] font-black px-2 py-0.5 rounded uppercase mt-0.5 ${
                                    isSelectedTarget ? 'bg-[#0dfceb] text-black' : 'bg-gray-800 text-gray-300'
                                  }`}>
                                    {isSelectedTarget
                                      ? '✓ MODIFICANDO'
                                      : isDisabledInStep
                                      ? (sel.actionType === 'SWAP_GIGS' ? 'PRIMERO TU GIG' : 'ELIGE UNO TUYO')
                                      : (sel.actionType === 'PEACE_OFFERING' && sel.step === 2 ? '📋 COPIAR VALOR' : '🎯 ELEGIR ESTE GIG')}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Botón opcional de ajuste 0 ("por hasta X") */}
                  {sel.actionType === 'ADJUST_GIG' && sel.allowZero && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => handleResolveTargetSelection({ gigInfo: null, delta: 0 })}
                        className="px-3.5 py-1.5 bg-gray-900 hover:bg-gray-800 border border-gray-600 text-gray-300 hover:text-white font-mono font-bold text-[10px] uppercase rounded cursor-pointer transition-colors"
                      >
                        ⏭️ DEJAR IGUAL (AJUSTE 0)
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* SECCIÓN 2: SELECCIÓN DE UNIDADES (TARGET_UNIT: DEFEAT, BUFF, DEBUFF, FREEZE, SPEND, PROTECT) */}
              {sel.actionType === 'TARGET_UNIT' && (
                <div className="space-y-4 py-1">
                  {/* UNIDADES AMIGAS (SI APLICA) */}
                  {(sel.targetScope === 'FRIENDLY_UNITS' || sel.targetScope === 'ALL') && (
                    <div className="bg-[#000000]/80 border border-[#0dfceb]/40 rounded-xl p-3 space-y-2">
                      <span className="text-[11px] font-black uppercase text-[#0dfceb] block pb-1 border-b border-[#0dfceb]/20">
                        TUS UNIDADES ({playerUnits.length}):
                      </span>
                      {playerUnits.length === 0 ? (
                        <span className="text-xs text-gray-500 italic block py-2">No tienes unidades en el campo de batalla.</span>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {playerUnits.map((u) => {
                            const isEligible =
                              (sel.maxPower === undefined || getNumericUnitPower(u) <= sel.maxPower) &&
                              (sel.maxCost === undefined || getNumericCost(u) <= sel.maxCost) &&
                              (!sel.onlyUnequipped || !u.gear || u.gear.length === 0) &&
                              (!sel.excludeInstanceId || u.instanceId !== sel.excludeInstanceId);

                            return (
                              <div
                                key={u.instanceId}
                                onClick={() => {
                                  if (isEligible) {
                                    handleResolveTargetSelection({ unitInstanceId: u.instanceId, ownerKey: 'player' });
                                  }
                                }}
                                onContextMenu={(e) => handleCardRightClick(e, u)}
                                className={`p-2.5 rounded-lg border-2 transition-all flex flex-col items-center gap-1.5 bg-[#050912] ${
                                  isEligible
                                    ? 'border-[#0dfceb]/60 hover:border-[#0dfceb] hover:bg-[#0dfceb]/15 cursor-pointer hover:scale-105 shadow-md group'
                                    : 'border-gray-800 opacity-40 grayscale cursor-not-allowed'
                                }`}
                                title={isEligible ? 'Clic para seleccionar como objetivo' : 'No cumple los requisitos de poder'}
                              >
                                <img src={u.image} alt={u.name} className="w-16 h-22 object-cover rounded border border-gray-700 shadow" />
                                <span className="text-[10px] font-black text-white uppercase truncate max-w-full text-center">
                                  {u.name}
                                </span>
                                <span className="text-[9px] font-black text-[#FCEE0A]">
                                  ⚡ FUERZA: {u.currentPower}
                                </span>
                                <span className={`text-[8px] font-bold px-2 py-0.5 rounded uppercase ${
                                  isEligible ? 'bg-[#0dfceb] text-black group-hover:bg-[#FCEE0A]' : 'bg-gray-800 text-gray-400'
                                }`}>
                                  {isEligible ? '🎯 SELECCIONAR' : 'NO ELEGIBLE'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* UNIDADES DEL RIVAL (SI APLICA) */}
                  {(sel.targetScope === 'RIVAL_UNITS' || sel.targetScope === 'ALL') && (
                    <div className="bg-[#000000]/80 border border-[#FF003C]/40 rounded-xl p-3 space-y-2">
                      <span className="text-[11px] font-black uppercase text-[#FF003C] block pb-1 border-b border-[#FF003C]/20">
                        UNIDADES DEL RIVAL ({botUnits.length}):
                      </span>
                      {botUnits.length === 0 ? (
                        <span className="text-xs text-gray-500 italic block py-2">El rival no tiene unidades en el campo de batalla.</span>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {botUnits.map((u) => {
                            const isEligible =
                              (sel.maxPower === undefined || getNumericUnitPower(u) <= sel.maxPower) &&
                              (sel.maxCost === undefined || getNumericCost(u) <= sel.maxCost) &&
                              (!sel.onlyUnequipped || !u.gear || u.gear.length === 0) &&
                              (!sel.excludeInstanceId || u.instanceId !== sel.excludeInstanceId);

                            return (
                              <div
                                key={u.instanceId}
                                onClick={() => {
                                  if (isEligible) {
                                    handleResolveTargetSelection({ unitInstanceId: u.instanceId, ownerKey: 'bot' });
                                  }
                                }}
                                onContextMenu={(e) => handleCardRightClick(e, u)}
                                className={`p-2.5 rounded-lg border-2 transition-all flex flex-col items-center gap-1.5 bg-[#050912] ${
                                  isEligible
                                    ? 'border-[#FF003C]/60 hover:border-[#FF003C] hover:bg-[#FF003C]/15 cursor-pointer hover:scale-105 shadow-md group'
                                    : 'border-gray-800 opacity-40 grayscale cursor-not-allowed'
                                }`}
                                title={isEligible ? 'Clic para seleccionar como objetivo' : 'No cumple los requisitos de poder'}
                              >
                                <img src={u.image} alt={u.name} className="w-16 h-22 object-cover rounded border border-gray-700 shadow" />
                                <span className="text-[10px] font-black text-white uppercase truncate max-w-full text-center">
                                  {u.name}
                                </span>
                                <span className="text-[9px] font-black text-[#FF003C]">
                                  ⚡ FUERZA: {u.currentPower}
                                </span>
                                <span className={`text-[8px] font-bold px-2 py-0.5 rounded uppercase ${
                                  isEligible ? 'bg-[#FF003C] text-white group-hover:bg-white group-hover:text-black' : 'bg-gray-800 text-gray-400'
                                }`}>
                                  {isEligible ? '🎯 SELECCIONAR' : 'NO ELEGIBLE'}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* SECCIÓN 3: SELECCIÓN DE GEARS (TARGET_GEAR: DETONATE, SACRIFICE, DEFEAT) */}
              {sel.actionType === 'TARGET_GEAR' && (
                <div className="space-y-3 py-1">
                  {sel.targetScope !== 'RIVAL_GEARS' && (
                    <div className="bg-[#000000]/80 border border-[#FCEE0A]/40 rounded-xl p-3 space-y-2">
                      <span className="text-[11px] font-black uppercase text-[#FCEE0A] block pb-1 border-b border-[#FCEE0A]/20">
                        TUS GEARS EQUIPADOS ({allPlayerGears.length}):
                      </span>
                      {allPlayerGears.length === 0 ? (
                        <span className="text-xs text-gray-500 italic block py-2">No tienes ningún Gear elegible equipado actualmente.</span>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {allPlayerGears.map((item, gi) => (
                            <div
                              key={item.gear.instanceId || gi}
                              onClick={() => {
                                handleResolveTargetSelection({
                                  unitInstanceId: item.unit.instanceId,
                                  gearInstanceId: item.gear.instanceId,
                                  ownerKey: 'player',
                                  isLegend: item.isLegend
                                });
                              }}
                              onContextMenu={(e) => handleCardRightClick(e, item.gear)}
                              className="p-2.5 rounded-lg border-2 border-[#FCEE0A]/60 hover:border-[#0dfceb] hover:bg-[#FCEE0A]/15 transition-all flex flex-col items-center gap-1.5 bg-[#050912] cursor-pointer hover:scale-105 shadow-md group"
                            >
                              <img src={item.gear.image} alt={item.gear.name} className="w-16 h-22 object-cover rounded border border-[#FCEE0A]" />
                              <span className="text-[10px] font-black text-[#FCEE0A] uppercase truncate max-w-full text-center">
                                🔧 {item.gear.name} (+{item.gearPower})
                              </span>
                              <span className="text-[8px] text-gray-300 block text-center truncate max-w-full">
                                En: {item.unit.name}{item.isLegend ? ' (Leyenda)' : ''}
                              </span>
                              <span className="text-[8px] font-black px-2 py-0.5 rounded uppercase bg-[#FCEE0A] text-black group-hover:bg-[#0dfceb]">
                                🎯 SACRIFICAR ESTE GEAR
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {(sel.targetScope === 'RIVAL_GEARS' || sel.targetScope === 'ALL') && (
                    <div className="bg-[#000000]/80 border border-[#FF003C]/40 rounded-xl p-3 space-y-2">
                      <span className="text-[11px] font-black uppercase text-[#FF003C] block pb-1 border-b border-[#FF003C]/20">
                        GEARS RIVALES ELEGIBLES ({allBotGears.length}){sel.maxGearPower !== undefined ? ` — PODER ≤ ${sel.maxGearPower}` : ''}:
                      </span>
                      {allBotGears.length === 0 ? (
                        <span className="text-xs text-gray-500 italic block py-2">El rival no tiene ningún Gear elegible equipado actualmente.</span>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                          {allBotGears.map((item, gi) => {
                            const curPow = !item.isLegend ? getNumericUnitPower(item.unit) : null;
                            const nextPow = !item.isLegend ? Math.max(0, curPow - item.gearPower) : null;
                            return (
                              <div
                                key={item.gear.instanceId || gi}
                                onClick={() => {
                                  handleResolveTargetSelection({
                                    unitInstanceId: item.unit.instanceId,
                                    gearInstanceId: item.gear.instanceId,
                                    ownerKey: 'bot',
                                    isLegend: item.isLegend
                                  });
                                }}
                                onContextMenu={(e) => handleCardRightClick(e, item.gear)}
                                className="p-2.5 rounded-lg border-2 border-[#FF003C]/60 hover:border-[#FCEE0A] hover:bg-[#FF003C]/15 transition-all flex flex-col items-center gap-1.5 bg-[#050912] cursor-pointer hover:scale-105 shadow-md group"
                              >
                                <img src={item.gear.image} alt={item.gear.name} className="w-16 h-22 object-cover rounded border border-[#FF003C]" />
                                <span className="text-[10px] font-black text-[#FF003C] uppercase truncate max-w-full text-center">
                                  🔧 {item.gear.name} (+{item.gearPower})
                                </span>
                                <span className="text-[8px] text-gray-300 block text-center truncate max-w-full">
                                  En: {item.unit.name}{item.isLegend ? ' (Leyenda)' : ` (⚡${curPow} → ⚡${nextPow})`}
                                </span>
                                <span className="text-[8px] font-black px-2 py-0.5 rounded uppercase bg-[#FF003C] text-white group-hover:bg-[#FCEE0A] group-hover:text-black">
                                  💥 DESTRUIR GEAR RIVAL
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Botón de Cancelar / Omitir */}
              <div className="pt-3 border-t border-[#0dfceb]/30 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleCancelTargetSelection}
                  style={{ clipPath: CYBER_BUTTON }}
                  className="px-4 py-2 bg-black border border-gray-700 hover:border-red-500 text-gray-300 hover:text-red-400 font-bold uppercase text-xs transition-all cursor-pointer"
                >
                  ✕ CANCELAR OBJETIVO
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* 6. MODAL DE TRANSMISIÓN / HOLOCALL DE PERSONAJE (AVISOS DE EDDIES Y TRIGGERS) */}
      {holocall && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/85 backdrop-blur-md flex items-center justify-center p-4 font-mono select-none"
          onClick={() => setHolocall(null)}
        >
          <div
            style={{ clipPath: CYBER_CLIP }}
            className={`max-w-lg w-full bg-[#070a10] border-2 p-6 flex flex-col space-y-4 relative overflow-hidden transition-all ${
              holocall.type === 'warning'
                ? 'border-[#FF003C] shadow-[0_0_50px_rgba(255,0,60,0.45)]'
                : 'border-[#0dfceb] shadow-[0_0_50px_rgba(13,252,235,0.45)]'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabecera Holocall */}
            <div className="flex items-center justify-between border-b border-gray-800 pb-2">
              <div className="flex items-center gap-2">
                <span
                  className={`w-2.5 h-2.5 rounded-full animate-ping ${
                    holocall.type === 'warning' ? 'bg-[#FF003C]' : 'bg-[#0dfceb]'
                  }`}
                />
                <span
                  className={`text-xs font-black uppercase tracking-widest ${
                    holocall.type === 'warning' ? 'text-[#FF003C]' : 'text-[#0dfceb]'
                  }`}
                >
                  // TRANSMISIÓN KIROSHI ENTRANTE //
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHolocall(null)}
                className="text-gray-500 hover:text-white text-base px-2 cursor-pointer font-bold"
              >
                ✕
              </button>
            </div>

            {/* Contenido Principal con Avatar y Mensaje */}
            <div className="flex items-start gap-4">
              {/* Avatar del Personaje (o fallback Netrunner) */}
              <div className="shrink-0 w-20 h-20 sm:w-24 sm:h-24 rounded border-2 border-[#0dfceb]/60 bg-black flex items-center justify-center overflow-hidden relative shadow-[0_0_15px_rgba(13,252,235,0.3)]">
                {holocall.characterImage ? (
                  <img
                    src={holocall.characterImage}
                    alt={holocall.characterName || 'Personaje'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-b from-[#0dfceb]/20 to-black text-[#0dfceb]">
                    <User className="w-10 h-10 animate-pulse" />
                    <span className="text-[7px] font-mono uppercase tracking-tighter mt-1 text-gray-400">
                      KIROSHI COMM
                    </span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
              </div>

              {/* Texto y Diálogo */}
              <div className="flex-1 space-y-1.5 min-w-0">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#FCEE0A] uppercase tracking-wider">
                    {holocall.characterName || 'VIKTOR // RIPPERDOC'}
                  </span>
                  <span className="text-[9px] text-gray-400 font-mono">
                    {holocall.title || 'AVISO'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-gray-200 leading-relaxed font-sans bg-black/50 p-2.5 rounded border border-gray-900 shadow-inner">
                  "{holocall.message}"
                </p>
              </div>
            </div>

            {/* Botón de Aceptar */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setHolocall(null)}
                style={{ clipPath: CYBER_BUTTON }}
                className={`px-5 py-2 text-xs font-black uppercase tracking-wider cursor-pointer transition-all shadow-[0_0_15px_rgba(13,252,235,0.4)] ${
                  holocall.type === 'warning'
                    ? 'bg-[#FF003C] hover:bg-white text-white hover:text-black'
                    : 'bg-[#0dfceb] hover:bg-[#FCEE0A] text-[#070a10]'
                }`}
              >
                ENTENDIDO // CONTINUAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6.5. MODAL OFICIAL: CÓMO FUNCIONA UN TURNO (HOW A TURN WORKS - RULES 8.1–8.18) */}
      <AnimatePresence>
        {showTurnGuideModal && (
          <div className="fixed inset-0 z-50 bg-[#000000]/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 font-mono select-none">
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 15 }}
              style={{ clipPath: CYBER_CLIP }}
              className="max-w-4xl w-full bg-[#070a14] border-2 border-[#FCEE0A] p-4 sm:p-6 space-y-4 shadow-[0_0_60px_rgba(252,238,10,0.5)] relative text-white max-h-[92vh] overflow-y-auto"
            >
              {/* Cabecera */}
              <div className="flex items-center justify-between border-b border-[#FCEE0A]/40 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#FCEE0A]" />
                    <h2 className="text-base sm:text-xl font-black uppercase tracking-wider text-white">
                      HOW A TURN WORKS // CÓMO FUNCIONA UN TURNO
                    </h2>
                  </div>
                  <p className="text-xs text-gray-400 font-sans">
                    Start Phase steps happen in order. Main Phase actions are optional and in any order.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTurnGuideModal(false)}
                  className="w-8 h-8 rounded border border-gray-700 bg-black flex items-center justify-center text-gray-400 hover:text-white cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Contenido en 2 Columnas Enfrentadas */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* COLUMNA 1: 1. START PHASE */}
                <div className="bg-[#05070e] border border-[#FCEE0A]/60 rounded-lg p-4 space-y-3 relative shadow-inner">
                  <div className="flex items-center justify-between border-b border-[#FCEE0A]/30 pb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#FCEE0A] animate-ping" />
                      <span className="text-sm font-black text-[#FCEE0A] uppercase tracking-wider">
                        1. START PHASE
                      </span>
                    </div>
                    <span className="text-[10px] text-black font-black uppercase bg-[#FCEE0A] px-2 py-0.5 rounded">
                      EN ORDEN (1 A 5)
                    </span>
                  </div>

                  <ol className="space-y-2.5 text-xs text-gray-200">
                    <li className="flex items-start gap-2.5 bg-black/40 p-2 rounded border border-gray-900">
                      <span className="w-5 h-5 rounded-full bg-[#FCEE0A] text-black font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <div>
                        <strong className="text-white block font-bold">Check for a win (7+ Gig dice)</strong>
                        <span className="text-[11px] text-gray-400 font-sans">
                          Comprueba victoria automática si controlas 7 o más dados de Gig.
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-black/40 p-2 rounded border border-gray-900">
                      <span className="w-5 h-5 rounded-full bg-[#FCEE0A] text-black font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <div>
                        <strong className="text-white block font-bold">Resolve start-of-turn effects</strong>
                        <span className="text-[11px] text-gray-400 font-sans">
                          Dispara efectos automáticos de inicio (ej. Hanako Arasaka si tienes dados pares).
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-black/40 p-2 rounded border border-gray-900">
                      <span className="w-5 h-5 rounded-full bg-[#FCEE0A] text-black font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <div>
                        <strong className="text-white block font-bold">Ready all your spent cards</strong>
                        <span className="text-[11px] text-gray-400 font-sans">
                          Endereza todas tus cartas gastadas (Eddies, Leyendas y Unidades) y limpia Lag.
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-black/40 p-2 rounded border border-gray-900">
                      <span className="w-5 h-5 rounded-full bg-[#FCEE0A] text-black font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        4
                      </span>
                      <div>
                        <strong className="text-white block font-bold">Draw 1 card</strong>
                        <span className="text-[11px] text-gray-400 font-sans">
                          Roba 1 carta de tu mazo (pierdes la partida si tu mazo se queda sin cartas).
                        </span>
                      </div>
                    </li>

                    <li className="flex items-start gap-2.5 bg-black/40 p-2 rounded border border-gray-900">
                      <span className="w-5 h-5 rounded-full bg-[#FCEE0A] text-black font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">
                        5
                      </span>
                      <div>
                        <strong className="text-white block font-bold">Roll in a Gig die from the fixer</strong>
                        <span className="text-[11px] text-gray-400 font-sans">
                          Elige y rueda un dado (D4, D6, D8, D10, D12). <em className="text-[#FCEE0A]">El D20 solo se puede rodar una vez que los otros 5 dados ya están en juego.</em>
                        </span>
                      </div>
                    </li>
                  </ol>
                </div>

                {/* COLUMNA 2: 2. MAIN PHASE */}
                <div className="bg-[#05070e] border border-[#0dfceb]/60 rounded-lg p-4 space-y-3 relative shadow-inner">
                  <div className="flex items-center justify-between border-b border-[#0dfceb]/30 pb-2">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-[#0dfceb]" />
                      <span className="text-sm font-black text-[#0dfceb] uppercase tracking-wider">
                        2. MAIN PHASE
                      </span>
                    </div>
                    <span className="text-[10px] text-black font-black uppercase bg-[#0dfceb] px-2 py-0.5 rounded">
                      OPCIONAL / EN CUALQUIER ORDEN
                    </span>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between bg-black/50 p-2 rounded border border-gray-800">
                      <div>
                        <strong className="text-[#FCEE0A] block uppercase font-black text-xs">SELL FOR TURN</strong>
                        <span className="text-[11px] text-gray-300 font-sans">
                          Vender 1 carta de la mano a la zona de Eddies (+1 €$).
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase text-[#FCEE0A] bg-[#FCEE0A]/10 border border-[#FCEE0A]/40 px-2 py-0.5 rounded">
                        once (1 vez)
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-black/50 p-2 rounded border border-gray-800">
                      <div>
                        <strong className="text-[#0dfceb] block uppercase font-black text-xs">CALL A LEGEND</strong>
                        <span className="text-[11px] text-gray-300 font-sans">
                          Gastar 1 €$ para voltear una Leyenda boca arriba.
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase text-[#0dfceb] bg-[#0dfceb]/10 border border-[#0dfceb]/40 px-2 py-0.5 rounded">
                        once, 1 €$
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-black/50 p-2 rounded border border-gray-800">
                      <div>
                        <strong className="text-white block uppercase font-black text-xs">PLAY CARDS</strong>
                        <span className="text-[11px] text-gray-300 font-sans">
                          Pagar Eddies para desplegar Unidades, Gears o Programas.
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase text-gray-300 bg-gray-900 border border-gray-700 px-2 py-0.5 rounded">
                        any number
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-black/50 p-2 rounded border border-gray-800">
                      <div>
                        <strong className="text-white block uppercase font-black text-xs">ACTIVATE EFFECTS</strong>
                        <span className="text-[11px] text-gray-300 font-sans">
                          Activar habilidades de cartas o Leyendas boca arriba (↷ Spend).
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase text-gray-300 bg-gray-900 border border-gray-700 px-2 py-0.5 rounded">
                        any number
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-black/50 p-2 rounded border border-gray-800">
                      <div>
                        <strong className="text-[#FF003C] block uppercase font-black text-xs">ATTACK</strong>
                        <span className="text-[11px] text-gray-300 font-sans">
                          Girar unidad lista sin Lag para atacar unidad rival gastada (Spent) o asaltar Gigs.
                        </span>
                      </div>
                      <span className="text-[10px] font-black uppercase text-[#FF003C] bg-[#FF003C]/10 border border-[#FF003C]/40 px-2 py-0.5 rounded">
                        one Unit at a time
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Pie con la Regla de Cierre Oficial */}
              <div className="p-3 bg-black/80 border border-gray-800 rounded-lg text-center text-xs text-gray-300 font-sans leading-relaxed">
                <span className="text-white font-bold block mb-1">
                  Then pass. At the end of the turn, "this turn" effects end and every Unit loses Lag. Your Rival's turn begins.
                </span>
                <span className="text-[10px] text-[#0dfceb] font-mono">
                  Rules 8.1–8.18: WeirdCo Comprehensive Rules · PlayDreamz
                </span>
              </div>

              {/* Botón de Cierre */}
              <div className="flex justify-end pt-2 border-t border-gray-800">
                <button
                  type="button"
                  onClick={() => setShowTurnGuideModal(false)}
                  style={{ clipPath: CYBER_BUTTON }}
                  className="px-6 py-2.5 bg-[#FCEE0A] hover:bg-[#0dfceb] text-black font-black text-xs uppercase cursor-pointer transition-all shadow-[0_0_20px_rgba(252,238,10,0.5)]"
                >
                  ENTENDIDO // CONTINUAR PARTIDA
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 7. POP-OUT FLOTANTE: CARTA A TAMAÑO COMPLETO AL HACER HOVER EN EL ESCÁNER KIROSHI */}
      <AnimatePresence>
        {isKiroshiHoverZoom && displayCard && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, x: -15 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.9, x: -15 }}
            transition={{ duration: 0.15 }}
            className="fixed left-[295px] sm:left-[330px] top-1/2 -translate-y-1/2 z-50 pointer-events-none select-none flex flex-col items-center"
          >
            <div
              style={{ clipPath: CYBER_CARD_CLIP }}
              className="w-[320px] sm:w-[380px] md:w-[420px] max-h-[85vh] aspect-[7/10] bg-black border-2 border-[#FCEE0A] shadow-[0_0_60px_rgba(252,238,10,0.7),0_0_100px_rgba(13,252,235,0.35)] rounded-sm overflow-hidden relative flex flex-col justify-between"
            >
              <img
                src={displayCard.image}
                alt={displayCard.name}
                className="w-full h-full object-contain bg-black"
              />

              {/* Badge de coste en esquina superior izquierda */}
              <div className="absolute top-2 left-2 px-2.5 py-1 bg-black/90 border border-[#0dfceb] text-[#0dfceb] font-mono font-black text-xs shadow-md rounded-sm">
                {displayCard.parsedCost !== undefined && displayCard.parsedCost !== null
                  ? `${displayCard.parsedCost} €$`
                  : 'LEYENDA'}
              </div>

              {/* Badge de RAM si aplica */}
              {displayCard.ram && (
                <div className="absolute top-2 right-2 px-2.5 py-1 bg-black/90 border border-[#FCEE0A] text-[#FCEE0A] font-mono font-black text-xs shadow-md rounded-sm">
                  RAM {displayCard.ram}
                </div>
              )}


            </div>

            <div className="mt-2 px-3 py-1 bg-black/95 border border-[#0dfceb] text-[#0dfceb] font-mono text-[10px] font-bold uppercase tracking-wider rounded shadow flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0dfceb] animate-ping" />
              <span>VISTA A TAMAÑO COMPLETO // CLIC PARA ABRIR REVERSO</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
      )}

      {/* 4. MODAL FLOTANTE DE REGLAS RÁPIDAS (REGLAMENTO OFICIAL) */}
      {showRulesModal && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/85 backdrop-blur-md flex items-center justify-center p-4 font-mono text-xs"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ clipPath: CYBER_CLIP }}
            className="max-w-2xl w-full bg-[#070a10]/95 border-2 border-[#FCEE0A] p-6 space-y-4 max-h-[85vh] flex flex-col backdrop-blur-md shadow-[0_0_50px_rgba(252,238,10,0.4)]"
          >
            <div className="flex items-center justify-between border-b border-[#FCEE0A]/30 pb-3">
              <span className="font-bold text-[#FCEE0A] uppercase flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#0dfceb]" />
                <span>AYUDA // CYBERPUNK TCG</span>
              </span>
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="text-gray-400 hover:text-white cursor-pointer px-1"
              >
                ✕
              </button>
            </div>

            {/* Pestañas fusionadas: Cómo funciona un turno + Reglas oficiales */}
            <div className="grid grid-cols-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setHelpModalTab('turn')}
                style={{ clipPath: CYBER_BUTTON }}
                className={`py-2 px-3 text-xs font-black uppercase transition-all cursor-pointer border ${
                  helpModalTab === 'turn'
                    ? 'bg-[#0dfceb] text-[#070a10] border-[#0dfceb] shadow-[0_0_15px_rgba(13,252,235,0.5)]'
                    : 'bg-black text-gray-400 border-gray-800 hover:text-white hover:border-[#0dfceb]/50'
                }`}
              >
                ⚡ CÓMO FUNCIONA UN TURNO
              </button>
              <button
                type="button"
                onClick={() => setHelpModalTab('rules')}
                style={{ clipPath: CYBER_BUTTON }}
                className={`py-2 px-3 text-xs font-black uppercase transition-all cursor-pointer border ${
                  helpModalTab === 'rules'
                    ? 'bg-[#FCEE0A] text-[#070a10] border-[#FCEE0A] shadow-[0_0_15px_rgba(252,238,10,0.5)]'
                    : 'bg-black text-gray-400 border-gray-800 hover:text-white hover:border-[#FCEE0A]/50'
                }`}
              >
                📖 REGLAS OFICIALES
              </button>
            </div>

            {helpModalTab === 'turn' ? (
              <div className="flex-1 overflow-y-auto space-y-4 pr-1 cyber-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* COLUMNA 1: 1. START PHASE */}
                  <div className="bg-[#05070e] border border-[#FCEE0A]/60 rounded-lg p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-[#FCEE0A]/30 pb-1.5">
                      <span className="text-xs font-black text-[#FCEE0A] uppercase">1. START PHASE</span>
                      <span className="text-[9px] text-black font-black uppercase bg-[#FCEE0A] px-1.5 py-0.5 rounded">EN ORDEN (1-5)</span>
                    </div>
                    <ol className="space-y-2 text-[11px] text-gray-200">
                      <li className="flex items-start gap-2 bg-black/40 p-1.5 rounded border border-gray-900">
                        <span className="w-4 h-4 rounded-full bg-[#FCEE0A] text-black font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">1</span>
                        <div><strong className="text-white block">Comprobar victoria (7+ Gigs)</strong><span className="text-[10px] text-gray-400 font-sans">Ganas automáticamente si empiezas el turno con 7+ dados de Gig.</span></div>
                      </li>
                      <li className="flex items-start gap-2 bg-black/40 p-1.5 rounded border border-gray-900">
                        <span className="w-4 h-4 rounded-full bg-[#FCEE0A] text-black font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">2</span>
                        <div><strong className="text-white block">Efectos de Inicio de Turno</strong><span className="text-[10px] text-gray-400 font-sans">Se disparan habilidades automáticas de inicio (ej. Hanako Arasaka).</span></div>
                      </li>
                      <li className="flex items-start gap-2 bg-black/40 p-1.5 rounded border border-gray-900">
                        <span className="w-4 h-4 rounded-full bg-[#FCEE0A] text-black font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">3</span>
                        <div><strong className="text-white block">Enderezar todas tus cartas</strong><span className="text-[10px] text-gray-400 font-sans">Se enderezan Eddies, Leyendas y Unidades y pierden el Lag.</span></div>
                      </li>
                      <li className="flex items-start gap-2 bg-black/40 p-1.5 rounded border border-gray-900">
                        <span className="w-4 h-4 rounded-full bg-[#FCEE0A] text-black font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">4</span>
                        <div><strong className="text-white block">Robar 1 carta del mazo</strong><span className="text-[10px] text-gray-400 font-sans">Si no te quedan cartas para robar, pierdes la partida (Deck Out).</span></div>
                      </li>
                      <li className="flex items-start gap-2 bg-black/40 p-1.5 rounded border border-gray-900">
                        <span className="w-4 h-4 rounded-full bg-[#FCEE0A] text-black font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">5</span>
                        <div><strong className="text-white block">Rodar 1 Gig del Fixer</strong><span className="text-[10px] text-gray-400 font-sans">Elige un dado de tu Fixer y ruédalo (el D20 siempre es el último).</span></div>
                      </li>
                    </ol>
                  </div>

                  {/* COLUMNA 2: 2. MAIN PHASE */}
                  <div className="bg-[#05070e] border border-[#0dfceb]/60 rounded-lg p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-[#0dfceb]/30 pb-1.5">
                      <span className="text-xs font-black text-[#0dfceb] uppercase">2. FASE PRINCIPAL</span>
                      <span className="text-[9px] text-black font-black uppercase bg-[#0dfceb] px-1.5 py-0.5 rounded">CUALQUIER ORDEN</span>
                    </div>
                    <div className="space-y-2 text-[11px]">
                      <div className="flex items-center justify-between bg-black/50 p-1.5 rounded border border-gray-800">
                        <div><strong className="text-[#FCEE0A] block">VENDER CARTA (SELL)</strong><span className="text-[10px] text-gray-400 font-sans">Coloca 1 carta con Sell Tag boca abajo en Eddies.</span></div>
                        <span className="text-[9px] font-black text-[#FCEE0A] bg-[#FCEE0A]/10 px-1.5 py-0.5 rounded shrink-0">1/turno</span>
                      </div>
                      <div className="flex items-center justify-between bg-black/50 p-1.5 rounded border border-gray-800">
                        <div><strong className="text-[#0dfceb] block">LLAMAR LEYENDA (CALL)</strong><span className="text-[10px] text-gray-400 font-sans">Paga 1 €$ para revelar una Leyenda boca abajo.</span></div>
                        <span className="text-[9px] font-black text-[#0dfceb] bg-[#0dfceb]/10 px-1.5 py-0.5 rounded shrink-0">1/turno</span>
                      </div>
                      <div className="flex items-center justify-between bg-black/50 p-1.5 rounded border border-gray-800">
                        <div><strong className="text-white block">JUGAR CARTAS / GO SOLO</strong><span className="text-[10px] text-gray-400 font-sans">Unidades, Programas, Gears o Leyendas con Go Solo.</span></div>
                        <span className="text-[9px] font-black text-gray-300 bg-gray-900 px-1.5 py-0.5 rounded shrink-0">∞</span>
                      </div>
                      <div className="flex items-center justify-between bg-black/50 p-1.5 rounded border border-gray-800">
                        <div><strong className="text-white block">ACTIVAR HABILIDADES (↷)</strong><span className="text-[10px] text-gray-400 font-sans">Habilidades de giro de Leyendas, Unidades o Gears.</span></div>
                        <span className="text-[9px] font-black text-gray-300 bg-gray-900 px-1.5 py-0.5 rounded shrink-0">∞</span>
                      </div>
                      <div className="flex items-center justify-between bg-black/50 p-1.5 rounded border border-gray-800">
                        <div><strong className="text-[#FF003C] block">ATACAR (1 A LA VEZ)</strong><span className="text-[10px] text-gray-400 font-sans">Gira una unidad lista sin Lag para asaltar Gigs o pelear con una unidad rival gastada.</span></div>
                        <span className="text-[9px] font-black text-[#FF003C] bg-[#FF003C]/10 px-1.5 py-0.5 rounded shrink-0">1 a 1</span>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="p-2.5 bg-black/80 border border-gray-800 rounded text-center text-[10px] text-gray-300 font-sans">
                  <strong className="text-white">Fin de turno:</strong> Terminan los efectos de este turno, se limpia el Lag y comienza el turno del Rival.
                </div>
              </div>
            ) : (
            <div className="flex-1 overflow-y-auto space-y-3 pr-2 text-gray-300 leading-relaxed text-[11px] cyber-scrollbar">
              <div>
                <strong className="text-[#0dfceb] block uppercase">1. Preparación de Partida:</strong>
                Ambos jugadores tiran un D20; quien saque más alto decide si va primero o segundo. Se baraja el mazo (40-50 cartas) y las 3 Leyendas van boca abajo.
                <br />
                <span className="text-[#FCEE0A]">Penalización del Jugador 1:</span> El jugador que empieza gira (spends) sus dos leyendas más a la izquierda y <em>NO se enderezan en el Turno 1</em> (tiene menos Eddies para equilibrar el turno inicial).
                <br />
                Ambos colocan sus 6 dados de Gig en el Fixer (D4 abajo hasta D20 arriba) y roban una mano de <strong>6 cartas</strong>. Cada jugador puede hacer 1 Mulligan (barajar las 6 y robar 6 nuevas).
              </div>

              <div>
                <strong className="text-[#0dfceb] block uppercase">2. Estructura de Turno:</strong>
                Cada turno consta de <strong>Fase de Inicio (Start Phase)</strong> y <strong>Fase Principal (Main Phase)</strong>.
                <ul className="list-disc pl-4 mt-1 space-y-0.5 text-gray-400">
                  <li><strong className="text-white">Start Phase (Obligatoria):</strong> Comprobar victoria (7+ Gigs) ➔ Efectos de inicio ➔ Enderezar todas las cartas (Eddies, Leyendas y Campo) ➔ Robar 1 carta ➔ Rodar un Gig del Fixer a la zona de Gigs (el D20 siempre el último).</li>
                  <li><strong className="text-white">Main Phase (Opcional y en cualquier orden):</strong>
                    <br />• <em>Vender por Turno (1/turno):</em> Coloca 1 carta boca abajo en Eddies (+1 €$ recurrente).
                    <br />• <em>Llamar una Leyenda (1/turno):</em> Paga <strong>1 €$</strong> para poner una Leyenda boca arriba.
                    <br />• <em>Jugar cartas:</em> Paga el coste en Eddies. Las unidades entran con <strong>Lag</strong> (no pueden atacar este turno) a menos que tengan <strong>Adrenaline</strong>.
                    <br />• <em>Atacar:</em> Con unidades listas una a una a unidades enemigas gastadas o a los Gigs rivales.
                  </li>
                </ul>
              </div>

              <div>
                <strong className="text-[#0dfceb] block uppercase">3. Tabla Oficial de Robo de Gigs (por Poder):</strong>
                Al asaltar la zona de Gigs rival, la cantidad de dados que robas depende del Poder de tu atacante:
                <table className="w-full text-left border border-gray-800 mt-1 mb-1 text-[10px]">
                  <thead>
                    <tr className="bg-[#000000] text-[#0dfceb]">
                      <th className="p-1 border border-gray-800">Poder de la Unidad</th>
                      <th className="p-1 border border-gray-800">Gigs Robados</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr><td className="p-1 border border-gray-800">0 Poder</td><td className="p-1 border border-gray-800">0 Gigs (no puede robar)</td></tr>
                    <tr><td className="p-1 border border-gray-800">1 – 9 Poder</td><td className="p-1 border border-gray-800">1 Gig</td></tr>
                    <tr><td className="p-1 border border-gray-800">10 – 19 Poder</td><td className="p-1 border border-gray-800">2 Gigs</td></tr>
                    <tr><td className="p-1 border border-gray-800">20 – 29 Poder</td><td className="p-1 border border-gray-800">3 Gigs</td></tr>
                  </tbody>
                </table>
                El atacante elige qué dados robar de la zona rival (se roban los de mayor valor).
              </div>

              <div>
                <strong className="text-[#0dfceb] block uppercase">4. Combate entre Unidades y Regla de Empate:</strong>
                El mayor poder gana y derrota a la otra unidad enviándola a la Basura.
                <br />
                <span className="text-[#FF003C] font-bold">REGLA DE EMPATE:</span> Si ambas unidades tienen el mismo poder (&gt;0), <strong>AMBAS unidades pierden el combate y AMBAS van a la Basura</strong>. Una unidad con 0 de poder no puede derrotar nada.
              </div>

              <div>
                <strong className="text-[#0dfceb] block uppercase">5. Palabras Clave Oficiales:</strong>
                <ul className="list-disc pl-4 mt-1 space-y-1 text-gray-400">
                  <li><strong className="text-[#0dfceb]">Blocker:</strong> Cuando una unidad rival ataca, puedes girar esta unidad para redirigir el ataque hacia ella. Si protege tus Gigs, se convierte en pelea contra el Blocker y <strong>no se roba ningún Gig</strong> aunque el atacante gane.</li>
                  <li><strong className="text-[#FCEE0A]">Adrenaline:</strong> Esta unidad ignora el Lag y puede atacar en el mismo turno en que es jugada.</li>
                  <li><strong className="text-[#FF003C]">Go Solo:</strong> Paga el coste de esta Leyenda para jugarla como una Unidad lista en el campo capaz de atacar este turno.</li>
                  <li><strong className="text-white">Quick:</strong> Puedes activar este efecto o jugar este Programa en respuesta durante el ataque de un rival.</li>
                </ul>
              </div>

              <div>
                <strong className="text-[#0dfceb] block uppercase">6. Street Cred (⭐) y Overtime:</strong>
                La suma de los valores de tus dados de Gig activos es tu Credibilidad en la Calle. Normalmente ganas si empiezas tu turno con 7 o más Gigs. El Overtime comienza después de que ambos jugadores inicien 2 turnos consecutivos con la Zona del Fixer vacía (al terminar el Turno 7 de cada jugador): a partir de ese instante, quien controle 7 o más Gigs en cualquier momento gana la partida al acto.
              </div>
            </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Autenticación Cyberpunk (Firebase Auth) */}
      <CyberAuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        currentUser={currentUser}
        onSuccess={(user) => {
          setCurrentUser(user);
          if (user?.uid) {
            getUserDecks(user.uid).then((decks) => setUserCloudDecks(decks));
            getUserProfile(user.uid).then((p) => {
              if (p) {
                setUserProfile(p);
                if (p.avatarId) {
                  const av = AVATARS.find((a) => a.id === p.avatarId);
                  if (av) setPlayerAvatar(av);
                }
              }
              const { merged, needsCloudUpload } = syncTowerProgressWithCloud(user.uid, p?.arasakaTowerProgress || null);
              setTowerProgressVersion((v) => v + 1);
              if (needsCloudUpload) {
                saveUserTowerProgress(user.uid, merged).catch(() => {});
              }
            });
          }
        }}
      />

      {/* Modal de Perfil de Usuario (Nombre, Apellidos, Melee.gg y Avatar) */}
      <CyberProfileModal
        isOpen={showProfileModal}
        onClose={() => setShowProfileModal(false)}
        currentUser={currentUser}
        onProfileUpdated={(updated) => {
          setUserProfile(updated);
          if (updated.avatarId) {
            const av = AVATARS.find((a) => a.id === updated.avatarId);
            if (av) setPlayerAvatar(av);
          }
        }}
      />

      {/* Modal de Mis Mazos (Ver, Gestionar y Cargar Mazos en la Nube) */}
      <CyberMyDecksModal
        isOpen={showMyDecksModal}
        onClose={() => setShowMyDecksModal(false)}
        currentUser={currentUser}
        decks={userCloudDecks}
        onDecksChanged={() => {
          if (currentUser?.uid) {
            getUserDecks(currentUser.uid).then((decks) => setUserCloudDecks(decks));
          }
        }}
        onLoadDeckToBuilder={(deck) => {
          try {
            localStorage.setItem(
              'cp_tcg_custom_deck',
              JSON.stringify({
                id: deck.id || null,
                name: deck.name || 'Mazo Cargado',
                faction: deck.faction || 'Neutral',
                cards: Array.isArray(deck.cards)
                  ? deck.cards
                  : Array.isArray(deck.deckList)
                  ? deck.deckList
                  : [],
                sideboard: Array.isArray(deck.sideboard) ? deck.sideboard : []
              })
            );
          } catch {}
          setShowMyDecksModal(false);
          window.location.href = '/cartas?editDeck=1';
        }}
      />

      {/* Modal de Selección de Mazos y Avatares (Sala de Preparación de Partida) */}
      <CyberDeckSelectorModal
        isOpen={showDeckSelectorModal}
        onClose={() => setShowDeckSelectorModal(false)}
        currentUser={currentUser}
        metaDecks={availableDecks}
        currentSelectedPlayerDeck={activePlayerDeck || availableDecks[selectedPlayerDeckIdx]}
        currentSelectedBotDeck={activeBotDeck || availableDecks[selectedBotDeckIdx]}
        currentSelectedPlayerAvatar={playerAvatar}
        currentSelectedBotAvatar={botAvatar}
        onOpenAuthModal={() => {
          setShowDeckSelectorModal(false);
          setShowAuthModal(true);
        }}
        initialMatchMode={deckSelectorInitialMode}
        botDifficulty={selectedBotDifficulty}
        towerProgressVersion={towerProgressVersion}
        initialCards={initialCards}
        onInspectCard={(c) => setInspectedCard(c)}
        onSelectDecks={({ playerDeck, botDeck, playerAvatar: pAv, botAvatar: bAv, matchMode, towerRival }) => {
          handleStartWithDecks(playerDeck, botDeck, pAv, bAv, matchMode, towerRival);
        }}
      />

      {/* Modal de Banquillo Local 1 a 1 (Ranked BO3, Torre Arasaka y Modo Práctica) */}
      <CyberLocalSideboardModal
        isOpen={Boolean(localSideboardModal)}
        title={localSideboardModal?.title}
        subtitle={localSideboardModal?.subtitle}
        badge={localSideboardModal?.badge}
        confirmLabel={localSideboardModal?.confirmLabel}
        deck={localSideboardModal?.deck}
        initialCards={initialCards}
        onInspectCard={(c) => setInspectedCard(c)}
        onHoverCard={(c) => {
          setHoveredCard(c);
          if (c) setPreviewCard(c);
        }}
        onCancel={() => setLocalSideboardModal(null)}
        onConfirm={(updatedDeck) => {
          if (localSideboardModal?.onConfirm) {
            localSideboardModal.onConfirm(updatedDeck);
          } else {
            setLocalSideboardModal(null);
          }
        }}
      />

      {/* Ventana Paso a Paso de Jugadas del Bot (OK para continuar) */}
      <CyberBotActionPopup
        event={pendingBotAck}
        onConfirm={handleConfirmBotAck}
        onDisablePauses={() => {
          setBotStepPauseEnabled(false);
          botStepPauseEnabledRef.current = false;
          handleConfirmBotAck();
        }}
        onHoverCard={(c) => {
          setHoveredCard(c);
          setPreviewCard(c);
        }}
        onInspectCard={(c) => setInspectedCard(c)}
        disabledHotkeys={showBugReportModal}
      />

      {/* Modal de Ranking Night City + Selector de Dificultad Progresiva del Bot */}
      <CyberLeaderboardModal
        isOpen={showLeaderboardModal}
        onClose={() => setShowLeaderboardModal(false)}
        currentUser={currentUser}
        userProfile={userProfile}
        userRankingStats={userRankingStats}
        onNicknameUpdated={(nick) =>
          setUserProfile((prev) => ({ ...(prev || {}), nickname: nick, displayName: nick }))
        }
        selectedBotDifficulty={selectedBotDifficulty}
        onSelectBotDifficulty={(lvl) => {
          setSelectedBotDifficulty(lvl);
          if (gameState && !gameState.isGameOver) {
            gameState.botDifficulty = lvl;
            setGameState({ ...gameState });
          }
        }}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onStartRankedBO3={() => handleResetGame('ranked_bo3')}
      />

      {/* Guía Interactiva del Tutorial de 3 Turnos ("Aprende a Jugar") */}
      {!showLobby && gameState?.isTutorial && (
        <CyberTutorialOverlay
          gameState={gameState}
          onExitTutorial={() => {
            handleCancelPendingBotAck();
            setShowLobby(true);
          }}
          onStartRealMatch={() => {
            handleCancelPendingBotAck();
            setShowLobby(false);
            handleResetGame('arasaka_tower');
          }}
        />
      )}

      {/* Modal de Historial de Partidas, Replays Visuales y Estadísticas por Mazo */}
      <CyberMatchHistoryModal
        isOpen={showMatchHistoryModal}
        onClose={() => setShowMatchHistoryModal(false)}
        currentUser={currentUser}
        initialCards={initialCards}
        onInspectCard={(c) => setInspectedCard(c)}
      />

      {/* Modal de Reporte de Fallos Beta con Caja Negra Automática */}
      <CyberBugReportModal
        isOpen={showBugReportModal}
        onClose={() => setShowBugReportModal(false)}
        gameState={gameState}
        currentUser={currentUser}
        userProfile={userProfile}
        playerDeckName={activePlayerDeck?.name || availableDecks[selectedPlayerDeckIdx]?.name || ''}
        botDeckName={activeBotDeck?.name || availableDecks[selectedBotDeckIdx]?.name || ''}
      />
    </>
  );
}
