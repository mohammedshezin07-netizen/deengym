import type { SalahPosture } from '../data/namazGuideData';

const POSTURE_META: Record<SalahPosture, { title: string; cue: string }> = {
  qiyam_takbir: {
    title: 'Qiyam & Takbir al-Ihram',
    cue: 'Stand tall, feet shoulder-width apart facing Qibla. Raise palms gently to earlobes/shoulders, then fold right hand over left on chest.',
  },
  ruku: {
    title: 'Ruku (Level Bow)',
    cue: 'Spine and neck straight & parallel to the floor. Palms firmly clasp knees with fingers gently spread; weight balanced evenly.',
  },
  itidal: {
    title: "I'tidal (Upright Return)",
    cue: 'Rise smoothly back to full standing posture until every joint settles in stillness before descending.',
  },
  sujud: {
    title: 'Sujud (Prostration on 7 Bones)',
    cue: 'Forehead & nose, both palms, both knees, and toes grounded on the mat. Keep elbows clearly lifted away from the floor and ribs.',
  },
  jalsa: {
    title: 'Jalsa (Calm Sitting)',
    cue: 'Sit upright in stillness between the two prostrations, hands resting softly on the thighs near the knees.',
  },
  tashahhud: {
    title: 'Tashahhud (Witness Sitting)',
    cue: 'Seated calmly with back straight. Left hand rests on left thigh; right index finger points softly toward the Qibla during testimony.',
  },
  salam: {
    title: 'Salam (Closing Greetings)',
    cue: 'Turn head gently to the right, then calmly to the left: Assalamu alaykum wa rahmatullah.',
  },
};

/**
 * Dignified, anatomically proportioned, respectful architectural-silhouette SVG
 * illustrations for all 7 prayer postures. No cartoon faces or exaggerated shapes;
 * clean garment drape, clear joint alignment cues, smooth subtle breathing motion.
 */
export function SalahPostureIllustration({ posture }: { posture: SalahPosture }) {
  const meta = POSTURE_META[posture];
  const strokeMain = 'var(--accent)';
  const garmentFill = 'rgba(16, 185, 129, 0.22)';
  const garmentShade = 'rgba(16, 185, 129, 0.34)';
  const goldAccent = '#D4AF37';

  return (
    <div
      className="flex w-full items-center gap-3.5 rounded-2xl p-3"
      style={{
        backgroundColor: '#0A0F14',
        border: '1px solid rgba(255, 255, 255, 0.08)',
      }}
    >
      <div
        className="relative flex h-28 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl"
        style={{
          background:
            'radial-gradient(ellipse 80% 70% at 50% 85%, rgba(16,185,129,0.14), transparent 70%), #0E151C',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 140 112" className="h-full w-full" fill="none">
          {/* Subtle architectural prayer-rug base & mihrab horizon */}
          <line x1="12" y1="98" x2="128" y2="98" stroke={goldAccent} strokeWidth="0.9" opacity="0.45" />
          <rect x="16" y="98" width="108" height="3.2" rx="1.6" fill={strokeMain} opacity="0.24" />
          <path d="M40 98 L40 22 Q70 6 100 22 L100 98" stroke="rgba(212,175,55,0.12)" strokeWidth="1" />

          {/* 1. Qiyam & Takbir (Front dignified draped thobe, realistic 7.5-head ratio) */}
          {posture === 'qiyam_takbir' && (
            <g className="salah-breathe">
              {/* Head (dignified smooth contour, no face) */}
              <ellipse cx="70" cy="20" rx="6.2" ry="7.4" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
              {/* Cap / kufi subtle rim */}
              <path d="M64.2 17 Q70 11.5 75.8 17" stroke={goldAccent} strokeWidth="1.1" opacity="0.7" />
              {/* Neck & shoulders */}
              <path
                d="M67 27 L73 27 L74 30 Q80 31 83 36 L81 66 L83 91 L57 91 L59 66 L57 36 Q60 31 66 30 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Subtle vertical garment drape lines */}
              <path d="M66 46 L65 89 M74 46 L75 89" stroke={strokeMain} strokeWidth="0.7" opacity="0.35" />
              {/* Feet aligned shoulder-width */}
              <path d="M61 91 L59 97 L66 97 L66 91 M79 91 L81 97 L74 97 L74 91" fill={garmentShade} stroke={strokeMain} strokeWidth="1" />
              {/* Gently raised forearms for Takbir (open palms facing Qibla) */}
              <g className="salah-takbir-arms">
                <path
                  d="M58 35 Q50 38 51 24 M82 35 Q90 38 89 24"
                  stroke={goldAccent}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <ellipse cx="51" cy="21" rx="2.6" ry="3.8" fill={goldAccent} opacity="0.85" />
                <ellipse cx="89" cy="21" rx="2.6" ry="3.8" fill={goldAccent} opacity="0.85" />
              </g>
            </g>
          )}

          {/* 2. Ruku (Profile view: straight horizontal spine, vertical legs, palms gripping knees) */}
          {posture === 'ruku' && (
            <g className="salah-ruku-bow">
              {/* Spine level alignment guide */}
              <line x1="28" y1="39" x2="96" y2="39" stroke={goldAccent} strokeWidth="0.9" strokeDasharray="3 3" opacity="0.55" />
              {/* Standing legs / lower thobe profile */}
              <path
                d="M84 48 L96 48 Q98 70 95 92 L82 92 Q83 70 84 48 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
              />
              {/* Grounded foot profile */}
              <path d="M95 92 L95 97 L78 97 L82 92 Z" fill={garmentShade} stroke={strokeMain} strokeWidth="1" />
              {/* Level horizontal torso */}
              <path
                d="M42 42 L92 42 Q98 42 96 52 L82 55 L42 52 Q38 47 42 42 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Head level with spine (neutral neck) */}
              <ellipse cx="32" cy="46.5" rx="6.8" ry="5.6" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
              {/* Straight arm extending vertically to firmly clasp knee */}
              <path
                d="M48 51 L62 66 L83 68"
                stroke={goldAccent}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="83" cy="68" r="2.6" fill={goldAccent} />
            </g>
          )}

          {/* 3. I'tidal (Profile upright standing after rising from Ruku) */}
          {posture === 'itidal' && (
            <g className="salah-itidal-rise">
              {/* Subtle vertical stillness guide */}
              <line x1="70" y1="12" x2="70" y2="96" stroke={goldAccent} strokeWidth="0.7" strokeDasharray="2 3" opacity="0.32" />
              {/* Head profile */}
              <ellipse cx="69" cy="19" rx="5.8" ry="7.2" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
              <path d="M64 16 Q69 11 74.5 16" stroke={goldAccent} strokeWidth="1" opacity="0.65" />
              {/* Full dignified straight thobe profile */}
              <path
                d="M64 27 L74 27 Q79 34 78 60 L80 91 L61 91 L62 60 Q60 35 64 27 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              <path d="M69 32 L68 90" stroke={strokeMain} strokeWidth="0.7" opacity="0.35" />
              {/* Relaxed arm along side */}
              <path d="M70 33 L70 59" stroke={goldAccent} strokeWidth="2.8" strokeLinecap="round" />
              {/* Foot facing Qibla (left) */}
              <path d="M78 91 L78 97 L57 97 L62 91 Z" fill={garmentShade} stroke={strokeMain} strokeWidth="1" />
              {/* Delicate upward rise indicator */}
              <path d="M95 56 L95 30 M91 34 L95 30 L99 34" stroke={goldAccent} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.75" />
            </g>
          )}

          {/* 4. Sujud (Profile prostration: forehead/nose, palm, knee & toes grounded; elbow lifted) */}
          {posture === 'sujud' && (
            <g className="salah-sujud-settle">
              {/* Forehead & nose grounded gently at mat */}
              <ellipse cx="32" cy="89" rx="6.2" ry="5.6" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
              {/* Curved back rising cleanly to hips above knees */}
              <path
                d="M38 88 Q56 56 80 51 Q94 49 95 69 L88 92 L67 92 L70 76 Q58 76 42 93 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Shins horizontal + toes curled upright against mat */}
              <path
                d="M84 92 L108 92 L111 81"
                stroke={strokeMain}
                strokeWidth="5.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.7"
              />
              {/* Upper arm down, elbow CLEARLY lifted, forearm/palm grounded forward */}
              <path
                d="M52 72 L46 82 L41 96 L31 96"
                stroke={goldAccent}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Minimal contact indicator markers (forehead, palm, knee, toes) */}
              <circle cx="29" cy="97.5" r="1.8" fill={goldAccent} />
              <circle cx="40" cy="97.5" r="1.6" fill={goldAccent} />
              <circle cx="77" cy="97.5" r="1.8" fill={goldAccent} />
              <circle cx="109" cy="97.5" r="1.8" fill={goldAccent} />
            </g>
          )}

          {/* 5. Jalsa (Profile calm sitting between two prostrations, hands on thigh) */}
          {posture === 'jalsa' && (
            <g className="salah-breathe">
              {/* Head */}
              <ellipse cx="77" cy="29" rx="5.8" ry="7.1" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
              <path d="M72 26 Q77 21 82.5 26" stroke={goldAccent} strokeWidth="1" opacity="0.65" />
              {/* Upright torso */}
              <path
                d="M72 37 L84 37 Q90 50 92 77 L68 78 Q67 55 72 37 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Folded thighs & shins resting comfortably on mat */}
              <path
                d="M89 77 L46 80 Q41 82 42 93 L99 93 L103 82"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Arm & palm resting softly on thigh near knee */}
              <path
                d="M76 46 L67 68 L51 78"
                stroke={goldAccent}
                strokeWidth="2.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          )}

          {/* 6. Tashahhud (Seated profile with gently raised right index finger in witness) */}
          {posture === 'tashahhud' && (
            <g className="salah-breathe">
              <ellipse cx="78" cy="29" rx="5.8" ry="7.1" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
              <path d="M73 26 Q78 21 83.5 26" stroke={goldAccent} strokeWidth="1" opacity="0.65" />
              <path
                d="M73 37 L85 37 Q91 50 93 77 L69 78 Q68 55 73 37 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              <path
                d="M90 77 L47 80 Q42 82 43 93 L100 93 L104 82"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Right arm resting, index finger softly lifted */}
              <path
                d="M77 46 L68 68 L53 77"
                stroke={goldAccent}
                strokeWidth="2.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <g className="salah-finger-lift">
                <line x1="51" y1="77" x2="43" y2="70" stroke={goldAccent} strokeWidth="2.2" strokeLinecap="round" />
                <circle cx="42.5" cy="69.5" r="2.2" fill={goldAccent} opacity="0.7" />
              </g>
            </g>
          )}

          {/* 7. Salam (Front seated dignified posture turning gently right then left) */}
          {posture === 'salam' && (
            <g>
              {/* Torso */}
              <path
                d="M62 37 L78 37 Q88 46 90 79 L50 79 Q52 46 62 37 Z"
                fill={garmentFill}
                stroke={strokeMain}
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
              {/* Folded legs seated evenly */}
              <path
                d="M44 82 Q70 77 96 82 L94 94 L46 94 Z"
                fill={garmentShade}
                stroke={strokeMain}
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
              {/* Smooth turning head (zero cartoon face, clean alignment contour) */}
              <g className="salah-salam-turn">
                <ellipse cx="70" cy="27" rx="6.4" ry="7.6" fill={garmentShade} stroke={strokeMain} strokeWidth="1.2" />
                <path d="M64.2 24 Q70 18.5 75.8 24" stroke={goldAccent} strokeWidth="1.1" opacity="0.7" />
              </g>
              {/* Subtle right & left directional peace arcs */}
              <path d="M90 22 Q98 27 90 32" stroke={goldAccent} strokeWidth="1.5" strokeLinecap="round" className="salah-salam-right" />
              <path d="M50 22 Q42 27 50 32" stroke={goldAccent} strokeWidth="1.5" strokeLinecap="round" className="salah-salam-left" />
            </g>
          )}
        </svg>
      </div>

      <div className="min-w-0 flex-1 text-left">
        <span
          className="inline-block rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider"
          style={{ backgroundColor: 'rgba(212, 175, 55, 0.16)', color: '#D4AF37' }}
        >
          Alignment Guide
        </span>
        <p className="mt-1.5 text-sm font-bold leading-snug text-[#F5F1E6]">
          {meta.title}
        </p>
        <p className="mt-1 text-[10px] leading-relaxed text-[#9BA3B8]">
          {meta.cue}
        </p>
      </div>
    </div>
  );
}
