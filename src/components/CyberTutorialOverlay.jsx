import React, { useEffect, useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight, GraduationCap, Sparkles, Swords, X } from 'lucide-react';
import { TUTORIAL_STEPS } from '../utils/tutorialScenario.js';

const CYBER_CLIP = 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)';
const CYBER_BTN = 'polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px)';

export default function CyberTutorialOverlay({
  gameState,
  onExitTutorial,
  onStartRealMatch
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [minimized, setMinimized] = useState(false);

  // Reiniciar al paso 0 al empezar un nuevo tutorial
  useEffect(() => {
    setStepIndex(0);
    setMinimized(false);
  }, [gameState?.matchId]);

  // Avance automático cuando el jugador completa el objetivo del paso actual
  useEffect(() => {
    if (!gameState?.isTutorial) return;
    let idx = stepIndex;
    while (idx < TUTORIAL_STEPS.length && TUTORIAL_STEPS[idx].isDone(gameState)) {
      idx += 1;
    }
    if (idx !== stepIndex) {
      setStepIndex(idx);
    }
  }, [
    gameState?.isTutorial,
    gameState?.turnNumber,
    gameState?.activePlayer,
    gameState?.pendingGigRoll,
    gameState?.isGameOver,
    gameState?.player?.hasSoldThisTurn,
    gameState?.player?.eddies?.length,
    gameState?.player?.field?.length,
    gameState?.player?.gigs?.length,
    gameState?.player?.legends,
    stepIndex
  ]);

  if (!gameState?.isTutorial) return null;

  const totalSteps = TUTORIAL_STEPS.length;
  const allCompleted = stepIndex >= totalSteps || Boolean(gameState.isGameOver);
  const currentStep = TUTORIAL_STEPS[Math.min(stepIndex, totalSteps - 1)];
  const progressPct = Math.round((Math.min(stepIndex, totalSteps) / totalSteps) * 100);

  if (minimized) {
    return (
      <div className="fixed bottom-32 sm:bottom-28 lg:bottom-4 left-3 z-[62] font-mono select-none">
        <button
          type="button"
          onClick={() => setMinimized(false)}
          style={{ clipPath: CYBER_BTN }}
          className="px-3 py-2 bg-[#07121b]/95 border-2 border-[#0dfceb] text-[#0dfceb] hover:bg-[#0dfceb] hover:text-black font-black text-[11px] uppercase flex items-center gap-2 shadow-[0_0_24px_rgba(13,252,235,0.45)] cursor-pointer transition-colors"
        >
          <GraduationCap className="w-4 h-4" />
          <span>TUTORIAL {Math.min(stepIndex + 1, totalSteps)}/{totalSteps}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed top-14 lg:top-3 left-2 sm:left-3 z-[62] w-[calc(100vw-1rem)] max-w-sm font-mono select-none pointer-events-none">
      <div
        style={{ clipPath: CYBER_CLIP }}
        className="pointer-events-auto bg-[#060c16]/96 border-2 border-[#0dfceb] shadow-[0_0_38px_rgba(13,252,235,0.38)] backdrop-blur-md p-3.5 space-y-2.5"
      >
        {/* Cabecera del Entrenador */}
        <div className="flex items-center justify-between gap-2 border-b border-[#0dfceb]/30 pb-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded border border-[#0dfceb] bg-[#0dfceb]/15 flex items-center justify-center text-[#0dfceb] shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <span className="text-[9px] font-black uppercase tracking-widest text-[#FCEE0A] block truncate">
                {allCompleted ? '🎓 ENTRENAMIENTO COMPLETADO' : `🎓 APRENDE A JUGAR · ${currentStep.turnLabel}`}
              </span>
              <span className="text-[11px] font-black text-white uppercase block truncate">
                VIKTOR // GUÍA PASO {Math.min(stepIndex + 1, totalSteps)}/{totalSteps}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setMinimized(true)}
              className="p-1 bg-black/70 border border-gray-700 hover:border-[#0dfceb] text-gray-300 hover:text-[#0dfceb] rounded cursor-pointer"
              title="Minimizar guía"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onExitTutorial}
              className="p-1 bg-black/70 border border-gray-700 hover:border-[#FF003C] text-gray-300 hover:text-[#FF003C] rounded cursor-pointer"
              title="Salir del Tutorial"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Barra de progreso */}
        <div className="w-full h-1.5 bg-gray-900 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#0dfceb] to-[#FCEE0A] transition-all duration-300"
            style={{ width: `${allCompleted ? 100 : Math.max(10, progressPct)}%` }}
          />
        </div>

        {allCompleted ? (
          <div className="space-y-2.5">
            <div className="flex items-start gap-2 text-xs text-[#00FF9C] font-black">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>¡Enhorabuena, Netrunner! Ya dominas Gigs, Eddies, Call, Blocker, [Quick] y Go Solo.</span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onStartRealMatch}
                style={{ clipPath: CYBER_BTN }}
                className="flex-1 py-2 px-3 bg-[#FCEE0A] hover:bg-white text-black font-black text-[11px] uppercase flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(252,238,10,0.5)]"
              >
                <Swords className="w-3.5 h-3.5" />
                <span>JUGAR PARTIDA REAL</span>
              </button>
              <button
                type="button"
                onClick={onExitTutorial}
                className="py-2 px-3 bg-black border border-gray-700 hover:border-white text-gray-300 font-bold text-[10px] uppercase cursor-pointer"
              >
                LOBBY
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <h3 className="text-xs font-black text-[#0dfceb] uppercase tracking-wide">
              {currentStep.title}
            </h3>
            <p className="text-[11px] text-white font-sans leading-relaxed">
              {currentStep.instruction}
            </p>
            <div className="bg-black/75 border border-[#FCEE0A]/35 rounded p-2 text-[10px] text-gray-300 font-sans leading-snug flex items-start gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FCEE0A] shrink-0 mt-0.5" />
              <span>{currentStep.tip}</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onExitTutorial}
                className="text-[10px] text-gray-400 hover:text-[#FF003C] uppercase font-bold cursor-pointer"
              >
                Salir del tutorial
              </button>
              <button
                type="button"
                onClick={() => setStepIndex((prev) => Math.min(totalSteps, prev + 1))}
                style={{ clipPath: CYBER_BTN }}
                className="px-3 py-1.5 bg-[#0dfceb]/20 hover:bg-[#0dfceb] border border-[#0dfceb] text-[#0dfceb] hover:text-black font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>SIGUIENTE PASO</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
