import type { ScoreMetric } from '../../types/interview';

export function OverallScoreRing({
  score,
  caption = 'Practice Readiness Estimate',
}: {
  score: number;
  caption?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <figure className="flex flex-col items-center gap-2">
      <div className="relative flex h-40 w-40 items-center justify-center">
        <svg
          viewBox="0 0 140 140"
          role="img"
          aria-label={`Overall interview practice score: ${clamped} out of 100`}
          className="h-full w-full -rotate-90"
        >
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#ECE3D9"
            strokeWidth="12"
          />
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#5F4B7A"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-display text-4xl font-bold text-[var(--ink-primary)]">
            {clamped}
          </span>
          <span className="text-xs font-semibold text-[var(--ink-secondary)]">out of 100</span>
        </div>
      </div>
      <figcaption className="text-xs font-medium text-[var(--ink-secondary)] text-center">
        {caption}
      </figcaption>
    </figure>
  );
}

const BAR_COLORS: Record<ScoreMetric['tone'], string> = {
  lavender: '#8B70B3',
  sage: '#538668',
  blush: '#B06A82',
  cream: '#9A826E',
};

function shortAxisLabel(label: string): string {
  if (label.toLowerCase().includes('technical')) return 'Technical';
  if (label.toLowerCase().includes('communication')) return 'Comm.';
  if (label.toLowerCase().includes('completeness')) return 'Complete';
  return label;
}

export function SkillBreakdownChart({
  metrics,
  caption = '5-Criteria Profile (Practice Estimate)',
}: {
  metrics: ScoreMetric[];
  caption?: string;
}) {
  const cx = 130;
  const cy = 122;
  const maxR = 72;
  const axes = metrics.slice(0, 6);
  const count = Math.max(3, axes.length);
  const angles = axes.map((_, idx) => -Math.PI / 2 + (idx * 2 * Math.PI) / count);

  const polygonPoints = axes
    .map((m, idx) => {
      const r = (Math.max(0, Math.min(100, m.score)) / 100) * maxR;
      const x = cx + Math.cos(angles[idx]) * r;
      const y = cy + Math.sin(angles[idx]) * r;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
      {/* Horizontal Score Bars */}
      <div className="space-y-4 lg:col-span-7">
        {metrics.map((metric) => {
          const clamped = Math.max(0, Math.min(100, Math.round(metric.score)));
          return (
            <div key={metric.label} className="space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-[var(--ink-primary)]">{metric.label}</span>
                <span className="font-bold text-[var(--ink-primary)]">{clamped}/100</span>
              </div>
              <div
                role="progressbar"
                aria-label={metric.label}
                aria-valuenow={clamped}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-3 w-full overflow-hidden rounded-full bg-[var(--bg-surface-subtle)]"
              >
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${clamped}%`,
                    backgroundColor: BAR_COLORS[metric.tone],
                  }}
                />
              </div>
              {metric.summary && (
                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">
                  {metric.summary}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Soft Pastel Pentagon / Polygon Radar */}
      <figure className="flex flex-col items-center justify-center rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface-soft)] p-4 lg:col-span-5">
        <svg
          viewBox="0 0 260 245"
          role="img"
          aria-label={`Radar chart showing ${axes.map((a) => a.label).join(', ')}`}
          className="h-56 w-60"
        >
          {[0.35, 0.65, 1].map((ring) => {
            const pts = angles
              .map(
                (ang) =>
                  `${(cx + Math.cos(ang) * maxR * ring).toFixed(1)},${(cy + Math.sin(ang) * maxR * ring).toFixed(1)}`,
              )
              .join(' ');
            return (
              <polygon
                key={ring}
                points={pts}
                fill="none"
                stroke="#DDD2C7"
                strokeWidth="1.2"
              />
            );
          })}
          {angles.map((ang, idx) => (
            <line
              key={idx}
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(ang) * maxR}
              y2={cy + Math.sin(ang) * maxR}
              stroke="#DDD2C7"
              strokeWidth="1.2"
            />
          ))}
          <polygon
            points={polygonPoints}
            fill="#E8DDF7"
            fillOpacity="0.72"
            stroke="#5F4B7A"
            strokeWidth="2.4"
          />
          {axes.map((m, idx) => {
            const r = (Math.max(0, Math.min(100, m.score)) / 100) * maxR;
            const x = cx + Math.cos(angles[idx]) * r;
            const y = cy + Math.sin(angles[idx]) * r;
            return <circle key={m.label} cx={x} cy={y} r="4.5" fill="#5F4B7A" />;
          })}
          {axes.map((m, idx) => {
            const ang = angles[idx];
            const labelR = maxR + 22;
            const lx = cx + Math.cos(ang) * labelR;
            const ly = cy + Math.sin(ang) * labelR + 3;
            const cos = Math.cos(ang);
            const anchor = Math.abs(cos) < 0.25 ? 'middle' : cos > 0 ? 'start' : 'end';
            return (
              <text
                key={m.label}
                x={lx}
                y={ly}
                textAnchor={anchor}
                className="fill-[#40343A] text-[10px] font-semibold"
              >
                {shortAxisLabel(m.label)}
              </text>
            );
          })}
        </svg>
        <figcaption className="mt-1 text-center text-xs text-[var(--ink-secondary)]">
          {caption}
        </figcaption>
      </figure>
    </div>
  );
}
