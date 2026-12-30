import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { HeroPortraitKey } from '../shared/gameTypes.ts';
import { SPRITE_REGISTRY, useSpriteUrl } from '../utils/spriteLoader.ts';

interface CreatureArtProps {
  creatureId: string;
  size?: number;
  className?: string;
}

export const CreatureArt: React.FC<CreatureArtProps> = ({
  creatureId,
  size = 44,
  className = '',
}) => {
  const hasSprite = Boolean(SPRITE_REGISTRY[creatureId]);
  const spriteUrl = useSpriteUrl(hasSprite ? creatureId : '');

  if (spriteUrl) {
    return (
      <img
        src={spriteUrl}
        alt={creatureId}
        width={size}
        height={size}
        draggable={false}
        style={{ width: size, height: size }}
        className={`object-contain object-bottom select-none pointer-events-none ${className}`}
      />
    );
  }

  // Graceful subtle emblem placeholder while the sprite sheet decodes (milliseconds)
  return (
    <div
      style={{ width: size, height: size }}
      className={`flex items-center justify-center rounded-sm bg-[#21170E]/70 border border-[#8C6D2E]/50 text-[#F5D677] font-display font-bold text-[10px] select-none ${className}`}
      aria-hidden="true"
    >
      {creatureId.slice(0, 2).toUpperCase()}
    </div>
  );
};

interface SpellIconProps {
  spellId: string;
  name?: string;
  size?: number;
  className?: string;
}

export const SpellIcon: React.FC<SpellIconProps> = ({
  spellId,
  name,
  size = 44,
  className = '',
}) => {
  const spriteKey = `spell_${spellId}`;
  const hasSprite = Boolean(SPRITE_REGISTRY[spriteKey]);
  const spriteUrl = useSpriteUrl(hasSprite ? spriteKey : '');

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 rounded-xs overflow-hidden bg-[#120C07] border border-[#8C6D2E]/85 shadow-[inset_0_0_8px_rgba(0,0,0,0.65)] flex items-center justify-center ${className}`}
    >
      {spriteUrl ? (
        <img
          src={spriteUrl}
          alt={name || spellId}
          referrerPolicy="no-referrer"
          draggable={false}
          className="w-full h-full object-cover select-none pointer-events-none"
        />
      ) : (
        <Sparkles className="w-1/2 h-1/2 text-[#F5D677]/70" aria-hidden="true" />
      )}
    </div>
  );
};

interface ArtifactIconProps {
  artifactId: string;
  spriteKey?: string;
  tintFilter?: string;
  rarity?: 'common' | 'rare' | 'relic';
  name?: string;
  size?: number;
  className?: string;
}

export const ArtifactIcon: React.FC<ArtifactIconProps> = ({
  artifactId,
  spriteKey: customSpriteKey,
  tintFilter,
  rarity = 'common',
  name,
  size = 44,
  className = '',
}) => {
  const specificKey = `artifact_${artifactId}`;
  const spriteKey =
    customSpriteKey && SPRITE_REGISTRY[customSpriteKey]
      ? customSpriteKey
      : SPRITE_REGISTRY[specificKey]
      ? specificKey
      : 'prop_artifact_relic';
  const spriteUrl = useSpriteUrl(spriteKey);

  const rarityBorderClass =
    rarity === 'relic'
      ? 'border-[#F5D677] shadow-[0_0_8px_rgba(245,214,119,0.45),inset_0_0_8px_rgba(0,0,0,0.65)]'
      : rarity === 'rare'
      ? 'border-[#60A5FA]/90 shadow-[0_0_6px_rgba(96,165,250,0.32),inset_0_0_8px_rgba(0,0,0,0.65)]'
      : 'border-[#A07D36]/80 shadow-[inset_0_0_8px_rgba(0,0,0,0.65)]';

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 rounded-xs overflow-hidden bg-gradient-to-b from-[#2A1D12] to-[#140D07] border flex items-center justify-center p-1 ${rarityBorderClass} ${className}`}
    >
      {spriteUrl ? (
        <img
          src={spriteUrl}
          alt={name || artifactId}
          referrerPolicy="no-referrer"
          draggable={false}
          style={tintFilter ? { filter: tintFilter } : undefined}
          className="w-full h-full object-contain select-none pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]"
        />
      ) : (
        <Sparkles className="w-1/2 h-1/2 text-[#F5D677]/70" aria-hidden="true" />
      )}
    </div>
  );
};

interface HeroUiIconProps {
  spriteKey: string;
  alt?: string;
  className?: string;
}

export const HeroUiIcon: React.FC<HeroUiIconProps> = ({
  spriteKey,
  alt = '',
  className = '',
}) => {
  const spriteUrl = useSpriteUrl(SPRITE_REGISTRY[spriteKey] ? spriteKey : '');
  if (!spriteUrl) {
    return (
      <div
        className={`w-full h-full bg-[#1C1008]/80 flex items-center justify-center ${className}`}
        aria-hidden="true"
      />
    );
  }
  return (
    <img
      src={spriteUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      draggable={false}
      className={`w-full h-full object-cover select-none pointer-events-none ${className}`}
    />
  );
};

interface SvgSpriteProps {
  spriteKey: string;
  x: number;
  y: number;
  width: number;
  height: number;
  flipX?: boolean;
  opacity?: number;
  filter?: string;
  className?: string;
}

export const SvgSprite: React.FC<SvgSpriteProps> = ({
  spriteKey,
  x,
  y,
  width,
  height,
  flipX = false,
  opacity = 1,
  filter,
  className = '',
}) => {
  const spriteUrl = useSpriteUrl(spriteKey);
  if (!spriteUrl) return null;

  if (flipX) {
    const cx = x + width / 2;
    return (
      <image
        href={spriteUrl}
        x={x}
        y={y}
        width={width}
        height={height}
        preserveAspectRatio="xMidYMax meet"
        opacity={opacity}
        transform={`translate(${cx * 2}, 0) scale(-1, 1)`}
        className={className}
        style={filter ? { pointerEvents: 'none', filter } : { pointerEvents: 'none' }}
      />
    );
  }

  return (
    <image
      href={spriteUrl}
      x={x}
      y={y}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMax meet"
      opacity={opacity}
      className={className}
      style={filter ? { pointerEvents: 'none', filter } : { pointerEvents: 'none' }}
    />
  );
};

export type ArticulatedRig = 'mounted' | 'winged' | 'serpentine' | 'biped';
export type ArticulatedMode = 'idle' | 'move' | 'attack';

const MOUNTED_KEYS = new Set([
  'hero_order',
  'hero_necropolis',
  'hero_arcane',
  'hero_rampart',
  'hero_inferno',
  'hero_dungeon',
  'hero_stronghold',
  'hero_fortress',
  'hero_conflux',
  'hero_cove',
  'hero_celestial',
  'hero_cinder',
  'knight_royal_paladin',
  'knight_crimson_templar',
  'knight_sun_cavalier',
  'knight_emerald_warden',
  'knight_frost_arcane',
  'knight_obsidian_black',
  'knight_valkyrie',
  'knight_desert_nomad',
  'knight_hellknight',
  'knight_death_rider',
  'knight_wolf_warchief',
  'knight_sky_pegasus',
  'knight_unicorn_ranger',
  'knight_drake_overlord',
  'knight_boar_dwarf',
  'knight_shadow_wyvern',
  'cavalier',
  'dread_knight',
  'centaur',
  'unicorn',
  'wolf_rider',
  'sky_lancer',
  'radiant_pegasus',
]);
const WINGED_KEYS = new Set([
  'griffin',
  'archangel',
  'gargoyle',
  'bone_dragon',
  'ruby_dragon',
  'pegasus',
  'green_dragon',
  'imp',
  'pit_fiend',
  'harpy',
  'manticore',
  'black_dragon',
  'roc',
  'serpent_fly',
  'wyvern',
  'hydra',
  'pixie',
  'phoenix',
  'nymph',
  'stormbird',
  'sea_serpent',
  'cherub',
  'solar_griffin',
  'seraphim',
  'ember_drake',
]);
const SERPENTINE_KEYS = new Set([
  'wraith',
  'genie',
  'naga_queen',
  'efreet',
  'beholder',
  'medusa',
  'air_elemental',
  'water_elemental',
  'fire_elemental',
  'psychic_elemental',
  'sea_witch',
]);

export function getArticulatedRig(spriteKey: string): ArticulatedRig {
  if (MOUNTED_KEYS.has(spriteKey)) return 'mounted';
  if (WINGED_KEYS.has(spriteKey)) return 'winged';
  if (SERPENTINE_KEYS.has(spriteKey)) return 'serpentine';
  return 'biped';
}

interface ArticulatedSvgSpriteProps extends SvgSpriteProps {
  mode: ArticulatedMode;
}

/**
 * Slices a single painted sprite into overlapping anatomical regions pivoted at real joints
 * so legs stride, horse hooves gallop, arms/weapons swing, wings flap, and tails swish.
 * When idle, renders the single crisp unclipped image with zero overhead.
 */
export const ArticulatedSvgSprite: React.FC<ArticulatedSvgSpriteProps> = ({
  spriteKey,
  x,
  y,
  width,
  height,
  flipX = false,
  opacity = 1,
  mode,
  className = '',
}) => {
  const spriteUrl = useSpriteUrl(spriteKey);
  const rawId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (!spriteUrl) return null;

  if (mode === 'idle') {
    return (
      <SvgSprite
        spriteKey={spriteKey}
        x={x}
        y={y}
        width={width}
        height={height}
        flipX={flipX}
        opacity={opacity}
        className={className}
      />
    );
  }

  const rig = getArticulatedRig(spriteKey);
  const cx = x + width / 2;
  const img = (
    <image
      href={spriteUrl}
      x={x}
      y={y}
      width={width}
      height={height}
      preserveAspectRatio="xMidYMax meet"
      opacity={opacity}
      style={{ pointerEvents: 'none' }}
    />
  );

  const origin = (px: number, py: number): React.CSSProperties => ({
    transformOrigin: `${(x + width * px).toFixed(1)}px ${(y + height * py).toFixed(1)}px`,
    transformBox: 'view-box',
  });

  const clipRect = (id: string, rx: number, ry: number, rw: number, rh: number, round = 3) => (
    <clipPath id={id}>
      <rect
        x={x + width * rx}
        y={y + height * ry}
        width={width * rw}
        height={height * rh}
        rx={round}
        ry={round}
      />
    </clipPath>
  );

  const part = (clipId: string, cls: string | undefined, px: number, py: number) => (
    <g className={cls} style={origin(px, py)}>
      <g clipPath={`url(#${clipId})`}>{img}</g>
    </g>
  );

  const isAttack = mode === 'attack';

  let content: React.ReactNode;

  if (rig === 'mounted') {
    const idTail = `${rawId}_ht`;
    const idRL = `${rawId}_hrl`;
    const idRR = `${rawId}_hrr`;
    const idFL = `${rawId}_hfl`;
    const idFR = `${rawId}_hfr`;
    const idBody = `${rawId}_hb`;
    const idHead = `${rawId}_hh`;
    const idRider = `${rawId}_hrd`;

    content = (
      <g className={`${mode === 'move' ? 'animate-hero-gallop ' : ''}${className}`}>
        <defs>
          {clipRect(idTail, 0, 0.5, 0.22, 0.46, 4)}
          {clipRect(idRL, 0.1, 0.58, 0.24, 0.44, 4)}
          {clipRect(idRR, 0.26, 0.58, 0.24, 0.44, 4)}
          {clipRect(idFL, 0.5, 0.58, 0.24, 0.44, 4)}
          {clipRect(idFR, 0.66, 0.56, 0.34, 0.46, 4)}
          {clipRect(idBody, 0.16, 0.42, 0.6, 0.27, 6)}
          {clipRect(idHead, 0.64, 0.3, 0.36, 0.36, 6)}
          {clipRect(idRider, 0.12, 0, 0.64, 0.56, 6)}
        </defs>
        {part(idTail, 'limb-tail-swish', 0.18, 0.56)}
        {part(idRL, isAttack ? 'limb-horse-rb' : 'limb-horse-ra', 0.24, 0.62)}
        {part(idRR, isAttack ? 'limb-horse-ra' : 'limb-horse-rb', 0.36, 0.62)}
        {part(idFL, isAttack ? 'limb-horse-fb' : 'limb-horse-fa', 0.6, 0.62)}
        {part(idFR, isAttack ? 'limb-horse-fa' : 'limb-horse-fb', 0.72, 0.62)}
        {part(idHead, 'limb-head-nod', 0.68, 0.54)}
        <g clipPath={`url(#${idBody})`}>{img}</g>
        {part(idRider, isAttack ? 'limb-arm-strike' : 'limb-rider-pump', 0.44, 0.5)}
      </g>
    );
  } else if (rig === 'winged') {
    const idWingL = `${rawId}_wl`;
    const idWingR = `${rawId}_wr`;
    const idLegs = `${rawId}_wg`;
    const idTorso = `${rawId}_wt`;

    content = (
      <g className={className}>
        <defs>
          {clipRect(idWingL, 0, 0, 0.44, 0.64, 8)}
          {clipRect(idWingR, 0.58, 0, 0.42, 0.5, 8)}
          {clipRect(idLegs, 0.14, 0.62, 0.72, 0.4, 6)}
          {clipRect(idTorso, 0.28, 0.1, 0.46, 0.62, 8)}
        </defs>
        {part(idWingL, 'limb-wing-l', 0.4, 0.36)}
        {part(idWingR, 'limb-wing-r', 0.62, 0.36)}
        {part(idLegs, 'limb-claw-tuck', 0.5, 0.62)}
        {part(idTorso, isAttack ? 'limb-arm-strike' : 'limb-rider-pump', 0.5, 0.5)}
      </g>
    );
  } else if (rig === 'serpentine') {
    const idTail = `${rawId}_st`;
    const idArmL = `${rawId}_sal`;
    const idArmR = `${rawId}_sar`;
    const idTorso = `${rawId}_str`;

    content = (
      <g className={className}>
        <defs>
          {clipRect(idTail, 0, 0.52, 1, 0.5, 6)}
          {clipRect(idArmL, 0, 0.12, 0.34, 0.48, 6)}
          {clipRect(idArmR, 0.66, 0.12, 0.34, 0.48, 6)}
          {clipRect(idTorso, 0.26, 0, 0.48, 0.56, 6)}
        </defs>
        {part(idTail, 'limb-tail-slither', 0.5, 0.54)}
        {part(idArmL, 'limb-biped-al', 0.32, 0.32)}
        {part(idArmR, isAttack ? 'limb-arm-strike' : 'limb-biped-ar', 0.68, 0.32)}
        <g clipPath={`url(#${idTorso})`}>{img}</g>
      </g>
    );
  } else {
    // Bipedal walker (legs alternate opposite, arms/weapons pump opposite legs, torso bridges joints)
    const idLegL = `${rawId}_bl`;
    const idLegR = `${rawId}_br`;
    const idArmL = `${rawId}_bal`;
    const idArmR = `${rawId}_bar`;
    const idTorso = `${rawId}_bt`;

    content = (
      <g className={className}>
        <defs>
          {clipRect(idLegL, 0.08, 0.54, 0.44, 0.48, 4)}
          {clipRect(idLegR, 0.48, 0.54, 0.44, 0.48, 4)}
          {clipRect(idArmL, 0, 0.14, 0.34, 0.5, 5)}
          {clipRect(idArmR, 0.64, 0.12, 0.36, 0.52, 5)}
          {clipRect(idTorso, 0.24, 0, 0.52, 0.58, 6)}
        </defs>
        {part(idLegL, isAttack ? undefined : 'limb-biped-ll', 0.4, 0.56)}
        {part(idLegR, isAttack ? undefined : 'limb-biped-lr', 0.6, 0.56)}
        {part(idArmL, 'limb-biped-al', 0.32, 0.3)}
        {part(idArmR, isAttack ? 'limb-arm-strike' : 'limb-biped-ar', 0.68, 0.3)}
        {part(idTorso, isAttack ? 'limb-rider-pump' : undefined, 0.5, 0.52)}
      </g>
    );
  }

  if (flipX) {
    return (
      <g transform={`translate(${cx * 2}, 0) scale(-1, 1)`} style={{ pointerEvents: 'none' }}>
        {content}
      </g>
    );
  }

  return content;
};

interface HeroPortraitProps {
  portrait: HeroPortraitKey;
  name: string;
  sizeClass?: string;
}

export const HeroPortrait: React.FC<HeroPortraitProps> = ({
  portrait,
  name,
  sizeClass = 'w-12 h-12',
}) => {
  const [imgError, setImgError] = useState(false);
  const spriteKey = `portrait_${portrait}`;
  const hasSprite = Boolean(SPRITE_REGISTRY[spriteKey]);
  const spriteUrl = useSpriteUrl(hasSprite ? spriteKey : '');

  const staticSrc =
    portrait === 'necromancer'
      ? '/src/assets/images/portrait_necromancer_hero_1797627976487.jpg'
      : portrait === 'warlock'
      ? '/src/assets/images/portrait_warlock_hero_1797622187321.jpg'
      : portrait === 'warden'
      ? '/src/assets/images/portrait_cleric_hero_1797628615962.jpg'
      : portrait === 'paladin'
      ? '/src/assets/images/portrait_paladin_hero_1797622187789.jpg'
      : null;

  const src = hasSprite ? spriteUrl : staticSrc;

  if (imgError || !src) {
    return (
      <div
        className={`${sizeClass} rounded-sm bg-gradient-to-br from-[#3A2818] to-[#1A120B] border-2 border-[#A8843B] flex items-center justify-center text-sm font-display font-bold text-[#F0CE68] shrink-0`}
      >
        {name.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${sizeClass} rounded-sm object-cover border-2 border-[#A8843B] shrink-0`}
    />
  );
};
