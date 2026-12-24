import React from 'react';

interface IconProps {
  size?: number;
  className?: string;
}

function baseProps(size: number, className?: string): React.SVGProps<SVGSVGElement> {
  return {
    width: size,
    height: size,
    viewBox: '0 0 16 16',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className,
  };
}

export function IconClose({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <line x1="4" y1="4" x2="12" y2="12" />
      <line x1="12" y1="4" x2="4" y2="12" />
    </svg>
  );
}

export function IconUndo({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M5.5 6H2.5V3" />
      <path d="M2.8 6a5.5 5.5 0 1 1 1.6 5.2" />
    </svg>
  );
}

export function IconRedo({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M10.5 6h3V3" />
      <path d="M13.2 6a5.5 5.5 0 1 0-1.6 5.2" />
    </svg>
  );
}

export function IconPrinter({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M4 6V2.5h8V6" />
      <rect x="2.5" y="6" width="11" height="5.5" rx="0.8" />
      <rect x="4" y="9.5" width="8" height="4" fill="var(--paper)" />
    </svg>
  );
}

export function IconDownload({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8 2.5v8" />
      <polyline points="5 7.8 8 10.8 11 7.8" />
      <path d="M3 13h10" />
    </svg>
  );
}

export function IconUpload({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <path d="M8 10.5v-8" />
      <polyline points="5 5.2 8 2.2 11 5.2" />
      <path d="M3 13h10" />
    </svg>
  );
}

export function IconSearch({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <circle cx="7" cy="7" r="4.2" />
      <line x1="10.2" y1="10.2" x2="13.5" y2="13.5" />
    </svg>
  );
}

export function IconChevronDown({ size = 12, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <polyline points="4 6.2 8 10.2 12 6.2" />
    </svg>
  );
}

export function IconClueBox({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="2.5" y="2.5" width="11" height="11" fill="var(--paper-clue)" />
      <line x1="4.8" y1="6.3" x2="11.2" y2="6.3" />
      <line x1="4.8" y1="9.7" x2="9.4" y2="9.7" />
    </svg>
  );
}

export function IconPlus({ size = 13, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <line x1="8" y1="3" x2="8" y2="13" />
      <line x1="3" y1="8" x2="13" y2="8" />
    </svg>
  );
}

export function IconKeyboard({ size = 14, className }: IconProps) {
  return (
    <svg {...baseProps(size, className)}>
      <rect x="1.8" y="4" width="12.4" height="8" rx="0.6" />
      <line x1="4" y1="6.8" x2="4.6" y2="6.8" />
      <line x1="6.7" y1="6.8" x2="7.3" y2="6.8" />
      <line x1="9.4" y1="6.8" x2="10" y2="6.8" />
      <line x1="11.6" y1="6.8" x2="12.2" y2="6.8" />
      <line x1="4.8" y1="9.6" x2="11.2" y2="9.6" />
    </svg>
  );
}
