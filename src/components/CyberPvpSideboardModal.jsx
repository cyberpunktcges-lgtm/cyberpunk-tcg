import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Check, RotateCcw, Shield, Zap, Layers } from 'lucide-react';

const CYBER_CLIP = 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)';
const CYBER_BTN = 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)';

function cloneList(list) {
  return (Array.isArray(list) ? list : []).map((c) => ({ ...c, qty: Number(c.qty || 1) }));
}

function totalQty(list) {
  return (list || []).reduce((acc, c) => acc + Number(c.qty || 1), 0);
}

function moveOneCard(fromList, toList, cardKey) {
  const nextFrom = cloneList(fromList);
  const nextTo = cloneList(toList);
  const keyOf = (c) => String(c.id || c.slug || c.name || '').toUpperCase();
  const idx = nextFrom.findIndex((c) => keyOf(c) === cardKey);
  if (idx === -1) return { from: nextFrom, to: nextTo };

  const item = nextFrom[idx];
  if (item.qty > 1) {
    item.qty -= 1;
  } else {
    nextFrom.splice(idx, 1);
  }

  const destIdx = nextTo.findIndex((c) => keyOf(c) === cardKey);
  if (destIdx !== -1) {
    nextTo[destIdx].qty += 1;
  } else {
    nextTo.push({ ...item, qty: 1 });
  }
  return { from: nextFrom, to: nextTo };
}

/**
 * Overlay entre partidas de una serie Online BO3:
 * - Muestra resultado de la partida anterior y marcador de la serie.
 * - Permite a cada jugador intercambiar cartas entre su Mazo Principal y su Banquillo (hasta 7).
 * - Permite al perdedor de la partida anterior elegir quién sale primero en la siguiente partida.
 * - Nunca revela el mazo ni el banquillo del rival.
 */
export default function CyberPvpSideboardModal({
  room,
  mySeat,
  allCards = [],
  onSubmitSideboard,
  onCancelSideboardReady,
  onSubmitStarter,
  onInspectCard,
  onLeaveSeries
}) {
  const isSpectator = mySeat === 'spectator';
  const myPlayer = !isSpectator ? room?.players?.[mySeat] : null;
  const oppSeat = mySeat === 'p1' ? 'p2' : 'p1';
  const oppPlayer = !isSpectator ? room?.players?.[oppSeat] : null;

  const series = room?.series || {
    format: 'bo3',
    currentGame: 2,
    scores: { p1: 0, p2: 0 },
    lastGameWinner: null,
    starterChooser: null,
    nextStarter: null
  };

  const cardLookup = useMemo(() => {
    const m = new Map();
    (allCards || []).forEach((c) => {
      if (c.id) m.set(String(c.id).toUpperCase(), c);
      if (c.slug) m.set(String(c.slug).toLowerCase(), c);
      if (c.name) m.set(String(c.name).toLowerCase().trim(), c);
    });
    return m;
  }, [allCards]);

  const enrich = (c) => {
    const found =
      (c.id && cardLookup.get(String(c.id).toUpperCase())) ||
      (c.slug && cardLookup.get(String(c.slug).toLowerCase())) ||
      (c.name && cardLookup.get(String(c.name).toLowerCase().trim()));
    return found ? { ...found, ...c, image: found.image || c.image } : c;
  };

  const initialDeckSnap = myPlayer?.deckSnapshot || { legends: [], cards: [], sideboard: [] };
  const baseOriginalSnap = myPlayer?.initialDeckSnapshot || initialDeckSnap;
  const [mainCards, setMainCards] = useState(() => cloneList(initialDeckSnap.cards));
  const [sideCards, setSideCards] = useState(() => cloneList(initialDeckSnap.sideboard));
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Resetear estado local al cambiar de partida en la serie
  useEffect(() => {
    const snap = myPlayer?.deckSnapshot || { legends: [], cards: [], sideboard: [] };
    setMainCards(cloneList(snap.cards));
    setSideCards(cloneList(snap.sideboard));
    setErrorMsg('');
  }, [series.currentGame, room?.roomCode]);

  const originalMainCount = useMemo(() => totalQty(baseOriginalSnap.cards), [baseOriginalSnap]);
  const originalSideCount = useMemo(() => totalQty(baseOriginalSnap.sideboard), [baseOriginalSnap]);
  const mainCount = useMemo(() => totalQty(mainCards), [mainCards]);
  const sideCount = useMemo(() => totalQty(sideCards), [sideCards]);
  const deltaMain = mainCount - originalMainCount; // >0: metiste de más al mazo; <0: sacaste de más al banquillo
  const isSideboardConfirmed = Boolean(myPlayer?.sideboardReady);
  const oppSideboardReady = Boolean(oppPlayer?.sideboardReady);
  const iChooseStarter = !isSpectator && series.starterChooser === mySeat;
  const starterChosen = series.nextStarter === 'p1' || series.nextStarter === 'p2';
  const starterChooserName = room?.players?.[series.starterChooser]?.name || 'el rival';
  const lastWinnerName = room?.players?.[series.lastGameWinner]?.name || 'Jugador';
  const iWonLastGame = !isSpectator && series.lastGameWinner === mySeat;

  // Mapa de cantidades originales (de la partida anterior) para marcar qué cartas entran (+IN) y cuáles salen (OUT)
  const prevMainQtyMap = useMemo(() => {
    const m = new Map();
    (initialDeckSnap.cards || []).forEach((c) => {
      const k = String(c.id || c.slug || c.name || '').toUpperCase();
      m.set(k, (m.get(k) || 0) + Number(c.qty || 1));
    });
    return m;
  }, [initialDeckSnap]);

  const prevSideQtyMap = useMemo(() => {
    const m = new Map();
    (initialDeckSnap.sideboard || []).forEach((c) => {
      const k = String(c.id || c.slug || c.name || '').toUpperCase();
      m.set(k, (m.get(k) || 0) + Number(c.qty || 1));
    });
    return m;
  }, [initialDeckSnap]);

  const swappedCopiesCount = useMemo(() => {
    let addedToMain = 0;
    mainCards.forEach((c) => {
      const k = String(c.id || c.slug || c.name || '').toUpperCase();
      const prev = prevMainQtyMap.get(k) || 0;
      if (Number(c.qty || 1) > prev) addedToMain += Number(c.qty || 1) - prev;
    });
    return addedToMain;
  }, [mainCards, prevMainQtyMap]);

  // Regla oficial: intercambio 1 a 1 estricto. El banquillo siempre mantiene su tamaño exacto (7 cartas reglamentarias)
  // y el mazo principal no puede ni ganar ni perder cartas respecto a su tamaño original.
  const isDeckValid = mainCount === originalMainCount && sideCount === originalSideCount;

  const handleMoveToSideboard = (cardKey) => {
    if (isSideboardConfirmed || originalSideCount === 0) return;
    const { from, to } = moveOneCard(mainCards, sideCards, cardKey);
    setMainCards(from);
    setSideCards(to);
  };

  const handleMoveToMain = (cardKey) => {
    if (isSideboardConfirmed || originalSideCount === 0) return;
    const { from, to } = moveOneCard(sideCards, mainCards, cardKey);
    setSideCards(from);
    setMainCards(to);
  };

  const handleRestoreOriginal = () => {
    if (isSideboardConfirmed) return;
    setMainCards(cloneList(baseOriginalSnap.cards));
    setSideCards(cloneList(baseOriginalSnap.sideboard));
  };

  const handleConfirmSideboard = async () => {
    if (!isDeckValid || busy || isSideboardConfirmed) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onSubmitSideboard({
        legends: initialDeckSnap.legends || [],
        cards: mainCards,
        sideboard: sideCards
      });
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo guardar el banquillo.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelSideboardConfirm = async () => {
    if (!isSideboardConfirmed || busy || !onCancelSideboardReady) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onCancelSideboardReady();
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo cancelar la confirmación del banquillo.');
    } finally {
      setBusy(false);
    }
  };

  const handlePickStarter = async (starterSeat) => {
    if (!iChooseStarter || starterChosen || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onSubmitStarter(starterSeat);
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo elegir quién sale primero.');
    } finally {
      setBusy(false);
    }
  };

  const p1Name = room?.players?.p1?.name || 'P1';
  const p2Name = room?.players?.p2?.name || 'P2';
  const p1Score = Number(series.scores?.p1 || 0);
  const p2Score = Number(series.scores?.p2 || 0);

  return (
    <div className="fixed inset-0 z-[68] bg-[#04070f]/95 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 font-mono select-none overflow-y-auto">
      <div
        style={{ clipPath: CYBER_CLIP }}
        className="w-full max-w-5xl max-h-[94vh] bg-[#070b14] border-2 border-[#FCEE0A] shadow-[0_0_60px_rgba(252,238,10,0.3)] flex flex-col overflow-hidden"
      >
        {/* Cabecera BO3 */}
        <div className="px-4 py-3 bg-[#0b1222] border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <span className="text-[10px] font-black uppercase tracking-[0.2em] text-[#0dfceb] block">
              🏆 SERIE ONLINE MEJOR DE 3 (BO3) · PREPARACIÓN PARTIDA {series.currentGame}/3
            </span>
            <h2 className="text-sm sm:text-lg font-black text-white uppercase tracking-wider">
              {isSpectator
                ? `${lastWinnerName} ganó la partida anterior`
                : iWonLastGame
                ? '🏆 ¡GANASTE LA PARTIDA ANTERIOR! AJUSTA TU BANQUILLO'
                : '⚔️ PERDISTE LA PARTIDA ANTERIOR — BANQUILLO Y ELECCIÓN DE SALIDA'}
            </h2>
          </div>

          <div className="flex items-center gap-3 bg-black/80 border border-[#FCEE0A]/50 px-3 py-1.5 rounded">
            <div className="text-right">
              <div className="text-[9px] text-[#0dfceb] font-black uppercase truncate max-w-[90px]">{p1Name}</div>
              <div className="text-lg font-black text-white leading-none">{p1Score}</div>
            </div>
            <span className="text-xs font-black text-[#FCEE0A]">VS</span>
            <div className="text-left">
              <div className="text-[9px] text-[#FF003C] font-black uppercase truncate max-w-[90px]">{p2Name}</div>
              <div className="text-lg font-black text-white leading-none">{p2Score}</div>
            </div>
          </div>
        </div>

        {/* Panel de elección de quién sale primero (perdedor elige) */}
        <div className="px-4 py-3 bg-[#090f1d] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
          {iChooseStarter ? (
            starterChosen ? (
              <div className="text-xs font-black text-[#00FF9C] flex items-center gap-2">
                <Check className="w-4 h-4" />
                <span>
                  Has elegido que salga primero:{' '}
                  <strong className="text-[#FCEE0A]">
                    {series.nextStarter === mySeat ? 'TÚ' : oppPlayer?.name || 'TU RIVAL'}
                  </strong>
                </span>
              </div>
            ) : (
              <div className="w-full flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-[#FCEE0A] uppercase">
                  ⚡ Al perder la partida anterior, eliges quién sale primero en la Partida {series.currentGame}:
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePickStarter(mySeat)}
                    style={{ clipPath: CYBER_BTN }}
                    className="px-4 py-2 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(13,252,235,0.5)]"
                  >
                    <Zap className="w-3.5 h-3.5" /> SALGO PRIMERO
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePickStarter(oppSeat)}
                    style={{ clipPath: CYBER_BTN }}
                    className="px-4 py-2 bg-[#FCEE0A] hover:bg-white text-black font-black text-xs uppercase flex items-center gap-1.5 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" /> SALE EL RIVAL
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="w-full text-xs text-gray-300 flex items-center gap-2">
              {starterChosen ? (
                <div
                  className={`w-full px-3.5 py-2.5 rounded-md border-2 flex flex-wrap items-center justify-between gap-2 shadow-lg ${
                    series.nextStarter === mySeat
                      ? 'bg-[#0dfceb]/15 border-[#0dfceb] shadow-[0_0_24px_rgba(13,252,235,0.35)]'
                      : 'bg-[#FF003C]/15 border-[#FF003C] shadow-[0_0_24px_rgba(255,0,60,0.3)]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-black uppercase tracking-widest ${
                        series.nextStarter === mySeat
                          ? 'bg-[#0dfceb] text-black'
                          : 'bg-[#FF003C] text-white'
                      }`}
                    >
                      {series.nextStarter === mySeat ? '⚡ SALES TÚ PRIMERO' : '🛡️ SALE EL RIVAL'}
                    </span>
                    <span className="text-xs sm:text-sm font-black text-white uppercase">
                      <strong className="text-[#FCEE0A]">{starterChooserName}</strong> ha elegido que empiece:{' '}
                      <strong className={series.nextStarter === mySeat ? 'text-[#0dfceb]' : 'text-[#FF003C]'}>
                        {series.nextStarter === mySeat
                          ? 'TÚ (TURNO 1)'
                          : room?.players?.[series.nextStarter]?.name || 'EL RIVAL'}
                      </strong>
                    </span>
                  </div>
                  <span className="text-[10px] text-gray-200 font-sans">
                    {series.nextStarter === mySeat
                      ? 'Tus 2 Leyendas izquierdas comenzarán giradas en Turno 1.'
                      : 'Jugarás en segundo lugar (todas tus Leyendas listas).'}
                  </span>
                </div>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#FCEE0A] animate-ping" />
                  <span>
                    Esperando a que <strong className="text-[#FCEE0A]">{starterChooserName}</strong> elija quién sale primero en la Partida {series.currentGame}...
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        {/* Cuerpo: Intercambio Mazo Principal <-> Banquillo */}
        {isSpectator ? (
          <div className="p-8 text-center text-xs text-gray-300 space-y-2">
            <Layers className="w-8 h-8 text-[#0dfceb] mx-auto" />
            <p className="font-bold uppercase text-white">
              👁️ Los jugadores están ajustando sus banquillos para la Partida {series.currentGame}/3...
            </p>
            <p className="text-[11px] text-gray-400">
              {p1Name}: {room?.players?.p1?.sideboardReady ? '✓ Listo' : '⏳ Editando'} · {p2Name}:{' '}
              {room?.players?.p2?.sideboardReady ? '✓ Listo' : '⏳ Editando'}
            </p>
          </div>
        ) : (
          <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 flex flex-col gap-3 cyber-scrollbar">
            {/* Barra de regla oficial: intercambio 1 a 1 estricto (banquillo siempre exacto) */}
            {originalSideCount > 0 && (
              <div
                className={`px-3 py-2 rounded border text-[11px] font-bold flex flex-wrap items-center justify-between gap-2 ${
                  isDeckValid
                    ? 'bg-[#00FF9C]/10 border-[#00FF9C]/50 text-[#00FF9C]'
                    : 'bg-[#FF003C]/15 border-[#FF003C]/70 text-[#ff8da6]'
                }`}
              >
                {deltaMain === 0 ? (
                  <span>
                    ✓ Intercambio 1 a 1 correcto — Mazo: <strong className="text-white">{mainCount}</strong> · Banquillo:{' '}
                    <strong className="text-white">
                      {sideCount}/{originalSideCount}
                    </strong>
                    {swappedCopiesCount > 0 && (
                      <span className="ml-2 text-[#0dfceb]">
                        ({swappedCopiesCount} carta{swappedCopiesCount > 1 ? 's' : ''} intercambiada{swappedCopiesCount > 1 ? 's' : ''})
                      </span>
                    )}
                  </span>
                ) : deltaMain > 0 ? (
                  <span>
                    ⚠️ Has metido <strong className="text-[#FCEE0A]">{deltaMain}</strong> carta(s) de más al mazo. Saca{' '}
                    <strong className="text-[#FCEE0A]">{deltaMain}</strong> con <strong className="text-white">→ BANQ</strong> para dejar tu banquillo en{' '}
                    <strong className="text-white">{originalSideCount} cartas exactas</strong>.
                  </span>
                ) : (
                  <span>
                    ⚠️ Has sacado <strong className="text-[#FCEE0A]">{Math.abs(deltaMain)}</strong> carta(s) de más del mazo. Mete{' '}
                    <strong className="text-[#FCEE0A]">{Math.abs(deltaMain)}</strong> con <strong className="text-white">← MAZO</strong> para dejar tu banquillo en{' '}
                    <strong className="text-white">{originalSideCount} cartas exactas</strong>.
                  </span>
                )}
                <span className="text-[10px] text-gray-300 font-normal">
                  Regla: el banquillo siempre mantiene exactamente {originalSideCount} cartas (sin añadir ni quitar cartas al mazo).
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Columna 1: Mazo Principal */}
              <div className="bg-[#090e1a] border border-[#0dfceb]/35 rounded-lg p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <span className="text-xs font-black text-[#0dfceb] uppercase">
                    📚 MAZO PRINCIPAL ({mainCount}/{originalMainCount})
                  </span>
                  <span className={`text-[10px] font-bold ${mainCount === originalMainCount ? 'text-[#00FF9C]' : 'text-[#FF003C]'}`}>
                    {mainCount === originalMainCount
                      ? `✓ Exacto (${originalMainCount})`
                      : deltaMain > 0
                      ? `+${deltaMain} sobran`
                      : `Faltan ${Math.abs(deltaMain)}`}
                  </span>
                </div>
                <p className="text-[10px] text-gray-400 font-sans">
                  {originalSideCount === 0
                    ? 'Sin cartas en el banquillo para intercambiar.'
                    : 'Pulsa → BANQ para sacar una copia al banquillo e intercambiarla 1 a 1 con otra carta.'}
                </p>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 cyber-scrollbar">
                  {mainCards.map((c) => {
                    const full = enrich(c);
                    const key = String(c.id || c.slug || c.name || '').toUpperCase();
                    const prevQty = prevMainQtyMap.get(key) || 0;
                    const addedFromSide = Math.max(0, Number(c.qty || 1) - prevQty);
                    return (
                      <div
                        key={`main-${key}`}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-black/70 border ${
                          addedFromSide > 0
                            ? 'border-[#00FF9C]/60 bg-[#00FF9C]/5'
                            : 'border-white/10 hover:border-[#0dfceb]/50'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onInspectCard && onInspectCard(full)}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            if (onInspectCard) onInspectCard(full);
                          }}
                          className="flex items-center gap-2 min-w-0 text-left cursor-pointer flex-1"
                        >
                          {full.image && (
                            <img src={full.image} alt={full.name} className="w-7 h-10 object-cover rounded shrink-0 border border-white/20" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate flex items-center gap-1">
                              <span className="text-[#FCEE0A] font-black">{c.qty}x</span>
                              <span className="truncate">{full.name}</span>
                              {addedFromSide > 0 && (
                                <span className="px-1 py-0.2 rounded bg-[#00FF9C]/20 border border-[#00FF9C]/60 text-[#00FF9C] text-[8px] font-black shrink-0">
                                  +{addedFromSide} IN
                                </span>
                              )}
                            </div>
                            <div className="text-[9px] text-gray-400 uppercase">{full.officialType || full.cardType || 'CARTA'}</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          disabled={isSideboardConfirmed || originalSideCount === 0}
                          onClick={() => handleMoveToSideboard(key)}
                          className="px-2 py-1 rounded bg-[#141e33] hover:bg-[#FCEE0A] hover:text-black disabled:opacity-30 text-[#FCEE0A] text-[9px] font-black uppercase cursor-pointer shrink-0 transition-colors"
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
                    <span>
                      BANQUILLO / SIDEBOARD ({sideCount}/{originalSideCount || 7})
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={isSideboardConfirmed}
                    onClick={handleRestoreOriginal}
                    className="text-[9px] font-bold text-gray-400 hover:text-white disabled:opacity-30 flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" /> RESTAURAR
                  </button>
                </div>
                <p className="text-[10px] text-gray-400 font-sans">
                  {originalSideCount === 0
                    ? 'Este mazo no tiene cartas en el banquillo. Puedes confirmar directamente sin cambios.'
                    : 'Pulsa ← MAZO para meter una carta tech a tu Mazo Principal (recuerda sacar la misma cantidad con → BANQ).'}
                </p>
                <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 cyber-scrollbar">
                  {sideCards.length === 0 ? (
                    <div className="py-12 text-center text-[11px] text-gray-500 italic border border-dashed border-white/10 rounded">
                      {originalSideCount === 0
                        ? 'Sin cartas en el banquillo (0/7).'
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
                          key={`side-${key}`}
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
                              <img src={full.image} alt={full.name} className="w-7 h-10 object-cover rounded shrink-0 border border-[#FCEE0A]/40" />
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
                              <div className="text-[9px] text-gray-400 uppercase">{full.officialType || full.cardType || 'TECH'}</div>
                            </div>
                          </button>
                          <button
                            type="button"
                            disabled={isSideboardConfirmed}
                            onClick={() => handleMoveToMain(key)}
                            className="px-2 py-1 rounded bg-[#0dfceb]/20 hover:bg-[#0dfceb] hover:text-black disabled:opacity-30 text-[#0dfceb] text-[9px] font-black uppercase cursor-pointer shrink-0 transition-colors"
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
        )}

        {/* Pie de confirmación */}
        <div className="sticky bottom-0 z-20 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#0b1222]/98 border-t border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] text-gray-300 space-y-0.5">
            {errorMsg && <div className="text-[#FF003C] font-black">{errorMsg}</div>}
            {!isSpectator && (
              <div>
                Estado del rival ({oppPlayer?.name || 'Rival'}):{' '}
                <strong className={oppSideboardReady ? 'text-[#00FF9C]' : 'text-[#FCEE0A]'}>
                  {oppSideboardReady ? '✓ Banquillo confirmado' : '⏳ Ajustando banquillo...'}
                </strong>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onLeaveSeries && (
              <button
                type="button"
                onClick={onLeaveSeries}
                className="px-3 py-2 rounded bg-[#190a11] hover:bg-[#FF003C] border border-[#FF003C]/60 text-[#FF003C] hover:text-white text-[10px] font-black uppercase cursor-pointer transition-colors"
              >
                🏳️ ABANDONAR SERIE
              </button>
            )}
            {!isSpectator && isSideboardConfirmed && onCancelSideboardReady && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancelSideboardConfirm}
                style={{ clipPath: CYBER_BTN }}
                className="px-4 py-2.5 bg-[#1b1408] hover:bg-[#FCEE0A] border border-[#FCEE0A]/80 text-[#FCEE0A] hover:text-black text-xs font-black uppercase tracking-wider cursor-pointer transition-colors disabled:opacity-40"
                title="Cancelar confirmación para seguir modificando tu banquillo"
              >
                ↩ CANCELAR CONFIRMACIÓN
              </button>
            )}
            {!isSpectator && (
              <button
                type="button"
                disabled={!isDeckValid || isSideboardConfirmed || busy}
                onClick={handleConfirmSideboard}
                style={{ clipPath: CYBER_BTN }}
                className={`px-5 py-2.5 text-xs font-black uppercase tracking-wider transition-all ${
                  isSideboardConfirmed
                    ? 'bg-emerald-900/70 text-[#00FF9C] border border-[#00FF9C]/60 cursor-default'
                    : isDeckValid
                    ? 'bg-[#FCEE0A] hover:bg-white text-black shadow-[0_0_22px_rgba(252,238,10,0.65)] cursor-pointer'
                    : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                }`}
              >
                {isSideboardConfirmed
                  ? '✓ BANQUILLO LISTO (ESPERANDO...)'
                  : !isDeckValid
                  ? `⚠️ CUADRA BANQUILLO (${sideCount}/${originalSideCount})`
                  : originalSideCount > 0
                  ? '✓ CONFIRMAR BANQUILLO'
                  : '✓ LISTO PARA PARTIDA ' + series.currentGame}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
