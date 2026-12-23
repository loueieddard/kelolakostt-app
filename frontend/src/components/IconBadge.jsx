import React from 'react';

const TONE_STYLES = {
  finance: 'bg-[#E8F8F2] text-[#00AB6B] group-hover:bg-[#D2F2E6]',
  danger: 'bg-rose-50 text-rose-500 group-hover:bg-rose-100',
  analytics: 'bg-amber-50 text-amber-500 group-hover:bg-amber-100',
  sage: 'bg-sky-50 text-sky-600 group-hover:bg-sky-100',
  property: 'bg-sky-50 text-sky-600 group-hover:bg-sky-100',
};

const SIZE_STYLES = {
  sm: { box: 'h-9 w-9 rounded-xl', icon: 'h-4 w-4' },
  md: { box: 'h-11 w-11 rounded-2xl', icon: 'h-5 w-5' },
  lg: { box: 'h-12 w-12 rounded-2xl', icon: 'h-6 w-6' },
};

/**
 * Soft-Filled & Tactile Squircle Icon Badge (Bibit-inspired Crisp Mint & Clean Slate)
 */
export default function IconBadge({
  icon: Icon,
  tone = 'property',
  size = 'md',
  ping = false,
  className = '',
}) {
  if (!Icon) return null;
  const toneClass = TONE_STYLES[tone] || TONE_STYLES.property;
  const dims = SIZE_STYLES[size] || SIZE_STYLES.md;

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center transition-colors duration-200 ${dims.box} ${toneClass} ${className}`}
    >
      <Icon
        strokeWidth={2.2}
        className={`${dims.icon} transition-transform duration-200 group-hover:scale-110`}
      />
      {ping && (
        <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
          <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
        </span>
      )}
    </span>
  );
}
