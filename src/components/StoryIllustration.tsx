import { useId } from 'react';

export type StoryScene =
  | 'moon_stars'
  | 'ark_waves'
  | 'desert_sunset'
  | 'lantern_cave'
  | 'olive_tree'
  | 'makkah_hills'
  | 'open_book'
  | 'madinah_palms'
  | 'sinai_light'
  | 'zamzam_spring';

interface StoryIllustrationProps {
  scene: StoryScene;
  compact?: boolean;
}

/**
 * Pure SVG + CSS animated symbolic storybook illustrations.
 * Strictly depicts landscapes, nature, light, and architecture — NEVER Prophets or people.
 * Uses `useId()` so SVG gradient definitions NEVER collide when multiple cards render together.
 */
export function StoryIllustration({ scene, compact = false }: StoryIllustrationProps) {
  const uid = useId().replace(/:/g, '');
  const heightClass = compact ? 'h-20' : 'h-36';
  const gId = (name: string) => `sb-${uid}-${name}`;

  return (
    <div
      className={`relative isolate w-full shrink-0 overflow-hidden rounded-2xl border ${heightClass}`}
      style={{ borderColor: 'var(--border)' }}
      aria-hidden="true"
    >
      {scene === 'moon_stars' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('night')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f1b2d" />
              <stop offset="100%" stopColor="#1e3547" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('night')})`} />
          <circle cx="275" cy="48" r="34" fill="#fde68a" opacity="0.18" className="sb-glow" />
          <path d="M282 26 A22 22 0 1 0 282 70 A17 17 0 1 1 282 26 Z" fill="#fef3c7" className="sb-float" />
          <circle cx="52" cy="30" r="2.2" fill="#fef3c7" className="sb-twinkle" />
          <circle cx="110" cy="52" r="1.8" fill="#fef3c7" className="sb-twinkle" style={{ animationDelay: '0.8s' }} />
          <circle cx="178" cy="24" r="2.5" fill="#fef3c7" className="sb-twinkle" style={{ animationDelay: '1.4s' }} />
          <circle cx="215" cy="60" r="1.6" fill="#fef3c7" className="sb-twinkle" style={{ animationDelay: '0.4s' }} />
          <circle cx="80" cy="80" r="1.5" fill="#fef3c7" className="sb-twinkle" style={{ animationDelay: '1.9s' }} />
          <g className="sb-drift" opacity="0.22">
            <ellipse cx="95" cy="100" rx="46" ry="12" fill="#cbd5e1" />
            <ellipse cx="122" cy="94" rx="28" ry="10" fill="#cbd5e1" />
          </g>
          <path d="M0 124 Q90 94 180 120 T360 112 L360 150 L0 150 Z" fill="#132634" />
          <path d="M0 132 Q120 108 240 130 T360 124 L360 150 L0 150 Z" fill="#0b1721" />
        </svg>
      )}

      {scene === 'ark_waves' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('sea')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1d4d6b" />
              <stop offset="100%" stopColor="#5ea4bf" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('sea')})`} />
          <circle cx="82" cy="40" r="24" fill="#fef08a" opacity="0.28" className="sb-glow" />
          <circle cx="82" cy="40" r="14" fill="#fef9c3" />
          <g className="sb-drift" opacity="0.65">
            <ellipse cx="255" cy="34" rx="34" ry="11" fill="#e0f2fe" />
            <ellipse cx="280" cy="30" rx="20" ry="9" fill="#f0f9ff" />
          </g>
          <g className="sb-rock">
            <path d="M135 88 L225 88 L212 108 L148 108 Z" fill="#7c4a26" />
            <rect x="158" y="70" width="44" height="18" rx="4" fill="#9a6035" />
            <rect x="172" y="62" width="16" height="8" rx="2" fill="#b47542" />
            <circle cx="168" cy="79" r="2.2" fill="#fef3c7" />
            <circle cx="180" cy="79" r="2.2" fill="#fef3c7" />
            <circle cx="192" cy="79" r="2.2" fill="#fef3c7" />
          </g>
          <path d="M-20 106 Q30 96 80 106 T180 106 T280 106 T380 106 L380 150 L-20 150 Z" fill="#0e6e8c" className="sb-wave" />
          <path d="M-20 122 Q35 112 90 122 T200 122 T310 122 T420 122 L420 150 L-20 150 Z" fill="#0a4f66" className="sb-wave" style={{ animationDelay: '0.9s' }} />
        </svg>
      )}

      {scene === 'desert_sunset' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('dune')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#92400e" />
              <stop offset="55%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('dune')})`} />
          <circle cx="180" cy="96" r="42" fill="#fef9c3" opacity="0.38" className="sb-glow" />
          <circle cx="180" cy="96" r="26" fill="#fffbeb" opacity="0.9" />
          <g className="sb-drift" opacity="0.45">
            <ellipse cx="86" cy="44" rx="34" ry="8" fill="#fef3c7" />
            <ellipse cx="272" cy="54" rx="28" ry="7" fill="#fef3c7" />
          </g>
          <path d="M0 104 Q90 80 190 108 T360 98 L360 150 L0 150 Z" fill="#b45309" />
          <path d="M0 124 Q115 96 230 124 T360 116 L360 150 L0 150 Z" fill="#78350f" />
          <g className="sb-sway">
            <path d="M56 128 Q58 98 62 78" stroke="#451a03" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M62 78 Q46 72 36 82" stroke="#451a03" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <path d="M62 78 Q78 70 88 80" stroke="#451a03" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            <path d="M62 78 Q58 64 46 60" stroke="#451a03" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {scene === 'lantern_cave' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('cave')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#141824" />
              <stop offset="100%" stopColor="#262c3f" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('cave')})`} />
          <path d="M90 150 Q90 36 180 36 Q270 36 270 150 Z" fill="#0d111a" />
          <circle cx="180" cy="96" r="48" fill="#f59e0b" opacity="0.22" className="sb-glow" />
          <g className="sb-float">
            <line x1="180" y1="36" x2="180" y2="66" stroke="#d6b26e" strokeWidth="1.8" />
            <polygon points="168,72 192,72 198,92 180,108 162,92" fill="#d97706" stroke="#fef3c7" strokeWidth="1.5" />
            <polygon points="172,78 188,78 190,91 180,101 170,91" fill="#fef08a" opacity="0.92" />
          </g>
          <circle cx="128" cy="70" r="1.6" fill="#fde68a" className="sb-twinkle" />
          <circle cx="232" cy="84" r="1.8" fill="#fde68a" className="sb-twinkle" style={{ animationDelay: '1.1s' }} />
          <circle cx="212" cy="58" r="1.4" fill="#fde68a" className="sb-twinkle" style={{ animationDelay: '0.5s' }} />
        </svg>
      )}

      {scene === 'olive_tree' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('olive')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c4532" />
              <stop offset="100%" stopColor="#68a684" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('olive')})`} />
          <circle cx="288" cy="38" r="30" fill="#fef9c3" opacity="0.28" className="sb-glow" />
          <circle cx="288" cy="38" r="16" fill="#fefce8" />
          <path d="M0 116 Q110 86 220 114 T360 106 L360 150 L0 150 Z" fill="#276749" />
          <path d="M0 130 Q140 108 260 132 T360 124 L360 150 L0 150 Z" fill="#1a4731" />
          <g className="sb-sway">
            <rect x="122" y="84" width="12" height="42" rx="4" fill="#5c4028" />
            <circle cx="128" cy="68" r="28" fill="#3b8c66" />
            <circle cx="106" cy="76" r="19" fill="#2f7d58" />
            <circle cx="150" cy="76" r="19" fill="#469e74" />
            <circle cx="122" cy="56" r="3" fill="#d9f99d" opacity="0.85" className="sb-twinkle" />
            <circle cx="144" cy="72" r="2.5" fill="#d9f99d" opacity="0.8" className="sb-twinkle" style={{ animationDelay: '0.9s' }} />
          </g>
        </svg>
      )}

      {scene === 'makkah_hills' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('makkah')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#134e4a" />
              <stop offset="60%" stopColor="#0f766e" />
              <stop offset="100%" stopColor="#fde68a" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('makkah')})`} />
          <circle cx="180" cy="86" r="46" fill="#fef08a" opacity="0.28" className="sb-glow" />
          <circle cx="180" cy="86" r="22" fill="#fefce8" opacity="0.9" />
          <path d="M0 106 L72 68 L138 98 L210 62 L286 96 L360 72 L360 150 L0 150 Z" fill="#1e293b" opacity="0.82" />
          <path d="M0 124 Q90 108 180 118 T360 114 L360 150 L0 150 Z" fill="#0f172a" />
          <rect x="163" y="92" width="34" height="32" rx="2" fill="#111827" stroke="#d4af37" strokeWidth="1" />
          <rect x="163" y="100" width="34" height="4" fill="#d4af37" />
        </svg>
      )}

      {scene === 'open_book' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('book')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1b2d26" />
              <stop offset="100%" stopColor="#0f1d18" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('book')})`} />
          <circle cx="180" cy="78" r="56" fill="#34d399" opacity="0.18" className="sb-glow" />
          <g className="sb-float">
            <path d="M180 108 Q144 92 108 102 L108 58 Q144 48 180 66 Z" fill="#f5ecd7" stroke="#b69764" strokeWidth="1.6" />
            <path d="M180 108 Q216 92 252 102 L252 58 Q216 48 180 66 Z" fill="#ede0c4" stroke="#b69764" strokeWidth="1.6" />
            <line x1="124" y1="70" x2="164" y2="76" stroke="#b69764" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
            <line x1="124" y1="80" x2="164" y2="86" stroke="#b69764" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
            <line x1="196" y1="76" x2="236" y2="70" stroke="#b69764" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
            <line x1="196" y1="86" x2="236" y2="80" stroke="#b69764" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
          </g>
          <circle cx="144" cy="36" r="2" fill="#fde68a" className="sb-twinkle" />
          <circle cx="216" cy="34" r="2.2" fill="#34d399" className="sb-twinkle" style={{ animationDelay: '0.8s' }} />
          <circle cx="180" cy="28" r="1.8" fill="#fef3c7" className="sb-twinkle" style={{ animationDelay: '1.5s' }} />
        </svg>
      )}

      {scene === 'madinah_palms' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('madinah')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#065f46" />
              <stop offset="65%" stopColor="#10b981" />
              <stop offset="100%" stopColor="#d1fae5" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('madinah')})`} />
          <circle cx="265" cy="40" r="28" fill="#fefce8" opacity="0.3" className="sb-glow" />
          <circle cx="265" cy="40" r="14" fill="#fef9c3" />
          {/* Symbolic green dome silhouette */}
          <path d="M136 118 Q180 46 224 118 Z" fill="#047857" />
          <rect x="128" y="114" width="104" height="36" fill="#064e3b" />
          <line x1="180" y1="54" x2="180" y2="68" stroke="#fef3c7" strokeWidth="2" />
          <circle cx="180" cy="52" r="3" fill="#fef08a" />
          <g className="sb-sway">
            <path d="M72 132 Q74 96 76 74" stroke="#3f2d1e" strokeWidth="4.5" fill="none" />
            <path d="M76 74 Q54 66 42 78" stroke="#064e3b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M76 74 Q96 64 110 78" stroke="#064e3b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <path d="M76 74 Q70 52 54 50" stroke="#064e3b" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>
          <g className="sb-sway" style={{ animationDelay: '0.8s' }}>
            <path d="M292 132 Q290 98 286 78" stroke="#3f2d1e" strokeWidth="4.2" fill="none" />
            <path d="M286 78 Q266 68 254 80" stroke="#064e3b" strokeWidth="3.2" fill="none" strokeLinecap="round" />
            <path d="M286 78 Q308 68 320 82" stroke="#064e3b" strokeWidth="3.2" fill="none" strokeLinecap="round" />
          </g>
        </svg>
      )}

      {scene === 'sinai_light' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('sinai')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1e1b4b" />
              <stop offset="60%" stopColor="#4338ca" />
              <stop offset="100%" stopColor="#c7d2fe" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('sinai')})`} />
          <polygon points="180,26 112,118 248,118" fill="#fef08a" opacity="0.16" className="sb-glow" />
          <circle cx="180" cy="68" r="24" fill="#fde68a" opacity="0.32" className="sb-glow" />
          <circle cx="180" cy="68" r="10" fill="#fef9c3" />
          <path d="M0 128 L86 80 L146 106 L180 70 L226 108 L294 76 L360 118 L360 150 L0 150 Z" fill="#1e1b4b" />
          <circle cx="72" cy="34" r="1.8" fill="#e0e7ff" className="sb-twinkle" />
          <circle cx="290" cy="30" r="2" fill="#e0e7ff" className="sb-twinkle" style={{ animationDelay: '0.7s' }} />
          <circle cx="136" cy="40" r="1.4" fill="#fef08a" className="sb-twinkle" style={{ animationDelay: '1.3s' }} />
        </svg>
      )}

      {scene === 'zamzam_spring' && (
        <svg viewBox="0 0 360 150" preserveAspectRatio="xMidYMid slice" className="block h-full w-full">
          <defs>
            <linearGradient id={gId('zamzam')} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0c4a6e" />
              <stop offset="65%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#bae6fd" />
            </linearGradient>
          </defs>
          <rect width="360" height="150" fill={`url(#${gId('zamzam')})`} />
          <g className="sb-drift" opacity="0.45">
            <ellipse cx="95" cy="34" rx="34" ry="9" fill="#e0f2fe" />
            <ellipse cx="268" cy="46" rx="28" ry="8" fill="#e0f2fe" />
          </g>
          <ellipse cx="180" cy="120" rx="115" ry="26" fill="#0369a1" />
          <ellipse cx="180" cy="118" rx="76" ry="15" fill="#38bdf8" opacity="0.55" className="sb-glow" />
          <ellipse cx="180" cy="118" rx="38" ry="8" fill="#e0f2fe" opacity="0.85" className="sb-float" />
          <circle cx="180" cy="96" r="3" fill="#e0f2fe" className="sb-twinkle" />
          <circle cx="164" cy="102" r="2.2" fill="#e0f2fe" className="sb-twinkle" style={{ animationDelay: '0.6s' }} />
          <circle cx="196" cy="102" r="2.4" fill="#e0f2fe" className="sb-twinkle" style={{ animationDelay: '1.1s' }} />
        </svg>
      )}
    </div>
  );
}
