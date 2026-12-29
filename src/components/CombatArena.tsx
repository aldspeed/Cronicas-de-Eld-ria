import React, { useEffect, useMemo, useState } from 'react';
import {
  Shield,
  Clock,
  Sparkles,
  Flag,
  Zap,
  Crosshair,
  Castle as CastleIcon,
  Crown,
  Skull,
  Wrench,
  ScrollText,
  X,
} from 'lucide-react';
import { CREATURES, getCreatureEffectiveDef, getSpellEffectInfo, SPELLS, WAR_MACHINES } from '../shared/gameData.ts';
import {
  computeUnitSpeed,
  estimateAttackDamage,
  getCombatOccupiedSet,
  getCombatUnitPath,
  hasRangedPenalty,
  isUnitAdjacentToEnemy,
} from '../shared/gameEngine.ts';
import type {
  CombatUnit,
  CreatureAbility,
  GameState,
  SpellId,
  WarMachineId,
} from '../shared/gameTypes.ts';
import {
  getCombatReachableHexes,
  hexDistance,
  hexKey,
  hexToPixel,
} from '../shared/hexMath.ts';
import { ArticulatedSvgSprite, CreatureArt, HeroPortrait, SpellIcon, SvgSprite } from './CreatureArt.tsx';
import { ScrollNoticeFrame } from './ScrollNoticeModal.tsx';
import { BATTLE_ANIM_SCALE, type GameSpeed } from '../utils/gameStorage.ts';

interface CombatArenaProps {
  state: GameState;
  viewingPlayerId: string;
  onCombatAction: (
    action:
      | { type: 'move'; q: number; r: number }
      | { type: 'attack'; targetUid: string; fromQ?: number; fromR?: number }
      | { type: 'defend' }
      | { type: 'wait' }
      | { type: 'spell'; spellId: SpellId; targetUid?: string; targetQ?: number; targetR?: number }
      | { type: 'retreat' }
  ) => void;
  onAutoCombat: () => void;
  onCloseCombat: () => void;
  battleSpeed?: GameSpeed;
}

const COMBAT_HEX_SIZE = 34;
const PERSP_Y = 0.62;

function combatHexPos(q: number, r: number): { x: number; y: number } {
  const p = hexToPixel(q, r, COMBAT_HEX_SIZE);
  return { x: p.x, y: p.y * PERSP_Y };
}

function flatHexPoints(cx: number, cy: number, radius: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(
      `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle) * PERSP_Y).toFixed(1)}`
    );
  }
  return pts.join(' ');
}

const ABILITY_SHORT: Record<CreatureAbility, string> = {
  flying: 'Voador',
  ranged: 'Atirador',
  double_strike: '2x Ataque',
  no_retaliation: 'Sem Retal.',
  unlimited_retaliation: 'Retal. Inf.',
  life_drain: 'Drena Vida',
  magic_resist: 'Res. Mágica',
  fear_decay: 'Pavor',
  jousting: 'Investida',
  death_stare: 'Olhar Mortal',
};

const WM_SHORT: Record<WarMachineId, string> = {
  ballista: 'Balista',
  ammo_cart: 'Munição',
  first_aid_tent: 'Tenda',
};

function buildJaggedPolyline(
  pts: { x: number; y: number }[],
  seedStr: string
): string {
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) % 9973;
  }
  const out: string[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    out.push(`${a.x.toFixed(1)},${a.y.toFixed(1)}`);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const segments = 3;
    for (let s = 1; s < segments; s++) {
      const t = s / segments;
      const hash = Math.sin((seed + i * 17 + s * 31) * 12.9898) * 43758.5453;
      const jitter = ((hash - Math.floor(hash)) * 2 - 1) * 14;
      out.push(
        `${(a.x + dx * t + nx * jitter).toFixed(1)},${(a.y + dy * t + ny * jitter).toFixed(1)}`
      );
    }
  }
  if (pts.length > 0) {
    const last = pts[pts.length - 1];
    out.push(`${last.x.toFixed(1)},${last.y.toFixed(1)}`);
  }
  return out.join(' ');
}

export const CombatArena: React.FC<CombatArenaProps> = ({
  state,
  viewingPlayerId,
  onCombatAction,
  onAutoCombat,
  onCloseCombat,
  battleSpeed = 'normal',
}) => {
  const combat = state.combat;
  const [selectedSpell, setSelectedSpell] = useState<SpellId | null>(null);
  const [spellDrawerOpen, setSpellDrawerOpen] = useState(false);
  const [hoveredHex, setHoveredHex] = useState<{ q: number; r: number } | null>(null);
  const [preferredApproach, setPreferredApproach] = useState<{ targetUid: string; q: number; r: number } | null>(null);
  const combatSvgRef = React.useRef<SVGSVGElement | null>(null);
  const [inspectedUnitUid, setInspectedUnitUid] = useState<string | null>(null);
  const [battleLogOpen, setBattleLogOpen] = useState(false);
  const [highlightedUnitUid, setHighlightedUnitUid] = useState<string | null>(null);
  const [bgError, setBgError] = useState(false);
  const [battleZoom, setBattleZoom] = useState<number>(1);
  const [unitAnimPos, setUnitAnimPos] = useState<Record<string, { x: number; y: number }>>({});
  const [movingUnitIds, setMovingUnitIds] = useState<Set<string>>(() => new Set());
  const [battleDust, setBattleDust] = useState<{ id: string; x: number; y: number; dx: number }[]>([]);
  const [shakeNonce, setShakeNonce] = useState<number>(0);
  const [settledFxId, setSettledFxId] = useState<string | null>(null);
  const [settledCombatEndId, setSettledCombatEndId] = useState<string | null>(null);
  const [impactDelayMs, setImpactDelayMs] = useState<number>(280);
  const [attackLaunchReadyId, setAttackLaunchReadyId] = useState<string | null>(null);
  const unitPrevGridRef = React.useRef<Map<string, { q: number; r: number }>>(new Map());
  const unitCurrPosRef = React.useRef<Map<string, { x: number; y: number }>>(new Map());
  const unitMoveFlipRef = React.useRef<Map<string, boolean>>(new Map());
  const unitAnimsRef = React.useRef<
    Map<
      string,
      {
        waypoints: { x: number; y: number }[];
        start: number;
        dur: number;
        flying: boolean;
      }
    >
  >(new Map());
  const unitAnimRafRef = React.useRef<number | null>(null);
  const unitMoveTimersRef = React.useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const impactTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const launchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const combatEndTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastFxIdSeenRef = React.useRef<string | null>(null);
  const lastCombatIdRef = React.useRef<string | null>(null);
  const preHitUnitsRef = React.useRef<Map<string, CombatUnit>>(new Map());
  const latestUnitsSnapshotRef = React.useRef<Map<string, CombatUnit>>(new Map());
  const prevFxIdRef = React.useRef<string | null>(null);
  const pinchStartRef = React.useRef<{ dist: number; zoom: number } | null>(null);
  const battleScrollRef = React.useRef<HTMLDivElement | null>(null);
  const battleDragRef = React.useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollL: number;
    scrollT: number;
    moved: boolean;
  }>({ active: false, startX: 0, startY: 0, scrollL: 0, scrollT: 0, moved: false });

  const activeUnit = useMemo(
    () => combat?.units.find((u) => u.uid === combat.activeUnitUid && u.count > 0) || null,
    [combat]
  );

  const atkHero = useMemo(
    () => (combat ? state.heroes.find((h) => h.id === combat.attackerHeroId) : undefined),
    [combat, state.heroes]
  );
  const defHero = useMemo(
    () =>
      combat && combat.defenderHeroId
        ? state.heroes.find((h) => h.id === combat.defenderHeroId)
        : undefined,
    [combat, state.heroes]
  );
  const defCastle = useMemo(
    () =>
      combat && combat.targetCastleId
        ? state.castles.find((c) => c.id === combat.targetCastleId)
        : undefined,
    [combat, state.castles]
  );

  const battlefieldBg = useMemo(() => {
    if (!combat) return '/src/assets/images/homm_battle_meadow_1797862650259.jpg';
    if (combat.isSiege) return '/src/assets/images/battle_siege_backdrop_1797627975956.jpg';
    if (combat.terrain === 'sand') return '/src/assets/images/homm_battle_desert_1797862650538.jpg';
    if (combat.terrain === 'swamp') return '/src/assets/images/battle_swamp_backdrop_1797628606647.jpg';
    if (
      combat.terrain === 'mountain' ||
      defHero?.faction === 'arcane' ||
      defCastle?.faction === 'arcane'
    ) {
      return '/src/assets/images/battle_snow_backdrop_1797628627501.jpg';
    }
    return '/src/assets/images/homm_battle_meadow_1797862650259.jpg';
  }, [combat, defHero, defCastle]);

  useEffect(() => {
    setBgError(false);
  }, [battlefieldBg]);

  const isPlayerTurn = Boolean(
    combat &&
      combat.status === 'active' &&
      activeUnit &&
      activeUnit.ownerId === viewingPlayerId
  );

  const activeHero = activeUnit?.side === 'attacker' ? atkHero : defHero;

  const reachableHexes = useMemo(() => {
    if (!combat || !activeUnit || !isPlayerTurn || selectedSpell) return new Map();
    const def = CREATURES[activeUnit.creatureId];
    const occupied = getCombatOccupiedSet(combat, activeUnit.uid);
    return getCombatReachableHexes(
      activeUnit.q,
      activeUnit.r,
      computeUnitSpeed(activeUnit),
      def.abilities.includes('flying'),
      combat.width,
      combat.height,
      occupied
    );
  }, [combat, activeUnit, isPlayerTurn, selectedSpell]);

  const attackableUnitIds = useMemo(() => {
    const ids = new Set<string>();
    if (!combat || !activeUnit || !isPlayerTurn || selectedSpell) return ids;
    const def = CREATURES[activeUnit.creatureId];
    const isRanged = def.abilities.includes('ranged') && activeUnit.shotsLeft > 0;
    const engaged = isUnitAdjacentToEnemy(combat, activeUnit);

    for (const enemy of combat.units) {
      if (enemy.count <= 0 || enemy.side === activeUnit.side) continue;
      if (isRanged && !engaged) {
        ids.add(enemy.uid);
        continue;
      }
      if (hexDistance(activeUnit.q, activeUnit.r, enemy.q, enemy.r) <= 1) {
        ids.add(enemy.uid);
        continue;
      }
      for (const [, hex] of reachableHexes) {
        if (hexDistance(hex.q, hex.r, enemy.q, enemy.r) <= 1) {
          ids.add(enemy.uid);
          break;
        }
      }
    }
    return ids;
  }, [combat, activeUnit, isPlayerTurn, selectedSpell, reachableHexes]);

  const hoveredUnit = useMemo(() => {
    if (!combat || !hoveredHex) return undefined;
    return combat.units.find((u) => u.count > 0 && u.q === hoveredHex.q && u.r === hoveredHex.r);
  }, [combat, hoveredHex]);

  const isActiveRangedShot = Boolean(
    combat &&
      activeUnit &&
      CREATURES[activeUnit.creatureId].abilities.includes('ranged') &&
      activeUnit.shotsLeft > 0 &&
      !isUnitAdjacentToEnemy(combat, activeUnit)
  );

  // All reachable adjacent cells around a hovered melee-attackable enemy (player chooses exact flanking cell)
  const attackApproachCandidates = useMemo(() => {
    if (
      !combat ||
      !activeUnit ||
      !hoveredUnit ||
      hoveredUnit.side === activeUnit.side ||
      !attackableUnitIds.has(hoveredUnit.uid) ||
      isActiveRangedShot
    ) {
      return [] as { q: number; r: number; dist: number; isMoat: boolean; isCurrent: boolean }[];
    }

    const candidates: { q: number; r: number; dist: number; isMoat: boolean; isCurrent: boolean }[] = [];
    const seen = new Set<string>();

    if (hexDistance(activeUnit.q, activeUnit.r, hoveredUnit.q, hoveredUnit.r) === 1) {
      const k = hexKey(activeUnit.q, activeUnit.r);
      seen.add(k);
      candidates.push({
        q: activeUnit.q,
        r: activeUnit.r,
        dist: 0,
        isMoat: false,
        isCurrent: true,
      });
    }

    for (const [, hex] of reachableHexes) {
      if (hexDistance(hex.q, hex.r, hoveredUnit.q, hoveredUnit.r) === 1) {
        const k = hexKey(hex.q, hex.r);
        if (seen.has(k)) continue;
        seen.add(k);
        const isMoat = combat.obstacles.some(
          (o) => o.kind === 'moat' && o.q === hex.q && o.r === hex.r
        );
        candidates.push({
          q: hex.q,
          r: hex.r,
          dist: hexDistance(activeUnit.q, activeUnit.r, hex.q, hex.r),
          isMoat,
          isCurrent: false,
        });
      }
    }

    candidates.sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (a.isMoat !== b.isMoat) return a.isMoat ? 1 : -1;
      return a.dist - b.dist;
    });
    return candidates;
  }, [combat, activeUnit, hoveredUnit, attackableUnitIds, isActiveRangedShot, reachableHexes]);

  // Selected reachable adjacent hex for directional melee attack + charge path preview
  const plannedAttackFromHex = useMemo(() => {
    if (!hoveredUnit || attackApproachCandidates.length === 0) return null;
    if (
      preferredApproach &&
      preferredApproach.targetUid === hoveredUnit.uid &&
      attackApproachCandidates.some((c) => c.q === preferredApproach.q && c.r === preferredApproach.r)
    ) {
      return { q: preferredApproach.q, r: preferredApproach.r };
    }
    return { q: attackApproachCandidates[0].q, r: attackApproachCandidates[0].r };
  }, [hoveredUnit, attackApproachCandidates, preferredApproach]);

  const handleCombatSvgMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!hoveredUnit || attackApproachCandidates.length <= 1 || !combatSvgRef.current) return;
    const svg = combatSvgRef.current;
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());

    const enemyCenter = combatHexPos(hoveredUnit.q, hoveredUnit.r);
    const dx = svgPt.x - enemyCenter.x;
    const dy = svgPt.y - enemyCenter.y;
    const cursorDist = Math.hypot(dx, dy);

    if (cursorDist < 6) {
      return;
    }

    const cursorAngle = Math.atan2(dy, dx);
    let best = attackApproachCandidates[0];
    let bestDiff = Infinity;
    for (const cand of attackApproachCandidates) {
      const cPos = combatHexPos(cand.q, cand.r);
      const cAngle = Math.atan2(cPos.y - enemyCenter.y, cPos.x - enemyCenter.x);
      let diff = Math.abs(cAngle - cursorAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < bestDiff) {
        bestDiff = diff;
        best = cand;
      }
    }

    setPreferredApproach((prev) =>
      prev && prev.targetUid === hoveredUnit.uid && prev.q === best.q && prev.r === best.r
        ? prev
        : { targetUid: hoveredUnit.uid, q: best.q, r: best.r }
    );
  };

  const previewPath = useMemo(() => {
    if (!combat || !activeUnit || !isPlayerTurn || selectedSpell) return [];
    if (plannedAttackFromHex) {
      if (plannedAttackFromHex.q === activeUnit.q && plannedAttackFromHex.r === activeUnit.r) {
        return [];
      }
      return getCombatUnitPath(
        combat,
        activeUnit,
        plannedAttackFromHex.q,
        plannedAttackFromHex.r
      );
    }
    if (hoveredHex && !hoveredUnit && reachableHexes.has(hexKey(hoveredHex.q, hoveredHex.r))) {
      return getCombatUnitPath(combat, activeUnit, hoveredHex.q, hoveredHex.r);
    }
    return [];
  }, [
    combat,
    activeUnit,
    isPlayerTurn,
    selectedSpell,
    plannedAttackFromHex,
    hoveredHex,
    hoveredUnit,
    reachableHexes,
  ]);

  // Smooth 60fps hex-by-hex walking / soaring animation (avoids walking straight through obstacles)
  useEffect(() => {
    if (!combat) {
      unitPrevGridRef.current.clear();
      unitCurrPosRef.current.clear();
      unitMoveFlipRef.current.clear();
      unitAnimsRef.current.clear();
      return;
    }

    const now = performance.now();
    const stepped: string[] = [];
    const newDust: { id: string; x: number; y: number; dx: number }[] = [];

    for (const u of combat.units) {
      if (u.count <= 0) continue;
      const targetPos = combatHexPos(u.q, u.r);
      const prev = unitPrevGridRef.current.get(u.uid);
      if (!prev) {
        unitPrevGridRef.current.set(u.uid, { q: u.q, r: u.r });
        unitCurrPosRef.current.set(u.uid, targetPos);
        continue;
      }
      if (prev.q !== u.q || prev.r !== u.r) {
        const oldPos = unitCurrPosRef.current.get(u.uid) || combatHexPos(prev.q, prev.r);
        const flying = CREATURES[u.creatureId].abilities.includes('flying');
        let waypoints: { x: number; y: number }[] = [oldPos, targetPos];
        if (!flying) {
          const fakeStartUnit: CombatUnit = { ...u, q: prev.q, r: prev.r };
          const hexPath = getCombatUnitPath(combat, fakeStartUnit, u.q, u.r);
          if (hexPath.length > 0) {
            waypoints = [oldPos, ...hexPath.map((hp) => combatHexPos(hp.q, hp.r))];
          }
        }
        let totalLen = 0;
        for (let i = 1; i < waypoints.length; i++) {
          totalLen += Math.hypot(waypoints[i].x - waypoints[i - 1].x, waypoints[i].y - waypoints[i - 1].y);
        }
        const speedScale = BATTLE_ANIM_SCALE[battleSpeed] ?? 1;
        const dur = flying
          ? Math.max(60, Math.round(Math.min(540, Math.max(360, totalLen * 1.45)) * speedScale))
          : Math.max(55, Math.round(Math.min(720, Math.max(280, totalLen * 2.2)) * speedScale));
        unitPrevGridRef.current.set(u.uid, { q: u.q, r: u.r });
        unitAnimsRef.current.set(u.uid, {
          waypoints,
          start: now,
          dur,
          flying,
        });
        const dxTotal = targetPos.x - oldPos.x;
        if (Math.abs(dxTotal) > 4) {
          unitMoveFlipRef.current.set(u.uid, dxTotal < 0);
        }
        stepped.push(u.uid);

        if (!flying) {
          const stamp = `${u.uid}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
          const sampleCount = Math.min(4, waypoints.length - 1);
          for (let s = 0; s < sampleCount; s++) {
            const pA = waypoints[s];
            const pB = waypoints[s + 1];
            const dir = pB.x < pA.x ? 1 : -1;
            newDust.push({
              id: `${stamp}_${s}`,
              x: (pA.x + pB.x) / 2 + dir * 4,
              y: (pA.y + pB.y) / 2 + 10,
              dx: dir * (10 + s * 3),
            });
          }
        }
      }
    }

    if (unitAnimsRef.current.size > 0 && unitAnimRafRef.current === null) {
      const tick = (ts: number) => {
        const snap: Record<string, { x: number; y: number }> = {};
        unitAnimsRef.current.forEach((anim, uid) => {
          const rawT = Math.min(1, (ts - anim.start) / anim.dur);
          const pts = anim.waypoints;
          let x = pts[pts.length - 1].x;
          let y = pts[pts.length - 1].y;
          if (anim.flying) {
            const ease = 1 - Math.pow(1 - rawT, 3);
            const p0 = pts[0];
            const p1 = pts[pts.length - 1];
            x = p0.x + (p1.x - p0.x) * ease;
            y = p0.y + (p1.y - p0.y) * ease - Math.sin(rawT * Math.PI) * 34;
            if (Math.abs(p1.x - p0.x) > 4) unitMoveFlipRef.current.set(uid, p1.x < p0.x);
          } else if (pts.length >= 2) {
            const ease =
              rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) / 2;
            const segCount = pts.length - 1;
            const scaled = Math.min(segCount - 0.0001, ease * segCount);
            const segIdx = Math.floor(scaled);
            const localT = scaled - segIdx;
            const pA = pts[segIdx];
            const pB = pts[segIdx + 1];
            x = pA.x + (pB.x - pA.x) * localT;
            y = pA.y + (pB.y - pA.y) * localT;
            if (Math.abs(pB.x - pA.x) > 3) unitMoveFlipRef.current.set(uid, pB.x < pA.x);
          }
          unitCurrPosRef.current.set(uid, { x, y });
          if (rawT < 1) {
            snap[uid] = { x, y };
          } else {
            unitAnimsRef.current.delete(uid);
          }
        });
        setUnitAnimPos(snap);
        if (unitAnimsRef.current.size > 0) {
          unitAnimRafRef.current = requestAnimationFrame(tick);
        } else {
          unitAnimRafRef.current = null;
        }
      };
      unitAnimRafRef.current = requestAnimationFrame(tick);
    }

    if (stepped.length > 0) {
      setMovingUnitIds((curr) => {
        const next = new Set(curr);
        for (const uid of stepped) next.add(uid);
        return next;
      });
      for (const uid of stepped) {
        const oldTimer = unitMoveTimersRef.current.get(uid);
        if (oldTimer) clearTimeout(oldTimer);
        const anim = unitAnimsRef.current.get(uid);
        const waitMs = (anim?.dur || 420) + 40;
        const timer = setTimeout(() => {
          unitMoveFlipRef.current.delete(uid);
          setMovingUnitIds((curr) => {
            if (!curr.has(uid)) return curr;
            const next = new Set(curr);
            next.delete(uid);
            return next;
          });
          unitMoveTimersRef.current.delete(uid);
        }, waitMs);
        unitMoveTimersRef.current.set(uid, timer);
      }
    }

    if (newDust.length > 0) {
      setBattleDust((curr) => [...curr.slice(-20), ...newDust]);
      const ids = new Set(newDust.map((d) => d.id));
      setTimeout(() => {
        setBattleDust((curr) => curr.filter((p) => !ids.has(p.id)));
      }, 520);
    }
  }, [combat, battleSpeed]);

  // Determine whether the latest visual event is an attack/spell whose damage must wait until impact
  const latestFx = combat?.lastVisualEvent ?? null;
  const isRangedLikeFx = Boolean(
    latestFx &&
      (latestFx.kind === 'ranged' ||
        latestFx.kind === 'tower' ||
        (latestFx.kind === 'luck' &&
          latestFx.fromQ !== undefined &&
          latestFx.fromR !== undefined &&
          hexDistance(latestFx.fromQ, latestFx.fromR, latestFx.targetQ, latestFx.targetR) > 1))
  );
  const isMeleeLikeFx = Boolean(
    latestFx &&
      latestFx.fromQ !== undefined &&
      latestFx.fromR !== undefined &&
      (latestFx.kind === 'damage' ||
        (latestFx.kind === 'luck' &&
          hexDistance(latestFx.fromQ, latestFx.fromR, latestFx.targetQ, latestFx.targetR) <= 1))
  );
  const isDelayedImpactFx = Boolean(
    latestFx &&
      (isRangedLikeFx ||
        isMeleeLikeFx ||
        latestFx.kind === 'spell' ||
        latestFx.kind === 'chain' ||
        latestFx.kind === 'fireball' ||
        latestFx.kind === 'siege_wall')
  );

  // Two-phase attack choreography:
  // Snapshot pre-hit units synchronously during render so the target NEVER flashes reduced HP or disappears before the arrow/strike lands.
  if (combat && combat.id !== lastCombatIdRef.current) {
    lastCombatIdRef.current = combat.id;
    lastFxIdSeenRef.current = combat.lastVisualEvent?.id ?? null;
    const initMap = new Map<string, CombatUnit>();
    for (const u of combat.units) initMap.set(u.uid, { ...u });
    preHitUnitsRef.current = initMap;
    latestUnitsSnapshotRef.current = new Map(initMap);
  } else if (combat && latestFx && latestFx.id !== lastFxIdSeenRef.current) {
    lastFxIdSeenRef.current = latestFx.id;
    if (isDelayedImpactFx && latestUnitsSnapshotRef.current.size > 0) {
      preHitUnitsRef.current = new Map(latestUnitsSnapshotRef.current);
    } else {
      const syncMap = new Map<string, CombatUnit>();
      for (const u of combat.units) syncMap.set(u.uid, { ...u });
      preHitUnitsRef.current = syncMap;
    }
  }

  const impactPending = Boolean(
    combat &&
      isDelayedImpactFx &&
      latestFx &&
      settledFxId !== latestFx.id &&
      preHitUnitsRef.current.size > 0
  );

  // Schedule flight/swing -> impact reveal (HP drop, shake, sparks, floating damage, and final victory scroll)
  useEffect(() => {
    if (impactTimerRef.current) clearTimeout(impactTimerRef.current);
    if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
    if (combatEndTimerRef.current) clearTimeout(combatEndTimerRef.current);

    if (!combat) {
      preHitUnitsRef.current.clear();
      latestUnitsSnapshotRef.current.clear();
      setSettledFxId(null);
      setSettledCombatEndId(null);
      setAttackLaunchReadyId(null);
      return;
    }

    const speedScale = BATTLE_ANIM_SCALE[battleSpeed] ?? 1;

    if (!latestFx || !isDelayedImpactFx) {
      const snap = new Map<string, CombatUnit>();
      for (const u of combat.units) snap.set(u.uid, { ...u });
      latestUnitsSnapshotRef.current = snap;
      preHitUnitsRef.current = new Map(snap);
      if (latestFx) setSettledFxId(latestFx.id);
      if (combat.status !== 'active') {
        setSettledCombatEndId(combat.id);
      }
      return;
    }

    if (settledFxId === latestFx.id) {
      const snap = new Map<string, CombatUnit>();
      for (const u of combat.units) snap.set(u.uid, { ...u });
      latestUnitsSnapshotRef.current = snap;
      preHitUnitsRef.current = new Map(snap);
      if (combat.status !== 'active' && settledCombatEndId !== combat.id) {
        combatEndTimerRef.current = setTimeout(() => {
          setSettledCombatEndId(combat.id);
        }, Math.max(220, Math.round(520 * speedScale)));
      }
      return;
    }

    // Check if the melee attacker also walked during this same action so the lunge waits until arrival
    let walkWaitMs = 0;
    if (isMeleeLikeFx && latestFx.fromQ !== undefined && latestFx.fromR !== undefined) {
      const attackerUnit = combat.units.find(
        (u) => u.q === latestFx.fromQ && u.r === latestFx.fromR && u.count > 0
      );
      if (attackerUnit) {
        const anim = unitAnimsRef.current.get(attackerUnit.uid);
        if (anim) {
          walkWaitMs = Math.max(0, Math.round(anim.dur - (performance.now() - anim.start)));
        }
      }
    }

    const flightMs = isRangedLikeFx
      ? Math.max(120, Math.round(360 * speedScale))
      : latestFx.kind === 'siege_wall'
      ? Math.max(140, Math.round(390 * speedScale))
      : latestFx.kind === 'fireball'
      ? Math.max(110, Math.round(280 * speedScale))
      : latestFx.kind === 'chain' || latestFx.kind === 'spell'
      ? Math.max(100, Math.round(260 * speedScale))
      : Math.max(95, Math.round(240 * speedScale));

    setImpactDelayMs(flightMs);

    if (walkWaitMs > 20) {
      setAttackLaunchReadyId(null);
      launchTimerRef.current = setTimeout(() => {
        setAttackLaunchReadyId(latestFx.id);
      }, walkWaitMs);
    } else {
      setAttackLaunchReadyId(latestFx.id);
    }

    impactTimerRef.current = setTimeout(() => {
      const snap = new Map<string, CombatUnit>();
      for (const u of combat.units) snap.set(u.uid, { ...u });
      latestUnitsSnapshotRef.current = snap;
      preHitUnitsRef.current = new Map(snap);
      setSettledFxId(latestFx.id);
    }, walkWaitMs + flightMs);

    return () => {
      if (impactTimerRef.current) clearTimeout(impactTimerRef.current);
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
      if (combatEndTimerRef.current) clearTimeout(combatEndTimerRef.current);
    };
  }, [combat, latestFx, isDelayedImpactFx, isRangedLikeFx, isMeleeLikeFx, battleSpeed, settledFxId, settledCombatEndId]);

  // Brief impact micro-shake fired ONLY when the attack/spell actually lands
  useEffect(() => {
    const fx = combat?.lastVisualEvent;
    if (!fx || impactPending || fx.id === prevFxIdRef.current) return;
    prevFxIdRef.current = fx.id;
    if (
      fx.kind === 'damage' ||
      fx.kind === 'ranged' ||
      fx.kind === 'fireball' ||
      fx.kind === 'chain' ||
      fx.kind === 'siege_wall' ||
      fx.kind === 'spell' ||
      fx.kind === 'tower' ||
      (fx.kind === 'luck' && fx.fromQ !== undefined)
    ) {
      setShakeNonce((n) => n + 1);
    }
  }, [combat?.lastVisualEvent, impactPending]);

  // Fast combat keyboard shortcuts (W/Space=Wait, D=Defend, M=Spellbook, Esc=Cancel/Close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!combat || combat.status !== 'active') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toLowerCase();
      if (key === 'escape') {
        setSelectedSpell(null);
        setSpellDrawerOpen(false);
        setInspectedUnitUid(null);
        return;
      }
      if (!isPlayerTurn) return;
      if (key === 'd') onCombatAction({ type: 'defend' });
      else if (key === 'w' || key === ' ') {
        e.preventDefault();
        onCombatAction({ type: 'wait' });
      } else if (key === 'm' && activeHero && !combat.heroCastSpellThisRound[activeUnit!.side]) {
        setSpellDrawerOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [combat, isPlayerTurn, activeHero, activeUnit, onCombatAction]);

  useEffect(() => {
    return () => {
      unitMoveTimersRef.current.forEach((t) => clearTimeout(t));
      if (impactTimerRef.current) clearTimeout(impactTimerRef.current);
      if (launchTimerRef.current) clearTimeout(launchTimerRef.current);
      if (combatEndTimerRef.current) clearTimeout(combatEndTimerRef.current);
      if (unitAnimRafRef.current !== null) cancelAnimationFrame(unitAnimRafRef.current);
    };
  }, []);

  if (!combat) return null;

  const viewBoxMinX = -140;
  const viewBoxMinY = -96;
  const viewBoxRight = Math.max(
    972,
    Math.ceil(COMBAT_HEX_SIZE * Math.sqrt(3) * (combat.width + 0.5) + 46)
  );
  const viewBoxBottom = Math.ceil(
    COMBAT_HEX_SIZE * 1.5 * Math.max(1, combat.height - 1) * PERSP_Y + 38
  );
  const svgWidth = viewBoxRight - viewBoxMinX;
  const svgHeight = viewBoxBottom - viewBoxMinY;
  const svgHeightFrac = 0.8;
  const stageBaseW = svgWidth;
  const stageBaseH = Math.ceil(svgHeight / svgHeightFrac);

  // Smoothly auto-center zoomed battlefield camera on the active unit
  useEffect(() => {
    const el = battleScrollRef.current;
    if (!el || !activeUnit || combat.status !== 'active') return;
    if (battleZoom <= 1) {
      el.scrollLeft = 0;
      el.scrollTop = 0;
      return;
    }
    const pt = combatHexPos(activeUnit.q, activeUnit.r);
    const normX = (pt.x - viewBoxMinX) / Math.max(1, svgWidth);
    const normY = (pt.y - viewBoxMinY) / Math.max(1, svgHeight);
    const stageW = el.scrollWidth;
    const stageH = el.scrollHeight;
    const svgTopFrac = 1 - svgHeightFrac;
    const targetLeft = Math.max(0, normX * stageW - el.clientWidth / 2);
    const targetTop = Math.max(0, (svgTopFrac + normY * svgHeightFrac) * stageH - el.clientHeight / 2);
    const raf = requestAnimationFrame(() => {
      el.scrollTo({ left: targetLeft, top: targetTop, behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(raf);
  }, [activeUnit?.uid, battleZoom, combat.status, svgWidth, svgHeight, viewBoxMinX, viewBoxMinY]);

  const unitAtHex = (q: number, r: number): CombatUnit | undefined =>
    combat.units.find((u) => u.count > 0 && u.q === q && u.r === r);

  const obstacleAtHex = (q: number, r: number) =>
    combat.obstacles.find((o) => o.q === q && o.r === r);

  const inspectedUnit = inspectedUnitUid
    ? combat.units.find((u) => u.uid === inspectedUnitUid && u.count > 0) || null
    : null;

  const selectedSpellEffect =
    selectedSpell && activeHero
      ? getSpellEffectInfo(selectedSpell, activeHero.spellPower)
      : null;

  const hoveredSpellPreview = useMemo(() => {
    if (!selectedSpell || !activeHero || !hoveredUnit || !activeUnit) return null;
    const sp = SPELLS[selectedSpell];
    const power = Math.max(1, activeHero.spellPower);
    const hasMagicResist = CREATURES[hoveredUnit.creatureId].abilities.includes('magic_resist');
    const hoveredName = `${getCreatureEffectiveDef(hoveredUnit.creatureId, hoveredUnit.upgraded).name}${hoveredUnit.upgraded ? ' ★' : ''}`;
    const isFriendly = sp.school === 'buff' || sp.school === 'heal';

    if (sp.id === 'fireball') {
      let dmg = sp.powerMultiplier * power;
      if (hasMagicResist) dmg = Math.round(dmg * 0.5);
      return {
        text: `${sp.name} em ${hoveredName}: −${dmg} PV${hasMagicResist ? ' (½ Resist.)' : ''}`,
        tone: 'damage' as const,
      };
    }

    if (sp.id === 'magic_arrow' || sp.id === 'lightning') {
      if (hoveredUnit.side === activeUnit.side) return null;
      let dmg = sp.powerMultiplier * power;
      if (hasMagicResist) dmg = Math.round(dmg * 0.5);
      return {
        text: `${sp.name} em ${hoveredName}: −${dmg} PV${hasMagicResist ? ' (½ Resist.)' : ''}`,
        tone: 'damage' as const,
      };
    }

    if (sp.id === 'chain_lightning') {
      if (hoveredUnit.side === activeUnit.side) return null;
      let dmg = sp.powerMultiplier * power;
      if (hasMagicResist) dmg = Math.round(dmg * 0.5);
      return {
        text: `${sp.name} em ${hoveredName}: −${dmg} PV (salta para mais 2)${hasMagicResist ? ' (½ Resist.)' : ''}`,
        tone: 'damage' as const,
      };
    }

    if (isFriendly && hoveredUnit.side === activeUnit.side) {
      const eff = getSpellEffectInfo(selectedSpell, power);
      return {
        text: `${sp.name} em ${hoveredName}: ${eff.label}`,
        tone: 'heal' as const,
      };
    }

    if (!isFriendly && hoveredUnit.side !== activeUnit.side) {
      const eff = getSpellEffectInfo(selectedSpell, power);
      return {
        text: `${sp.name} em ${hoveredName}: ${eff.label}`,
        tone: 'debuff' as const,
      };
    }

    return null;
  }, [selectedSpell, activeHero, hoveredUnit, activeUnit]);

  const activeAttackRangedPenalty =
    hoveredUnit && activeUnit && isActiveRangedShot
      ? hasRangedPenalty(combat, activeUnit, hoveredUnit)
      : false;

  const chargeDistance =
    plannedAttackFromHex && activeUnit
      ? previewPath.length > 0
        ? previewPath.length
        : hexDistance(activeUnit.q, activeUnit.r, plannedAttackFromHex.q, plannedAttackFromHex.r)
      : 0;

  const hoverDamagePreview =
    hoveredUnit &&
    activeUnit &&
    hoveredUnit.side !== activeUnit.side &&
    attackableUnitIds.has(hoveredUnit.uid)
      ? estimateAttackDamage(
          activeUnit,
          hoveredUnit,
          activeUnit.side === 'attacker' ? atkHero : defHero,
          hoveredUnit.side === 'attacker' ? atkHero : defHero,
          isActiveRangedShot,
          { chargeDistance, rangedPenalty: activeAttackRangedPenalty }
        )
      : null;

  const targetWillRetaliate = Boolean(
    hoveredUnit &&
      activeUnit &&
      !isActiveRangedShot &&
      !CREATURES[activeUnit.creatureId].abilities.includes('no_retaliation') &&
      (CREATURES[hoveredUnit.creatureId].abilities.includes('unlimited_retaliation') ||
        (!hoveredUnit.retaliatedThisRound && hoveredUnit.retaliationsLeft > 0))
  );

  const handleHexClick = (q: number, r: number) => {
    if (battleDragRef.current.moved) {
      battleDragRef.current.moved = false;
      return;
    }
    if (!isPlayerTurn || !activeUnit) return;
    const unitHere = unitAtHex(q, r);

    if (selectedSpell) {
      const sp = SPELLS[selectedSpell];
      if (sp.id === 'fireball') {
        onCombatAction({ type: 'spell', spellId: selectedSpell, targetQ: q, targetR: r });
        setSelectedSpell(null);
        setSpellDrawerOpen(false);
        return;
      }
      if (unitHere) {
        const isFriendlySpell = sp.school === 'buff' || sp.school === 'heal';
        if (
          (isFriendlySpell && unitHere.side === activeUnit.side) ||
          (!isFriendlySpell && unitHere.side !== activeUnit.side)
        ) {
          onCombatAction({ type: 'spell', spellId: selectedSpell, targetUid: unitHere.uid });
          setSelectedSpell(null);
          setSpellDrawerOpen(false);
        }
      }
      return;
    }

    if (unitHere && unitHere.side !== activeUnit.side && attackableUnitIds.has(unitHere.uid)) {
      onCombatAction({
        type: 'attack',
        targetUid: unitHere.uid,
        fromQ: plannedAttackFromHex?.q,
        fromR: plannedAttackFromHex?.r,
      });
      return;
    }

    if (!unitHere && reachableHexes.has(hexKey(q, r))) {
      onCombatAction({ type: 'move', q, r });
    }
  };

  const canCastSpell = Boolean(
    isPlayerTurn && activeHero && !combat.heroCastSpellThisRound[activeUnit!.side]
  );

  const fx = combat.lastVisualEvent;
  const fxPos = fx ? combatHexPos(fx.targetQ, fx.targetR) : null;
  const fxHasLanded = Boolean(fx && !impactPending);
  const fxLaunchActive = Boolean(fx && attackLaunchReadyId === fx.id);
  const isShakeKind =
    fx &&
    (fx.kind === 'damage' ||
      fx.kind === 'ranged' ||
      fx.kind === 'spell' ||
      fx.kind === 'tower' ||
      fx.kind === 'chain' ||
      fx.kind === 'fireball' ||
      fx.kind === 'siege_wall' ||
      (fx.kind === 'luck' && fx.fromQ !== undefined));

  const chainPoints = useMemo(() => {
    if (!fx || fx.kind !== 'chain' || !fx.chainHexes || fx.chainHexes.length < 2) return '';
    const coords = fx.chainHexes.map((h) => combatHexPos(h.q, h.r));
    return buildJaggedPolyline(coords, fx.id);
  }, [fx]);

  // Display pre-hit HP/count (and keep fatally struck units visible) until the projectile/strike actually lands!
  const livingUnits = useMemo(() => {
    const base = combat.units.map((u) => {
      if (impactPending) {
        const pre = preHitUnitsRef.current.get(u.uid);
        if (pre) {
          return {
            ...u,
            count: pre.count,
            currentHp: pre.currentHp,
          };
        }
      }
      return u;
    });
    return base
      .filter((u) => u.count > 0)
      .sort((a, b) => a.r - b.r || a.q - b.q);
  }, [combat.units, impactPending]);

  const getActiveStatusTags = (u: CombatUnit) => {
    const tags: { label: string; rounds: number; positive: boolean }[] = [];
    if (u.buffBlessRounds > 0) tags.push({ label: 'Bênção', rounds: u.buffBlessRounds, positive: true });
    if (u.buffHasteRounds > 0) tags.push({ label: 'Aceleração', rounds: u.buffHasteRounds, positive: true });
    if (u.buffShieldRounds > 0) tags.push({ label: 'Escudo', rounds: u.buffShieldRounds, positive: true });
    if (u.buffStoneSkinRounds > 0)
      tags.push({ label: 'Pele Pedra', rounds: u.buffStoneSkinRounds, positive: true });
    if (u.debuffSlowRounds > 0) tags.push({ label: 'Lentidão', rounds: u.debuffSlowRounds, positive: false });
    if (u.debuffCurseRounds > 0) tags.push({ label: 'Maldição', rounds: u.debuffCurseRounds, positive: false });
    return tags;
  };

  const logToneColor = (tone: 'info' | 'damage' | 'spell' | 'victory') => {
    if (tone === 'spell') return 'text-[#1E3A8A] font-medium';
    if (tone === 'damage') return 'text-[#7F1D1D]';
    if (tone === 'victory') return 'text-[#166534] font-bold';
    return 'text-[#3D2712]';
  };

  const siegeStart =
    fx?.kind === 'siege_wall'
      ? combatHexPos(fx.fromQ ?? 0, fx.fromR ?? 5)
      : null;

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        if (selectedSpell) setSelectedSpell(null);
      }}
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-1.5 sm:p-2.5"
    >
      <div className="w-full max-w-[1440px] h-[97vh] homm-frame-border homm-panel flex flex-col overflow-hidden">
        {/* Top Combat Header with Flanking HoMM3 Hero Portraits & War Machines */}
        <div className="px-3 sm:px-4 py-2 bg-[#1A120B] border-b-2 border-[#8C6D2E] flex items-center justify-between gap-3 shrink-0">
          {/* Attacker Hero */}
          <div className="flex items-center gap-2.5 min-w-0">
            {atkHero && (
              <>
                <HeroPortrait portrait={atkHero.portrait} name={atkHero.name} sizeClass="w-11 h-11" />
                <div className="min-w-0">
                  <div className="text-xs font-display font-bold text-[#89C2FF] truncate">
                    {atkHero.name}
                  </div>
                  <div className="text-[10.5px] font-mono-nums text-[#D8C59B]">
                    ATQ {atkHero.attack} · DEF {atkHero.defense} · Mana {atkHero.mana}/{atkHero.maxMana}
                  </div>
                  {combat.attackerWarMachines.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      {combat.attackerWarMachines.map((wm) => (
                        <span
                          key={wm}
                          title={WAR_MACHINES[wm].description}
                          className="inline-flex items-center gap-0.5 px-1.5 py-px bg-[#261B10] border border-[#7A5E2A] text-[9px] text-[#F5D677]"
                        >
                          <Wrench className="w-2.5 h-2.5" />
                          {WM_SHORT[wm]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="text-center shrink-0">
            <div className="text-xs sm:text-sm font-display font-bold text-[#F5D677]">
              {combat.isSiege ? 'Cerco ao Castelo' : 'Campo de Batalha'} · Rodada {combat.round}
            </div>
            <div className="flex items-center justify-center gap-2 text-[10.5px] text-[#CBB58A]">
              {activeUnit && (
                <span>
                  Turno:{' '}
                  <strong className="text-[#FFF3CD]">
                    {getCreatureEffectiveDef(activeUnit.creatureId, activeUnit.upgraded).name}
                    {activeUnit.upgraded ? ' ★' : ''}
                  </strong>
                </span>
              )}
              {combat.isSiege && combat.guardTowersCount > 0 && (
                <span className="inline-flex items-center gap-1 text-amber-300 font-mono-nums">
                  <CastleIcon className="w-3 h-3" />
                  {combat.guardTowersCount} {combat.guardTowersCount === 1 ? 'Torre' : 'Torres'}
                </span>
              )}
            </div>
          </div>

          {/* Defender Hero / Garrison */}
          <div className="flex items-center gap-2.5 min-w-0 justify-end">
            {defHero ? (
              <>
                <div className="text-right min-w-0">
                  <div className="text-xs font-display font-bold text-[#FF8F8F] truncate">
                    {defHero.name}
                  </div>
                  <div className="text-[10.5px] font-mono-nums text-[#D8C59B]">
                    ATQ {defHero.attack} · DEF {defHero.defense} · Mana {defHero.mana}/{defHero.maxMana}
                  </div>
                  {combat.defenderWarMachines.length > 0 && (
                    <div className="flex flex-wrap justify-end items-center gap-1 mt-0.5">
                      {combat.defenderWarMachines.map((wm) => (
                        <span
                          key={wm}
                          title={WAR_MACHINES[wm].description}
                          className="inline-flex items-center gap-0.5 px-1.5 py-px bg-[#261B10] border border-[#7A5E2A] text-[9px] text-[#F5D677]"
                        >
                          <Wrench className="w-2.5 h-2.5" />
                          {WM_SHORT[wm]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <HeroPortrait portrait={defHero.portrait} name={defHero.name} sizeClass="w-11 h-11" />
              </>
            ) : (
              <div className="text-right">
                <div className="text-xs font-display font-bold text-[#FF9B9B]">
                  {defCastle ? defCastle.name : combat.targetCastleId ? 'Guarnição da Cidade' : 'Guardiões Neutros'}
                </div>
                <div className="text-[10.5px] text-[#B8A17A]">
                  {combat.isSiege
                    ? `Fortificação: ${combat.siegeLevel === 'castle' ? 'Castelo' : combat.siegeLevel === 'citadel' ? 'Cidadela' : 'Forte'}`
                    : 'Defesa do Território'}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Hex Battlefield — Zoomable & Pannable HoMM3 Ground-Plane Diorama */}
        <div
          className="relative flex-1 min-h-0 overflow-hidden bg-[#0C0906]"
          onContextMenu={(e) => {
            e.preventDefault();
            if (selectedSpell) {
              setSelectedSpell(null);
              return;
            }
            setInspectedUnitUid(null);
          }}
        >
          {/* Character Attributes Inspector — shown ONLY on right-click or two-finger tap on a unit */}
          {inspectedUnit && !spellDrawerOpen && combat.status === 'active' && (
            <div
              onClick={(e) => e.stopPropagation()}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className="absolute top-2.5 left-2.5 z-30 w-56 bg-[#1A120B]/95 p-2.5 border-2 border-[#A8843B] shadow-2xl space-y-1.5"
            >
              <button
                type="button"
                onClick={() => setInspectedUnitUid(null)}
                aria-label="Fechar atributos"
                className="absolute top-1.5 right-1.5 p-0.5 text-[#C8B288] hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
              <div className="flex items-center gap-2 border-b border-[#4B391C] pb-1.5 pr-5">
                <div className="homm-slot w-14 h-14 flex items-center justify-center shrink-0 p-0.5">
                  <CreatureArt creatureId={inspectedUnit.creatureId} size={50} />
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-display font-bold text-[#F5D677] truncate">
                    {getCreatureEffectiveDef(inspectedUnit.creatureId, inspectedUnit.upgraded).name}
                    {inspectedUnit.upgraded ? ' ★' : ''}
                  </div>
                  <div className="text-[10px] font-mono-nums text-[#D8C59B]">
                    ×{inspectedUnit.count}{' '}
                    <span className={inspectedUnit.side === 'attacker' ? 'text-[#7CC0FF]' : 'text-[#FF9191]'}>
                      ({inspectedUnit.side === 'attacker' ? 'Aliado' : 'Inimigo'})
                    </span>
                  </div>
                </div>
              </div>

              {(() => {
                const def = getCreatureEffectiveDef(inspectedUnit.creatureId, inspectedUnit.upgraded);
                const tags = getActiveStatusTags(inspectedUnit);
                return (
                  <>
                    <div className="grid grid-cols-3 gap-1 text-center text-[9.5px] font-mono-nums">
                      <div className="bg-[#120C07] px-1 py-0.5">
                        <span className="text-[#9E8A68] block">ATQ</span>
                        <strong className="text-white">{def.attack}</strong>
                      </div>
                      <div className="bg-[#120C07] px-1 py-0.5">
                        <span className="text-[#9E8A68] block">DEF</span>
                        <strong className="text-white">{def.defense}</strong>
                      </div>
                      <div className="bg-[#120C07] px-1 py-0.5">
                        <span className="text-[#9E8A68] block">VEL</span>
                        <strong className="text-sky-300">{computeUnitSpeed(inspectedUnit)}</strong>
                      </div>
                      <div className="bg-[#120C07] px-1 py-0.5 col-span-2">
                        <span className="text-[#9E8A68] block">PV (Topo)</span>
                        <strong className="text-emerald-300">
                          {inspectedUnit.currentHp}/{inspectedUnit.maxHp}
                        </strong>
                      </div>
                      <div className="bg-[#120C07] px-1 py-0.5">
                        <span className="text-[#9E8A68] block">RETAL.</span>
                        <strong className="text-amber-200">
                          {def.abilities.includes('unlimited_retaliation')
                            ? '∞'
                            : inspectedUnit.retaliatedThisRound
                            ? '0'
                            : inspectedUnit.retaliationsLeft}
                        </strong>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[9.5px] text-[#D8C59B] font-mono-nums">
                      <span>
                        Dano: {def.minDamage}–{def.maxDamage}
                      </span>
                      {def.abilities.includes('ranged') && (
                        <span className="text-amber-300">
                          Tiros: {inspectedUnit.shotsLeft >= 50 ? '∞' : inspectedUnit.shotsLeft}
                        </span>
                      )}
                    </div>
                    {def.abilities.length > 0 && (
                      <div className="text-[9px] text-[#C9B38A] leading-tight">
                        {def.abilities.map((a) => ABILITY_SHORT[a]).join(' · ')}
                      </div>
                    )}
                    {tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1 border-t border-[#4B391C]">
                        {tags.map((t) => (
                          <span
                            key={t.label}
                            className={`px-1 py-px text-[8.5px] font-mono-nums border ${
                              t.positive
                                ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200'
                                : 'bg-purple-950/80 border-purple-400/60 text-purple-200'
                            }`}
                          >
                            {t.label} {t.rounds}t
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}

          {/* Selected Spell Indicator */}
          {selectedSpell && (
            <div className="absolute top-2.5 right-2.5 z-20 homm-panel px-3 py-1.5 border border-[#F5D677] text-xs text-[#F5D677] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              <span>
                Alvo para <strong>{SPELLS[selectedSpell].name}</strong>
                {selectedSpellEffect && (
                  <strong className="ml-1.5 text-amber-200">· {selectedSpellEffect.label}</strong>
                )}
              </span>
              <span className="text-[10px] text-[#D8C59B]/90 hidden sm:inline">
                (Botão direito cancela)
              </span>
              <button
                type="button"
                onClick={() => setSelectedSpell(null)}
                className="text-[10px] underline text-[#E8D5B0] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}

          {/* Toggleable Parchment Battle Log Scroll Drawer */}
          {battleLogOpen && (
            <div className="absolute top-2.5 right-2.5 z-30 w-72 max-h-64 homm-parchment shadow-2xl flex flex-col overflow-hidden">
              <div className="px-3 py-1.5 border-b border-[#8C6D2E]/60 flex items-center justify-between bg-[#DFC89B]">
                <span className="font-display font-bold text-xs text-[#3B2310] flex items-center gap-1.5">
                  <ScrollText className="w-3.5 h-3.5" />
                  Registro da Batalha
                </span>
                <button
                  type="button"
                  onClick={() => setBattleLogOpen(false)}
                  className="text-[#5A3A18] hover:text-black cursor-pointer"
                  aria-label="Fechar registro"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-2.5 overflow-y-auto space-y-1.5 text-[11px] leading-snug">
                {combat.log.length === 0 ? (
                  <p className="text-[#6E5333] italic">Nenhum evento ainda.</p>
                ) : (
                  combat.log.slice(0, 24).map((entry) => (
                    <div
                      key={entry.id}
                      className={`pb-1 border-b border-[#8C6D2E]/20 last:border-b-0 ${logToneColor(entry.tone)}`}
                    >
                      {entry.text}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div
            ref={battleScrollRef}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY < 0 ? 0.15 : -0.15;
              setBattleZoom((z) => Math.min(2.5, Math.max(1, Number((z + delta).toFixed(2)))));
            }}
            onTouchStart={(e) => {
              if (e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                pinchStartRef.current = { dist: Math.hypot(dx, dy), zoom: battleZoom };
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 2 && pinchStartRef.current) {
                e.preventDefault();
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const dist = Math.hypot(dx, dy);
                if (pinchStartRef.current.dist > 10) {
                  const ratio = dist / pinchStartRef.current.dist;
                  setBattleZoom(Math.min(2.5, Math.max(1, Number((pinchStartRef.current.zoom * ratio).toFixed(2)))));
                }
              }
            }}
            onTouchEnd={(e) => {
              if (e.touches.length < 2) pinchStartRef.current = null;
            }}
            onMouseDown={(e) => {
              if (e.button !== 0 || !battleScrollRef.current) return;
              battleDragRef.current = {
                active: true,
                startX: e.clientX,
                startY: e.clientY,
                scrollL: battleScrollRef.current.scrollLeft,
                scrollT: battleScrollRef.current.scrollTop,
                moved: false,
              };
            }}
            onMouseMove={(e) => {
              if (!battleDragRef.current.active || !battleScrollRef.current) return;
              const dx = e.clientX - battleDragRef.current.startX;
              const dy = e.clientY - battleDragRef.current.startY;
              if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
                battleDragRef.current.moved = true;
                battleScrollRef.current.scrollLeft = battleDragRef.current.scrollL - dx;
                battleScrollRef.current.scrollTop = battleDragRef.current.scrollT - dy;
              }
            }}
            onMouseUp={() => {
              battleDragRef.current.active = false;
            }}
            onMouseLeave={() => {
              battleDragRef.current.active = false;
            }}
            className={`w-full h-full flex ${
              battleZoom > 1 ? 'overflow-auto cursor-grab active:cursor-grabbing' : 'overflow-hidden'
            }`}
          >
            <div
              key={shakeNonce > 0 ? `stage_${shakeNonce}` : 'stage_0'}
              className={`relative shrink-0 m-auto flex flex-col items-center justify-end ${
                shakeNonce > 0 ? 'animate-screen-shake' : ''
              }`}
              style={{
                width: battleZoom <= 1 ? '100%' : `${Math.round(stageBaseW * battleZoom)}px`,
                height: battleZoom <= 1 ? '100%' : `${Math.round(stageBaseH * battleZoom)}px`,
              }}
            >
              {!bgError && (
                <img
                  src={battlefieldBg}
                  alt="Campo de Batalha"
                  referrerPolicy="no-referrer"
                  onError={() => setBgError(true)}
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-96 pointer-events-none"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/38 via-transparent to-black/14 pointer-events-none" />

              {/* Biome-matched atmospheric drifting motes (pollen, sand, fireflies, snow, embers) */}
              <div className="absolute inset-0 overflow-hidden pointer-events-none z-[5]">
                {Array.from({ length: 14 }).map((_, mi) => {
                  const moteColor = combat.isSiege
                    ? '#FDBA74'
                    : combat.terrain === 'sand'
                    ? '#FDE68A'
                    : combat.terrain === 'swamp'
                    ? '#BEF264'
                    : combat.terrain === 'mountain' || defHero?.faction === 'arcane' || defCastle?.faction === 'arcane'
                    ? '#E0F2FE'
                    : '#FEF9C3';
                  const left = ((mi * 29 + 11) % 92) + 4;
                  const top = ((mi * 41 + 17) % 82) + 8;
                  const size = combat.terrain === 'swamp' || combat.isSiege ? 3 + (mi % 3) : 2.5 + (mi % 2);
                  const dur = 6.5 + (mi % 5) * 1.8;
                  const dx = combat.terrain === 'sand' ? 68 : 26 + (mi % 3) * 14;
                  const dy = combat.terrain === 'mountain' ? 46 : -28 - (mi % 3) * 12;
                  return (
                    <span
                      key={mi}
                      className="absolute rounded-full animate-mote-drift"
                      style={{
                        left: `${left}%`,
                        top: `${top}%`,
                        width: `${size}px`,
                        height: `${size}px`,
                        backgroundColor: moteColor,
                        boxShadow: `0 0 6px ${moteColor}`,
                        animationDuration: `${dur}s`,
                        animationDelay: `${-(mi * 0.9)}s`,
                        ['--mote-dx' as string]: `${dx}px`,
                        ['--mote-dy' as string]: `${dy}px`,
                        ['--mote-op' as string]: combat.terrain === 'swamp' ? '0.68' : '0.45',
                      }}
                    />
                  );
                })}
              </div>

          <svg
            ref={combatSvgRef}
            onMouseMove={handleCombatSvgMouseMove}
            width="100%"
            height="80%"
            viewBox={`${viewBoxMinX} ${viewBoxMinY} ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="xMidYMax meet"
            className="relative z-10 select-none w-full h-[80%]"
          >
            <defs>
              <radialGradient id="battleGroundAO" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#080705" stopOpacity="0.38" />
                <stop offset="60%" stopColor="#0A0906" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#0A0906" stopOpacity="0" />
              </radialGradient>
              <radialGradient id="battleCastShadow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#0A0806" stopOpacity="0.26" />
                <stop offset="66%" stopColor="#0A0806" stopOpacity="0.1" />
                <stop offset="100%" stopColor="#0A0806" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Flanking Mounted Hero Commanders breathing on battlefield horizon flanks */}
            {atkHero && (
              <g pointerEvents="none">
                <ellipse cx={-76} cy={41} rx={28} ry={7.5} fill="url(#battleCastShadow)" />
                <ellipse cx={-80} cy={41} rx={24} ry={6.5} fill="url(#battleGroundAO)" />
                <g className="animate-unit-idle">
                  <ArticulatedSvgSprite
                    spriteKey={atkHero.mountSkin || `hero_${atkHero.faction}`}
                    x={-122}
                    y={-52}
                    width={84}
                    height={94}
                    mode="idle"
                  />
                </g>
              </g>
            )}
            {defHero && (
              <g pointerEvents="none">
                <ellipse cx={914} cy={41} rx={28} ry={7.5} fill="url(#battleCastShadow)" />
                <ellipse cx={918} cy={41} rx={24} ry={6.5} fill="url(#battleGroundAO)" />
                <g className="animate-unit-idle" style={{ animationDelay: '-1.3s' }}>
                  <ArticulatedSvgSprite
                    spriteKey={defHero.mountSkin || `hero_${defHero.faction}`}
                    x={876}
                    y={-52}
                    width={84}
                    height={94}
                    flipX
                    mode="idle"
                  />
                </g>
              </g>
            )}
            {/* Attacker War Machines grounded along the Left Flank at warrior scale (~68-72px) */}
            {combat.attackerWarMachines.length > 0 && (() => {
              const orderedWm: WarMachineId[] = (['ballista', 'ammo_cart', 'first_aid_tent'] as WarMachineId[]).filter((wm) =>
                combat.attackerWarMachines.includes(wm)
              );
              const firstY = 108;
              const maxBottomY = Math.max(firstY, viewBoxBottom - 44);
              const stepY =
                orderedWm.length <= 1
                  ? 0
                  : Math.min(88, Math.floor((maxBottomY - firstY) / (orderedWm.length - 1)));
              const wmX = -82;

              return (
                <g pointerEvents="none">
                  {orderedWm.map((wm, idx) => {
                    const wmY = firstY + idx * stepY;

                    if (wm === 'ballista') {
                      return (
                        <g key={wm} transform={`translate(${wmX}, ${wmY})`}>
                          {/* Ground shadows */}
                          <ellipse cx="4" cy="24" rx="33" ry="8.5" fill="url(#battleCastShadow)" />
                          <ellipse cx="0" cy="23" rx="28" ry="7.2" fill="url(#battleGroundAO)" />
                          {/* Back wheel */}
                          <g transform="translate(-14, 13)">
                            <circle cx="0" cy="0" r="10.5" fill="#3B230E" stroke="#180E05" strokeWidth="2" />
                            <circle cx="0" cy="0" r="8.2" fill="none" stroke="#8C6239" strokeWidth="1.4" />
                            <line x1="-8" y1="0" x2="8" y2="0" stroke="#5C3A1B" strokeWidth="1.8" />
                            <line x1="0" y1="-8" x2="0" y2="8" stroke="#5C3A1B" strokeWidth="1.8" />
                            <line x1="-5.6" y1="-5.6" x2="5.6" y2="5.6" stroke="#5C3A1B" strokeWidth="1.4" />
                            <line x1="-5.6" y1="5.6" x2="5.6" y2="-5.6" stroke="#5C3A1B" strokeWidth="1.4" />
                            <circle cx="0" cy="0" r="2.8" fill="#C9A24B" stroke="#1C1208" strokeWidth="1" />
                          </g>
                          {/* Main timber carriage & axle */}
                          <polygon points="-24,10 18,10 22,2 -20,2" fill="#6E4420" stroke="#1A1006" strokeWidth="1.5" strokeLinejoin="round" />
                          <line x1="-18" y1="6" x2="18" y2="6" stroke="#462A12" strokeWidth="1.2" />
                          <rect x="-22" y="2" width="6" height="8" rx="1" fill="#4B4B52" stroke="#18181B" strokeWidth="1" />
                          <rect x="13" y="2" width="6" height="8" rx="1" fill="#4B4B52" stroke="#18181B" strokeWidth="1" />
                          {/* Central support stanchion */}
                          <polygon points="-6,3 6,3 3,-12 -3,-12" fill="#593518" stroke="#1A1006" strokeWidth="1.4" />
                          <rect x="-4" y="-11" width="8" height="3" fill="#A8843B" stroke="#1A1006" strokeWidth="0.8" />
                          {/* Bowstring pulled back */}
                          <line x1="-18" y1="-16" x2="-4" y2="-11" stroke="#E7DCC2" strokeWidth="1.5" />
                          <line x1="20" y1="-22" x2="-4" y2="-11" stroke="#E7DCC2" strokeWidth="1.5" />
                          {/* Angled torsion throwing stock / trough */}
                          <g transform="rotate(-11)">
                            <rect x="-22" y="-15" width="48" height="7" rx="1.5" fill="#7C4E24" stroke="#1A1006" strokeWidth="1.5" />
                            <line x1="-19" y1="-12" x2="24" y2="-12" stroke="#CBD5E1" strokeWidth="1.6" />
                            {/* Loaded heavy siege bolt */}
                            <line x1="-15" y1="-12" x2="32" y2="-12" stroke="#E2E8F0" strokeWidth="2.6" strokeLinecap="round" />
                            <polygon points="35,-12 25,-16.5 27,-12 25,-7.5" fill="#F8FAFC" stroke="#334155" strokeWidth="1" />
                            <polygon points="-16,-12 -22,-15.5 -19,-12 -22,-8.5" fill="#EAB308" stroke="#422006" strokeWidth="0.8" />
                          </g>
                          {/* Torsion rope coils & curved laminated bow arms */}
                          <path d="M-2,-17 C-9,-21 -15,-20 -20,-15" fill="none" stroke="#8F5E30" strokeWidth="4.2" strokeLinecap="round" />
                          <path d="M-2,-17 C-9,-21 -15,-20 -20,-15" fill="none" stroke="#3C230E" strokeWidth="1" strokeLinecap="round" />
                          <path d="M2,-16 C10,-25 16,-25 22,-20" fill="none" stroke="#8F5E30" strokeWidth="4.2" strokeLinecap="round" />
                          <path d="M2,-16 C10,-25 16,-25 22,-20" fill="none" stroke="#3C230E" strokeWidth="1" strokeLinecap="round" />
                          <rect x="-4" y="-22" width="6" height="10" rx="1" fill="#A68C58" stroke="#1A1006" strokeWidth="1.2" />
                          <line x1="-3.5" y1="-19" x2="1.5" y2="-19" stroke="#5C3D1E" strokeWidth="1.2" />
                          <line x1="-3.5" y1="-15" x2="1.5" y2="-15" stroke="#5C3D1E" strokeWidth="1.2" />
                          <rect x="0" y="-21" width="6" height="10" rx="1" fill="#A68C58" stroke="#1A1006" strokeWidth="1.2" />
                          {/* Front wheel */}
                          <g transform="translate(11, 14)">
                            <circle cx="0" cy="0" r="11" fill="#462A12" stroke="#180E05" strokeWidth="2.1" />
                            <circle cx="0" cy="0" r="8.6" fill="none" stroke="#9C7044" strokeWidth="1.5" />
                            <line x1="-8.5" y1="0" x2="8.5" y2="0" stroke="#6E4420" strokeWidth="1.9" />
                            <line x1="0" y1="-8.5" x2="0" y2="8.5" stroke="#6E4420" strokeWidth="1.9" />
                            <line x1="-6" y1="-6" x2="6" y2="6" stroke="#6E4420" strokeWidth="1.5" />
                            <line x1="-6" y1="6" x2="6" y2="-6" stroke="#6E4420" strokeWidth="1.5" />
                            <circle cx="0" cy="0" r="3.1" fill="#E0B654" stroke="#1C1208" strokeWidth="1.1" />
                          </g>
                        </g>
                      );
                    }

                    if (wm === 'ammo_cart') {
                      return (
                        <g key={wm} transform={`translate(${wmX}, ${wmY})`}>
                          {/* Ground shadows */}
                          <ellipse cx="4" cy="24" rx="32" ry="8.5" fill="url(#battleCastShadow)" />
                          <ellipse cx="0" cy="23" rx="28" ry="7.2" fill="url(#battleGroundAO)" />
                          {/* Front pulling shafts */}
                          <line x1="20" y1="6" x2="34" y2="12" stroke="#5E3A19" strokeWidth="3.2" strokeLinecap="round" />
                          <line x1="20" y1="6" x2="34" y2="12" stroke="#1C1208" strokeWidth="0.9" strokeLinecap="round" />
                          {/* Rear barrel & stacked arrow bundles sticking out the top */}
                          <rect x="-22" y="-15" width="14" height="15" rx="2.5" fill="#734822" stroke="#1A1006" strokeWidth="1.3" />
                          <line x1="-22" y1="-10" x2="-8" y2="-10" stroke="#3F3F46" strokeWidth="1.6" />
                          <line x1="-22" y1="-4" x2="-8" y2="-4" stroke="#3F3F46" strokeWidth="1.6" />
                          {/* Overflowing arrows and bolts */}
                          {[
                            { x1: -18, y1: -12, x2: -24, y2: -32, f: '#FDE047' },
                            { x1: -15, y1: -12, x2: -17, y2: -35, f: '#F8FAFC' },
                            { x1: -12, y1: -12, x2: -10, y2: -31, f: '#EF4444' },
                            { x1: -2, y1: -8, x2: -6, y2: -34, f: '#F8FAFC' },
                            { x1: 2, y1: -8, x2: 1, y2: -37, f: '#FDE047' },
                            { x1: 6, y1: -8, x2: 9, y2: -33, f: '#EF4444' },
                            { x1: 10, y1: -8, x2: 16, y2: -30, f: '#F8FAFC' },
                            { x1: 14, y1: -8, x2: 22, y2: -27, f: '#FDE047' },
                          ].map((ar, ai) => (
                            <g key={ai}>
                              <line x1={ar.x1} y1={ar.y1} x2={ar.x2} y2={ar.y2} stroke="#E8D5B0" strokeWidth="2.1" strokeLinecap="round" />
                              <polygon
                                points={`${ar.x2},${ar.y2 - 4} ${ar.x2 - 2.6},${ar.y2 + 2.5} ${ar.x2 + 2.6},${ar.y2 + 2.5}`}
                                fill="#E2E8F0"
                                stroke="#1E293B"
                                strokeWidth="0.8"
                              />
                              <circle cx={(ar.x1 + ar.x2) * 0.5} cy={(ar.y1 + ar.y2) * 0.5} r="1.4" fill={ar.f} />
                            </g>
                          ))}
                          {/* Supply crate resting inside wagon */}
                          <rect x="4" y="-14" width="16" height="12" rx="1" fill="#9A6836" stroke="#1C1208" strokeWidth="1.2" />
                          <line x1="4" y1="-8" x2="20" y2="-8" stroke="#5A391B" strokeWidth="1.2" />
                          <line x1="12" y1="-14" x2="12" y2="-2" stroke="#5A391B" strokeWidth="1.2" />
                          {/* Slatted wooden cart body */}
                          <polygon points="-24,-6 22,-6 20,12 -22,12" fill="#7D4F24" stroke="#1A1006" strokeWidth="1.6" strokeLinejoin="round" />
                          <line x1="-23" y1="0" x2="21" y2="0" stroke="#4A2E14" strokeWidth="1.5" />
                          <line x1="-22" y1="6" x2="20" y2="6" stroke="#4A2E14" strokeWidth="1.5" />
                          <rect x="-22" y="-6" width="3.5" height="18" fill="#462A12" stroke="#1A1006" strokeWidth="0.9" />
                          <rect x="-1.5" y="-6" width="3.5" height="18" fill="#462A12" stroke="#1A1006" strokeWidth="0.9" />
                          <rect x="17" y="-6" width="3.5" height="18" fill="#462A12" stroke="#1A1006" strokeWidth="0.9" />
                          {/* Back wheel */}
                          <g transform="translate(-13, 13)">
                            <circle cx="0" cy="0" r="11" fill="#3B230E" stroke="#180E05" strokeWidth="2" />
                            <circle cx="0" cy="0" r="8.6" fill="none" stroke="#8C6239" strokeWidth="1.5" />
                            <line x1="-8.5" y1="0" x2="8.5" y2="0" stroke="#5C3A1B" strokeWidth="1.9" />
                            <line x1="0" y1="-8.5" x2="0" y2="8.5" stroke="#5C3A1B" strokeWidth="1.9" />
                            <line x1="-6" y1="-6" x2="6" y2="6" stroke="#5C3A1B" strokeWidth="1.5" />
                            <line x1="-6" y1="6" x2="6" y2="-6" stroke="#5C3A1B" strokeWidth="1.5" />
                            <circle cx="0" cy="0" r="3" fill="#D4AF37" stroke="#1C1208" strokeWidth="1" />
                          </g>
                          {/* Front wheel */}
                          <g transform="translate(12, 13.5)">
                            <circle cx="0" cy="0" r="11.2" fill="#462A12" stroke="#180E05" strokeWidth="2.1" />
                            <circle cx="0" cy="0" r="8.8" fill="none" stroke="#9C7044" strokeWidth="1.5" />
                            <line x1="-8.5" y1="0" x2="8.5" y2="0" stroke="#6E4420" strokeWidth="1.9" />
                            <line x1="0" y1="-8.5" x2="0" y2="8.5" stroke="#6E4420" strokeWidth="1.9" />
                            <line x1="-6" y1="-6" x2="6" y2="6" stroke="#6E4420" strokeWidth="1.5" />
                            <line x1="-6" y1="6" x2="6" y2="-6" stroke="#6E4420" strokeWidth="1.5" />
                            <circle cx="0" cy="0" r="3.1" fill="#E0B654" stroke="#1C1208" strokeWidth="1.1" />
                          </g>
                        </g>
                      );
                    }

                    // first_aid_tent
                    return (
                      <g key={wm} transform={`translate(${wmX}, ${wmY})`}>
                        {/* Ground shadows */}
                        <ellipse cx="4" cy="24" rx="34" ry="9" fill="url(#battleCastShadow)" />
                        <ellipse cx="0" cy="23" rx="30" ry="7.6" fill="url(#battleGroundAO)" />
                        {/* Guy ropes & ground stakes */}
                        <line x1="-22" y1="2" x2="-33" y2="21" stroke="#A68C58" strokeWidth="1.2" />
                        <line x1="22" y1="2" x2="33" y2="21" stroke="#A68C58" strokeWidth="1.2" />
                        <line x1="-33" y1="22" x2="-31" y2="17" stroke="#4A2E14" strokeWidth="2.4" strokeLinecap="round" />
                        <line x1="33" y1="22" x2="31" y2="17" stroke="#4A2E14" strokeWidth="2.4" strokeLinecap="round" />
                        {/* Central mast pole & pennant */}
                        <line x1="0" y1="-26" x2="0" y2="-40" stroke="#4A2E14" strokeWidth="2.8" strokeLinecap="round" />
                        <polygon points="0,-39 18,-35 13,-31 0,-29" fill="#B91C1C" stroke="#450A0A" strokeWidth="1" />
                        <line x1="2" y1="-34" x2="10" y2="-34" stroke="#FDE047" strokeWidth="1.4" />
                        <circle cx="0" cy="-40" r="2.2" fill="#E0B654" stroke="#3B230E" strokeWidth="0.9" />
                        {/* Canvas tent body */}
                        <polygon points="0,-26 -29,21 29,21" fill="#F2E7CF" stroke="#5C3D1E" strokeWidth="1.8" strokeLinejoin="round" />
                        {/* Shaded rear/left slope */}
                        <polygon points="0,-26 -29,21 -4,21" fill="#D9C8A6" stroke="#6B532B" strokeWidth="1" strokeLinejoin="round" />
                        {/* Gold trimmed ridge seams */}
                        <line x1="0" y1="-26" x2="-29" y2="21" stroke="#8C6239" strokeWidth="1.3" />
                        <line x1="0" y1="-26" x2="29" y2="21" stroke="#8C6239" strokeWidth="1.3" />
                        {/* Scalloped decorative canvas edge */}
                        <path d="M-29,21 Q-22,25 -15,21 Q-7.5,25 0,21 Q7.5,25 15,21 Q22,25 29,21" fill="#C9B387" stroke="#5C3D1E" strokeWidth="1.2" />
                        {/* Darkened parted doorway flap */}
                        <polygon points="-2,5 -11,22 7,22" fill="#2B1C10" stroke="#4D351A" strokeWidth="1.2" />
                        <polygon points="-2,5 -14,21 -9,22" fill="#E8D8B8" stroke="#6B532B" strokeWidth="1" />
                        <polygon points="-2,5 10,21 5,22" fill="#E8D8B8" stroke="#6B532B" strokeWidth="1" />
                        {/* Bold apothecary red cross emblem on upper front panel */}
                        <g transform="translate(8, -2)">
                          <circle cx="0" cy="0" r="8.8" fill="#FAF4E6" stroke="#A8843B" strokeWidth="1.3" />
                          <rect x="-2.4" y="-6.2" width="4.8" height="12.4" rx="0.6" fill="#C81E1E" />
                          <rect x="-6.2" y="-2.4" width="12.4" height="4.8" rx="0.6" fill="#C81E1E" />
                        </g>
                        {/* Small wooden medicine chest beside doorway */}
                        <rect x="13" y="12" width="11" height="9" rx="1" fill="#7D4F24" stroke="#1C1208" strokeWidth="1.1" />
                        <line x1="13" y1="15.5" x2="24" y2="15.5" stroke="#D4AF37" strokeWidth="1" />
                        <rect x="17.5" y="14.5" width="2" height="2.4" fill="#FDE047" />
                      </g>
                    );
                  })}
                </g>
              );
            })()}

            {/* Layer 1: Hex Grid & Terrain/Siege Obstacles */}
            {Array.from({ length: combat.height }).map((_, r) =>
              Array.from({ length: combat.width }).map((__, q) => {
                const k = hexKey(q, r);
                const { x, y } = combatHexPos(q, r);
                const obs = obstacleAtHex(q, r);
                const unit = unitAtHex(q, r);
                const isActive = unit?.uid === combat.activeUnitUid;
                const isReachable = reachableHexes.has(k);
                const isAttackable = unit ? attackableUnitIds.has(unit.uid) : false;
                const isPlannedFrom =
                  Boolean(plannedAttackFromHex && plannedAttackFromHex.q === q && plannedAttackFromHex.r === r);
                const isFireballSplash =
                  selectedSpell === 'fireball' &&
                  hoveredHex &&
                  hexDistance(q, r, hoveredHex.q, hoveredHex.r) <= 1;
                const isHighlighted = Boolean(unit && unit.uid === highlightedUnitUid);

                let fill = 'rgba(0, 0, 0, 0.06)';
                let stroke = 'rgba(240, 215, 145, 0.14)';
                let strokeWidth = 0.75;

                const isApproachOption =
                  !isPlannedFrom &&
                  attackApproachCandidates.some((c) => c.q === q && c.r === r);
                if (obs?.kind === 'moat') {
                  fill = 'rgba(14, 116, 144, 0.56)';
                  stroke = 'rgba(103, 232, 249, 0.55)';
                  strokeWidth = 1.2;
                } else if (obs) {
                  fill =
                    obs.kind === 'wall' || obs.kind === 'gate'
                      ? 'rgba(60, 56, 52, 0.74)'
                      : 'rgba(25, 22, 18, 0.24)';
                  stroke = 'rgba(20, 15, 10, 0.35)';
                } else if (isFireballSplash) {
                  fill = 'rgba(249, 115, 22, 0.45)';
                  stroke = '#FB923C';
                  strokeWidth = 2;
                } else if (isAttackable) {
                  fill = 'rgba(220, 38, 38, 0.34)';
                  stroke = '#F87171';
                  strokeWidth = 2;
                } else if (isPlannedFrom) {
                  fill = 'rgba(234, 179, 8, 0.38)';
                  stroke = '#FDE047';
                  strokeWidth = 2.6;
                } else if (isApproachOption) {
                  fill = 'rgba(251, 191, 36, 0.2)';
                  stroke = 'rgba(253, 224, 71, 0.85)';
                  strokeWidth = 1.7;
                } else if (isHighlighted) {
                  fill = 'rgba(250, 204, 21, 0.32)';
                  stroke = '#FEF08A';
                  strokeWidth = 2.4;
                } else if (isActive) {
                  fill = 'rgba(245, 208, 97, 0.26)';
                  stroke = '#FBE074';
                  strokeWidth = 2.2;
                } else if (isReachable) {
                  fill = 'rgba(34, 197, 94, 0.16)';
                  stroke = 'rgba(134, 239, 172, 0.58)';
                  strokeWidth = 1.1;
                }

                // Friendly spell target highlight
                if (selectedSpell && unit) {
                  const sp = SPELLS[selectedSpell];
                  const isFriendly = sp.school === 'buff' || sp.school === 'heal';
                  if (
                    activeUnit &&
                    ((isFriendly && unit.side === activeUnit.side) ||
                      (!isFriendly && unit.side !== activeUnit.side && sp.id !== 'fireball'))
                  ) {
                    fill = isFriendly ? 'rgba(56, 189, 248, 0.32)' : 'rgba(251, 146, 60, 0.38)';
                    stroke = isFriendly ? '#7DD3FC' : '#FDBA74';
                    strokeWidth = 2;
                  }
                }

                return (
                  <g
                    key={k}
                    onMouseEnter={() => setHoveredHex({ q, r })}
                    onMouseLeave={() => setHoveredHex(null)}
                    onClick={() => {
                      if (inspectedUnitUid) setInspectedUnitUid(null);
                      handleHexClick(q, r);
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (selectedSpell) {
                        setSelectedSpell(null);
                        return;
                      }
                      setInspectedUnitUid(unit ? unit.uid : null);
                    }}
                    onTouchStart={(e) => {
                      if (e.touches.length === 2) {
                        e.preventDefault();
                        e.stopPropagation();
                        setInspectedUnitUid(unit ? unit.uid : null);
                      }
                    }}
                    className={
                      isReachable || isAttackable || selectedSpell ? 'cursor-pointer' : 'cursor-default'
                    }
                  >
                    <polygon
                      points={flatHexPoints(x, y, COMBAT_HEX_SIZE - 0.5)}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                    />

                    {/* Siege Moat Water Ripples */}
                    {obs?.kind === 'moat' && (
                      <g pointerEvents="none" opacity="0.65">
                        <path
                          d={`M${x - 14} ${y - 6} Q${x - 4} ${y - 10} ${x + 6} ${y - 6}`}
                          fill="none"
                          stroke="#BAE6FD"
                          strokeWidth="1.2"
                        />
                        <path
                          d={`M${x - 10} ${y + 6} Q${x} ${y + 2} ${x + 12} ${y + 6}`}
                          fill="none"
                          stroke="#BAE6FD"
                          strokeWidth="1.2"
                        />
                      </g>
                    )}

                    {/* Destructible Siege Wall */}
                    {obs?.kind === 'wall' && (
                      <g pointerEvents="none">
                        <ellipse cx={x + 5} cy={y + 14} rx="24" ry="7.8" fill="url(#battleCastShadow)" />
                        <ellipse cx={x} cy={y + 13} rx="22" ry="6.8" fill="url(#battleGroundAO)" />
                        <rect
                          x={x - 17}
                          y={y - 15}
                          width="34"
                          height="28"
                          fill="#78716C"
                          stroke="#1C1917"
                          strokeWidth="1.5"
                        />
                        <rect x={x - 17} y={y - 19} width="9" height="6" fill="#A8A29E" stroke="#1C1917" strokeWidth="1" />
                        <rect x={x - 4} y={y - 19} width="8" height="6" fill="#A8A29E" stroke="#1C1917" strokeWidth="1" />
                        <rect x={x + 8} y={y - 19} width="9" height="6" fill="#A8A29E" stroke="#1C1917" strokeWidth="1" />
                        {obs.hp !== undefined && obs.maxHp !== undefined && obs.hp < obs.maxHp && (
                          <path
                            d={`M${x - 6} ${y - 12} L${x + 2} ${y - 2} L${x - 4} ${y + 6} L${x + 6} ${y + 12}`}
                            fill="none"
                            stroke="#1C1917"
                            strokeWidth="2"
                          />
                        )}
                        {obs.hp !== undefined && obs.maxHp !== undefined && (
                          <g>
                            {Array.from({ length: obs.maxHp }).map((_, i) => (
                              <circle
                                key={i}
                                cx={x - ((obs.maxHp! - 1) * 7) / 2 + i * 7}
                                cy={y + 18}
                                r="2.3"
                                fill={i < obs.hp! ? '#FACC15' : '#292524'}
                                stroke="#000"
                                strokeWidth="0.6"
                              />
                            ))}
                          </g>
                        )}
                      </g>
                    )}

                    {/* Destructible Siege Gatehouse */}
                    {obs?.kind === 'gate' && (
                      <g pointerEvents="none">
                        <ellipse cx={x + 5} cy={y + 15} rx="25" ry="8" fill="url(#battleCastShadow)" />
                        <ellipse cx={x} cy={y + 14} rx="23" ry="7" fill="url(#battleGroundAO)" />
                        <rect
                          x={x - 18}
                          y={y - 16}
                          width="36"
                          height="30"
                          rx="2"
                          fill="#5C3D1E"
                          stroke="#1C1208"
                          strokeWidth="1.6"
                        />
                        <line x1={x - 10} y1={y - 15} x2={x - 10} y2={y + 13} stroke="#2E1D0D" strokeWidth="1.6" />
                        <line x1={x} y1={y - 15} x2={x} y2={y + 13} stroke="#2E1D0D" strokeWidth="1.6" />
                        <line x1={x + 10} y1={y - 15} x2={x + 10} y2={y + 13} stroke="#2E1D0D" strokeWidth="1.6" />
                        <line x1={x - 17} y1={y - 4} x2={x + 17} y2={y - 4} stroke="#94A3B8" strokeWidth="1.8" />
                        <line x1={x - 17} y1={y + 5} x2={x + 17} y2={y + 5} stroke="#94A3B8" strokeWidth="1.8" />
                        {obs.hp !== undefined && obs.maxHp !== undefined && (
                          <g>
                            {Array.from({ length: obs.maxHp }).map((_, i) => (
                              <circle
                                key={i}
                                cx={x - ((obs.maxHp! - 1) * 7) / 2 + i * 7}
                                cy={y + 19}
                                r="2.3"
                                fill={i < obs.hp! ? '#F97316' : '#292524'}
                                stroke="#000"
                                strokeWidth="0.6"
                              />
                            ))}
                          </g>
                        )}
                      </g>
                    )}

                    {/* Painted Biome-Matched Natural Obstacles replacing primitive SVG shapes */}
                    {obs && obs.kind !== 'wall' && obs.kind !== 'gate' && obs.kind !== 'moat' && (() => {
                      const obsSpriteKey =
                        obs.kind === 'tree'
                          ? combat.terrain === 'sand'
                            ? 'forest_palm'
                            : combat.terrain === 'swamp'
                            ? 'forest_willow'
                            : combat.terrain === 'mountain'
                            ? 'forest_pine'
                            : 'forest_oak'
                          : obs.kind === 'ruin'
                          ? combat.terrain === 'sand'
                            ? 'decor_obelisk'
                            : 'prop_ruin_pillars'
                          : combat.terrain === 'sand'
                          ? 'decor_sand_rocks'
                          : combat.terrain === 'mountain'
                          ? 'decor_crystals'
                          : 'prop_boulder_cluster';
                      const obsW = obs.kind === 'tree' ? 68 : 54;
                      const obsH = obs.kind === 'tree' ? 64 : 50;
                      const flipObs = (q + r) % 2 === 1;
                      return (
                        <g pointerEvents="none">
                          <ellipse cx={x + 4} cy={y + 11} rx={obsW * 0.34} ry="6" fill="url(#battleCastShadow)" />
                          <ellipse cx={x} cy={y + 11} rx={obsW * 0.28} ry="4.8" fill="url(#battleGroundAO)" />
                          <SvgSprite
                            spriteKey={obsSpriteKey}
                            x={x - obsW / 2}
                            y={y + 12 - obsH}
                            width={obsW}
                            height={obsH}
                            flipX={flipObs}
                          />
                        </g>
                      );
                    })()}
                  </g>
                );
              })
            )}

            {/* Layer 2: Animated Marching Move / Charge Path Preview Line */}
            {previewPath.length > 0 && activeUnit && (() => {
              const startPt = combatHexPos(activeUnit.q, activeUnit.r);
              const pts = [startPt, ...previewPath.map((s) => combatHexPos(s.q, s.r))];
              const polyStr = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
              const lastPt = pts[pts.length - 1];
              const pathColor = plannedAttackFromHex ? '#FDE047' : '#4ADE80';
              return (
                <g pointerEvents="none">
                  <polyline
                    points={polyStr}
                    fill="none"
                    stroke="rgba(10,12,8,0.55)"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <polyline
                    points={polyStr}
                    fill="none"
                    stroke={pathColor}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-path-dash"
                  />
                  <circle
                    cx={lastPt.x}
                    cy={lastPt.y}
                    r="6.5"
                    fill={pathColor}
                    stroke="#0F172A"
                    strokeWidth="1.6"
                  />
                </g>
              );
            })()}

            {/* Layer 2A: Ground tactical dots marking every reachable flanking cell around the opponent */}
            {plannedAttackFromHex && hoveredUnit && activeUnit && !isActiveRangedShot && (
              <g pointerEvents="none">
                {attackApproachCandidates.map((cand) => {
                  const cp = combatHexPos(cand.q, cand.r);
                  const isChosen =
                    cand.q === plannedAttackFromHex.q && cand.r === plannedAttackFromHex.r;
                  return (
                    <circle
                      key={`cand_${cand.q}_${cand.r}`}
                      cx={cp.x}
                      cy={cp.y}
                      r={isChosen ? 9 : 4.5}
                      fill={isChosen ? 'rgba(253, 224, 71, 0.92)' : 'rgba(253, 224, 71, 0.5)'}
                      stroke={isChosen ? '#7F1D1D' : '#1E1B18'}
                      strokeWidth={isChosen ? 2.2 : 1.2}
                    />
                  );
                })}
              </g>
            )}

            {/* Layer 2B: Movement Dust Puffs */}
            <g pointerEvents="none">
              {battleDust.map((p) => (
                <circle
                  key={p.id}
                  cx={p.x}
                  cy={p.y}
                  r={6}
                  fill="#D6C29C"
                  className="animate-dust-puff"
                  style={{ ['--dust-dx' as string]: `${p.dx}px` }}
                />
              ))}
            </g>

            {/* Layer 3: Smooth Walking/Flying Grounded Living Painted Units */}
            {livingUnits.map((unit) => {
              const basePos = combatHexPos(unit.q, unit.r);
              const animPos = unitAnimPos[unit.uid];
              const x = animPos ? animPos.x : basePos.x;
              const y = animPos ? animPos.y : basePos.y;
              const isMoving = Boolean(animPos) || movingUnitIds.has(unit.uid);
              const isFlying = CREATURES[unit.creatureId].abilities.includes('flying');
              const isHitUnit = Boolean(
                fxHasLanded &&
                  isShakeKind &&
                  fx &&
                  ((fx.targetQ === unit.q && fx.targetR === unit.r) ||
                    (fx.kind === 'chain' && fx.chainHexes?.some((h) => h.q === unit.q && h.r === unit.r)) ||
                    (fx.kind === 'fireball' &&
                      hexDistance(fx.targetQ, fx.targetR, unit.q, unit.r) <= (fx.aoeRadius ?? 1)))
              );
              const isLunging = Boolean(
                fxLaunchActive &&
                  isMeleeLikeFx &&
                  fx &&
                  fx.fromQ === unit.q &&
                  fx.fromR === unit.r
              );
              const lungeClass = isLunging
                ? fx!.targetQ < unit.q
                  ? 'animate-lunge-left'
                  : 'animate-lunge-right'
                : '';
              const isHighlighted = unit.uid === highlightedUnitUid;
              const activeTags = getActiveStatusTags(unit);
              const tier = CREATURES[unit.creatureId].tier;
              const spriteSize =
                tier >= 7 || unit.creatureId === 'bone_dragon' || unit.creatureId === 'ruby_dragon'
                  ? 92
                  : tier >= 5 || unit.creatureId === 'griffin' || unit.creatureId === 'minotaur_king'
                  ? 82
                  : 72;
              const feetY = 10;
              const flipX =
                isMoving && unitMoveFlipRef.current.has(unit.uid)
                  ? unitMoveFlipRef.current.get(unit.uid)!
                  : unit.side === 'defender';
              const bodyAnimClass = isHitUnit
                ? 'animate-hit-shake'
                : lungeClass
                ? lungeClass
                : !isMoving
                ? 'animate-unit-idle'
                : '';
              const idleDelay = -((unit.q * 7 + unit.r * 13) % 10) * 0.27;
              const isTurnUnit = unit.uid === combat.activeUnitUid;
              const shadowAnimClass = isMoving
                ? isFlying
                  ? 'animate-shadow-fly'
                  : 'animate-shadow-breathe'
                : '';
              const spriteMode = isMoving ? 'move' : isLunging ? 'attack' : 'idle';
              return (
                <g
                  key={unit.uid}
                  transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                  onMouseEnter={() => setHoveredHex({ q: unit.q, r: unit.r })}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (inspectedUnitUid) setInspectedUnitUid(null);
                    handleHexClick(unit.q, unit.r);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (selectedSpell) {
                      setSelectedSpell(null);
                      return;
                    }
                    setInspectedUnitUid(unit.uid);
                  }}
                  onTouchStart={(e) => {
                    if (e.touches.length === 2) {
                      e.preventDefault();
                      e.stopPropagation();
                      setInspectedUnitUid(unit.uid);
                    }
                  }}
                  className={attackableUnitIds.has(unit.uid) || selectedSpell ? 'cursor-pointer' : 'cursor-default'}
                >
                  {/* Soft ambient occlusion & directional cast shadow anchored directly under feet */}
                  <ellipse
                    cx={5}
                    cy={feetY}
                    rx={spriteSize * 0.31}
                    ry={6.5}
                    fill="url(#battleCastShadow)"
                    className={shadowAnimClass}
                  />
                  <ellipse
                    cx={0}
                    cy={feetY - 0.5}
                    rx={spriteSize * 0.27}
                    ry={5.6}
                    fill="url(#battleGroundAO)"
                    className={shadowAnimClass}
                  />
                  {isTurnUnit && combat.status === 'active' && (
                    <ellipse
                      cx={0}
                      cy={feetY - 1}
                      rx={spriteSize * 0.35}
                      ry={9.2}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="2.4"
                      className="animate-active-ring"
                      pointerEvents="none"
                    />
                  )}
                  {isHighlighted && (
                    <ellipse
                      cx={0}
                      cy={3}
                      rx={28}
                      ry={13}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="3"
                    />
                  )}
                  <g
                    key={
                      isHitUnit && fx
                        ? `${unit.uid}_hit_${fx.id}`
                        : isLunging && fx
                        ? `${unit.uid}_lng_${fx.id}`
                        : isMoving
                        ? `${unit.uid}_mov`
                        : `${unit.uid}_idle`
                    }
                    className={bodyAnimClass}
                    style={bodyAnimClass === 'animate-unit-idle' ? { animationDelay: `${idleDelay}s` } : undefined}
                  >
                    <ArticulatedSvgSprite
                      spriteKey={unit.creatureId}
                      x={-spriteSize / 2}
                      y={feetY - spriteSize}
                      width={spriteSize}
                      height={spriteSize}
                      flipX={flipX}
                      mode={spriteMode}
                    />

                    {/* Classic HoMM3 Stack Count Ribbon tucked at feet */}
                    <rect
                      x={-16}
                      y={6}
                      width="32"
                      height="13.5"
                      rx="2"
                      fill={unit.side === 'attacker' ? '#1E3A8A' : '#7F1D1D'}
                      stroke={unit.upgraded ? '#FFE27A' : '#F0CE68'}
                      strokeWidth={unit.upgraded ? 1.6 : 1}
                    />
                    <text
                      x={0}
                      y={16}
                      textAnchor="middle"
                      fontSize="9.8"
                      fontWeight="700"
                      fill={unit.upgraded ? '#FFF3B0' : '#FFFFFF'}
                    >
                      {unit.count}
                    </text>
                    {unit.upgraded && (
                      <text
                        x={16}
                        y={11}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="900"
                        fill="#FDE047"
                        stroke="#1A120B"
                        strokeWidth="2"
                        paintOrder="stroke"
                      >
                        ★
                      </text>
                    )}

                    {/* Compact HP Bar above unit head */}
                    <rect x={-16} y={feetY - spriteSize - 4} width="32" height="3.5" fill="#0F0A06" />
                    <rect
                      x={-16}
                      y={feetY - spriteSize - 4}
                      width={Math.max(2, (32 * unit.currentHp) / unit.maxHp)}
                      height="3.5"
                      fill={unit.side === 'attacker' ? '#4ADE80' : '#F87171'}
                    />

                    {/* Active Buff/Debuff Dots */}
                    {activeTags.slice(0, 3).map((tag, ti) => (
                      <circle
                        key={tag.label}
                        cx={16 - ti * 7}
                        cy={feetY - spriteSize + 4}
                        r="3.2"
                        fill={tag.positive ? '#FACC15' : '#C084FC'}
                        stroke="#000"
                        strokeWidth="0.7"
                      />
                    ))}
                  </g>
                </g>
              );
            })}

            {/* Layer 3B: Directional Melee Attack Arrow (above units so direction is always clear) */}
            {plannedAttackFromHex && hoveredUnit && activeUnit && !isActiveRangedShot && (() => {
              const fromPt = combatHexPos(plannedAttackFromHex.q, plannedAttackFromHex.r);
              const toPt = combatHexPos(hoveredUnit.q, hoveredUnit.r);
              const dx = toPt.x - fromPt.x;
              const dy = toPt.y - fromPt.y;
              const len = Math.hypot(dx, dy);
              if (len < 1) return null;
              const ux = dx / len;
              const uy = dy / len;
              const startX = fromPt.x + ux * 8;
              const startY = fromPt.y + uy * 8;
              const tipX = toPt.x - ux * 10;
              const tipY = toPt.y - uy * 10;
              const shaftEndX = tipX - ux * 12;
              const shaftEndY = tipY - uy * 12;
              const px = -uy;
              const py = ux;
              const headLeftX = shaftEndX + px * 9.5;
              const headLeftY = shaftEndY + py * 9.5;
              const headRightX = shaftEndX - px * 9.5;
              const headRightY = shaftEndY - py * 9.5;
              return (
                <g pointerEvents="none">
                  {/* Compass hint ring when multiple flanking sides are available */}
                  {attackApproachCandidates.length > 1 && (
                    <circle
                      cx={toPt.x}
                      cy={toPt.y}
                      r={COMBAT_HEX_SIZE * 0.74}
                      fill="none"
                      stroke="rgba(253,224,71,0.65)"
                      strokeWidth="1.6"
                      strokeDasharray="4 4"
                    />
                  )}
                  <line
                    x1={startX}
                    y1={startY}
                    x2={shaftEndX}
                    y2={shaftEndY}
                    stroke="rgba(15,10,8,0.9)"
                    strokeWidth="10"
                    strokeLinecap="round"
                  />
                  <line
                    x1={startX}
                    y1={startY}
                    x2={shaftEndX}
                    y2={shaftEndY}
                    stroke="#FACC15"
                    strokeWidth="5.6"
                    strokeLinecap="round"
                  />
                  <line
                    x1={startX}
                    y1={startY}
                    x2={shaftEndX}
                    y2={shaftEndY}
                    stroke="#EF4444"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />
                  <polygon
                    points={`${tipX.toFixed(1)},${tipY.toFixed(1)} ${headLeftX.toFixed(1)},${headLeftY.toFixed(1)} ${headRightX.toFixed(1)},${headRightY.toFixed(1)}`}
                    fill="#FDE047"
                    stroke="#7F1D1D"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })()}

            {/* Layer 4: Dynamic Spell, Siege, Ranged, Morale & Luck FX */}
            {fx && fxPos && (
              <g key={fx.id} pointerEvents="none">
                {/* Chain Lightning jagged polyline strikes first, impact rings burst on arrival */}
                {fx.kind === 'chain' && chainPoints && (
                  <g className="animate-lightning-flash">
                    <polyline
                      points={chainPoints}
                      fill="none"
                      stroke="#38BDF8"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.65"
                    />
                    <polyline
                      points={chainPoints}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {fxHasLanded &&
                      (fx.chainHexes || []).map((ch, idx) => {
                        const pt = combatHexPos(ch.q, ch.r);
                        return (
                          <circle
                            key={idx}
                            cx={pt.x}
                            cy={pt.y}
                            r="16"
                            fill="#BAE6FD"
                            opacity="0.45"
                          />
                        );
                      })}
                  </g>
                )}

                {/* Fireball expanding shockwave (orb charges first, blast erupts on impact) */}
                {fx.kind === 'fireball' && (
                  <g>
                    {!fxHasLanded ? (
                      <circle
                        cx={fxPos.x}
                        cy={fxPos.y - 16}
                        r="14"
                        fill="#FDE047"
                        stroke="#F97316"
                        strokeWidth="4"
                        opacity="0.9"
                        className="animate-spell-flash"
                      />
                    ) : (
                      <>
                        <circle
                          cx={fxPos.x}
                          cy={fxPos.y}
                          r="52"
                          fill="rgba(249, 115, 22, 0.35)"
                          stroke="#FDE047"
                          strokeWidth="4"
                          className="animate-aura-expand"
                        />
                        <circle
                          cx={fxPos.x}
                          cy={fxPos.y}
                          r="26"
                          fill="#FEF08A"
                          opacity="0.7"
                          className="animate-spell-flash"
                        />
                      </>
                    )}
                  </g>
                )}

                {/* Siege Catapult flaming boulder arc (travels first, explodes on impact) */}
                {fx.kind === 'siege_wall' && siegeStart && (
                  <g>
                    <path
                      d={`M ${siegeStart.x} ${siegeStart.y} Q ${(siegeStart.x + fxPos.x) / 2} ${Math.min(siegeStart.y, fxPos.y) - 95} ${fxPos.x} ${fxPos.y}`}
                      fill="none"
                      stroke="#FB923C"
                      strokeWidth="3.2"
                      strokeDasharray="8 5"
                      className="animate-lightning-flash"
                    />
                    {fxHasLanded && (
                      <circle
                        cx={fxPos.x}
                        cy={fxPos.y}
                        r="28"
                        fill="rgba(251, 146, 60, 0.45)"
                        stroke="#FDE047"
                        strokeWidth="2.5"
                        className="animate-aura-expand"
                      />
                    )}
                  </g>
                )}

                {/* Single-target damage spell burst */}
                {fx.kind === 'spell' && (
                  <circle
                    cx={fxPos.x}
                    cy={fxPos.y - 14}
                    r={fxHasLanded ? 24 : 11}
                    fill={fxHasLanded ? 'rgba(56, 189, 248, 0.3)' : 'rgba(186, 230, 253, 0.85)'}
                    stroke="#7DD3FC"
                    strokeWidth={fxHasLanded ? 3.5 : 2.5}
                    className={fxHasLanded ? 'animate-aura-expand' : 'animate-spell-flash'}
                  />
                )}

                {/* Buff / Heal emerald/cyan aura ring */}
                {(fx.kind === 'buff' || fx.kind === 'heal') && (
                  <circle
                    cx={fxPos.x}
                    cy={fxPos.y}
                    r="28"
                    fill="none"
                    stroke={fx.kind === 'heal' ? '#4ADE80' : '#38BDF8'}
                    strokeWidth="4"
                    className="animate-aura-expand"
                  />
                )}

                {/* Debuff purple ring */}
                {fx.kind === 'debuff' && (
                  <circle
                    cx={fxPos.x}
                    cy={fxPos.y}
                    r="28"
                    fill="none"
                    stroke="#C084FC"
                    strokeWidth="4"
                    className="animate-aura-expand"
                  />
                )}

                {/* Morale / Luck radiant golden burst (delayed until impact when tied to a lucky strike) */}
                {(fx.kind === 'morale' || (fx.kind === 'luck' && fxHasLanded)) && (
                  <circle
                    cx={fxPos.x}
                    cy={fxPos.y}
                    r="34"
                    fill="rgba(250, 204, 21, 0.2)"
                    stroke="#FEF08A"
                    strokeWidth="4.5"
                    className="animate-aura-expand"
                  />
                )}

                {/* Melee slash arc (plays during swing) & radial spark burst (fires strictly on impact) */}
                {isMeleeLikeFx && fxLaunchActive && (
                  <g>
                    <path
                      d={`M${fxPos.x - 26} ${fxPos.y - 42} Q${fxPos.x + 8} ${fxPos.y - 18} ${fxPos.x - 6} ${fxPos.y + 8}`}
                      fill="none"
                      stroke="#FFFBEB"
                      strokeWidth="4.5"
                      strokeLinecap="round"
                      className="animate-slash-arc"
                      style={{ animationDuration: `${Math.max(120, Math.round(impactDelayMs * 1.15))}ms` }}
                    />
                    <path
                      d={`M${fxPos.x - 22} ${fxPos.y - 38} Q${fxPos.x + 12} ${fxPos.y - 16} ${fxPos.x - 2} ${fxPos.y + 6}`}
                      fill="none"
                      stroke="#FDE047"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      className="animate-slash-arc"
                      style={{ animationDuration: `${Math.max(120, Math.round(impactDelayMs * 1.15))}ms` }}
                    />
                    {fxHasLanded &&
                      [
                        [-24, -28],
                        [26, -24],
                        [18, -42],
                        [-18, -10],
                        [24, 2],
                        [-8, -46],
                      ].map(([sx, sy], si) => (
                        <circle
                          key={si}
                          cx={fxPos.x}
                          cy={fxPos.y - 18}
                          r={2.8}
                          fill={si % 2 === 0 ? '#FEF08A' : '#FB923C'}
                          className="animate-impact-spark"
                          style={{
                            ['--sx' as string]: `${sx}px`,
                            ['--sy' as string]: `${sy}px`,
                          }}
                        />
                      ))}
                  </g>
                )}

                {/* Environmental / moat damage without attacker */}
                {fx.kind === 'damage' && !isMeleeLikeFx && fxHasLanded && (
                  <circle
                    cx={fxPos.x}
                    cy={fxPos.y - 12}
                    r="18"
                    fill="none"
                    stroke="#F87171"
                    strokeWidth="2.6"
                    className="animate-aura-expand"
                  />
                )}

                {/* Ranged / Guard Tower projectile: arrow flies FIRST, impact burst erupts strictly AFTER it arrives */}
                {isRangedLikeFx &&
                  fx.fromQ !== undefined &&
                  fx.fromR !== undefined && (() => {
                    const startPt = combatHexPos(fx.fromQ, fx.fromR);
                    const dx = fxPos.x - startPt.x;
                    const dy = fxPos.y - startPt.y;
                    const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
                    const color = fx.kind === 'tower' ? '#FB923C' : '#FDE047';
                    return (
                      <g>
                        {!fxHasLanded && (
                          <>
                            <line
                              x1={startPt.x}
                              y1={startPt.y - 20}
                              x2={fxPos.x}
                              y2={fxPos.y - 20}
                              stroke={color}
                              strokeWidth="1.4"
                              strokeDasharray="6 6"
                              opacity="0.28"
                            />
                            <g
                              className="animate-projectile-race"
                              style={{
                                animationDuration: `${impactDelayMs}ms`,
                                ['--dx' as string]: `${dx}px`,
                                ['--dy' as string]: `${dy}px`,
                              }}
                            >
                              <g transform={`translate(${startPt.x}, ${startPt.y - 20}) rotate(${angle})`}>
                                <line x1="-16" y1="0" x2="8" y2="0" stroke={color} strokeWidth="3.4" strokeLinecap="round" />
                                <polygon points="12,0 3,-4.5 3,4.5" fill="#FFFFFF" />
                              </g>
                            </g>
                          </>
                        )}
                        {fxHasLanded && (
                          <>
                            <circle
                              cx={fxPos.x}
                              cy={fxPos.y - 16}
                              r="17"
                              fill="none"
                              stroke={color}
                              strokeWidth="2.8"
                              className="animate-aura-expand"
                            />
                            {[
                              [-18, -22],
                              [18, -18],
                              [14, 12],
                              [-14, 14],
                            ].map(([sx, sy], si) => (
                              <circle
                                key={si}
                                cx={fxPos.x}
                                cy={fxPos.y - 18}
                                r="2.6"
                                fill="#FEF08A"
                                className="animate-impact-spark"
                                style={{
                                  ['--sx' as string]: `${sx}px`,
                                  ['--sy' as string]: `${sy}px`,
                                }}
                              />
                            ))}
                          </>
                        )}
                      </g>
                    );
                  })()}

                {/* Floating Damage/Effect Label appears strictly AFTER impact lands */}
                {fxHasLanded && (
                  <g className="animate-damage-float">
                    <text
                      x={fxPos.x}
                      y={fxPos.y - 48}
                      textAnchor="middle"
                      fontSize="13.5"
                      fontWeight="800"
                      fill={
                        fx.kind === 'heal'
                          ? '#86EFAC'
                          : fx.kind === 'spell' || fx.kind === 'chain'
                          ? '#7DD3FC'
                          : fx.kind === 'fireball' || fx.kind === 'siege_wall' || fx.kind === 'tower'
                          ? '#FDBA74'
                          : fx.kind === 'debuff'
                          ? '#D8B4FE'
                          : fx.kind === 'buff'
                          ? '#67E8F9'
                          : fx.kind === 'morale' || fx.kind === 'luck'
                          ? '#FEF08A'
                          : '#FDE047'
                      }
                      stroke="#000000"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {fx.label}
                    </text>
                  </g>
                )}
              </g>
            )}
          </svg>
            </div>
          </div>

          {/* Open Leather-Bound Combat Spellbook */}
          {spellDrawerOpen && activeHero && (() => {
            const halfIdx = Math.ceil(activeHero.spells.length / 2);
            const leftSpells = activeHero.spells.slice(0, halfIdx);
            const rightSpells = activeHero.spells.slice(halfIdx);

            const renderSpellPageEntry = (spId: SpellId) => {
              const sp = SPELLS[spId];
              const enoughMana = activeHero.mana >= sp.manaCost;
              const effect = getSpellEffectInfo(spId, activeHero.spellPower);
              const toneClass =
                effect.tone === 'damage'
                  ? 'bg-[#7F1D1D] text-[#FEE2E2] border-[#991B1B]'
                  : effect.tone === 'heal'
                  ? 'bg-[#14532D] text-[#DCFCE7] border-[#166534]'
                  : effect.tone === 'buff'
                  ? 'bg-[#1E3A8A] text-[#DBEAFE] border-[#1D4ED8]'
                  : 'bg-[#581C87] text-[#F3E8FF] border-[#6B21A8]';
              return (
                <button
                  key={spId}
                  type="button"
                  disabled={!enoughMana}
                  title={`${sp.name} — ${sp.description}`}
                  onClick={() => {
                    setSelectedSpell(spId);
                    setSpellDrawerOpen(false);
                  }}
                  className={`p-2 flex flex-col items-center text-center border rounded-xs cursor-pointer disabled:opacity-40 transition-all ${
                    selectedSpell === spId
                      ? 'bg-[#C99B3B]/35 border-[#6E4410] ring-2 ring-[#A87520]'
                      : 'bg-[#F8ECCF]/65 border-[#B5925A]/75 hover:bg-[#FFF6DD] hover:border-[#7A521E]'
                  }`}
                >
                  <div className="relative mb-1">
                    <SpellIcon spellId={spId} name={sp.name} size={46} className="shadow-md" />
                    <span
                      className="absolute -top-1.5 -right-2 px-1 py-0.5 leading-none font-mono-nums text-[9px] font-bold bg-[#14233C] text-[#7BC4FF] border border-[#5A86C8] rounded-xs shadow"
                      title="Custo de Mana"
                    >
                      {sp.manaCost} MP
                    </span>
                  </div>
                  <div className="text-[11px] font-display font-bold text-[#2D1A0B] leading-tight line-clamp-1">
                    {sp.name}
                  </div>
                  <span
                    className={`mt-0.5 px-1.5 py-0.5 text-[9.5px] font-mono-nums font-bold border rounded-xs leading-none ${toneClass}`}
                  >
                    {effect.label}
                  </span>
                  <div className="text-[9px] text-[#7A5122] font-medium mt-0.5 leading-tight">
                    Nv.{sp.level} · {sp.element}
                  </div>
                </button>
              );
            };

            return (
              <div
                onClick={() => setSpellDrawerOpen(false)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setSpellDrawerOpen(false);
                  setSelectedSpell(null);
                }}
                className="absolute inset-0 z-25 bg-black/50 flex items-center justify-center p-2 sm:p-4"
              >
                {/* Book Outer Leather Binding */}
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="relative w-full max-w-4xl max-h-[90%] flex flex-col select-none"
                >
                  {/* Soft table shadow under the open tome */}
                  <div className="relative bg-gradient-to-b from-[#4E2E14] via-[#3A200C] to-[#261407] p-2.5 sm:p-3 rounded-[18px] rounded-b-[22px] border-2 border-[#8C6830] shadow-[0_24px_60px_rgba(0,0,0,0.85),inset_0_2px_0_rgba(245,214,119,0.28)]">
                    {/* Gilded brass corner clasps */}
                    <span className="pointer-events-none absolute top-1 left-1 w-5 h-5 border-t-2 border-l-2 border-[#D8B258] rounded-tl-[12px]" />
                    <span className="pointer-events-none absolute top-1 right-1 w-5 h-5 border-t-2 border-r-2 border-[#D8B258] rounded-tr-[12px]" />
                    <span className="pointer-events-none absolute bottom-1 left-1 w-5 h-5 border-b-2 border-l-2 border-[#D8B258] rounded-bl-[14px]" />
                    <span className="pointer-events-none absolute bottom-1 right-1 w-5 h-5 border-b-2 border-r-2 border-[#D8B258] rounded-br-[14px]" />

                    {/* Stacked parchment page edges visible beneath cover */}
                    <div className="relative flex flex-col sm:flex-row items-stretch rounded-[12px] bg-[#C8AE7D] p-[3px] shadow-[0_4px_0_#9E8252,0_7px_0_#7A6037]">
                      {/* Left Page */}
                      <div className="relative flex-1 min-w-0 bg-gradient-to-r from-[#E6CE9D] via-[#F4E4BE] to-[#E2C792] rounded-t-[10px] sm:rounded-tr-none sm:rounded-l-[10px] px-3 sm:px-5 py-3 shadow-[inset_-14px_0_22px_rgba(78,48,18,0.22),inset_4px_0_10px_rgba(110,76,34,0.12)] max-h-[62vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-[#8C6D2E]/55 pb-1.5 mb-2.5">
                          <span className="font-display font-bold text-xs sm:text-sm text-[#3B2310]">
                            Grimório de {activeHero.name}
                          </span>
                          <span className="font-mono-nums text-[10.5px] font-bold text-[#1B4A7E]">
                            Mana: {activeHero.mana}/{activeHero.maxMana}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {leftSpells.map(renderSpellPageEntry)}
                        </div>
                        <div className="mt-2.5 text-center text-[9.5px] font-display italic text-[#7A5930]">
                          Página I
                        </div>
                      </div>

                      {/* Central Leather Spine / Book Gutter */}
                      <div className="hidden sm:block relative w-5 shrink-0 bg-gradient-to-r from-[#7B5A2C] via-[#2B190B] to-[#7B5A2C] shadow-[inset_0_0_8px_rgba(0,0,0,0.7)]">
                        {/* Crimson silk ribbon bookmark draping out the bottom */}
                        <div className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 w-3.5 h-10 bg-gradient-to-b from-[#9E1C1C] to-[#6E1111] shadow-md [clip-path:polygon(0_0,100%_0,100%_100%,50%_76%,0_100%)]" />
                      </div>
                      <div className="sm:hidden h-2 bg-gradient-to-b from-[#7B5A2C] via-[#2B190B] to-[#7B5A2C]" />

                      {/* Right Page */}
                      <div className="relative flex-1 min-w-0 bg-gradient-to-l from-[#E6CE9D] via-[#F4E4BE] to-[#E2C792] rounded-b-[10px] sm:rounded-bl-none sm:rounded-r-[10px] px-3 sm:px-5 py-3 shadow-[inset_14px_0_22px_rgba(78,48,18,0.22),inset_-4px_0_10px_rgba(110,76,34,0.12)] max-h-[62vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-[#8C6D2E]/55 pb-1.5 mb-2.5">
                          <span className="text-[10.5px] font-display text-[#6B4A22]">
                            {activeHero.spells.length} magias disponíveis
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSpellDrawerOpen(false);
                              setSelectedSpell(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-display font-bold text-[#6E3510] hover:text-black border border-[#9E7B3C]/60 bg-[#EBD7AD]/70 rounded-xs cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                            Fechar
                          </button>
                        </div>
                        {rightSpells.length > 0 ? (
                          <div className="grid grid-cols-2 gap-2">
                            {rightSpells.map(renderSpellPageEntry)}
                          </div>
                        ) : (
                          <div className="h-32 flex items-center justify-center text-xs italic text-[#7A5930]">
                            Nenhuma magia nesta página.
                          </div>
                        )}
                        <div className="mt-2.5 text-center text-[9.5px] font-display italic text-[#7A5930]">
                          Página II
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Combat Result Scroll Overlay (waits until final killing blow finishes) */}
          {combat.status !== 'active' && !impactPending && settledCombatEndId === combat.id && (
            <div className="absolute inset-0 z-30 bg-black/75 flex items-center justify-center p-6">
              <ScrollNoticeFrame
                maxWidthClass="max-w-md"
                variant={combat.status === 'attacker_won' ? 'victory' : 'defeat'}
                sealIcon={
                  combat.status === 'attacker_won' ? (
                    <Crown className="w-6 h-6" />
                  ) : (
                    <Skull className="w-6 h-6" />
                  )
                }
              >
                <div className="text-center space-y-3.5">
                  <h3 className="text-2xl font-display font-bold text-[#341E0A]">
                    {combat.status === 'attacker_won' ? 'Vitória Gloriosa!' : 'Derrota em Batalha'}
                  </h3>
                  <div className="homm-scroll-divider" />
                  <p className="text-sm text-[#4A3016] leading-relaxed">
                    {combat.status === 'attacker_won'
                      ? 'As forças inimigas foram dizimadas no campo hexagonal e o triunfo ecoa por todo o reino.'
                      : 'Seu exército não conseguiu romper as linhas inimigas desta vez.'}
                  </p>
                  {combat.rewards && (
                    <div className="py-2.5 border-y border-[#8C6126]/45 flex items-center justify-center gap-6 text-sm font-mono-nums font-bold text-[#3B220B]">
                      <span>+{combat.rewards.xp} XP</span>
                      {combat.rewards.gold > 0 && (
                        <>
                          <span aria-hidden="true" className="text-[#8C6126]/60">·</span>
                          <span className="text-[#7A4B0E]">+{combat.rewards.gold} Ouro</span>
                        </>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={onCloseCombat}
                    className="homm-btn-gold w-full py-2.5 text-sm whitespace-nowrap cursor-pointer"
                  >
                    Retornar ao Mapa
                  </button>
                </div>
              </ScrollNoticeFrame>
            </div>
          )}
        </div>

        {/* Action Controls Bar */}
        <div className="px-3 py-2 bg-[#1A120B] border-t-2 border-[#8C6D2E] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!isPlayerTurn || activeUnit?.side !== 'attacker'}
              onClick={() => onCombatAction({ type: 'retreat' })}
              className="homm-btn px-2.5 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5 text-rose-400" />
              Retirar
            </button>
            <button
              type="button"
              disabled={!isPlayerTurn}
              onClick={onAutoCombat}
              className="homm-btn px-2.5 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5 text-[#F4CE52]" />
              Auto
            </button>
            <button
              type="button"
              onClick={() => setBattleLogOpen((v) => !v)}
              className={`homm-btn px-2 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                battleLogOpen ? 'border-[#F5D677]' : ''
              }`}
              title="Registro da Batalha"
            >
              <ScrollText className={`w-3.5 h-3.5 ${battleLogOpen ? 'text-[#F4CE52]' : 'text-[#C8B288]'}`} />
            </button>

            <div className="flex items-center gap-0.5 bg-[#120C07] border border-[#5A421E] p-0.5 ml-1">
              {[1, 1.5, 2].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setBattleZoom(preset)}
                  className={`px-1.5 py-0.5 text-[10.5px] font-mono-nums cursor-pointer whitespace-nowrap ${
                    Math.abs(battleZoom - preset) < 0.1
                      ? 'bg-[#8C6D2E] text-[#FFF8DE] font-bold'
                      : 'text-[#CBB58A] hover:text-[#FFF3CD]'
                  }`}
                  title={`Zoom do campo de batalha ${preset}x`}
                >
                  {preset}×
                </button>
              ))}
              <button
                type="button"
                onClick={() => setBattleZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                className="px-1.5 py-0.5 text-[11px] text-[#CBB58A] hover:text-white cursor-pointer"
                aria-label="Reduzir zoom da batalha"
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setBattleZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                className="px-1.5 py-0.5 text-[11px] text-[#CBB58A] hover:text-white cursor-pointer"
                aria-label="Aumentar zoom da batalha"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex-1 min-w-[200px] homm-inset px-3 py-1.5 text-center text-xs">
            {hoveredSpellPreview ? (
              <span
                className={`font-semibold inline-flex items-center justify-center gap-1.5 ${
                  hoveredSpellPreview.tone === 'damage'
                    ? 'text-[#FCA5A5]'
                    : hoveredSpellPreview.tone === 'heal'
                    ? 'text-[#86EFAC]'
                    : 'text-[#D8B4FE]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {hoveredSpellPreview.text}
              </span>
            ) : hoverDamagePreview && hoveredUnit ? (
              <span className="font-semibold text-[#FDE047] inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
                <span className="inline-flex items-center gap-1">
                  <Crosshair className="w-3.5 h-3.5" />
                  {getCreatureEffectiveDef(hoveredUnit.creatureId, hoveredUnit.upgraded).name}
                  {hoveredUnit.upgraded ? ' ★' : ''}: {hoverDamagePreview.min}–{hoverDamagePreview.max} (~{hoverDamagePreview.minKills}–{hoverDamagePreview.maxKills})
                </span>
                {hoverDamagePreview.rangedPenalty && (
                  <span className="text-rose-300 font-normal">½ Dano (Alcance/Muralha)</span>
                )}
                {hoverDamagePreview.joustBonus > 0 && (
                  <span className="text-emerald-300 font-normal">
                    +{Math.round(hoverDamagePreview.joustBonus * 100)}% Investida
                  </span>
                )}
                {!isActiveRangedShot && (
                  <span className={targetWillRetaliate ? 'text-amber-300 font-normal' : 'text-emerald-300 font-normal'}>
                    {targetWillRetaliate ? 'Contra-ataca' : 'Sem retaliação'}
                  </span>
                )}
              </span>
            ) : (
              <span className="text-[#E5D3AD] truncate block">
                {combat.log[0]?.text || 'Botão direito ou 2 dedos em uma tropa para ver atributos'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!canCastSpell}
              onClick={() => setSpellDrawerOpen((v) => !v)}
              className="homm-btn px-3 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-sky-300" />
              Magia
            </button>
            <button
              type="button"
              disabled={!isPlayerTurn}
              onClick={() => onCombatAction({ type: 'wait' })}
              className="homm-btn px-3 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5 text-amber-300" />
              Esperar
            </button>
            <button
              type="button"
              disabled={!isPlayerTurn}
              onClick={() => onCombatAction({ type: 'defend' })}
              className="homm-btn-gold px-3 py-1.5 text-xs flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              Defender
            </button>
          </div>
        </div>

        {/* Interactive Initiative Turn Order Strip */}
        <div className="px-3 py-1.5 bg-[#120C07] border-t border-[#5D4721] flex items-center gap-2 overflow-x-auto shrink-0">
          <span className="text-[11px] font-display text-[#C9B38A] shrink-0">Iniciativa:</span>
          {combat.turnQueue.slice(0, 12).map((uId, idx) => {
            const u = combat.units.find((x) => x.uid === uId);
            if (!u) return null;
            return (
              <div
                key={uId}
                onMouseEnter={() => setHighlightedUnitUid(uId)}
                onMouseLeave={() => setHighlightedUnitUid(null)}
                className={`homm-slot flex items-center gap-1 px-1.5 py-0.5 shrink-0 transition-colors ${
                  idx === 0 ? 'homm-slot-selected' : ''
                }`}
                style={{
                  borderBottomWidth: 2,
                  borderBottomColor: u.side === 'attacker' ? '#3B82F6' : '#DC2626',
                }}
                title={`${getCreatureEffectiveDef(u.creatureId, u.upgraded).name}${u.upgraded ? ' ★' : ''} (${u.count})${u.waitedThisRound ? ' — Esperou' : ''}`}
              >
                <CreatureArt creatureId={u.creatureId} size={22} />
                <div className="flex flex-col leading-none">
                  <span className="text-[10px] font-mono-nums font-bold text-[#F6E6BE]">
                    {u.count}
                  </span>
                  {u.waitedThisRound && (
                    <span className="text-[8px] text-amber-300 font-semibold">Esp</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
