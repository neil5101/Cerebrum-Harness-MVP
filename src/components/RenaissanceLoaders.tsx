'use client';

import { COUNCIL_SCHOOLS, type SchoolMemo } from '@/lib/council/schools';

/**
 * 1. Astrolabe Pulse Loader (Today — Market Pulse / LSEG Stream)
 * Two concentric 1px brass circles with 14 instrument ticks and an orbiting meridian.
 */
export function AstrolabePulseLoader({ label = 'CALIBRATING 14 MARKET INSTRUMENTS · 252D Z-SCORES' }: { label?: string }) {
  const ticks = Array.from({ length: 14 }, (_, i) => (i * 360) / 14);
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <svg
        viewBox="0 0 120 120"
        className="h-24 w-24 text-[#C9A86A]"
        fill="none"
        aria-label="Loading market pulse"
      >
        <circle cx="60" cy="60" r="50" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1" />
        <circle cx="60" cy="60" r="34" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1" strokeDasharray="3 3" />
        {ticks.map((deg, idx) => {
          const rad = ((deg - 90) * Math.PI) / 180;
          const x1 = 60 + 46 * Math.cos(rad);
          const y1 = 60 + 46 * Math.sin(rad);
          const x2 = 60 + 52 * Math.cos(rad);
          const y2 = 60 + 52 * Math.sin(rad);
          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="currentColor"
              strokeWidth="1.25"
              strokeOpacity="0.7"
            />
          );
        })}
        <g className="origin-center animate-[spin_8s_linear_infinite]">
          <line x1="60" y1="10" x2="60" y2="110" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1" />
          <circle cx="60" cy="10" r="2.5" fill="currentColor" />
        </g>
        <circle cx="60" cy="60" r="3" fill="currentColor" />
      </svg>
      <p className="mt-3 font-mono text-[10px] tracking-[0.2em] text-[#9E9A90] uppercase">{label}</p>
    </div>
  );
}

/**
 * 2. Compass Sweep Loader (Monitor & Exa Curation)
 * Vitruvian square inscribed in a circle with a calm sweeping meridian.
 */
export function CompassSweepLoader({ label = 'SCANNING EXA SOURCES · COMPUTING DELTA' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <svg
        viewBox="0 0 120 120"
        className="h-20 w-20 text-[#C9A86A]"
        fill="none"
        aria-label="Scanning sources"
      >
        <circle cx="60" cy="60" r="46" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1" />
        <rect
          x="27.5"
          y="27.5"
          width="65"
          height="65"
          stroke="currentColor"
          strokeOpacity="0.4"
          strokeWidth="1"
        />
        <line x1="60" y1="14" x2="60" y2="106" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
        <line x1="14" y1="60" x2="106" y2="60" stroke="currentColor" strokeOpacity="0.18" strokeWidth="1" />
        <g className="origin-center animate-[spin_3.6s_linear_infinite]">
          <line x1="60" y1="60" x2="60" y2="14" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="60" cy="14" r="2.5" fill="currentColor" />
        </g>
        <circle cx="60" cy="60" r="2.5" fill="currentColor" />
      </svg>
      <p className="mt-3 font-mono text-[10px] tracking-[0.2em] text-[#9E9A90] uppercase">{label}</p>
    </div>
  );
}

/**
 * 3. Hendecagon (11-Node Council Ring) — Live Geometric Progress Visualization
 * 11 vertices around a sacred circle representing BUFFETT..TALEB converging on the central Chair hexagon.
 */
export function HendecagonCouncilLoader({
  steps,
}: {
  steps: Array<{
    step_key: string;
    status: 'pending' | 'running' | 'completed' | 'failed';
    output_json?: unknown;
  }>;
}) {
  const stepMap = new Map(steps.map((s) => [s.step_key, s]));
  const completedCount = COUNCIL_SCHOOLS.filter(
    (s) => stepMap.get(s.id)?.status === 'completed'
  ).length;
  const debateDone = stepMap.get('DEBATE')?.status === 'completed';
  const chairDone = stepMap.get('CHAIR_SYNTHESIS')?.status === 'completed';

  const phaseLabel = chairDone
    ? 'DELIBERATION COMPLETE · CHAIR MONOGRAPH READY'
    : debateDone
      ? 'ROUND 3 · CHAIR SYNTHESIZING VERDICT & IMPROVEMENTS'
      : completedCount === COUNCIL_SCHOOLS.length
        ? 'ROUND 2 · 11 SCHOOLS IN OPEN DEBATE'
        : `ROUND 1 · ${completedCount} OF 11 SCHOOLS EVALUATED`;

  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#3A352A] bg-[#0E1014] px-4 py-6">
      <svg
        viewBox="0 0 240 240"
        className="h-52 w-52"
        fill="none"
        aria-label="11-School Council Progress Ring"
      >
        {/* Outer sacred circle */}
        <circle cx="120" cy="120" r="88" stroke="#C9A86A" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="120" cy="120" r="42" stroke="#C9A86A" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="2 3" />

        {/* 11 School vertices & spokes */}
        {COUNCIL_SCHOOLS.map((school, idx) => {
          const angle = ((idx * 360) / COUNCIL_SCHOOLS.length - 90) * (Math.PI / 180);
          const x = 120 + 88 * Math.cos(angle);
          const y = 120 + 88 * Math.sin(angle);
          const lx = 120 + 106 * Math.cos(angle);
          const ly = 120 + 106 * Math.sin(angle);

          const step = stepMap.get(school.id);
          const status = step?.status ?? 'pending';
          const memo = status === 'completed' ? (step?.output_json as SchoolMemo | null) : null;

          let nodeFill = '#0E1014';
          let nodeStroke = '#69665F';
          if (status === 'running') {
            nodeFill = 'rgba(201,168,106,0.25)';
            nodeStroke = '#C9A86A';
          } else if (status === 'failed') {
            nodeFill = 'rgba(200,90,90,0.25)';
            nodeStroke = '#C85A5A';
          } else if (status === 'completed') {
            if (memo?.stance === 'bullish' || memo?.stance === 'cautious_bull') {
              nodeFill = '#4FA886';
              nodeStroke = '#4FA886';
            } else if (memo?.stance === 'bearish' || memo?.stance === 'cautious_bear') {
              nodeFill = '#C85A5A';
              nodeStroke = '#C85A5A';
            } else {
              nodeFill = '#C9A86A';
              nodeStroke = '#C9A86A';
            }
          }

          return (
            <g key={school.id}>
              <line
                x1="120"
                y1="120"
                x2={x}
                y2={y}
                stroke={status === 'completed' ? '#C9A86A' : '#23262E'}
                strokeOpacity={status === 'completed' ? 0.55 : 0.45}
                strokeWidth="1"
              />
              {status === 'running' && (
                <circle
                  cx={x}
                  cy={y}
                  r="9"
                  stroke="#C9A86A"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  className="animate-ping"
                />
              )}
              <circle cx={x} cy={y} r="5" fill={nodeFill} stroke={nodeStroke} strokeWidth="1.25" />
              <text
                x={lx}
                y={ly + 3}
                textAnchor="middle"
                fill={status === 'completed' ? '#F2EFE9' : '#69665F'}
                fontSize="6.5"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
                letterSpacing="0.06em"
              >
                {school.id.slice(0, 4)}
              </text>
            </g>
          );
        })}

        {/* Central Chair Hexagon */}
        <polygon
          points="120,104 134,112 134,128 120,136 106,128 106,112"
          fill={chairDone ? 'rgba(201,168,106,0.22)' : '#121418'}
          stroke={chairDone || debateDone ? '#C9A86A' : '#3A352A'}
          strokeWidth="1.25"
        />
        <text
          x="120"
          y="123"
          textAnchor="middle"
          fill="#C9A86A"
          fontSize="7"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          CHAIR
        </text>
      </svg>

      <p className="mt-2 font-mono text-[10px] tracking-[0.2em] text-[#C9A86A] uppercase">
        {phaseLabel}
      </p>
    </div>
  );
}
