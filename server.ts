import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { BUILT_IN_MAPS, SCENARIO_CATALOG, resolveScenarioById } from './src/shared/gameData.ts';
import {
  autoResolveEntireCombat,
  buildCastleBuilding,
  buyWarMachine,
  closeFinishedCombat,
  createGameFromMap,
  dismissWeekAnnouncement,
  endPlayerTurn,
  equipArtifactFromBackpack,
  isCombatTurnAiControlled,
  moveHeroArmySlot,
  moveHeroOnMap,
  performCombatAction,
  recruitCastleCreature,
  recruitHeroFromTavern,
  resolveArenaChoice,
  resolveChestChoice,
  resolveLevelUpChoice,
  splitHeroArmySlot,
  stepCombatAi,
  toggleHeroSleep,
  tradeResourceAtMarket,
  transferArmySlot,
  unequipArtifact,
  upgradeAllCastleStacks,
  upgradeArmyStack,
  upgradeCastleDwelling,
} from './src/shared/gameEngine.ts';
import type {
  CustomMapDefinition,
  FactionId,
  GameState,
  OnlineRoomLobby,
  OnlineRoomSummary,
  ResourceType,
  SecondarySkillId,
  SpellId,
  BuildingId,
  WarMachineId,
} from './src/shared/gameTypes.ts';

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const MAPS_FILE = path.join(DATA_DIR, 'custom_maps.json');

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(MAPS_FILE)) {
    fs.writeFileSync(MAPS_FILE, JSON.stringify([], null, 2), 'utf-8');
  }
}

function readCustomMaps(): CustomMapDefinition[] {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(MAPS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCustomMaps(maps: CustomMapDefinition[]) {
  ensureDataFile();
  fs.writeFileSync(MAPS_FILE, JSON.stringify(maps, null, 2), 'utf-8');
}

function getAllMaps(): CustomMapDefinition[] {
  return [...BUILT_IN_MAPS, ...readCustomMaps()];
}

interface RoomMember {
  clientId: string;
  slot: number;
  name: string;
  faction: FactionId;
  ready: boolean;
  ws: WebSocket | null;
}

interface ServerRoom {
  roomId: string;
  roomName: string;
  mapId: string;
  mapName: string;
  status: 'lobby' | 'playing';
  members: RoomMember[];
  chat: { id: string; sender: string; text: string; timestamp: number }[];
  gameState: GameState | null;
  aiTimer?: ReturnType<typeof setTimeout> | null;
}

const rooms = new Map<string, ServerRoom>();

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'ELD-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

function toLobbyPayload(room: ServerRoom): OnlineRoomLobby {
  return {
    roomId: room.roomId,
    roomName: room.roomName,
    mapId: room.mapId,
    mapName: room.mapName,
    status: room.status,
    players: room.members.map((m) => ({
      clientId: m.clientId,
      slot: m.slot,
      name: m.name,
      faction: m.faction,
      ready: m.ready,
      connected: m.ws !== null && m.ws.readyState === WebSocket.OPEN,
    })),
    chat: room.chat,
  };
}

function broadcastToRoom(room: ServerRoom, payload: unknown) {
  const data = JSON.stringify(payload);
  for (const m of room.members) {
    if (m.ws && m.ws.readyState === WebSocket.OPEN) {
      m.ws.send(data);
    }
  }
}

function scheduleServerAiCombatIfNeeded(room: ServerRoom) {
  if (!room.gameState || !room.gameState.combat || room.gameState.combat.status !== 'active') return;
  if (!isCombatTurnAiControlled(room.gameState)) return;

  if (room.aiTimer) clearTimeout(room.aiTimer);
  room.aiTimer = setTimeout(() => {
    if (!room.gameState || !room.gameState.combat || room.gameState.combat.status !== 'active') return;
    if (isCombatTurnAiControlled(room.gameState)) {
      room.gameState = stepCombatAi(room.gameState);
      broadcastToRoom(room, { type: 'game:state', state: room.gameState });
      scheduleServerAiCombatIfNeeded(room);
    }
  }, 550);
}

async function startServer() {
  ensureDataFile();
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/maps', (_req, res) => {
    res.json({ maps: getAllMaps() });
  });

  app.post('/api/maps', (req, res) => {
    const incoming = req.body as CustomMapDefinition;
    if (!incoming || !incoming.name || !Array.isArray(incoming.tiles)) {
      res.status(400).json({ error: 'Mapa inválido.' });
      return;
    }
    const existing = readCustomMaps();
    const cleanMap: CustomMapDefinition = {
      ...incoming,
      id: incoming.id && !incoming.isBuiltIn ? incoming.id : `custom_${Date.now()}`,
      isBuiltIn: false,
      createdAt: incoming.createdAt || new Date().toISOString(),
    };
    const idx = existing.findIndex((m) => m.id === cleanMap.id);
    if (idx >= 0) {
      existing[idx] = cleanMap;
    } else {
      existing.unshift(cleanMap);
    }
    writeCustomMaps(existing);
    res.json({ map: cleanMap, maps: getAllMaps() });
  });

  app.delete('/api/maps/:id', (req, res) => {
    const id = req.params.id;
    const existing = readCustomMaps().filter((m) => m.id !== id);
    writeCustomMaps(existing);
    res.json({ maps: getAllMaps() });
  });

  app.get('/api/rooms', (_req, res) => {
    const list: OnlineRoomSummary[] = [];
    for (const r of rooms.values()) {
      const activeCount = r.members.filter((m) => m.ws && m.ws.readyState === WebSocket.OPEN).length;
      if (activeCount === 0 && r.status === 'lobby') continue;
      list.push({
        roomId: r.roomId,
        roomName: r.roomName,
        mapName: r.mapName,
        hostName: r.members[0]?.name || 'Anfitrião',
        playerCount: r.members.length,
        maxPlayers: 2,
        status: r.status,
      });
    }
    res.json({ rooms: list });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundRoomId: string | null = null;
    let boundClientId: string | null = null;

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type: string;
          clientId?: string;
          playerName?: string;
          roomName?: string;
          roomId?: string;
          mapId?: string;
          faction?: FactionId;
          text?: string;
          action?: Record<string, unknown>;
        };

        if (msg.type === 'room:create') {
          const clientId = msg.clientId || `c_${Date.now()}`;
          const allMaps = getAllMaps();
          const map =
            resolveScenarioById(msg.mapId || '') ||
            allMaps.find((m) => m.id === msg.mapId) ||
            allMaps[0] ||
            resolveScenarioById(SCENARIO_CATALOG[0].id)!;
          const roomId = makeRoomCode();
          const room: ServerRoom = {
            roomId,
            roomName: (msg.roomName || 'Mesa de Eldoria').slice(0, 40),
            mapId: map.id,
            mapName: map.name,
            status: 'lobby',
            members: [
              {
                clientId,
                slot: 0,
                name: (msg.playerName || 'Soberano 1').slice(0, 24),
                faction: msg.faction || 'order',
                ready: true,
                ws,
              },
            ],
            chat: [
              {
                id: `msg_${Date.now()}`,
                sender: 'Sistema',
                text: `Sala ${roomId} criada no mapa "${map.name}". Compartilhe o código para um oponente entrar.`,
                timestamp: Date.now(),
              },
            ],
            gameState: null,
          };
          rooms.set(roomId, room);
          boundRoomId = roomId;
          boundClientId = clientId;
          ws.send(JSON.stringify({ type: 'room:joined', lobby: toLobbyPayload(room) }));
          return;
        }

        if (msg.type === 'room:join') {
          const roomId = (msg.roomId || '').trim().toUpperCase();
          const room = rooms.get(roomId);
          if (!room) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Sala não encontrada.' }));
            return;
          }
          const clientId = msg.clientId || `c_${Date.now()}`;
          const existing = room.members.find((m) => m.clientId === clientId);
          if (existing) {
            existing.ws = ws;
            boundRoomId = roomId;
            boundClientId = clientId;
            ws.send(JSON.stringify({ type: 'room:joined', lobby: toLobbyPayload(room) }));
            if (room.gameState) {
              ws.send(JSON.stringify({ type: 'game:state', state: room.gameState }));
            }
            broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
            return;
          }

          if (room.members.length >= 2 || room.status === 'playing') {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Sala lotada ou partida já iniciada.' }));
            return;
          }

          room.members.push({
            clientId,
            slot: room.members.length,
            name: (msg.playerName || 'Desafiante').slice(0, 24),
            faction: msg.faction || 'necropolis',
            ready: false,
            ws,
          });
          room.chat.push({
            id: `msg_${Date.now()}`,
            sender: 'Sistema',
            text: `${msg.playerName || 'Desafiante'} entrou na sala.`,
            timestamp: Date.now(),
          });
          boundRoomId = roomId;
          boundClientId = clientId;
          ws.send(JSON.stringify({ type: 'room:joined', lobby: toLobbyPayload(room) }));
          broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          return;
        }

        if (!boundRoomId || !boundClientId) return;
        const room = rooms.get(boundRoomId);
        if (!room) return;
        const member = room.members.find((m) => m.clientId === boundClientId);
        if (!member) return;

        if (msg.type === 'room:update_faction' && msg.faction) {
          member.faction = msg.faction;
          broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          return;
        }

        if (msg.type === 'room:toggle_ready') {
          member.ready = !member.ready;
          broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          return;
        }

        if (msg.type === 'room:chat' && msg.text) {
          const text = msg.text.trim().slice(0, 200);
          if (text) {
            room.chat.push({
              id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              sender: member.name,
              text,
              timestamp: Date.now(),
            });
            if (room.chat.length > 40) room.chat = room.chat.slice(-40);
            broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          }
          return;
        }

        if (msg.type === 'room:start' && member.slot === 0) {
          if (room.members.length < 2) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Aguarde o segundo jogador entrar na sala.' }));
            return;
          }
          const allMaps = getAllMaps();
          const map =
            resolveScenarioById(room.mapId) ||
            allMaps.find((m) => m.id === room.mapId) ||
            allMaps[0] ||
            resolveScenarioById(SCENARIO_CATALOG[0].id)!;
          const configs = room.members.map((m) => ({
            id: m.clientId,
            slot: m.slot,
            name: m.name,
            faction: m.faction,
            control: 'human' as const,
          }));
          room.status = 'playing';
          room.gameState = createGameFromMap(map, 'online', configs);
          broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          broadcastToRoom(room, { type: 'game:state', state: room.gameState });
          return;
        }

        if (msg.type === 'game:action' && room.gameState && msg.action) {
          const act = msg.action;
          const playerId = member.clientId;
          let next = room.gameState;

          if (act.kind === 'selectHero') {
            const heroId = String(act.heroId || '');
            const activePlayer = next.players[next.activePlayerIndex];
            if (activePlayer?.id === playerId) {
              next = { ...next, selectedHeroId: heroId };
            }
          } else if (act.kind === 'moveHero') {
            next = moveHeroOnMap(
              next,
              playerId,
              String(act.heroId),
              Number(act.q),
              Number(act.r)
            );
          } else if (act.kind === 'chestChoice') {
            next = resolveChestChoice(next, playerId, act.choice === 'xp' ? 'xp' : 'gold');
          } else if (act.kind === 'arenaChoice') {
            next = resolveArenaChoice(next, playerId, act.stat === 'defense' ? 'defense' : 'attack');
          } else if (act.kind === 'levelUpChoice') {
            next = resolveLevelUpChoice(next, playerId, act.skillId as SecondarySkillId);
          } else if (act.kind === 'equipArtifact') {
            next = equipArtifactFromBackpack(next, playerId, String(act.heroId), Number(act.index));
          } else if (act.kind === 'unequipArtifact') {
            next = unequipArtifact(next, playerId, String(act.heroId), Number(act.index));
          } else if (act.kind === 'buyWarMachine') {
            next = buyWarMachine(next, playerId, String(act.castleId), act.machineId as WarMachineId);
          } else if (act.kind === 'build') {
            next = buildCastleBuilding(
              next,
              playerId,
              String(act.castleId),
              act.buildingId as BuildingId
            );
          } else if (act.kind === 'recruit') {
            next = recruitCastleCreature(
              next,
              playerId,
              String(act.castleId),
              String(act.creatureId),
              Number(act.amount)
            );
          } else if (act.kind === 'upgradeDwelling') {
            next = upgradeCastleDwelling(
              next,
              playerId,
              String(act.castleId),
              Number(act.tier)
            );
          } else if (act.kind === 'upgradeStack') {
            next = upgradeArmyStack(
              next,
              playerId,
              String(act.castleId),
              act.zone === 'garrison' ? 'garrison' : 'hero',
              Number(act.slotIndex)
            );
          } else if (act.kind === 'upgradeAllStacks') {
            next = upgradeAllCastleStacks(next, playerId, String(act.castleId));
          } else if (act.kind === 'transfer') {
            next = transferArmySlot(
              next,
              playerId,
              String(act.castleId),
              act.fromZone === 'garrison' ? 'garrison' : 'hero',
              Number(act.fromSlot),
              act.toZone === 'garrison' ? 'garrison' : 'hero',
              Number(act.toSlot)
            );
          } else if (act.kind === 'recruitHero') {
            next = recruitHeroFromTavern(next, playerId, String(act.castleId), Number(act.poolIndex));
          } else if (act.kind === 'tradeMarket') {
            next = tradeResourceAtMarket(
              next,
              playerId,
              String(act.castleId),
              act.from as ResourceType,
              act.to as ResourceType,
              Number(act.batches || 1)
            );
          } else if (act.kind === 'moveHeroSlot') {
            next = moveHeroArmySlot(
              next,
              playerId,
              String(act.heroId),
              Number(act.fromSlot),
              Number(act.toSlot)
            );
          } else if (act.kind === 'splitArmy') {
            next = splitHeroArmySlot(next, playerId, String(act.heroId), Number(act.slot));
          } else if (act.kind === 'toggleSleep') {
            next = toggleHeroSleep(next, playerId, String(act.heroId));
          } else if (act.kind === 'dismissWeek') {
            next = dismissWeekAnnouncement(next);
          } else if (act.kind === 'endTurn') {
            next = endPlayerTurn(next, playerId);
          } else if (act.kind === 'combatAction') {
            const cAct = act.combatAction as
              | { type: 'move'; q: number; r: number }
              | { type: 'attack'; targetUid: string }
              | { type: 'defend' }
              | { type: 'wait' }
              | { type: 'spell'; spellId: SpellId; targetUid?: string; targetQ?: number; targetR?: number }
              | { type: 'retreat' };
            next = performCombatAction(next, playerId, cAct);
          } else if (act.kind === 'combatAuto') {
            if (next.combat) {
              const activeU = next.combat.units.find((u) => u.uid === next.combat!.activeUnitUid);
              if (activeU?.ownerId === playerId) {
                next = autoResolveEntireCombat(next);
              }
            }
          } else if (act.kind === 'combatClose') {
            next = closeFinishedCombat(next);
          }

          room.gameState = next;
          broadcastToRoom(room, { type: 'game:state', state: room.gameState });
          scheduleServerAiCombatIfNeeded(room);
        }
      } catch (err) {
        console.error('WS error:', err);
      }
    });

    ws.on('close', () => {
      if (boundRoomId && boundClientId) {
        const room = rooms.get(boundRoomId);
        if (room) {
          const member = room.members.find((m) => m.clientId === boundClientId);
          if (member) {
            member.ws = null;
            broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          }
        }
      }
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Crônicas de Eldoria server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
