import React from 'react';

interface KeySigilProps {
  fingerprint: string;
  size?: number;
  className?: string;
}

function hashCode(str: string): number[] {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    bytes.push(str.charCodeAt(i));
  }
  const out: number[] = [];
  for (let i = 0; i < 16; i++) {
    let acc = (i + 1) * 37;
    for (let j = 0; j < bytes.length; j++) {
      acc = (acc * 31 + bytes[(j + i) % bytes.length]) & 0xffff;
    }
    out.push(acc);
  }
  return out;
}

const PALETTE = [
  '#B8E938',
  '#38BDF8',
  '#34D399',
  '#FBBF24',
  '#F472B6',
  '#A78BFA',
];

export const KeySigil: React.FC<KeySigilProps> = ({
  fingerprint,
  size = 40,
  className = '',
}) => {
  const nums = hashCode(fingerprint || 'bttr_default');
  const primaryColor = PALETTE[nums[0] % PALETTE.length];
  const secondaryColor = PALETTE[(nums[1] + 2) % PALETTE.length];

  // Symmetric 5x5 cryptographic matrix
  const cells: { x: number; y: number; color: string; opacity: number }[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const bit = nums[(row * 3 + col) % nums.length];
      if (bit % 3 !== 0) {
        const color = bit % 2 === 0 ? primaryColor : secondaryColor;
        const opacity = bit % 5 === 0 ? 0.55 : 0.92;
        cells.push({ x: col, y: row, color, opacity });
        if (col < 2) {
          cells.push({ x: 4 - col, y: row, color, opacity });
        }
      }
    }
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      className={`shrink-0 rounded-lg bg-[#141820] border border-[#232A36] ${className}`}
      aria-hidden="true"
    >
      <rect x="0" y="0" width="36" height="36" rx="7" fill="#12161E" />
      {cells.map((cell, idx) => (
        <rect
          key={idx}
          x={5.5 + cell.x * 5.2}
          y={5.5 + cell.y * 5.2}
          width="4.2"
          height="4.2"
          rx="1"
          fill={cell.color}
          fillOpacity={cell.opacity}
        />
      ))}
    </svg>
  );
};
