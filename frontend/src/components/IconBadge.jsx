import React from 'react';

const TONE_STYLES = {
  finance: 'bg-[#f4f2f0] text-[#0c0a08] border border-[#e5e7eb]',
  danger: 'bg-[#1a1919] text-[#ffffff] border border-[#1a1919]',
  analytics: 'bg-[#f4f2f0] text-[#0c0a08] border border-[#e5e7eb]',
  sage: 'bg-[#f4f2f0] text-[#0c0a08] border border-[#e5e7eb]',
  property: 'bg-[#f4f2f0] text-[#0c0a08] border border-[#e5e7eb]',
  active: 'bg-[#e4f222] text-[#0c0a08] border border-[#0c0a08]',
};

const SIZE_STYLES = {
  sm: { box: 'h-9 w-9 rounded-[12px]', icon: 'h-4 w-4' },
  md: { box: 'h-11 w-11 rounded-[12px]', icon: 'h-5 w-5' },
  lg: { box: 'h-12 w-12 rounded-[12px]', icon: 'h-5 w-5' },
};

/**
 * Ramp Monochrome Square Icon Surface (12px radius, Bone/Obsidian fill, hairline border)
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
      className={`relative inline-flex shrink-0 items-center justify-center transition-colors duration-300 ${dims.box} ${toneClass} ${className}`}
    >
      <Icon strokeWidth={1.75} className={dims.icon} aria-hidden="true" />
      {ping && (
        <span
          className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-[2px] border border-[#0c0a08] bg-[#e4f222]"
          aria-hidden="true"
        />
      )}
    </span>
  );
}
