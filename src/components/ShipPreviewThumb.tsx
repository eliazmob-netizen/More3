import { useId } from 'react';
import type { ShipId } from '../simulation/types';

interface ShipPreviewThumbProps {
  shipId: ShipId;
  className?: string;
}

export function ShipPreviewThumb({ shipId, className = '' }: ShipPreviewThumbProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const skyGradId = `sky-${uid}`;
  const seaGradId = `sea-${uid}`;
  const moonGlowId = `moon-${uid}`;
  const sailGradId = `sail-${uid}`;
  const hullGradId = `hull-${uid}`;

  const isLarge = shipId === 'vingilot_large';

  return (
    <svg
      viewBox="0 0 160 92"
      className={className}
      role="img"
      aria-label={isLarge ? 'Большой Вингилот' : 'Малый Вингилот'}
    >
      <defs>
        <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0a1628" />
          <stop offset="65%" stopColor="#153052" />
          <stop offset="100%" stopColor="#102840" />
        </linearGradient>
        <linearGradient id={seaGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0b2239" />
          <stop offset="100%" stopColor="#05101c" />
        </linearGradient>
        <radialGradient id={moonGlowId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff2c8" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#fff2c8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={sailGradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#d5e1f0" />
          <stop offset="50%" stopColor="#f6f8fc" />
          <stop offset="100%" stopColor="#d5e1f0" />
        </linearGradient>
        <linearGradient id={hullGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#eee8dc" />
          <stop offset="100%" stopColor="#b5a996" />
        </linearGradient>
      </defs>

      {/* Sky & Ocean */}
      <rect x="0" y="0" width="160" height="66" fill={`url(#${skyGradId})`} />
      <rect x="0" y="66" width="160" height="26" fill={`url(#${seaGradId})`} />

      {/* Moon */}
      <circle cx="128" cy="22" r="26" fill={`url(#${moonGlowId})`} />
      <circle cx="128" cy="22" r="7.5" fill="#e8eef8" />

      {isLarge ? (
        <>
          {/* Three Masts */}
          <g stroke="#b5a996" strokeWidth="2.4" strokeLinecap="round">
            <line x1="54" y1="62" x2="54" y2="22" />
            <line x1="83" y1="62" x2="83" y2="13" />
            <line x1="110" y1="62" x2="110" y2="27" />
          </g>

          {/* Masthead Silmaril */}
          <circle cx="83" cy="12" r="8" fill="#fff7cc" fillOpacity="0.46" />
          <circle cx="83" cy="12" r="2.8" fill="#ffffff" />

          {/* Six Billowing Sails */}
          <path d="M40.5,36 Q54,34 67.5,36 Q69.5,44 66.7,51.5 Q54,53 41.3,51.5 Q44.2,44 40.5,36 Z" fill={`url(#${sailGradId})`} />
          <path d="M44,25 Q54,23.5 64,25 Q65.5,29.5 63.4,34 Q54,35.2 44.6,34 Q46.8,29.5 44,25 Z" fill={`url(#${sailGradId})`} />

          <path d="M64.6,31 Q83,29 101.4,31 Q104.2,41 100.3,50.5 Q83,52.2 65.7,50.5 Q69.7,41 64.6,31 Z" fill={`url(#${sailGradId})`} />
          <path d="M69.4,17.5 Q83,16 96.6,17.5 Q98.6,23.5 95.8,29.5 Q83,30.8 70.2,29.5 Q73.2,23.5 69.4,17.5 Z" fill={`url(#${sailGradId})`} />

          {/* Star of Eärendil on Mainsail */}
          <g stroke="#e5b94c" strokeWidth="1.3" strokeLinecap="round">
            <line x1="76.5" y1="41" x2="89.5" y2="41" />
            <line x1="83" y1="34.5" x2="83" y2="47.5" />
          </g>
          <circle cx="83" cy="41" r="2.1" fill="#e5b94c" />

          <path d="M98.5,38.5 Q110,37 121.5,38.5 Q123.2,45.5 120.8,52.5 Q110,53.8 99.2,52.5 Q101.8,45.5 98.5,38.5 Z" fill={`url(#${sailGradId})`} />
          <path d="M101.7,28.5 Q110,27.2 118.3,28.5 Q119.5,32.8 117.8,37 Q110,38 102.2,37 Q104,32.8 101.7,28.5 Z" fill={`url(#${sailGradId})`} />

          {/* Swan Hull & Carved Wing */}
          <path
            d="M25.6,51.3 Q38.4,57.7 51.2,58.6 L115.2,58.6 Q128,55.9 132.8,45.8 Q137.6,43.9 140.8,47.6 Q124.8,68.8 108.8,69.7 L44.8,69.7 Q32,66.9 25.6,51.3 Z"
            fill={`url(#${hullGradId})`}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1"
          />
          <path d="M64,57.7 Q86.4,51.3 105.6,56.8 Q86.4,61.4 64,57.7 Z" fill="#e7eef7" />

          {/* 7 Gold Oars */}
          <g stroke="#e5b94c" strokeWidth="1.5" strokeLinecap="round">
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
              const ox = 54.4 + idx * 8.3;
              return <line key={idx} x1={ox} y1={62.3} x2={ox - 5.1} y2={77.0} />;
            })}
          </g>
        </>
      ) : (
        <>
          {/* Single Mast */}
          <line x1="83" y1="62.3" x2="83" y2="17.5" stroke="#b5a996" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="83" cy="16.5" r="7" fill="#fff7cc" fillOpacity="0.42" />
          <circle cx="83" cy="16.5" r="2.5" fill="#ffffff" />

          {/* Single Heraldic Sail */}
          <path d="M58.2,23 Q83,21 107.8,23 Q111.5,37.2 106.3,51.5 Q83,53.4 59.7,51.5 Q65.6,37.2 58.2,23 Z" fill={`url(#${sailGradId})`} />
          <g stroke="#e5b94c" strokeWidth="1.5" strokeLinecap="round">
            <line x1="74" y1="37.5" x2="92" y2="37.5" />
            <line x1="83" y1="28.5" x2="83" y2="46.5" />
          </g>
          <circle cx="83" cy="37.5" r="2.6" fill="#e5b94c" />

          {/* Compact Swan Boat Hull */}
          <path
            d="M36.8,54.0 Q49.6,59.5 59.2,59.5 L108.8,59.5 Q120,56.8 123.2,48.5 Q128,46.7 131.2,50.4 Q118.4,68.8 102.4,69.7 L54.4,69.7 Q41.6,66.9 36.8,54.0 Z"
            fill={`url(#${hullGradId})`}
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1"
          />

          {/* Single Pair of Gold Oars */}
          <line x1="78.4" y1="63.2" x2="70.4" y2="77.0" stroke="#e5b94c" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}

      {/* Waterline Shimmer */}
      <line x1="22.4" y1="69.7" x2="140.8" y2="69.7" stroke="#8ac7f2" strokeOpacity="0.34" strokeWidth="1.1" />
    </svg>
  );
}
