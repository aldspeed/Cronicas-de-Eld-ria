import React, { useMemo, useState } from 'react';
import { Save, Play, Download, Upload, ArrowLeft, Trash2 } from 'lucide-react';
import { CREATURES, FACTIONS, MAP_SIZE_PRESETS, createBlankCustomMap } from '../shared/gameData.ts';
import type {
  CustomMapDefinition,
  FactionId,
  MapObjectType,
  TerrainType,
} from '../shared/gameTypes.ts';
import { getHexNeighbors, hexKey, hexPolygonPoints, hexToPixel } from '../shared/hexMath.ts';
import { CreatureArt } from './CreatureArt.tsx';

interface MapEditorProps {
  existingMaps: CustomMapDefinition[];
  onSaveMap: (map: CustomMapDefinition) => Promise<void>;
  onDeleteMap: (mapId: string) => Promise<void>;
  onPlayMap: (map: CustomMapDefinition) => void;
  onBack: () => void;
}

type BrushCategory = 'terrain' | 'castle' | 'hero' | 'object' | 'guard' | 'erase';

const TERRAIN_OPTIONS: { id: TerrainType; label: string; color: string }[] = [
  { id: 'grass', label: 'Planície', color: '#264428' },
  { id: 'road', label: 'Trilha de Terra', color: '#7D603D' },
  { id: 'forest', label: 'Floresta', color: '#17321E' },
  { id: 'sand', label: 'Deserto', color: '#8B7344' },
  { id: 'swamp', label: 'Pântano', color: '#25332A' },
  { id: 'mountain', label: 'Montanha', color: '#3A414A' },
  { id: 'water', label: 'Água', color: '#13314B' },
];

const HEX_SIZE = 28;

export const MapEditor: React.FC<MapEditorProps> = ({
  existingMaps,
  onSaveMap,
  onDeleteMap,
  onPlayMap,
  onBack,
}) => {
  const [map, setMap] = useState<CustomMapDefinition>(() =>
    createBlankCustomMap('Fronteira de Erathia', 120, 120)
  );
  const [category, setCategory] = useState<BrushCategory>('terrain');
  const [selectedTerrain, setSelectedTerrain] = useState<TerrainType>('forest');
  const [brushSize, setBrushSize] = useState<1 | 2>(1);
  const [castleFaction, setCastleFaction] = useState<FactionId>('order');
  const [castleOwner, setCastleOwner] = useState<number | null>(null);
  const [heroSlot, setHeroSlot] = useState<0 | 1>(0);
  const [objectType, setObjectType] = useState<MapObjectType>('mine_gold');
  const [guardCreatureId, setGuardCreatureId] = useState<string>('griffin');
  const [guardCount, setGuardCount] = useState<number>(6);
  const [isPainting, setIsPainting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [viewOffset, setViewOffset] = useState<{ q: number; r: number }>({ q: 0, r: 0 });
  const creatureList = useMemo(() => Object.values(CREATURES), []);

  const applyBrush = (q: number, r: number) => {
    setMap((prev) => {
      const next = {
        ...prev,
        tiles: prev.tiles,
        castles: prev.castles.map((c) => ({ ...c })),
        heroSpawns: prev.heroSpawns.map((h) => ({ ...h })),
        objects: prev.objects.map((o) => ({ ...o })),
      };

      if (category === 'terrain') {
        const targets = [{ q, r }];
        if (brushSize === 2) {
          targets.push(...getHexNeighbors(q, r, next.width, next.height));
        }
        const nextTiles = prev.tiles.slice();
        for (const p of targets) {
          const idx = p.r * next.width + p.q;
          if (nextTiles[idx] && nextTiles[idx].q === p.q && nextTiles[idx].r === p.r) {
            nextTiles[idx] = { ...nextTiles[idx], terrain: selectedTerrain };
          }
        }
        next.tiles = nextTiles;
        return next;
      }

      if (category === 'erase') {
        next.castles = next.castles.filter((c) => !(c.q === q && c.r === r));
        next.objects = next.objects.filter((o) => !(o.q === q && o.r === r));
        return next;
      }

      if (category === 'castle') {
        next.castles = next.castles.filter((c) => !(c.q === q && c.r === r));
        next.objects = next.objects.filter((o) => !(o.q === q && o.r === r));
        next.castles.push({
          id: `c_${Date.now()}_${q}_${r}`,
          name:
            castleFaction === 'order'
              ? 'Steadwick'
              : castleFaction === 'necropolis'
              ? 'Shadowkeep'
              : 'Bracada',
          faction: castleFaction,
          ownerSlot: castleOwner,
          q,
          r,
        });
        return next;
      }

      if (category === 'hero') {
        const existingIdx = next.heroSpawns.findIndex((h) => h.ownerSlot === heroSlot);
        const spawn = {
          ownerSlot: heroSlot,
          name: heroSlot === 0 ? 'Comandante J1' : 'Comandante J2',
          faction: (heroSlot === 0 ? 'order' : 'necropolis') as FactionId,
          q,
          r,
        };
        if (existingIdx >= 0) next.heroSpawns[existingIdx] = spawn;
        else next.heroSpawns.push(spawn);
        return next;
      }

      if (category === 'object') {
        next.objects = next.objects.filter((o) => !(o.q === q && o.r === r));
        const labelMap: Record<MapObjectType, string> = {
          mine_gold: 'Mina de Ouro',
          mine_wood: 'Serraria',
          mine_ore: 'Pedreira',
          mine_mercury: 'Laboratório de Mercúrio',
          mine_sulfur: 'Duna de Enxofre',
          mine_crystal: 'Caverna de Cristal',
          mine_gems: 'Lagoa de Gemas',
          treasure_chest: 'Baú de Tesouro',
          shrine_power: 'Altar Arcano',
          artifact_relic: 'Relíquia Antiga',
          neutral_guard: 'Guardião',
          campfire: 'Acampamento',
          learning_stone: 'Pedra do Saber',
          windmill: 'Moinho de Vento',
          water_wheel: "Roda d'Água",
          arena: 'Arena',
          fountain_youth: 'Fonte da Juventude',
          resource_pile: 'Pilha de Recursos',
        };
        next.objects.push({
          id: `obj_${Date.now()}_${q}_${r}`,
          type: objectType,
          q,
          r,
          ownerId: null,
          goldValue:
            objectType === 'treasure_chest'
              ? 1800
              : objectType === 'water_wheel'
              ? 1000
              : undefined,
          xpValue: objectType === 'treasure_chest' ? 750 : undefined,
          resourceType: objectType === 'resource_pile' ? 'gold' : undefined,
          resourceAmount: objectType === 'resource_pile' ? 750 : undefined,
          statBonus:
            objectType === 'shrine_power'
              ? { spellPower: 2 }
              : objectType === 'artifact_relic'
              ? { attack: 2, defense: 2 }
              : undefined,
          label: labelMap[objectType],
        });
        return next;
      }

      if (category === 'guard') {
        const existingObj = next.objects.find((o) => o.q === q && o.r === r);
        if (existingObj) {
          existingObj.guardedBy = [{ creatureId: guardCreatureId, count: guardCount }];
        } else {
          next.objects.push({
            id: `guard_${Date.now()}_${q}_${r}`,
            type: 'neutral_guard',
            q,
            r,
            guardedBy: [{ creatureId: guardCreatureId, count: guardCount }],
            label: CREATURES[guardCreatureId]?.name || 'Guardião',
          });
        }
        return next;
      }

      return next;
    });
  };

  const handleSizeChange = (w: number, h: number) => {
    setViewOffset({ q: 0, r: 0 });
    setMap((prev) => createBlankCustomMap(prev.name, w, h));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveMap(map);
      setStatusMsg('Mapa salvo com sucesso! Disponível para Solo, Hotseat e Multiplayer Online.');
      setTimeout(() => setStatusMsg(null), 3500);
    } finally {
      setSaving(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(map, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${map.name.toLowerCase().replace(/\s+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as CustomMapDefinition;
        if (parsed && Array.isArray(parsed.tiles) && parsed.width && parsed.height) {
          setMap({ ...parsed, id: `custom_${Date.now()}`, isBuiltIn: false });
          setStatusMsg('Mapa JSON importado!');
        }
      } catch {
        setStatusMsg('Arquivo JSON inválido.');
      }
    };
    reader.readAsText(file);
  };

  const isWindowed = map.width * map.height > 1200;
  const winW = isWindowed ? Math.min(26, map.width) : map.width;
  const winH = isWindowed ? Math.min(18, map.height) : map.height;
  const qStart = Math.max(0, Math.min(map.width - winW, viewOffset.q));
  const rStart = Math.max(0, Math.min(map.height - winH, viewOffset.r));
  const visibleEditorTiles = useMemo(() => {
    if (!isWindowed) return map.tiles;
    const out = [];
    for (let r = rStart; r < rStart + winH; r++) {
      for (let q = qStart; q < qStart + winW; q++) {
        const t = map.tiles[r * map.width + q];
        if (t) out.push(t);
      }
    }
    return out;
  }, [isWindowed, map.tiles, map.width, qStart, rStart, winW, winH]);

  const svgWidth = Math.ceil(HEX_SIZE * Math.sqrt(3) * (winW + 0.7) + 30);
  const svgHeight = Math.ceil(HEX_SIZE * 1.5 * winH + 40);
  const originPx = hexToPixel(qStart, rStart, HEX_SIZE);

  return (
    <div
      className="h-full min-h-[calc(100vh-52px)] flex flex-col bg-[#16100b]"
      onMouseUp={() => setIsPainting(false)}
      onMouseLeave={() => setIsPainting(false)}
    >
      {/* Top Toolbar */}
      <div className="px-4 py-2.5 homm-panel border-b border-[#0d0906] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="homm-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Menu
          </button>
          <input
            type="text"
            value={map.name}
            onChange={(e) => setMap((m) => ({ ...m, name: e.target.value }))}
            className="homm-inset rounded px-3 py-1.5 text-sm font-display font-bold text-[#f7ebd1] w-52 focus:outline-none focus:border-[#d4a948]"
          />
          <select
            value={`${map.width}x${map.height}`}
            onChange={(e) => {
              const [w, h] = e.target.value.split('x').map(Number);
              handleSizeChange(w, h);
            }}
            className="homm-inset rounded px-2.5 py-1.5 text-xs text-[#f0e0bd]"
          >
            {MAP_SIZE_PRESETS.map((p) => (
              <option key={p.id} value={`${p.width}x${p.height}`}>
                {p.label} ({p.width}×{p.height})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {statusMsg && <span className="text-xs text-emerald-300 mr-2">{statusMsg}</span>}
          <label className="homm-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Importar
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={handleExportJson}
            className="homm-btn flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="homm-btn flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Salvando...' : 'Salvar Mapa'}
          </button>
          <button
            type="button"
            onClick={() => onPlayMap(map)}
            className="homm-btn-gold flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            Jogar Mapa
          </button>
        </div>
      </div>

      {/* Main Editor Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Palette */}
        <aside className="w-full lg:w-72 homm-panel border-b lg:border-b-0 lg:border-r border-[#0d0906] p-4 overflow-y-auto space-y-4 shrink-0">
          <div>
            <div className="text-xs font-display font-bold text-[#d4a948] mb-2">Ferramenta de Pincel</div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['terrain', 'Terreno'],
                  ['castle', 'Cidade'],
                  ['hero', 'Herói'],
                  ['object', 'Objeto'],
                  ['guard', 'Criatura'],
                  ['erase', 'Apagar'],
                ] as [BrushCategory, string][]
              ).map(([cat, label]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`py-1.5 px-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    category === cat ? 'homm-btn-gold' : 'homm-btn'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {category === 'terrain' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#c9b796]">Tamanho do Pincel</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => setBrushSize(1)}
                    className={`px-2.5 py-1 text-xs cursor-pointer ${
                      brushSize === 1 ? 'homm-btn-gold' : 'homm-btn'
                    }`}
                  >
                    1 Hex
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrushSize(2)}
                    className={`px-2.5 py-1 text-xs cursor-pointer ${
                      brushSize === 2 ? 'homm-btn-gold' : 'homm-btn'
                    }`}
                  >
                    Área (7)
                  </button>
                </div>
              </div>
              <div className="space-y-1.5">
                {TERRAIN_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTerrain(t.id)}
                    className={`w-full flex items-center gap-2.5 p-2 rounded border text-xs text-left cursor-pointer ${
                      selectedTerrain === t.id
                        ? 'bg-[#46311d] border-[#d4a948] text-[#fff3d1]'
                        : 'homm-inset text-[#d7c6a8] hover:border-[#8a6a42]'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded border border-white/20 shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {category === 'castle' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#c9b796] mb-1">Facção da Cidade</label>
                <select
                  value={castleFaction}
                  onChange={(e) => setCastleFaction(e.target.value as FactionId)}
                  className="w-full homm-inset rounded px-2.5 py-2 text-[#f7ebd1]"
                >
                  {Object.values(FACTIONS).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#c9b796] mb-1">Dono Inicial</label>
                <select
                  value={castleOwner === null ? 'null' : String(castleOwner)}
                  onChange={(e) =>
                    setCastleOwner(e.target.value === 'null' ? null : Number(e.target.value))
                  }
                  className="w-full homm-inset rounded px-2.5 py-2 text-[#f7ebd1]"
                >
                  <option value="0">Jogador 1 (Azul)</option>
                  <option value="1">Jogador 2 / IA (Vermelho)</option>
                  <option value="null">Neutro (Conquistável)</option>
                </select>
              </div>
            </div>
          )}

          {category === 'hero' && (
            <div className="space-y-2 text-xs">
              <label className="block text-[#c9b796]">Posição Inicial do Herói</label>
              <button
                type="button"
                onClick={() => setHeroSlot(0)}
                className={`w-full p-2.5 rounded border text-left cursor-pointer ${
                  heroSlot === 0
                    ? 'bg-blue-950/70 border-blue-400 text-[#fff3d1]'
                    : 'homm-inset text-[#d7c6a8]'
                }`}
              >
                Herói Inicial — Jogador 1
              </button>
              <button
                type="button"
                onClick={() => setHeroSlot(1)}
                className={`w-full p-2.5 rounded border text-left cursor-pointer ${
                  heroSlot === 1
                    ? 'bg-rose-950/70 border-rose-400 text-[#fff3d1]'
                    : 'homm-inset text-[#d7c6a8]'
                }`}
              >
                Herói Inicial — Jogador 2 / IA
              </button>
            </div>
          )}

          {category === 'object' && (
            <div className="space-y-1.5 text-xs">
              {(
                [
                  ['mine_gold', 'Mina de Ouro (+1.000/dia)'],
                  ['mine_wood', 'Serraria (+2 Madeira/dia)'],
                  ['mine_ore', 'Pedreira (+2 Minério/dia)'],
                  ['mine_mercury', 'Mercúrio (+1/dia)'],
                  ['mine_sulfur', 'Enxofre (+1/dia)'],
                  ['mine_crystal', 'Cristal (+1/dia)'],
                  ['mine_gems', 'Gemas (+1/dia)'],
                  ['treasure_chest', 'Baú de Tesouro'],
                  ['resource_pile', 'Pilha de Recursos'],
                  ['campfire', 'Acampamento'],
                  ['windmill', 'Moinho de Vento (Semanal)'],
                  ['water_wheel', "Roda d'Água (Ouro Semanal)"],
                  ['arena', 'Arena (+2 ATQ/DEF)'],
                  ['fountain_youth', 'Fonte da Juventude'],
                  ['learning_stone', 'Pedra do Saber'],
                  ['shrine_power', 'Altar Arcano (+Poder)'],
                  ['artifact_relic', 'Relíquia (+Artefato)'],
                ] as [MapObjectType, string][]
              ).map(([t, label]) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setObjectType(t)}
                  className={`w-full p-2 rounded border text-left cursor-pointer ${
                    objectType === t
                      ? 'bg-[#46311d] border-[#d4a948] text-[#fff3d1]'
                      : 'homm-inset text-[#d7c6a8] hover:border-[#8a6a42]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {category === 'guard' && (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#c9b796] mb-1">Criatura Guardiã</label>
                <select
                  value={guardCreatureId}
                  onChange={(e) => setGuardCreatureId(e.target.value)}
                  className="w-full homm-inset rounded px-2.5 py-2 text-[#f7ebd1]"
                >
                  {creatureList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.isLegendary ? '(Lendária)' : `(Nv.${c.tier})`}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#c9b796] mb-1">Quantidade: {guardCount}</label>
                <input
                  type="range"
                  min={1}
                  max={50}
                  value={guardCount}
                  onChange={(e) => setGuardCount(Number(e.target.value))}
                  className="w-full accent-[#d4a948]"
                />
              </div>
              <p className="text-[11px] text-[#b8a586]">
                Dica: Clique sobre uma mina, baú ou hexágono vazio para posicionar guardiões.
              </p>
            </div>
          )}

          {/* Saved Custom Maps List */}
          <div className="pt-3 border-t border-[#5a4128] space-y-2">
            <div className="text-xs font-display font-bold text-[#d4a948]">Mapas Salvos</div>
            {existingMaps
              .filter((m) => !m.isBuiltIn)
              .map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-2 rounded homm-inset text-xs"
                >
                  <button
                    type="button"
                    onClick={() => setMap(JSON.parse(JSON.stringify(m)))}
                    className="text-left text-[#f0e0bd] hover:text-[#ffd66b] truncate flex-1 cursor-pointer"
                  >
                    {m.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMap(m.id)}
                    className="text-[#9e8a6b] hover:text-rose-400 p-1 cursor-pointer"
                    aria-label="Excluir mapa"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
          </div>
        </aside>

        {/* Hex Canvas (window-culled automatically on large 120x120–600x600 maps) */}
        <div className="flex-1 flex flex-col overflow-hidden bg-[#120c08]">
          {isWindowed && (
            <div className="px-4 py-1.5 bg-[#1B120B] border-b border-[#5a4128] flex flex-wrap items-center justify-between gap-2 text-xs text-[#E5D3AD]">
              <span>
                Região visível: Colunas {qStart}–{qStart + winW - 1} / Linhas {rStart}–{rStart + winH - 1} (de {map.width}×{map.height})
              </span>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setViewOffset((v) => ({ q: Math.max(0, v.q - 10), r: v.r }))} className="homm-btn px-2 py-0.5 cursor-pointer">←</button>
                <button type="button" onClick={() => setViewOffset((v) => ({ q: Math.min(map.width - winW, v.q + 10), r: v.r }))} className="homm-btn px-2 py-0.5 cursor-pointer">→</button>
                <button type="button" onClick={() => setViewOffset((v) => ({ q: v.q, r: Math.max(0, v.r - 8) }))} className="homm-btn px-2 py-0.5 cursor-pointer">↑</button>
                <button type="button" onClick={() => setViewOffset((v) => ({ q: v.q, r: Math.min(map.height - winH, v.r + 8) }))} className="homm-btn px-2 py-0.5 cursor-pointer">↓</button>
                <button type="button" onClick={() => setViewOffset({ q: Math.floor(map.width / 2 - winW / 2), r: Math.floor(map.height / 2 - winH / 2) })} className="homm-btn px-2.5 py-0.5 cursor-pointer">Centro</button>
              </div>
            </div>
          )}
          <div className="flex-1 overflow-auto flex items-center justify-center p-4">
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`${originPx.x - 40} ${originPx.y - 36} ${svgWidth} ${svgHeight}`}
            className="select-none"
          >
            {visibleEditorTiles.map((tile) => {
              const { x, y } = hexToPixel(tile.q, tile.r, HEX_SIZE);
              const fill = TERRAIN_OPTIONS.find((t) => t.id === tile.terrain)?.color || '#264428';
              const castle = map.castles.find((c) => c.q === tile.q && c.r === tile.r);
              const spawn = map.heroSpawns.find((h) => h.q === tile.q && h.r === tile.r);
              const obj = map.objects.find((o) => o.q === tile.q && o.r === tile.r);

              return (
                <g
                  key={hexKey(tile.q, tile.r)}
                  onMouseDown={() => {
                    setIsPainting(true);
                    applyBrush(tile.q, tile.r);
                  }}
                  onMouseEnter={() => {
                    if (isPainting && category === 'terrain') {
                      applyBrush(tile.q, tile.r);
                    }
                  }}
                  className="cursor-crosshair"
                >
                  <polygon
                    points={hexPolygonPoints(x, y, HEX_SIZE - 0.6)}
                    fill={fill}
                    stroke="#1E293B"
                    strokeWidth="0.9"
                  />

                  {castle && (
                    <rect
                      x={x - 10}
                      y={y - 10}
                      width="20"
                      height="20"
                      rx="3"
                      fill={
                        castle.ownerSlot === 0
                          ? '#3B82F6'
                          : castle.ownerSlot === 1
                          ? '#EF4444'
                          : '#94A3B8'
                      }
                      stroke="#FFF"
                      strokeWidth="1.5"
                    />
                  )}

                  {spawn && (
                    <circle
                      cx={x}
                      cy={y}
                      r="10"
                      fill={spawn.ownerSlot === 0 ? '#1D4ED8' : '#B91C1C'}
                      stroke="#FACC15"
                      strokeWidth="2"
                    />
                  )}

                  {obj && !obj.guardedBy && (
                    <circle
                      cx={x}
                      cy={y}
                      r="7"
                      fill="#F59E0B"
                      stroke="#0F172A"
                      strokeWidth="1.5"
                    />
                  )}

                  {obj?.guardedBy && obj.guardedBy[0] && (
                    <foreignObject x={x - 12} y={y - 12} width="24" height="24" pointerEvents="none">
                      <CreatureArt creatureId={obj.guardedBy[0].creatureId} size={24} />
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
