import { useId } from 'react';
import { typeColor } from '../config.js';

/*
 * Geometric bottle silhouette, tinted by whiskey type. The amber liquid inside
 * matches the bottle's fill level and gently sloshes (see .bp-wave in CSS).
 */

const SHAPES = {
  // tall, sloped shoulders
  classic: {
    body: 'M42 14 h16 v38 c0 10 24 18 24 38 v92 a8 8 0 0 1 -8 8 h-48 a8 8 0 0 1 -8 -8 v-92 c0 -20 24 -28 24 -38 z',
    cap: { x: 40, y: 4, w: 20, h: 14, r: 3 },
    label: { x: 24, y: 112, w: 52, h: 52 },
    top: 58,
  },
  // round "grenade" bottle with a ball stopper
  squat: {
    body: 'M44 26 h12 v36 c18 4 30 18 30 40 v68 a20 20 0 0 1 -20 20 h-32 a20 20 0 0 1 -20 -20 v-68 c0 -22 12 -36 30 -40 z',
    cap: { x: 42, y: 14, w: 16, h: 14, r: 3 },
    ball: { cx: 50, cy: 10, r: 7 },
    label: { x: 22, y: 116, w: 56, h: 46 },
    top: 66,
  },
  // square-shouldered decanter
  decanter: {
    body: 'M40 20 h20 v28 h18 a6 6 0 0 1 6 6 v130 a6 6 0 0 1 -6 6 h-56 a6 6 0 0 1 -6 -6 v-130 a6 6 0 0 1 6 -6 h18 z',
    cap: { x: 37, y: 6, w: 26, h: 16, r: 4 },
    label: { x: 24, y: 100, w: 52, h: 60 },
    top: 54,
  },
};

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

function pickShape(type, seed) {
  if (type === 'Japanese') return 'decanter';
  if (type === 'Scotch' || type === 'Irish') return hash(seed) % 2 ? 'classic' : 'decanter';
  const opts = ['classic', 'squat', 'classic', 'decanter'];
  return opts[hash(seed) % opts.length];
}

const SHORT = { 'American Single Malt': 'Am. Malt', 'Wheat Whiskey': 'Wheat' };

export default function BottlePlaceholder({ type, status = 'Sealed', fillLevel, seed = '', className = '', animate = true, title }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const shape = SHAPES[pickShape(type, seed || type)];
  const color = typeColor(type);
  const fill = status === 'Sealed' ? 100 : status === 'Empty' ? 0 : Math.max(0, Math.min(100, Number(fillLevel ?? 50)));
  const bottom = 188;
  const liquidTop = bottom - ((bottom - shape.top) * fill) / 100;
  const { cap, label } = shape;
  const amplitude = fill > 2 && fill < 99 ? 3 : 0;

  // two periods of a gentle sine wave, 200 wide so it can scroll seamlessly
  let wave = `M0 ${liquidTop}`;
  for (let x = 0; x < 200; x += 25) wave += ` q12.5 ${x % 50 === 0 ? -amplitude : amplitude} 25 0`;
  wave += ' V200 H0 Z';

  return (
    <svg
      className={`bottle-ph ${className}`}
      viewBox="0 0 100 200"
      role="img"
      aria-label={title || `${type} bottle illustration, ${status.toLowerCase()}`}
      style={{ '--bp': color }}
    >
      <defs>
        <clipPath id={`clip-${uid}`}>
          <path d={shape.body} />
        </clipPath>
        <linearGradient id={`liq-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9B04A" />
          <stop offset="55%" stopColor="#C7782C" />
          <stop offset="100%" stopColor="#8E4A1E" />
        </linearGradient>
        <linearGradient id={`glass-${uid}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="50%" stopColor="#ffffff" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      {/* shadow */}
      <ellipse cx="50" cy="194" rx="34" ry="4" fill="var(--walnut)" opacity="0.15" />

      {/* glass */}
      <path d={shape.body} fill={`url(#glass-${uid})`} />

      {/* liquid */}
      {fill > 0 && (
        <g clipPath={`url(#clip-${uid})`}>
          <g className={animate && amplitude ? 'bp-wave' : undefined}>
            <path d={wave} fill={`url(#liq-${uid})`} />
          </g>
        </g>
      )}

      {/* label */}
      <g clipPath={`url(#clip-${uid})`}>
        <rect x={label.x} y={label.y} width={label.w} height={label.h} rx="4" fill="#FBF6EC" />
        <rect x={label.x} y={label.y} width={label.w} height="9" fill={color} />
        <rect x={label.x} y={label.y + label.h - 6} width={label.w} height="6" fill={color} opacity="0.8" />
        <circle cx="50" cy={label.y + label.h / 2 - 3} r="7.5" fill="none" stroke={color} strokeWidth="2" />
        <circle cx="50" cy={label.y + label.h / 2 - 3} r="2.5" fill={color} />
        <text
          x="50"
          y={label.y + label.h - 10}
          textAnchor="middle"
          className="bp-label-text"
          fill="#5C3A21"
        >
          {(SHORT[type] || type || '').toUpperCase()}
        </text>
      </g>

      {/* shine */}
      <path d="M27 96 v76" stroke="#fff" strokeOpacity="0.5" strokeWidth="4" strokeLinecap="round" clipPath={`url(#clip-${uid})`} />

      {/* outline */}
      <path d={shape.body} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" />

      {/* cap / wax */}
      <rect x={cap.x} y={cap.y} width={cap.w} height={cap.h} rx={cap.r} fill={color} />
      {status === 'Sealed' && (
        <path
          d={`M${cap.x} ${cap.y + cap.h - 2} q${cap.w / 4} 8 ${cap.w / 2} 2 q${cap.w / 4} 7 ${cap.w / 2} -2`}
          fill={color}
          stroke={color}
          strokeWidth="1"
        />
      )}
      {shape.ball && <circle {...shape.ball} fill={color} />}
    </svg>
  );
}
