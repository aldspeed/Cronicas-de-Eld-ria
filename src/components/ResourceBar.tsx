import React from 'react';
import { RESOURCE_META } from '../shared/gameData.ts';
import type { Resources, ResourceType } from '../shared/gameTypes.ts';

interface ResourceIconProps {
  type: ResourceType;
  size?: number;
}

export const ResourceIcon: React.FC<ResourceIconProps> = ({ type, size = 18 }) => {
  switch (type) {
    case 'wood':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 15L14 5l5 5-10 10H4v-5z" fill="#A16A39" stroke="#3B2310" strokeWidth="1.5" />
          <ellipse cx="16.5" cy="7.5" rx="3.2" ry="2.4" transform="rotate(45 16.5 7.5)" fill="#D8A772" stroke="#3B2310" strokeWidth="1.2" />
          <line x1="6" y1="18" x2="14" y2="10" stroke="#6B401B" strokeWidth="1.4" />
        </svg>
      );
    case 'mercury':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 3h6v2l-1 1v4l4 8a2 2 0 01-1.8 3H7.8A2 2 0 016 18l4-8V6L9 5V3z" fill="#46566A" stroke="#18202B" strokeWidth="1.4" />
          <path d="M8.5 14h7l2 4a.8.8 0 01-.7 1.2H7.2a.8.8 0 01-.7-1.2l2-4z" fill="#C7D7E6" />
          <circle cx="11" cy="16.5" r="1.2" fill="#FFFFFF" opacity="0.8" />
        </svg>
      );
    case 'ore':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="4,18 7,8 14,5 20,11 19,19 8,20" fill="#8D96A3" stroke="#282C33" strokeWidth="1.5" />
          <polygon points="7,8 14,5 12,13 5,15" fill="#C4CCD6" opacity="0.7" />
          <line x1="12" y1="13" x2="19" y2="11" stroke="#4D5460" strokeWidth="1.4" />
        </svg>
      );
    case 'sulfur':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="4,19 10,8 15,10 20,19" fill="#E3C835" stroke="#5A4B08" strokeWidth="1.5" />
          <polygon points="10,8 12,19 4,19" fill="#F6E26A" opacity="0.85" />
          <polygon points="14,19 17,12 20,19" fill="#B89B12" opacity="0.8" />
        </svg>
      );
    case 'crystal':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="12,2 18,9 15,21 9,21 6,9" fill="#D63B63" stroke="#4C0C1E" strokeWidth="1.4" />
          <polygon points="12,2 15,10 12,21 9,10" fill="#F884A4" opacity="0.8" />
          <polygon points="12,2 18,9 15,10" fill="#FFD1DC" opacity="0.85" />
        </svg>
      );
    case 'gems':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <polygon points="7,4 17,4 21,10 12,21 3,10" fill="#2FA8E0" stroke="#083A57" strokeWidth="1.4" />
          <polygon points="7,4 17,4 14,10 10,10" fill="#9CE1FF" />
          <polygon points="10,10 14,10 12,21" fill="#5BC8F8" />
        </svg>
      );
    case 'gold':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <ellipse cx="12" cy="17" rx="7.5" ry="3.2" fill="#B58214" stroke="#4A3203" strokeWidth="1.3" />
          <ellipse cx="12" cy="13.5" rx="7.5" ry="3.2" fill="#E3B330" stroke="#4A3203" strokeWidth="1.3" />
          <ellipse cx="12" cy="10" rx="7.5" ry="3.2" fill="#FBE074" stroke="#4A3203" strokeWidth="1.3" />
          <circle cx="10.5" cy="9.5" r="1.1" fill="#FFF7D1" />
        </svg>
      );
  }
};

interface ResourceBarProps {
  resources: Resources;
  day?: number;
  week?: number;
  month?: number;
  income?: number;
}

export const ResourceBar: React.FC<ResourceBarProps> = ({
  resources,
  day,
  week,
  month,
  income,
}) => {
  return (
    <div className="homm-panel px-3 py-1.5 flex items-center justify-between gap-2 overflow-x-auto shrink-0 border-x-0 border-b-0">
      <div className="flex items-center gap-4 min-w-max">
        {RESOURCE_META.map((r) => (
          <div
            key={r.id}
            title={`${r.label}: ${resources[r.id].toLocaleString('pt-BR')}`}
            className="flex items-center gap-1.5"
          >
            <ResourceIcon type={r.id} size={18} />
            <span className="hidden xl:inline text-[11px] text-[#C9B38A]">{r.label}</span>
            <span
              className={`font-mono-nums text-xs font-bold ${
                r.id === 'gold' ? 'text-[#F8DC70]' : 'text-[#F4E7C8]'
              }`}
            >
              {resources[r.id].toLocaleString('pt-BR')}
            </span>
          </div>
        ))}
        {income !== undefined && (
          <span className="hidden md:inline text-[11px] font-mono-nums text-[#E5C25C]/85 border-l border-[#6E5225] pl-3">
            +{income.toLocaleString('pt-BR')}/dia
          </span>
        )}
      </div>

      {day !== undefined && week !== undefined && month !== undefined && (
        <div className="flex items-center gap-2 text-[11px] font-display font-semibold text-[#F0D379] whitespace-nowrap shrink-0 pl-3 border-l border-[#6E5225]">
          <span>M:{month}</span>
          <span className="text-[#8E6F36]">·</span>
          <span>S:{week}</span>
          <span className="text-[#8E6F36]">·</span>
          <span>D:{day}</span>
        </div>
      )}
    </div>
  );
};
