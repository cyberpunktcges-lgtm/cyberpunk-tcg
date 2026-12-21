import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

function getAnchorScreenRect(anchorId) {
  if (typeof document === 'undefined' || !anchorId) return null;
  const nodes = document.querySelectorAll(`[data-arrow-anchor="${CSS.escape(String(anchorId))}"]`);
  for (const el of nodes) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return rect;
  }
  return null;
}

/**
 * Muestra la carta recién jugada (Programa / Gear / Habilidad al Trash o Fondo del Mazo)
 * flotando en mesa durante unos segundos con `data-arrow-anchor="staged-play-card"` para que las
 * flechas apunten a sus objetivos, y luego la anima volando hacia su destino (Trash o Fondo del Mazo).
 */
export default function CyberCardPlayStage({
  showcase,
  holdUntilResolved = false,
  onComplete,
  onInspectCard
}) {
  const [phase, setPhase] = useState('HOLD'); // 'HOLD' | 'FLY'
  const [flyDelta, setFlyDelta] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!showcase?.showcaseId) return;
    setPhase('HOLD');
    setFlyDelta({ x: 0, y: 0 });

    if (holdUntilResolved) return undefined;

    const defaultHoldMs = showcase.ownerSide === 'bot' ? 3400 : 2100;
    const holdMs = Number(showcase.holdMs) || defaultHoldMs;
    const holdTimer = window.setTimeout(() => {
      const destAnchor =
        showcase.destinationAnchor ||
        (showcase.destination === 'BOTTOM_DECK'
          ? `${showcase.ownerSide === 'bot' ? 'bot' : 'player'}-deck`
          : `${showcase.ownerSide === 'bot' ? 'bot' : 'player'}-trash`);
      const destRect = getAnchorScreenRect(destAnchor);
      const srcRect = getAnchorScreenRect('staged-play-card');
      if (destRect) {
        const cx = srcRect ? srcRect.left + srcRect.width / 2 : window.innerWidth * 0.2;
        const cy = srcRect ? srcRect.top + srcRect.height / 2 : window.innerHeight * 0.25;
        setFlyDelta({
          x: destRect.left + destRect.width / 2 - cx,
          y: destRect.top + destRect.height / 2 - cy
        });
      } else {
        setFlyDelta({
          x: -window.innerWidth * 0.14,
          y: showcase.ownerSide === 'bot' ? -window.innerHeight * 0.18 : window.innerHeight * 0.48
        });
      }
      setPhase('FLY');
    }, holdMs);

    const finishTimer = window.setTimeout(() => {
      if (onComplete) onComplete(showcase.showcaseId);
    }, holdMs + 680);

    return () => {
      window.clearTimeout(holdTimer);
      window.clearTimeout(finishTimer);
    };
  }, [showcase?.showcaseId, holdUntilResolved]);

  if (!showcase?.card) return null;

  const isBot = showcase.ownerSide === 'bot';
  const accent = isBot ? '#FF003C' : '#0dfceb';
  const destLabel =
    showcase.destination === 'BOTTOM_DECK'
      ? '📚 AL FONDO DEL MAZO'
      : showcase.destination === 'TRASH'
      ? '🗑️ AL TRASH'
      : showcase.destination === 'EQUIP'
      ? '🔧 EQUIPADO'
      : '⚡ RESUELTO';
  const headerBadge = isBot
    ? showcase.playedByName
      ? `💾 ${String(showcase.playedByName).toUpperCase().slice(0, 14)} JUEGA`
      : '💾 RIVAL JUEGA PROGRAMA'
    : showcase.badge || '💾 CARTA JUGADA';

  return (
    <AnimatePresence>
      {/* Posicionado de forma independiente en el lateral izquierdo (z-[78]) para convivir SIN solaparse con los Triggers/Modales centrales */}
      <div className="fixed top-16 sm:top-20 left-3 sm:left-5 lg:left-6 pointer-events-none z-[78]">
        <motion.div
          key={showcase.showcaseId}
          data-arrow-anchor="staged-play-card"
          initial={{ scale: 0.55, opacity: 0, x: -40, y: isBot ? -60 : 80, rotate: isBot ? -8 : 8 }}
          animate={
            phase === 'FLY'
              ? {
                  x: flyDelta.x,
                  y: flyDelta.y,
                  scale: 0.24,
                  opacity: 0.08,
                  rotate: isBot ? 18 : -18
                }
              : {
                  x: 0,
                  y: 0,
                  scale: 1,
                  opacity: 1,
                  rotate: 0
                }
          }
          exit={{ opacity: 0, scale: 0.2 }}
          transition={
            phase === 'FLY'
              ? { duration: 0.62, ease: [0.22, 1, 0.36, 1] }
              : { type: 'spring', stiffness: 280, damping: 22 }
          }
          className="relative flex flex-col items-center gap-1.5 font-mono pointer-events-auto"
        >
          <div className="flex items-center gap-1">
            <span
              className="px-2.5 py-0.5 rounded-sm text-[9px] sm:text-[10px] font-black uppercase tracking-widest shadow-lg border"
              style={{
                backgroundColor: '#070b14f2',
                borderColor: accent,
                color: accent,
                boxShadow: `0 0 18px ${accent}66`
              }}
            >
              {headerBadge}
            </span>
            {phase === 'HOLD' && onComplete && (
              <button
                type="button"
                onClick={() => onComplete(showcase.showcaseId)}
                className="w-5 h-5 rounded-sm bg-black/90 border border-white/25 hover:border-white text-gray-300 hover:text-white text-[10px] font-black flex items-center justify-center cursor-pointer"
                title="Ocultar aviso de carta jugada"
              >
                ✕
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (onInspectCard && showcase.card) onInspectCard(showcase.card);
            }}
            title="Clic para inspeccionar esta carta en grande"
            className="w-28 sm:w-32 md:w-36 aspect-[5/7] rounded-lg overflow-hidden bg-black border-2 shadow-2xl relative cursor-pointer hover:scale-105 transition-transform"
            style={{
              borderColor: accent,
              boxShadow: `0 0 38px ${accent}88, 0 16px 40px rgba(0,0,0,0.9)`
            }}
          >
            {showcase.card.image ? (
              <img
                src={showcase.card.image}
                alt={showcase.card.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-2 text-center text-[10px] font-black text-white">
                {showcase.card.name}
              </div>
            )}
          </button>

          <span className="px-2.5 py-0.5 rounded bg-black/95 border border-white/25 text-[10px] font-black text-[#FCEE0A] uppercase tracking-wider shadow max-w-[170px] truncate">
            {phase === 'FLY' ? destLabel : String(showcase.card.name || '').split('//')[0].trim()}
          </span>

          {holdUntilResolved && phase === 'HOLD' && (
            <span className="px-2 py-0.5 rounded bg-[#070b14]/95 border border-[#0dfceb]/60 text-[8px] font-bold text-[#0dfceb] uppercase tracking-wider animate-pulse">
              ⚡ RESOLVIENDO TRIGGERS...
            </span>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
