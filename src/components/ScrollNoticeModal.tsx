import React from 'react';

interface ScrollNoticeFrameProps {
  children: React.ReactNode;
  maxWidthClass?: string;
  variant?: 'parchment' | 'royal' | 'victory' | 'defeat';
  sealIcon?: React.ReactNode;
  className?: string;
}

function CornerFlourish({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 42 42"
      aria-hidden="true"
      className={`pointer-events-none absolute w-9 h-9 text-[#7A511D]/80 ${className}`}
      fill="none"
    >
      <path
        d="M3 39V14C3 7.9 7.9 3 14 3H39"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M8 31V15C8 11.1 11.1 8 15 8H31"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="2 2.5"
      />
      <path
        d="M12 12C15 10.5 17 13 15.5 15.5C14 17 11.5 15 12 12Z"
        fill="currentColor"
        opacity="0.85"
      />
      <circle cx="38" cy="3" r="2" fill="currentColor" />
      <circle cx="3" cy="38" r="2" fill="currentColor" />
    </svg>
  );
}

/**
 * Moldura ornamental em formato de pergaminho enrolado com hastes de madeira,
 * ponteiras douradas, filigranas nos cantos e lacre de cera opcional.
 */
export function ScrollNoticeFrame({
  children,
  maxWidthClass = 'max-w-md',
  variant = 'parchment',
  sealIcon,
  className = '',
}: ScrollNoticeFrameProps) {
  const sheetVariant =
    variant === 'royal' || variant === 'victory'
      ? 'homm-scroll-sheet-royal'
      : variant === 'defeat'
      ? 'bg-gradient-to-b from-[#EAD7BA] via-[#D8BFA0] to-[#C6A786]'
      : '';

  const sealTone =
    variant === 'victory'
      ? 'bg-gradient-to-b from-[#F1CE66] to-[#B07E1E] border-[#FFF1B8] text-[#2A1806]'
      : variant === 'defeat'
      ? 'bg-gradient-to-b from-[#5E4940] to-[#2F211B] border-[#B48A6A] text-[#F1D5BD]'
      : 'homm-scroll-seal text-[#FFF3D1]';

  return (
    <div className={`relative w-full ${maxWidthClass} animate-scroll-unfurl ${className}`}>
      {/* Top rolled scroll spindle */}
      <div className="relative z-20 -mx-3.5 homm-scroll-rod">
        <span className="homm-scroll-finial -left-2.5" aria-hidden="true" />
        <span className="homm-scroll-finial -right-2.5" aria-hidden="true" />
      </div>

      {/* Aged parchment body with inner deckled frame & filigree corners */}
      <div className={`relative z-10 -my-1 px-5 py-5 sm:px-7 sm:py-6 homm-scroll-sheet ${sheetVariant}`}>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2.5 border border-[#7C5422]/65"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-[13px] border border-[#9E7234]/35"
        />

        <CornerFlourish className="top-1.5 left-1.5" />
        <CornerFlourish className="top-1.5 right-1.5 scale-x-[-1]" />
        <CornerFlourish className="bottom-1.5 left-1.5 scale-y-[-1]" />
        <CornerFlourish className="bottom-1.5 right-1.5 scale-[-1]" />

        {sealIcon && (
          <div
            className={`relative z-20 mx-auto mb-3 w-12 h-12 rounded-full flex items-center justify-center shadow-lg ${sealTone}`}
          >
            {sealIcon}
          </div>
        )}

        <div className="relative z-10">{children}</div>
      </div>

      {/* Bottom rolled scroll spindle */}
      <div className="relative z-20 -mx-3.5 homm-scroll-rod">
        <span className="homm-scroll-finial -left-2.5" aria-hidden="true" />
        <span className="homm-scroll-finial -right-2.5" aria-hidden="true" />
      </div>
    </div>
  );
}
