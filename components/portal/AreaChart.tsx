import { useId } from "react";
import { smoothPath } from "@/lib/smooth-path";

const W = 1000;
const TOP = 30;

/** A smooth filled line over a few months, in the colour of the text around it; the last month gets a dot. */
export default function AreaChart({ values, labels, format, summary, height = 240, className = "" }: { values: number[]; labels: string[]; /** How a value reads in the hover title. */ format: (v: number) => string; /** What the chart shows, for screen readers. */ summary: string; /** Height of the drawing against its 1000 width: taller means a steeper curve. */ height?: number; className?: string }) {
  const H = height;
  const id = useId();
  const n = values.length;
  const max = Math.max(...values, 1);
  const step = W / n;
  const points: [number, number][] = values.map((v, i) => [step * (i + 0.5), H - 4 - (v / max) * (H - 4 - TOP)]);
  const line = smoothPath(points);
  const last = points[n - 1];

  return (
    <div className={className}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="block h-auto w-full overflow-visible">
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="currentColor" stopOpacity="0.38" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={W} y1={TOP + (H - 4 - TOP) * f} y2={TOP + (H - 4 - TOP) * f} stroke="currentColor" strokeOpacity="0.12" strokeDasharray="4 8" />)}
        <path d={`${line} L${last[0]} ${H} L${points[0][0]} ${H} Z`} fill={`url(#${id})`} />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <line x1={last[0]} x2={last[0]} y1={last[1]} y2={H} stroke="currentColor" strokeOpacity="0.35" strokeWidth="2" />
        {points.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i === n - 1 ? 11 : 6} fill="currentColor" fillOpacity={i === n - 1 ? 1 : 0.55}>
            <title>{`${labels[i]}: ${format(values[i])}`}</title>
          </circle>
        ))}
      </svg>
      <div className="mt-3 grid text-center text-[10px] font-semibold capitalize sm:text-xs" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {labels.map((label, i) => <span key={i} className={i === n - 1 ? "font-extrabold" : "opacity-65"}>{label}</span>)}
      </div>
    </div>
  );
}
