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
  exchangeHeroArmySlot,
  exchangeHeroArtifact,
  interactAdjacentObject,
  isCombatTurnAiControlled,
  moveHeroArmySlot,
  moveHeroIntoCastleGarrison,
  moveHeroOnMap,
  moveHeroOutOfCastleGarrison,
  performCombatAction,
  recruitCastleCreature,
  recruitHeroFromTavern,
  resolveArenaChoice,
  resolveChestChoice,
  resolveDiplomacyChoice,
  resolveLevelUpChoice,
  teachSpellBetweenHeroes,
  splitHeroArmySlot,
  stepCombatAi,
  toggleHeroSleep,
  tradeResourceAtMarket,
  transferArmySlot,
  unequipArtifact,
  upgradeAllCastleStacks,
  upgradeArmyStack,
  upgradeCastleDwelling,
  visitWaterWell,
  castAdventureSpell,
} from './src/shared/gameEngine.ts';
import type {
  AdventureSpellId,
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
  control: 'human' | 'ai';
  ready: boolean;
  ws: WebSocket | null;
}

interface ServerRoom {
  roomId: string;
  roomName: string;
  mapId: string;
  mapName: string;
  maxPlayers: number;
  status: 'lobby' | 'playing';
  members: RoomMember[];
  chat: { id: string; sender: string; text: string; timestamp: number }[];
  gameState: GameState | null;
  aiTimer?: ReturnType<typeof setTimeout> | null;
}

const AI_FACTION_CYCLE: FactionId[] = [
  'necropolis',
  'arcane',
  'rampart',
  'inferno',
  'dungeon',
  'stronghold',
  'fortress',
  'conflux',
  'cove',
  'celestial',
  'cinder',
  'order',
];

function getNextFreeSlot(room: ServerRoom): number {
  const used = new Set(room.members.map((m) => m.slot));
  for (let s = 0; s < room.maxPlayers; s++) {
    if (!used.has(s)) return s;
  }
  return -1;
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
    maxPlayers: room.maxPlayers,
    status: room.status,
    players: [...room.members]
      .sort((a, b) => a.slot - b.slot)
      .map((m) => ({
        clientId: m.clientId,
        slot: m.slot,
        name: m.name,
        faction: m.faction,
        control: m.control,
        ready: m.ready,
        connected: m.control === 'ai' || (m.ws !== null && m.ws.readyState === WebSocket.OPEN),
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
      const activeCount = r.members.filter((m) => m.control === 'human' && m.ws && m.ws.readyState === WebSocket.OPEN).length;
      if (activeCount === 0 && r.status === 'lobby') continue;
      list.push({
        roomId: r.roomId,
        roomName: r.roomName,
        mapName: r.mapName,
        hostName: r.members.find((m) => m.slot === 0)?.name || r.members[0]?.name || 'Anfitrião',
        playerCount: r.members.length,
        maxPlayers: r.maxPlayers,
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
          maxPlayers?: number;
          targetClientId?: string;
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
          const maxPlayers = Math.max(2, Math.min(8, Math.round(Number(msg.maxPlayers) || 8)));
          const room: ServerRoom = {
            roomId,
            roomName: (msg.roomName || 'Mesa de Eldoria').slice(0, 40),
            mapId: map.id,
            mapName: map.name,
            maxPlayers,
            status: 'lobby',
            members: [
              {
                clientId,
                slot: 0,
                name: (msg.playerName || 'Soberano 1').slice(0, 24),
                faction: msg.faction || 'order',
                control: 'human',
                ready: true,
                ws,
              },
            ],
            chat: [
              {
                id: `msg_${Date.now()}`,
                sender: 'Sistema',
                text: `Sala ${roomId} criada (até ${maxPlayers} jogadores: pessoas ou IA) no mapa "${map.name}".`,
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

          const freeSlot = getNextFreeSlot(room);
          if (freeSlot < 0 || room.status === 'playing') {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Sala lotada ou partida já iniciada.' }));
            return;
          }

          room.members.push({
            clientId,
            slot: freeSlot,
            name: (msg.playerName || `Desafiante ${freeSlot + 1}`).slice(0, 24),
            faction: msg.faction || AI_FACTION_CYCLE[freeSlot % AI_FACTION_CYCLE.length],
            control: 'human',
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

        if (msg.type === 'room:add_ai' && member.slot === 0 && room.status === 'lobby') {
          const freeSlot = getNextFreeSlot(room);
          if (freeSlot < 0) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Todos os espaços da sala já estão ocupados.' }));
            return;
          }
          const usedFactions = new Set(room.members.map((m) => m.faction));
          const aiFaction = msg.faction || AI_FACTION_CYCLE.find((f) => !usedFactions.has(f)) || AI_FACTION_CYCLE[freeSlot % AI_FACTION_CYCLE.length];
          const aiId = `ai_${freeSlot}_${Date.now().toString(36)}`;
          room.members.push({
            clientId: aiId,
            slot: freeSlot,
            name: `Computador ${freeSlot + 1} (IA)`,
            faction: aiFaction,
            control: 'ai',
            ready: true,
            ws: null,
          });
          broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          return;
        }

        if (msg.type === 'room:remove_ai' && member.slot === 0 && room.status === 'lobby' && msg.targetClientId) {
          room.members = room.members.filter((m) => !(m.clientId === msg.targetClientId && m.control === 'ai'));
          broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          return;
        }

        if (msg.type === 'room:update_ai_faction' && member.slot === 0 && room.status === 'lobby' && msg.targetClientId && msg.faction) {
          const aiTarget = room.members.find((m) => m.clientId === msg.targetClientId && m.control === 'ai');
          if (aiTarget) {
            aiTarget.faction = msg.faction;
            broadcastToRoom(room, { type: 'room:lobby', lobby: toLobbyPayload(room) });
          }
          return;
        }

        if (msg.type === 'room:start' && member.slot === 0) {
          if (room.members.length < 2) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Adicione ao menos 1 oponente (Pessoa ou IA) para iniciar.' }));
            return;
          }
          const allHumansReady = room.members.every((m) => m.control === 'ai' || m.ready);
          if (!allHumansReady) {
            ws.send(JSON.stringify({ type: 'room:error', error: 'Aguarde todos os jogadores humanos marcarem Pronto.' }));
            return;
          }
          const allMaps = getAllMaps();
          const map =
            resolveScenarioById(room.mapId) ||
            allMaps.find((m) => m.id === room.mapId) ||
            allMaps[0] ||
            resolveScenarioById(SCENARIO_CATALOG[0].id)!;
          const ordered = [...room.members].sort((a, b) => a.slot - b.slot);
          const configs = ordered.map((m) => ({
            id: m.clientId,
            slot: m.slot,
            name: m.name,
            faction: m.faction,
            control: m.control,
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
          } else if (act.kind === 'interactObject') {
            next = interactAdjacentObject(
              next,
              playerId,
              String(act.heroId),
              String(act.objectId)
            );
          } else if (act.kind === 'chestChoice') {
            next = resolveChestChoice(next, playerId, act.choice === 'xp' ? 'xp' : 'gold');
          } else if (act.kind === 'arenaChoice') {
            next = resolveArenaChoice(next, playerId, act.stat === 'defense' ? 'defense' : 'attack');
          } else if (act.kind === 'levelUpChoice') {
            next = resolveLevelUpChoice(next, playerId, act.skillId as SecondarySkillId);
          } else if (act.kind === 'diplomacyChoice') {
            next = resolveDiplomacyChoice(
              next,
              playerId,
              act.decision === 'accept' ? 'accept' : act.decision === 'skip' ? 'skip' : 'fight'
            );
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
          } else if (act.kind === 'enterGarrison') {
            next = moveHeroIntoCastleGarrison(next, playerId, String(act.castleId));
          } else if (act.kind === 'exitGarrison') {
            next = moveHeroOutOfCastleGarrison(next, playerId, String(act.castleId));
          } else if (act.kind === 'exchangeArmy') {
            next = exchangeHeroArmySlot(
              next,
              playerId,
              String(act.heroAId),
              String(act.heroBId),
              act.fromSide === 'b' ? 'b' : 'a',
              Number(act.fromSlot),
              act.toSide === 'b' ? 'b' : 'a',
              Number(act.toSlot)
            );
          } else if (act.kind === 'exchangeArtifact') {
            next = exchangeHeroArtifact(
              next,
              playerId,
              String(act.heroAId),
              String(act.heroBId),
              act.fromSide === 'b' ? 'b' : 'a',
              act.source === 'equipped' ? 'equipped' : 'backpack',
              Number(act.index),
              act.toSide === 'b' ? 'b' : 'a'
            );
          } else if (act.kind === 'teachSpell') {
            next = teachSpellBetweenHeroes(
              next,
              playerId,
              String(act.teacherHeroId),
              String(act.learnerHeroId),
              act.spellId as SpellId
            );
          } else if (act.kind === 'toggleSleep') {
            next = toggleHeroSleep(next, playerId, String(act.heroId));
          } else if (act.kind === 'visitWell') {
            next = visitWaterWell(
              next,
              playerId,
              String(act.heroId),
              Number(act.q),
              Number(act.r)
            );
          } else if (act.kind === 'castAdventureSpell') {
            next = castAdventureSpell(
              next,
              playerId,
              String(act.heroId),
              act.spellId as AdventureSpellId,
              {
                q: act.q !== undefined ? Number(act.q) : undefined,
                r: act.r !== undefined ? Number(act.r) : undefined,
                castleId: act.castleId !== undefined ? String(act.castleId) : undefined,
              }
            );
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
