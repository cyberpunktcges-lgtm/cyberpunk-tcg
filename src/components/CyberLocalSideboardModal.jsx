import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Layers, RotateCcw, Shield, X } from 'lucide-react';

const CYBER_CLIP = 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)';
const CYBER_BTN = 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)';

const normalizeCardEntries = (list = []) => {
  const map = new Map();
  (list || []).forEach((item) => {
    if (!item) return;
    const key = String(item.id || item.slug || item.name || '').toUpperCase();
    if (!key) return;
    const qty = Math.max(1, Number(item.qty || 1));
    if (map.has(key)) {
      map.get(key).qty += qty;
    } else {
      map.set(key, {
        id: item.id || item.slug || key,
        slug: item.slug || item.id || key,
        name: item.name || key,
        qty,
        cardType: item.cardType || item.officialType || '',
        image: item.image || ''
      });
    }
  });
  return Array.from(map.values());
};

const totalQty = (list = []) => list.reduce((acc, c) => acc + Math.max(0, Number(c.qty || 0)), 0);

export default function CyberLocalSideboardModal({
  isOpen,
  title = 'AJUSTAR BANQUILLO (SIDEBOARD)',
  subtitle = 'Intercambio 1 a 1 obligatorio: tu banquillo debe mantener exactamente 7 cartas.',
  badge = '⚙️ BANQUILLO OFICIAL // 1 A 1',
  confirmLabel = '✓ CONFIRMAR BANQUILLO',
  deck,
  initialCards = [],
  onConfirm,
  onCancel,
  onInspectCard,
  onHoverCard
}) {
  const cardByKey = useMemo(() => {
    const m = new Map();
    (initialCards || []).forEach((c) => {
      if (c.id) m.set(String(c.id).toUpperCase(), c);
      if (c.slug) m.set(String(c.slug).toUpperCase(), c);
      if (c.name) m.set(String(c.name).toUpperCase(), c);
    });
    return m;
  }, [initialCards]);

  const enrich = (entry) => {
    const k1 = String(entry?.id || '').toUpperCase();
    const k2 = String(entry?.slug || '').toUpperCase();
    const k3 = String(entry?.name || '').toUpperCase();
    const found = cardByKey.get(k1) || cardByKey.get(k2) || cardByKey.get(k3);
    return found ? { ...found, qty: entry.qty } : entry;
  };

  const [mainCards, setMainCards] = useState([]);
  const [sideCards, setSideCards] = useState([]);
  const [originalMainCount, setOriginalMainCount] = useState(40);
  const [originalSideCount, setOriginalSideCount] = useState(0);
  const [initialMainList, setInitialMainList] = useState([]);
  const [initialSideList, setInitialSideList] = useState([]);

  useEffect(() => {
    if (!isOpen || !deck) return;
    const rawMain = Array.isArray(deck.deckList)
      ? deck.deckList
      : Array.isArray(deck.cards)
      ? deck.cards
      : [];
    const rawSide = Array.isArray(deck.sideboard) ? deck.sideboard : [];
    const normMain = normalizeCardEntries(rawMain);
    const normSide = normalizeCardEntries(rawSide);
    setMainCards(normMain);
    setSideCards(normSide);
    setInitialMainList(normMain.map((c) => ({ ...c })));
    setInitialSideList(normSide.map((c) => ({ ...c })));
    setOriginalMainCount(totalQty(normMain));
    setOriginalSideCount(totalQty(normSide));
  }, [isOpen, deck]);

  const prevMainQtyMap = useMemo(() => {
    const m = new Map();
    initialMainList.forEach((c) => m.set(String(c.id || c.slug || c.name || '').toUpperCase(), Number(c.qty || 1)));
    return m;
  }, [initialMainList]);

  const prevSideQtyMap = useMemo(() => {
    const m = new Map();
    initialSideList.forEach((c) => m.set(String(c.id || c.slug || c.name || '').toUpperCase(), Number(c.qty || 1)));
    return m;
  }, [initialSideList]);

  if (!isOpen || !deck) return null;

  const mainCount = totalQty(mainCards);
  const sideCount = totalQty(sideCards);
  const swapBalance = sideCount - originalSideCount;
  const isDeckValid = sideCount === originalSideCount && mainCount === originalMainCount;

  const handleMoveToSideboard = (cardKey) => {
    if (originalSideCount === 0) return;
    const idx = mainCards.findIndex((c) => String(c.id || c.slug || c.name).toUpperCase() === cardKey);
    if (idx < 0) return;
    const card = mainCards[idx];
    const nextMain = mainCards.map((c) => ({ ...c }));
    if (nextMain[idx].qty > 1) {
      nextMain[idx].qty -= 1;
    } else {
      nextMain.splice(idx, 1);
    }
    const nextSide = sideCards.map((c) => ({ ...c }));
    const sIdx = nextSide.findIndex((c) => String(c.id || c.slug || c.name).toUpperCase() === cardKey);
    if (sIdx >= 0) {
      nextSide[sIdx].qty += 1;
    } else {
      nextSide.push({ ...card, qty: 1 });
    }
    setMainCards(nextMain);
    setSideCards(nextSide);
  };

  const handleMoveToMain = (cardKey) => {
    const idx = sideCards.findIndex((c) => String(c.id || c.slug || c.name).toUpperCase() === cardKey);
    if (idx < 0) return;
    const card = sideCards[idx];
    const nextSide = sideCards.map((c) => ({ ...c }));
    if (nextSide[idx].qty > 1) {
      nextSide[idx].qty -= 1;
    } else {
      nextSide.splice(idx, 1);
    }
    const nextMain = mainCards.map((c) => ({ ...c }));
    const mIdx = nextMain.findIndex((c) => String(c.id || c.slug || c.name).toUpperCase() === cardKey);
    if (mIdx >= 0) {
      nextMain[mIdx].qty += 1;
    } else {
      nextMain.push({ ...card, qty: 1 });
    }
    setMainCards(nextMain);
    setSideCards(nextSide);
  };

  const handleRestore = () => {
    setMainCards(initialMainList.map((c) => ({ ...c })));
    setSideCards(initialSideList.map((c) => ({ ...c })));
  };

  const handleConfirm = () => {
    if (!isDeckValid) return;
    const updatedDeck = {
      ...deck,
      deckList: mainCards.map((c) => ({ ...c })),
      cards: mainCards.map((c) => ({ ...c })),
      sideboard: sideCards.map((c) => ({ ...c }))
    };
    if (onConfirm) onConfirm(updatedDeck);
  };

  return (
    <div
      className="fixed inset-0 z-[72] bg-[#04070f]/95 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 font-mono select-none overflow-y-auto"
      onClick={() => onCancel && onCancel()}
    >
      <div
        style={{ clipPath: CYBER_CLIP }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[94vh] bg-[#070b14] border-2 border-[#FCEE0A] shadow-[0_0_60px_rgba(252,238,10,0.3)] flex flex-col overflow-hidden"
      >
        {/* Cabecera */}
        <div className="px-4 py-3 bg-[#0b1222] border-b border-white/15 flex items-center justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#0dfceb] block">
              {badge} · {deck.name || 'TU MAZO'}
            </span>
            <h2 className="text-sm sm:text-lg font-black text-white uppercase tracking-wider truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[10px] sm:text-[11px] text-gray-400 font-sans">
                {subtitle}
              </p>
            )}
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="p-2 rounded bg-black/70 border border-gray-700 hover:border-white text-gray-300 hover:text-white cursor-pointer shrink-0"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Cuerpo: 2 columnas Mazo <-> Banquillo */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 cyber-scrollbar">
          {/* Barra de regla 1 a 1 */}
          <div
            className={`px-3 py-2 rounded-lg border text-[11px] flex flex-wrap items-center justify-between gap-2 ${
              isDeckValid
                ? 'bg-[#00FF9C]/10 border-[#00FF9C]/50 text-[#00FF9C]'
                : 'bg-[#FF003C]/15 border-[#FF003C] text-[#FF003C]'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              <Shield className="w-4 h-4 shrink-0" />
              <span>
                {originalSideCount === 0
                  ? 'Este mazo no incluye cartas en el banquillo (0/7). Añade 7 cartas de banquillo desde el Constructor de Mazos.'
                  : isDeckValid
                  ? `✓ Intercambio 1 a 1 equilibrado: Mazo Principal ${mainCount}/${originalMainCount} · Banquillo ${sideCount}/${originalSideCount}.`
                  : swapBalance < 0
                  ? `⚠️ Has metido ${Math.abs(swapBalance)} carta(s) del banquillo. Saca ${Math.abs(swapBalance)} carta(s) del Mazo Principal (→ BANQ) para mantener ${originalSideCount} en banquillo.`
                  : `⚠️ Has sacado ${swapBalance} carta(s) de más al banquillo. Mete ${swapBalance} carta(s) al Mazo Principal (← MAZO) para mantener ${originalSideCount} en banquillo.`}
              </span>
            </div>
            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-black/70 border border-white/15 text-white">
              MAZO {mainCount}/{originalMainCount} · BANQ {sideCount}/{originalSideCount}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {/* Columna 1: Mazo Principal */}
            <div className="bg-[#090e1a] border border-[#0dfceb]/40 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-black text-[#0dfceb] uppercase flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  <span>MAZO PRINCIPAL ({mainCount}/{originalMainCount})</span>
                </span>
                <span className="text-[9px] text-gray-400 hidden sm:inline">Clic/Botón der. para ampliar</span>
              </div>

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 cyber-scrollbar">
                {mainCards.map((c) => {
                  const full = enrich(c);
                  const key = String(c.id || c.slug || c.name || '').toUpperCase();
                  const prevMainQty = prevMainQtyMap.get(key) || 0;
                  const addedFromSide = Math.max(0, Number(c.qty || 1) - prevMainQty);
                  return (
                    <div
                      key={`local-main-${key}`}
                      onMouseEnter={() => onHoverCard && onHoverCard(full)}
                      onMouseLeave={() => onHoverCard && onHoverCard(null)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        if (onInspectCard) onInspectCard(full);
                      }}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-black/70 border ${
                        addedFromSide > 0
                          ? 'border-[#00FF9C] bg-[#00FF9C]/10'
                          : 'border-white/10 hover:border-[#0dfceb]/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onInspectCard && onInspectCard(full)}
                        className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
                      >
                        {full.image && (
                          <img
                            src={full.image}
                            alt={full.name}
                            className="w-7 h-10 object-cover rounded shrink-0 border border-white/20"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                            <span className="text-[#FCEE0A] font-black">{c.qty}x</span>
                            <span className="truncate">{full.name}</span>
                            {addedFromSide > 0 && (
                              <span className="px-1 py-0.2 rounded bg-[#00FF9C]/20 border border-[#00FF9C]/70 text-[#00FF9C] text-[8px] font-black shrink-0">
                                +{addedFromSide} IN
                              </span>
                            )}
                          </div>
                          <div className="text-[9px] text-gray-400 uppercase">
                            {full.officialType || full.cardType || 'CARTA'}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={originalSideCount === 0}
                        onClick={() => handleMoveToSideboard(key)}
                        className="px-2.5 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded bg-[#141e33] hover:bg-[#FCEE0A] hover:text-black disabled:opacity-30 text-[#FCEE0A] text-[9px] font-black uppercase cursor-pointer shrink-0 transition-colors"
                      >
                        → BANQ
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Columna 2: Banquillo / Sideboard */}
            <div className="bg-[#090e1a] border border-[#FCEE0A]/45 rounded-lg p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="text-xs font-black text-[#FCEE0A] uppercase flex items-center gap-1.5">
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>BANQUILLO ({sideCount}/{originalSideCount || 7})</span>
                </span>
                <button
                  type="button"
                  onClick={handleRestore}
                  className="text-[9px] font-bold text-gray-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> RESTAURAR
                </button>
              </div>

              <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 cyber-scrollbar">
                {sideCards.length === 0 ? (
                  <div className="py-12 text-center text-[11px] text-gray-500 italic border border-dashed border-white/10 rounded">
                    {originalSideCount === 0
                      ? 'Este mazo no tiene cartas en el banquillo (0/7).'
                      : `Banquillo temporalmente vacío — saca ${originalSideCount} carta(s) del Mazo Principal con → BANQ.`}
                  </div>
                ) : (
                  sideCards.map((c) => {
                    const full = enrich(c);
                    const key = String(c.id || c.slug || c.name || '').toUpperCase();
                    const prevSideQty = prevSideQtyMap.get(key) || 0;
                    const movedOutFromMain = Math.max(0, Number(c.qty || 1) - prevSideQty);
                    return (
                      <div
                        key={`local-side-${key}`}
                        onMouseEnter={() => onHoverCard && onHoverCard(full)}
                        onMouseLeave={() => onHoverCard && onHoverCard(null)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          if (onInspectCard) onInspectCard(full);
                        }}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-black/70 border ${
                          movedOutFromMain > 0
                            ? 'border-[#FCEE0A] bg-[#FCEE0A]/10'
                            : 'border-[#FCEE0A]/25 hover:border-[#FCEE0A]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onInspectCard && onInspectCard(full)}
                          className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
                        >
                          {full.image && (
                            <img
                              src={full.image}
                              alt={full.name}
                              className="w-7 h-10 object-cover rounded shrink-0 border border-[#FCEE0A]/40"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                              <span className="text-[#0dfceb] font-black">{c.qty}x</span>
                              <span className="truncate">{full.name}</span>
                              {movedOutFromMain > 0 && (
                                <span className="px-1 py-0.2 rounded bg-[#FCEE0A]/20 border border-[#FCEE0A]/70 text-[#FCEE0A] text-[8px] font-black shrink-0">
                                  +{movedOutFromMain} OUT
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-gray-400 uppercase">
                              {full.officialType || full.cardType || 'TECH'}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveToMain(key)}
                          className="px-2.5 py-1.5 sm:py-1 min-h-[34px] sm:min-h-0 rounded bg-[#0dfceb]/20 hover:bg-[#0dfceb] hover:text-black text-[#0dfceb] text-[9px] font-black uppercase cursor-pointer shrink-0 transition-colors"
                        >
                          ← MAZO
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Pie sticky */}
        <div className="sticky bottom-0 z-20 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#0b1222]/98 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] text-gray-400">
            Regla oficial: intercambio 1 a 1 sin alterar el total de cartas del mazo ni del banquillo.
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 sm:flex-none px-4 py-2.5 min-h-[40px] sm:min-h-0 rounded bg-black border border-gray-700 hover:border-white text-gray-300 text-xs font-bold uppercase cursor-pointer"
              >
                CANCELAR
              </button>
            )}
            <button
              type="button"
              disabled={!isDeckValid}
              onClick={handleConfirm}
              style={{ clipPath: CYBER_BTN }}
              className={`flex-1 sm:flex-none px-5 py-2.5 min-h-[40px] sm:min-h-0 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all ${
                isDeckValid
                  ? 'bg-[#FCEE0A] hover:bg-white text-black shadow-[0_0_22px_rgba(252,238,10,0.6)] cursor-pointer'
                  : 'bg-gray-800 text-gray-500 cursor-not-allowed'
              }`}
            >
              <Check className="w-4 h-4" />
              <span>
                {!isDeckValid
                  ? `CUADRA BANQUILLO (${sideCount}/${originalSideCount})`
                  : confirmLabel}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
