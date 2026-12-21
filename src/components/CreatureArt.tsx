import React, { useState } from 'react';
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

interface SvgSpriteProps {
  spriteKey: string;
  x: number;
  y: number;
  width: number;
  height: number;
  flipX?: boolean;
  opacity?: number;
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
        style={{ pointerEvents: 'none' }}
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
      style={{ pointerEvents: 'none' }}
    />
  );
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

  const src =
    portrait === 'necromancer'
      ? '/src/assets/images/portrait_necromancer_hero_1797627976487.jpg'
      : portrait === 'warlock'
      ? '/src/assets/images/portrait_warlock_hero_1797622187321.jpg'
      : portrait === 'warden'
      ? '/src/assets/images/portrait_cleric_hero_1797628615962.jpg'
      : '/src/assets/images/portrait_paladin_hero_1797622187789.jpg';

  if (imgError) {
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
