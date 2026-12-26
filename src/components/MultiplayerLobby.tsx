import React, { useEffect, useState } from 'react';
import { Globe, Plus, RefreshCw, Send, Users, Check, ArrowLeft, Bot, Trash2 } from 'lucide-react';
import { FACTIONS, PLAYER_COLORS, SCENARIO_CATALOG } from '../shared/gameData.ts';
import type {
  CustomMapDefinition,
  FactionId,
  OnlineRoomLobby,
  OnlineRoomSummary,
} from '../shared/gameTypes.ts';

interface MultiplayerLobbyProps {
  clientId: string;
  maps: CustomMapDefinition[];
  lobby: OnlineRoomLobby | null;
  connected: boolean;
  errorMsg: string | null;
  onCreateRoom: (playerName: string, roomName: string, mapId: string, faction: FactionId, maxPlayers: number) => void;
  onJoinRoom: (playerName: string, roomId: string, faction: FactionId) => void;
  onUpdateFaction: (faction: FactionId) => void;
  onAddAi: () => void;
  onRemoveAi: (targetClientId: string) => void;
  onUpdateAiFaction: (targetClientId: string, faction: FactionId) => void;
  onToggleReady: () => void;
  onSendChat: (text: string) => void;
  onStartGame: () => void;
  onLeaveLobby: () => void;
  onBack: () => void;
}

export const MultiplayerLobby: React.FC<MultiplayerLobbyProps> = ({
  clientId,
  maps,
  lobby,
  connected,
  errorMsg,
  onCreateRoom,
  onJoinRoom,
  onUpdateFaction,
  onAddAi,
  onRemoveAi,
  onUpdateAiFaction,
  onToggleReady,
  onSendChat,
  onStartGame,
  onLeaveLobby,
  onBack,
}) => {
  const [playerName, setPlayerName] = useState('Soberano');
  const [roomName, setRoomName] = useState('Batalha de Erathia');
  const [selectedMapId, setSelectedMapId] = useState(SCENARIO_CATALOG[0].id);
  const [faction, setFaction] = useState<FactionId>('order');
  const [maxPlayers, setMaxPlayers] = useState<number>(8);
  const [joinCode, setJoinCode] = useState('');
  const [rooms, setRooms] = useState<OnlineRoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: OnlineRoomSummary[] };
        setRooms(data.rooms || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (!lobby) {
      fetchRooms();
    }
  }, [lobby]);

  if (lobby) {
    const me = lobby.players.find((p) => p.clientId === clientId);
    const isHost = me?.slot === 0;
    const cap = lobby.maxPlayers || 8;
    const allReady = lobby.players.length >= 2 && lobby.players.every((p) => p.control === 'ai' || p.ready);
    const openSlots = Math.max(0, cap - lobby.players.length);

    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#5a4128]">
          <div>
            <div className="text-xs text-[#e8c66f] font-medium">
              Sala Online · Código <span className="font-mono-nums font-bold">{lobby.roomId}</span>
            </div>
            <h2 className="text-2xl font-display font-bold text-[#f7ebd1] homm-text-shadow mt-0.5">{lobby.roomName}</h2>
            <p className="text-xs text-[#c9b796] mt-1">
              Mapa: {lobby.mapName} · Até {cap} jogadores (Pessoas ou Computador)
            </p>
          </div>

          <button
            type="button"
            onClick={onLeaveLobby}
            className="homm-btn flex items-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Sair da Sala
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded bg-rose-950/70 border border-rose-700/70 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Players Roster (Up to 8 slots) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="homm-panel rounded p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-[#f7ebd1] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#d4a948]" />
                  Jogadores na Sala ({lobby.players.length}/{cap})
                </h3>
                <div className="flex items-center gap-3">
                  {isHost && openSlots > 0 && (
                    <button
                      type="button"
                      onClick={onAddAi}
                      className="homm-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5 text-[#f0ce68]" />
                      Adicionar IA
                    </button>
                  )}
                  <span className="text-xs text-[#c9b796]">
                    {connected ? 'Conectado' : 'Reconectando...'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {Array.from({ length: cap }, (_, slot) => {
                  const p = lobby.players.find((x) => x.slot === slot);
                  const slotColor = PLAYER_COLORS[slot % PLAYER_COLORS.length];
                  if (!p) {
                    return (
                      <div
                        key={slot}
                        className="p-3 rounded border border-dashed border-[#6e5130] bg-[#16100b]/70 text-xs text-[#b8a586] flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 opacity-50"
                            style={{ backgroundColor: slotColor }}
                          />
                          <span className="truncate">Espaço {slot + 1} — Livre ({lobby.roomId})</span>
                        </div>
                        {isHost && (
                          <button
                            type="button"
                            onClick={onAddAi}
                            className="text-[11px] text-[#f0ce68] hover:underline shrink-0 cursor-pointer"
                          >
                            + IA
                          </button>
                        )}
                      </div>
                    );
                  }
                  const isMe = p.clientId === clientId;
                  const isAi = p.control === 'ai';
                  return (
                    <div
                      key={p.clientId}
                      className="p-3 rounded homm-inset flex flex-col gap-2"
                      style={{ borderLeft: `3px solid ${slotColor}` }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-[#f7ebd1] truncate">
                              {p.name} {isMe ? '(Você)' : ''}
                            </span>
                            <span className="text-[10.5px] text-[#e8c66f] shrink-0">
                              {p.slot === 0 ? 'Anfitrião' : isAi ? 'IA' : `J${p.slot + 1}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#c9b796] truncate">
                            {FACTIONS[p.faction]?.name || p.faction}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded text-[10.5px] font-medium border ${
                              p.ready || isAi
                                ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60'
                                : 'bg-[#2a1f16] text-[#c9b796] border-[#5c4327]'
                            }`}
                          >
                            {isAi ? 'Pronta' : p.ready ? 'Pronto' : 'Aguardando'}
                          </span>
                          {isHost && isAi && (
                            <button
                              type="button"
                              onClick={() => onRemoveAi(p.clientId)}
                              className="p-1 text-rose-300 hover:text-rose-200 cursor-pointer"
                              title="Remover IA"
                              aria-label="Remover IA"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {(isMe || (isHost && isAi)) && (
                        <select
                          value={p.faction}
                          onChange={(e) => {
                            const nextFaction = e.target.value as FactionId;
                            if (isMe) onUpdateFaction(nextFaction);
                            else onUpdateAiFaction(p.clientId, nextFaction);
                          }}
                          className="w-full bg-[#120C07] border border-[#7A5C28] rounded px-2 py-1 text-[11px] text-[#f7ebd1]"
                        >
                          {Object.values(FACTIONS).map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name} — {f.heroClass}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={onToggleReady}
                  className="homm-btn flex items-center gap-1.5 px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  {me?.ready ? 'Cancelar Pronto' : 'Marcar Pronto'}
                </button>

                {isHost && (
                  <button
                    type="button"
                    disabled={!allReady}
                    onClick={onStartGame}
                    className="homm-btn-gold px-5 py-2 disabled:opacity-40 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Iniciar Partida ({lobby.players.length} jogadores)
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Room Chat */}
          <div className="lg:col-span-4 homm-panel rounded p-5 flex flex-col h-80 lg:h-auto">
            <h3 className="text-sm font-display font-bold text-[#f7ebd1] mb-3">Chat da Sala</h3>
            <div className="flex-1 overflow-y-auto homm-inset rounded p-2.5 space-y-2 mb-3">
              {lobby.chat.map((c) => (
                <div key={c.id} className="text-xs leading-relaxed">
                  <span className="font-semibold text-[#e8c66f]">{c.sender}: </span>
                  <span className="text-[#f0e0bd]">{c.text}</span>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (chatInput.trim()) {
                  onSendChat(chatInput);
                  setChatInput('');
                }
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Enviar mensagem..."
                className="flex-1 homm-inset rounded px-3 py-2 text-xs text-[#f7ebd1] focus:outline-none focus:border-[#d4a948]"
              />
              <button
                type="submit"
                className="homm-btn-gold px-3 py-2 cursor-pointer"
                aria-label="Enviar"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-[#5a4128]">
        <div>
          <h2 className="text-2xl font-display font-bold text-[#f7ebd1] homm-text-shadow flex items-center gap-2.5">
            <Globe className="w-6 h-6 text-[#d4a948]" />
            Multiplayer Online (Até 8 Jogadores)
          </h2>
          <p className="text-xs text-[#c9b796] mt-1">
            Crie uma sala para até 8 comandantes combinando Pessoas e Computador (IA) em tempo real.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="homm-btn flex items-center gap-2 px-4 py-2 text-xs font-medium whitespace-nowrap cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar ao Menu
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded bg-rose-950/70 border border-rose-700/70 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Player Identity Strip */}
      <div className="homm-panel rounded p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-[#c9b796] mb-1.5">Seu Nome de Comandante</label>
          <input
            type="text"
            value={playerName}
            onChange={(e) => setPlayerName(e.target.value)}
            maxLength={24}
            className="w-full homm-inset rounded px-3 py-2 text-sm text-[#f7ebd1] focus:outline-none focus:border-[#d4a948]"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#c9b796] mb-1.5">Castelo Preferido ({Object.keys(FACTIONS).length} opções)</label>
          <select
            value={faction}
            onChange={(e) => setFaction(e.target.value as FactionId)}
            className="w-full homm-inset rounded px-3 py-2 text-sm text-[#f7ebd1] focus:outline-none focus:border-[#d4a948]"
          >
            {Object.values(FACTIONS).map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} — {f.heroClass}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Create Room */}
        <div className="homm-panel rounded p-5 space-y-4">
          <h3 className="text-base font-display font-bold text-[#f7ebd1]">Criar Nova Sala</h3>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#c9b796] mb-1">Nome da Sala</label>
                <input
                  type="text"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full homm-inset rounded px-3 py-2 text-sm text-[#f7ebd1] focus:outline-none focus:border-[#d4a948]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#c9b796] mb-1">Máx. Jogadores</label>
                <select
                  value={maxPlayers}
                  onChange={(e) => setMaxPlayers(Number(e.target.value))}
                  className="w-full homm-inset rounded px-3 py-2 text-sm text-[#f7ebd1] focus:outline-none focus:border-[#d4a948]"
                >
                  {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <option key={n} value={n}>
                      {n} jogadores
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#c9b796] mb-1">Selecionar Mapa (Incluindo Customizados)</label>
              <select
                value={selectedMapId}
                onChange={(e) => setSelectedMapId(e.target.value)}
                className="w-full homm-inset rounded px-3 py-2 text-sm text-[#f7ebd1] focus:outline-none focus:border-[#d4a948]"
              >
                <optgroup label="Mapas Oficiais (120×120 a 600×600)">
                  {SCENARIO_CATALOG.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.width}×{s.height}) — {s.themeLabel}
                    </option>
                  ))}
                </optgroup>
                {maps.filter((m) => !m.isBuiltIn).length > 0 && (
                  <optgroup label="Mapas Customizados">
                    {maps
                      .filter((m) => !m.isBuiltIn)
                      .map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.width}×{m.height}) [Customizado]
                        </option>
                      ))}
                  </optgroup>
                )}
              </select>
            </div>
            <button
              type="button"
              disabled={!connected}
              onClick={() => onCreateRoom(playerName || 'Soberano', roomName, selectedMapId, faction, maxPlayers)}
              className="homm-btn-gold w-full flex items-center justify-center gap-2 py-2.5 px-4 disabled:opacity-40 text-sm font-bold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Criar Sala Online ({maxPlayers} vagas)
            </button>
          </div>
        </div>

        {/* Join by Code or Active List */}
        <div className="homm-panel rounded p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-display font-bold text-[#f7ebd1]">Entrar em Sala</h3>
            <button
              type="button"
              onClick={fetchRooms}
              className="flex items-center gap-1.5 text-xs text-[#c9b796] hover:text-[#f7ebd1] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Código da sala (ex: ELD-A1B2)"
              className="flex-1 homm-inset rounded px-3 py-2 text-sm text-[#f7ebd1] font-mono-nums focus:outline-none focus:border-[#d4a948]"
            />
            <button
              type="button"
              disabled={!connected || !joinCode.trim()}
              onClick={() => onJoinRoom(playerName || 'Desafiante', joinCode.trim(), faction)}
              className="homm-btn px-4 py-2 disabled:opacity-40 text-sm font-medium whitespace-nowrap cursor-pointer"
            >
              Entrar
            </button>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#5a4128] max-h-48 overflow-y-auto">
            {rooms.length === 0 ? (
              <p className="text-xs text-[#b8a586] py-4 text-center">
                Nenhuma sala aberta no momento. Crie uma sala ao lado!
              </p>
            ) : (
              rooms.map((r) => (
                <div
                  key={r.roomId}
                  className="p-3 rounded homm-inset flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#f7ebd1] truncate">{r.roomName}</div>
                    <div className="text-[11px] text-[#c9b796]">
                      {r.mapName} · Host: {r.hostName} · {r.playerCount}/{r.maxPlayers}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={r.status !== 'lobby' || r.playerCount >= r.maxPlayers}
                    onClick={() => onJoinRoom(playerName || 'Desafiante', r.roomId, faction)}
                    className="homm-btn-gold px-3 py-1.5 disabled:opacity-40 text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Entrar
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
