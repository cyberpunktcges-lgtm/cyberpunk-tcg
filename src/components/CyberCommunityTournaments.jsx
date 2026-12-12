import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Eye,
  Plus,
  Shield,
  Swords,
  Trash2,
  Trophy,
  Users,
  Zap
} from 'lucide-react';
import {
  subscribeTournaments,
  createCommunityTournament,
  registerPlayerInTournament,
  withdrawFromTournament,
  startNextTournamentRound,
  reportTournamentMatchResult,
  deleteCommunityTournament,
  computeTournamentStandings,
  isTournamentAdmin
} from '../utils/tournamentService.js';
import { enterOrCreateTournamentRoom } from '../utils/pvpService.js';

const CYBER_CLIP = 'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)';
const CYBER_BTN = 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)';

const STATUS_META = {
  OPEN: { label: 'INSCRIPCIONES ABIERTAS', color: '#00FF9C' },
  ACTIVE: { label: 'EN CURSO · LIVE', color: '#FCEE0A' },
  FINISHED: { label: 'FINALIZADO', color: '#0dfceb' }
};

export default function CyberCommunityTournaments({
  currentUser,
  userProfile,
  userCloudDecks = [],
  metaDecks = [],
  onOpenAuthModal
}) {
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [busy, setBusy] = useState(false);

  // Formulario de creación de torneo (organizador / admin)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newFormat, setNewFormat] = useState('swiss'); // 'swiss' | 'bracket'
  const [newMaxPlayers, setNewMaxPlayers] = useState(16);
  const [newTotalRounds, setNewTotalRounds] = useState(3);
  const [newDate, setNewDate] = useState('');

  // Selector de mazo al inscribirse
  const [selectedDeckKey, setSelectedDeckKey] = useState('');

  useEffect(() => {
    const unsub = subscribeTournaments(
      (list) => {
        setTournaments(list);
        setLoading(false);
        setSelectedId((prev) => {
          if (prev && list.some((t) => t.id === prev)) return prev;
          return list[0]?.id || null;
        });
      },
      (err) => {
        setLoading(false);
        setErrorMsg(
          err?.code === 'permission-denied'
            ? 'Falta añadir la regla de Firestore para la colección `tournaments`.'
            : err?.message || 'No se pudieron cargar los torneos comunitarios.'
        );
      }
    );
    return () => unsub();
  }, []);

  // Lista combinada de mazos disponibles (Mis Mazos primero, luego Meta)
  const selectableDecks = useMemo(() => {
    const out = [];
    (userCloudDecks || []).forEach((d, idx) => {
      out.push({
        key: `user:${d.id || idx}`,
        label: `★ [MI MAZO] ${d.name || 'Mazo sin nombre'}`,
        deck: d
      });
    });
    (metaDecks || []).forEach((d, idx) => {
      out.push({
        key: `meta:${d.id || idx}`,
        label: `🏆 [META] ${d.name || 'Mazo Meta'}`,
        deck: d
      });
    });
    return out;
  }, [userCloudDecks, metaDecks]);

  useEffect(() => {
    if (!selectedDeckKey && selectableDecks.length > 0) {
      setSelectedDeckKey(selectableDecks[0].key);
    }
  }, [selectableDecks, selectedDeckKey]);

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedId) || tournaments[0] || null,
    [tournaments, selectedId]
  );

  const canCreateTournament = Boolean(currentUser?.uid);
  const canManageActive = Boolean(
    currentUser?.uid &&
      activeTournament &&
      (isTournamentAdmin(currentUser) || activeTournament.createdByUid === currentUser.uid)
  );

  const myUserPayload = currentUser?.uid
    ? {
        uid: currentUser.uid,
        displayName:
          userProfile?.nickname ||
          userProfile?.displayName ||
          currentUser.displayName ||
          currentUser.email?.split('@')[0] ||
          'Netrunner',
        email: currentUser.email || ''
      }
    : null;

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!myUserPayload || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const created = await createCommunityTournament({
        name: newName,
        description: newDesc,
        format: newFormat,
        maxPlayers: newMaxPlayers,
        totalRounds: newTotalRounds,
        scheduledDate: newDate,
        user: myUserPayload
      });
      setSelectedId(created.id);
      setShowCreateForm(false);
      setNewName('');
      setNewDesc('');
      setNewDate('');
    } catch (err) {
      setErrorMsg(err?.message || 'Error al crear el torneo.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async () => {
    if (!activeTournament || busy) return;
    if (!myUserPayload) {
      if (onOpenAuthModal) onOpenAuthModal();
      return;
    }
    const chosen = selectableDecks.find((d) => d.key === selectedDeckKey) || selectableDecks[0];
    if (!chosen?.deck) {
      setErrorMsg('Selecciona un mazo antes de inscribirte.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await registerPlayerInTournament(activeTournament.id, {
        user: myUserPayload,
        deckName: chosen.deck.name,
        deckSnapshot: chosen.deck,
        avatarImage: userProfile?.avatarImage || ''
      });
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo completar la inscripción.');
    } finally {
      setBusy(false);
    }
  };

  const handleWithdraw = async () => {
    if (!activeTournament || !currentUser?.uid || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await withdrawFromTournament(activeTournament.id, currentUser.uid);
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo retirar la inscripción.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartRound = async () => {
    if (!activeTournament || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await startNextTournamentRound(activeTournament.id);
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo generar la ronda.');
    } finally {
      setBusy(false);
    }
  };

  const handleEnterMatchTable = async (roundNumber, match) => {
    if (!activeTournament || !myUserPayload || !match?.roomCode || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const myEntry = activeTournament.players?.[myUserPayload.uid];
      const fallbackDeck = selectableDecks[0]?.deck || null;
      const lockedDeck = myEntry?.deckSnapshot || fallbackDeck;
      const res = await enterOrCreateTournamentRoom({
        roomCode: match.roomCode,
        roomName: `🏆 R${roundNumber}: ${match.p1Name} vs ${match.p2Name}`,
        tournamentMeta: {
          tournamentId: activeTournament.id,
          tournamentName: activeTournament.name,
          roundNumber,
          matchId: match.matchId,
          p1Uid: match.p1Uid,
          p2Uid: match.p2Uid
        },
        user: myUserPayload,
        deckName: myEntry?.deckName || lockedDeck?.name || 'Mazo Torneo',
        deckSnapshot: lockedDeck,
        avatarId: userProfile?.avatarId || 'v-chico',
        avatarImage: userProfile?.avatarImage || ''
      });
      try {
        sessionStorage.setItem(
          'cp_sim_pvp_session',
          JSON.stringify({ roomCode: res.roomCode, seat: res.seat })
        );
      } catch {}
      window.location.href = `/simulador?room=${res.roomCode}`;
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo entrar a la mesa PvP del torneo.');
    } finally {
      setBusy(false);
    }
  };

  const handleManualReport = async (roundNumber, match, winnerUid) => {
    if (!activeTournament || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      const scoreP1 = winnerUid === match.p1Uid ? 2 : 0;
      const scoreP2 = winnerUid === match.p2Uid ? 2 : 0;
      await reportTournamentMatchResult({
        tournamentId: activeTournament.id,
        roundNumber,
        matchId: match.matchId,
        winnerUid,
        scoreP1,
        scoreP2
      });
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo reportar el resultado.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTournament = async () => {
    if (!activeTournament || busy) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await deleteCommunityTournament(activeTournament.id);
      setSelectedId(null);
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo eliminar el torneo.');
    } finally {
      setBusy(false);
    }
  };

  const standings = activeTournament ? computeTournamentStandings(activeTournament) : [];
  const isRegisteredInActive = Boolean(
    currentUser?.uid && activeTournament?.players?.[currentUser.uid]
  );

  return (
    <section aria-labelledby="community-tournaments-heading" className="space-y-6 font-mono">
      {/* Cabecera de la Arena de Torneos Comunitarios Online */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#0dfceb]/40 pb-4">
        <div className="space-y-1">
          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-[#0dfceb] block">
            // SIMULADOR ONLINE PVP · SALAS BO3 AUTOMÁTICAS //
          </span>
          <h2
            id="community-tournaments-heading"
            className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white flex items-center gap-2.5"
          >
            <Trophy className="w-7 h-7 text-[#FCEE0A] shrink-0" />
            <span>
              TORNEOS <span className="text-[#FCEE0A]">COMUNITARIOS ONLINE</span>
            </span>
          </h2>
          <p className="text-xs text-gray-400 font-sans max-w-2xl">
            Inscríbete con tu mazo registrado, juega tus rondas <strong className="text-white">Suizo o Eliminación Directa BO3</strong> en salas PvP automáticas con banquillo de 7 cartas y el resultado se reporta solo al terminar.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canCreateTournament ? (
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              style={{ clipPath: CYBER_BTN }}
              className="px-4 py-2.5 bg-[#FCEE0A] hover:bg-white text-black font-black text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-[0_0_20px_rgba(252,238,10,0.4)] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{showCreateForm ? 'CERRAR FORMULARIO' : 'CREAR TORNEO ONLINE'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuthModal && onOpenAuthModal()}
              style={{ clipPath: CYBER_BTN }}
              className="px-4 py-2.5 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase tracking-wider cursor-pointer"
            >
              ENTRAR PARA PARTICIPAR
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="bg-[#FF003C]/15 border border-[#FF003C] text-[#FF003C] px-4 py-2.5 rounded text-xs font-bold">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Formulario para Crear Nuevo Torneo Online */}
      {showCreateForm && (
        <form
          onSubmit={handleCreate}
          style={{ clipPath: CYBER_CLIP }}
          className="bg-[#090f1d] border-2 border-[#FCEE0A] p-4 sm:p-5 space-y-4 shadow-[0_0_35px_rgba(252,238,10,0.2)]"
        >
          <div className="text-xs font-black uppercase text-[#FCEE0A] tracking-wider">
            ⚡ NUEVO TORNEO COMUNITARIO INTEGRADO CON PVP BO3
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">
                Nombre del Torneo *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej. Copa Afterlife Semanal #1"
                className="w-full bg-black border border-white/20 focus:border-[#0dfceb] rounded px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">
                Formato
              </label>
              <select
                value={newFormat}
                onChange={(e) => setNewFormat(e.target.value)}
                className="w-full bg-black border border-white/20 focus:border-[#0dfceb] rounded px-3 py-2 text-xs text-white outline-none cursor-pointer"
              >
                <option value="swiss">Suizo (Swiss BO3)</option>
                <option value="bracket">Eliminación Directa (Bracket BO3)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">
                Plazas Máximas
              </label>
              <select
                value={newMaxPlayers}
                onChange={(e) => setNewMaxPlayers(Number(e.target.value))}
                className="w-full bg-black border border-white/20 focus:border-[#0dfceb] rounded px-3 py-2 text-xs text-white outline-none cursor-pointer"
              >
                <option value={8}>8 Jugadores</option>
                <option value={16}>16 Jugadores</option>
                <option value={32}>32 Jugadores</option>
              </select>
            </div>

            {newFormat === 'swiss' && (
              <div>
                <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">
                  Rondas Suizo
                </label>
                <select
                  value={newTotalRounds}
                  onChange={(e) => setNewTotalRounds(Number(e.target.value))}
                  className="w-full bg-black border border-white/20 focus:border-[#0dfceb] rounded px-3 py-2 text-xs text-white outline-none cursor-pointer"
                >
                  <option value={3}>3 Rondas</option>
                  <option value={4}>4 Rondas</option>
                  <option value={5}>5 Rondas</option>
                </select>
              </div>
            )}

            <div>
              <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">
                Fecha / Hora (Opcional)
              </label>
              <input
                type="text"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                placeholder="Ej. Sábado 20:00 CET"
                className="w-full bg-black border border-white/20 focus:border-[#0dfceb] rounded px-3 py-2 text-xs text-white outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[10px] text-gray-400 uppercase font-bold block mb-1">
                Descripción / Premios (Opcional)
              </label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Formato Set 01 oficial, BO3 con banquillo de 7 cartas..."
                className="w-full bg-black border border-white/20 focus:border-[#0dfceb] rounded px-3 py-2 text-xs text-white outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 bg-black border border-gray-700 text-gray-300 text-xs font-bold uppercase cursor-pointer"
            >
              CANCELAR
            </button>
            <button
              type="submit"
              disabled={busy}
              style={{ clipPath: CYBER_BTN }}
              className="px-5 py-2 bg-[#0dfceb] hover:bg-white text-black font-black text-xs uppercase cursor-pointer"
            >
              {busy ? 'CREANDO...' : '🚀 PUBLICAR TORNEO'}
            </button>
          </div>
        </form>
      )}

      {/* Selector de Torneos + Vista Detallada */}
      {loading ? (
        <div className="py-10 text-center text-xs text-[#0dfceb] animate-pulse">
          Conectando con la red de Torneos Comunitarios de Night City...
        </div>
      ) : tournaments.length === 0 ? (
        <div
          style={{ clipPath: CYBER_CLIP }}
          className="bg-[#090e1a] border border-white/15 p-8 text-center space-y-2"
        >
          <Trophy className="w-8 h-8 text-gray-600 mx-auto" />
          <p className="text-xs font-black uppercase text-gray-300">
            Todavía no hay torneos online comunitarios activos
          </p>
          <p className="text-[11px] text-gray-500 font-sans">
            Crea el primer torneo Suizo o Bracket BO3 para organizar una copa con la comunidad directamente desde el simulador.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Lista de Torneos (Izquierda) */}
          <div className="lg:col-span-4 space-y-2.5">
            {tournaments.map((t) => {
              const st = STATUS_META[t.status] || STATUS_META.OPEN;
              const pCount = Object.keys(t.players || {}).length;
              const isSelected = activeTournament?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-left p-3.5 rounded-lg border transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-[#0c1629] border-[#0dfceb] shadow-[0_0_20px_rgba(13,252,235,0.22)]'
                      : 'bg-[#090e1a]/90 border-white/15 hover:border-white/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-1.5 py-0.5 rounded text-[8px] font-black uppercase bg-black border"
                      style={{ borderColor: st.color, color: st.color }}
                    >
                      {st.label}
                    </span>
                    <span className="text-[9px] text-gray-400 uppercase font-bold">
                      {t.format === 'bracket' ? 'BRACKET BO3' : `SUIZO ${t.totalRounds}R BO3`}
                    </span>
                  </div>
                  <div className="text-sm font-black text-white uppercase truncate">{t.name}</div>
                  <div className="flex items-center justify-between text-[10px] text-gray-400">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#0dfceb]" /> {pCount}/{t.maxPlayers}
                    </span>
                    <span>{t.scheduledDate || `Org: ${t.createdByName}`}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detalle del Torneo Seleccionado (Derecha) */}
          {activeTournament && (
            <div
              style={{ clipPath: CYBER_CLIP }}
              className="lg:col-span-8 bg-[#090e1a] border-2 border-[#0dfceb]/60 p-4 sm:p-5 space-y-5"
            >
              {/* Cabecera del Torneo */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className="px-2 py-0.5 rounded text-[9px] font-black uppercase bg-black border"
                      style={{
                        borderColor: (STATUS_META[activeTournament.status] || STATUS_META.OPEN).color,
                        color: (STATUS_META[activeTournament.status] || STATUS_META.OPEN).color
                      }}
                    >
                      {(STATUS_META[activeTournament.status] || STATUS_META.OPEN).label}
                    </span>
                    <span className="text-[10px] text-[#FCEE0A] font-black uppercase">
                      {activeTournament.format === 'bracket' ? 'ELIMINACIÓN DIRECTA BO3' : `SUIZO BO3 · RONDA ${activeTournament.currentRound}/${activeTournament.totalRounds}`}
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white uppercase">
                    {activeTournament.name}
                  </h3>
                  {activeTournament.description && (
                    <p className="text-xs text-gray-300 font-sans">{activeTournament.description}</p>
                  )}
                </div>

                {canManageActive && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {activeTournament.status !== 'FINISHED' && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleStartRound}
                        style={{ clipPath: CYBER_BTN }}
                        className="px-3.5 py-2 bg-[#FCEE0A] hover:bg-white text-black font-black text-[10px] uppercase cursor-pointer shadow-[0_0_16px_rgba(252,238,10,0.4)] flex items-center gap-1.5"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>
                          {activeTournament.currentRound === 0
                            ? '🚀 INICIAR RONDA 1 (CREAR MESAS)'
                            : `🚀 GENERAR RONDA ${activeTournament.currentRound + 1}`}
                        </span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDeleteTournament}
                      className="p-2 rounded bg-[#1b0a12] hover:bg-[#FF003C] border border-[#FF003C]/60 text-[#FF003C] hover:text-white cursor-pointer"
                      title="Eliminar torneo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Banner Campeón si ha finalizado */}
              {activeTournament.status === 'FINISHED' && activeTournament.championName && (
                <div className="bg-[#FCEE0A]/15 border-2 border-[#FCEE0A] rounded-lg p-3.5 flex items-center gap-3">
                  <Crown className="w-7 h-7 text-[#FCEE0A] shrink-0" />
                  <div>
                    <span className="text-[10px] font-black uppercase text-[#FCEE0A] block">
                      🏆 CAMPEÓN DEL TORNEO
                    </span>
                    <span className="text-base font-black text-white uppercase">
                      {activeTournament.championName}
                    </span>
                  </div>
                </div>
              )}

              {/* Panel de Inscripción (cuando el torneo está OPEN) */}
              {activeTournament.status === 'OPEN' && (
                <div className="bg-black/70 border border-[#00FF9C]/45 rounded-lg p-3.5 space-y-3">
                  <div className="text-xs font-black uppercase text-[#00FF9C] flex items-center gap-1.5">
                    <Shield className="w-4 h-4" />
                    <span>
                      {isRegisteredInActive
                        ? '✓ ESTÁS INSCRITO EN ESTE TORNEO'
                        : 'INSCRIPCIÓN CON MAZO REGISTRADO (BO3 + 7 BANQUILLO)'}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <select
                      value={selectedDeckKey}
                      onChange={(e) => setSelectedDeckKey(e.target.value)}
                      className="flex-1 bg-[#0b1222] border border-white/20 rounded px-3 py-2 text-xs text-white font-bold outline-none cursor-pointer"
                    >
                      {selectableDecks.map((d) => (
                        <option key={d.key} value={d.key} className="bg-[#070a10] text-white">
                          {d.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRegister}
                      style={{ clipPath: CYBER_BTN }}
                      className="px-4 py-2 bg-[#00FF9C] hover:bg-white text-black font-black text-xs uppercase cursor-pointer shrink-0"
                    >
                      {isRegisteredInActive ? 'ACTUALIZAR MAZO' : '⚡ INSCRIBIRME'}
                    </button>
                    {isRegisteredInActive && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={handleWithdraw}
                        className="px-3 py-2 bg-[#1b0a12] hover:bg-[#FF003C] border border-[#FF003C]/60 text-[#FF003C] hover:text-white text-[10px] font-black uppercase cursor-pointer shrink-0"
                      >
                        RETIRARME
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Rondas y Mesas PvP BO3 */}
              {(activeTournament.rounds || []).length > 0 && (
                <div className="space-y-4">
                  {[...(activeTournament.rounds || [])].reverse().map((round) => (
                    <div key={`round-${round.roundNumber}`} className="space-y-2">
                      <div className="text-xs font-black uppercase text-[#FCEE0A] flex items-center justify-between">
                        <span>⚔️ RONDA {round.roundNumber} · MESAS PVP BO3</span>
                        <span className="text-[10px] text-gray-400">
                          {(round.matches || []).filter((m) => m.status === 'FINISHED').length}/{(round.matches || []).length} completadas
                        </span>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {(round.matches || []).map((m) => {
                          const isMyMatch =
                            currentUser?.uid &&
                            (m.p1Uid === currentUser.uid || m.p2Uid === currentUser.uid);
                          const isDone = m.status === 'FINISHED';
                          return (
                            <div
                              key={m.matchId}
                              className={`p-3 rounded-lg border space-y-2 ${
                                isMyMatch && !isDone
                                  ? 'bg-[#0c1d2b] border-[#FCEE0A] shadow-[0_0_20px_rgba(252,238,10,0.25)]'
                                  : isDone
                                  ? 'bg-black/60 border-white/10'
                                  : 'bg-[#0b1222] border-[#0dfceb]/35'
                              }`}
                            >
                              <div className="flex items-center justify-between text-[9px] font-black uppercase text-gray-400">
                                <span>MESA #{m.tableNumber} {m.roomCode ? `· SALA ${m.roomCode}` : ''}</span>
                                <span className={isDone ? 'text-[#00FF9C]' : 'text-[#FCEE0A]'}>
                                  {isDone ? '✓ REPORTADA' : '⏳ EN JUEGO'}
                                </span>
                              </div>

                              <div className="space-y-1 text-xs">
                                <div className={`flex items-center justify-between ${m.winnerUid === m.p1Uid ? 'text-[#00FF9C] font-black' : 'text-white'}`}>
                                  <span className="truncate">{m.p1Name}</span>
                                  <span className="font-black px-1.5 bg-black/70 rounded">{m.scoreP1}</span>
                                </div>
                                <div className={`flex items-center justify-between ${m.winnerUid === m.p2Uid ? 'text-[#00FF9C] font-black' : 'text-gray-300'}`}>
                                  <span className="truncate">{m.p2Name}</span>
                                  <span className="font-black px-1.5 bg-black/70 rounded">{m.scoreP2}</span>
                                </div>
                              </div>

                              {!isDone && !m.isBye && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                  {isMyMatch ? (
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleEnterMatchTable(round.roundNumber, m)}
                                      style={{ clipPath: CYBER_BTN }}
                                      className="flex-1 py-2 px-3 bg-[#FCEE0A] hover:bg-white text-black font-black text-[10px] uppercase flex items-center justify-center gap-1.5 cursor-pointer shadow-[0_0_16px_rgba(252,238,10,0.45)]"
                                    >
                                      <Swords className="w-3.5 h-3.5" />
                                      <span>ENTRAR A MI MESA BO3 ➔</span>
                                    </button>
                                  ) : (
                                    <a
                                      href={`/simulador?room=${m.roomCode}`}
                                      className="flex-1 py-1.5 px-2.5 bg-black/80 border border-[#0dfceb]/50 hover:border-[#0dfceb] text-[#0dfceb] text-[10px] font-black uppercase text-center rounded flex items-center justify-center gap-1"
                                    >
                                      <Eye className="w-3 h-3" />
                                      <span>ESPECTAR SALA</span>
                                    </a>
                                  )}

                                  {canManageActive && (
                                    <div className="w-full flex items-center gap-1 pt-1 border-t border-white/10">
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleManualReport(round.roundNumber, m, m.p1Uid)}
                                        className="flex-1 py-1 px-1.5 bg-black border border-gray-700 hover:border-[#00FF9C] text-[9px] text-gray-300 hover:text-[#00FF9C] uppercase font-bold cursor-pointer rounded truncate"
                                      >
                                        ✓ Ganó {m.p1Name}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={busy}
                                        onClick={() => handleManualReport(round.roundNumber, m, m.p2Uid)}
                                        className="flex-1 py-1 px-1.5 bg-black border border-gray-700 hover:border-[#00FF9C] text-[9px] text-gray-300 hover:text-[#00FF9C] uppercase font-bold cursor-pointer rounded truncate"
                                      >
                                        ✓ Ganó {m.p2Name}
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Clasificación / Jugadores Inscritos */}
              <div className="space-y-2">
                <div className="text-xs font-black uppercase text-[#0dfceb] flex items-center justify-between">
                  <span>📊 CLASIFICACIÓN Y PARTICIPANTES ({standings.length}/{activeTournament.maxPlayers})</span>
                </div>
                {standings.length === 0 ? (
                  <div className="text-xs text-gray-500 italic py-4 text-center border border-dashed border-white/10 rounded">
                    Aún no hay Netrunners inscritos. ¡Sé el primero en apuntarte!
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-white/10 rounded-lg">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-black/80 text-[10px] text-gray-400 uppercase">
                        <tr>
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">Netrunner</th>
                          <th className="px-3 py-2">Mazo Registrado</th>
                          <th className="px-3 py-2 text-center">V-D</th>
                          <th className="px-3 py-2 text-right">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {standings.map((pl, idx) => (
                          <tr
                            key={pl.uid}
                            className={pl.uid === currentUser?.uid ? 'bg-[#0dfceb]/10' : 'bg-black/40'}
                          >
                            <td className="px-3 py-2 font-black text-[#FCEE0A]">#{idx + 1}</td>
                            <td className="px-3 py-2 font-bold text-white">
                              {pl.name}
                              {pl.uid === activeTournament.championUid && ' 👑'}
                            </td>
                            <td className="px-3 py-2 text-gray-300 text-[11px]">{pl.deckName || 'Mazo'}</td>
                            <td className="px-3 py-2 text-center text-gray-300">
                              {pl.wins || 0}-{pl.losses || 0}
                            </td>
                            <td className="px-3 py-2 text-right font-black text-[#0dfceb]">
                              {pl.points || 0}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
