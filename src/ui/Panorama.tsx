import { useId, useMemo, useRef } from 'preact/hooks';
import type { Place } from '../core/analysis';
import { angleDiff, BIN, BINS, isVisible, type Horizon, type Layer, type Point } from '../core/horizon';
import { sunPosition } from '../core/sun';
import { dayStart, type Day } from '../core/time';
import { useWidth } from './common';

const COMPASS: [number, string][] = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO']];

interface Props {
  place: Place; day: Day; minute?: number; height?: number;
  onPaint?: (from: Point, to: Point) => void; onStroke?: () => void; layer?: Layer;
}

/** Vista del cielo: azimut en horizontal, altura en vertical, con el perfil y el recorrido del sol. */
export function Panorama({ place, day, minute, height = 230, onPaint, onStroke, layer }: Props) {
  const [box, W] = useWidth<HTMLDivElement>();
  const svg = useRef<SVGSVGElement>(null);
  const last = useRef<Point | null>(null);
  const clip = useId();
  const H = height, foot = 22, plot = H - foot;
  const center = place.lat >= 0 ? 180 : 0;
  const x = (az: number) => ((angleDiff(az, center) + 180) / 360) * W;
  const y = (alt: number) => plot * (1 - alt / 90);

  const paths = useMemo(() => {
    const year = day.slice(0, 4);
    const track = (d: Day, step: number) => {
      const t0 = dayStart(d, place.tz);
      const out: (Point & { m: number })[] = [];
      for (let m = 0; m <= 1440; m += step) {
        const s = sunPosition(t0 + m * 60000, place.lat, place.lon);
        if (s.alt > -1) out.push({ ...s, m });
      }
      return out;
    };
    return { day: track(day, 5), refs: [[`${year}-06-21`, '21 jun'], [`${year}-12-21`, '21 dic']].map(([d, l]) => ({ label: l, pts: track(d, 10) })) };
  }, [place.lat, place.lon, place.tz, day]);

  /** Une puntos consecutivos; corta al dar la vuelta al borde o si falta un tramo. */
  const line = (pts: (Point & { m: number })[], gap: number, keep: (p: Point) => boolean = () => true) => {
    let d = '', prev: (Point & { m: number }) | null = null;
    for (const p of pts) {
      if (!keep(p)) { prev = null; continue; }
      const joined = prev && p.m - prev.m <= gap && Math.abs(x(p.az) - x(prev.az)) < W / 2;
      d += `${joined ? 'L' : 'M'}${x(p.az).toFixed(1)} ${y(p.alt).toFixed(1)}`;
      prev = p;
    }
    return d;
  };

  const area = (h: Horizon, l: Layer) => {
    const base = l === 'floor' ? y(0) : y(90);
    let d = `M0 ${base}`;
    for (let i = 0; i <= BINS; i++) {
      const az = center - 180 + i * BIN;
      const v = h[l][((Math.round(az / BIN) % BINS) + BINS) % BINS];
      const x0 = Math.max(0, ((i - 0.5) / BINS) * W), x1 = Math.min(W, ((i + 0.5) / BINS) * W);
      d += `L${x0.toFixed(1)} ${y(v).toFixed(1)}L${x1.toFixed(1)} ${y(v).toFixed(1)}`;
    }
    return d + `L${W} ${base}Z`;
  };

  const sun = minute === undefined ? null : sunPosition(dayStart(day, place.tz) + minute * 60000, place.lat, place.lon);
  const lit = sun && isVisible(place.horizon, sun.az, sun.alt);

  const at = (e: PointerEvent): Point => {
    const r = svg.current!.getBoundingClientRect();
    const px = Math.max(0, Math.min(r.width - 1, e.clientX - r.left));
    return { az: center - 180 + (px / r.width) * 360, alt: Math.max(0, Math.min(90, 90 * (1 - (e.clientY - r.top) / plot))) };
  };
  const paintEvents = onPaint && {
    onPointerDown: (e: PointerEvent) => {
      if (e.button) return;
      svg.current!.setPointerCapture(e.pointerId);
      onStroke?.();
      last.current = at(e);
      onPaint(last.current, last.current);
    },
    onPointerMove: (e: PointerEvent) => {
      if (!last.current) return;
      const p = at(e);
      onPaint(last.current, p);
      last.current = p;
    },
    onPointerUp: () => { last.current = null; },
    onPointerCancel: () => { last.current = null; },
  };

  return (
    <div ref={box} class={'panorama' + (onPaint ? ' editable' : '')}>
      {W > 0 && (
        <svg ref={svg} width={W} height={H} role="img"
          aria-label="Vista del cielo con el perfil de obstáculos y el recorrido del sol" {...paintEvents}>
          <clipPath id={clip}><rect width={W} height={plot} /></clipPath>
          <rect class="sky" width={W} height={plot} />
          <g clip-path={`url(#${clip})`}>
            {[30, 60].map((a) => <line key={a} class="grid" x1="0" x2={W} y1={y(a)} y2={y(a)} />)}
            {paths.refs.map((r) => <path key={r.label} class="ref" d={line(r.pts, 10)} />)}
            <path class={'roof' + (layer === 'ceil' ? ' active' : '')} d={area(place.horizon, 'ceil')} />
            <path class={'land' + (layer === 'floor' ? ' active' : '')} d={area(place.horizon, 'floor')} />
            <path class="track hidden" d={line(paths.day, 5)} />
            <path class="track" d={line(paths.day, 5, (p) => isVisible(place.horizon, p.az, p.alt))} />
            {sun && sun.alt > -1 && <circle class={'sun' + (lit ? ' lit' : '')} cx={x(sun.az)} cy={y(sun.alt)} r="9" />}
          </g>
          {[30, 60].map((a) => <text key={a} class="tick halo" x="4" y={y(a) - 4}>{a}°</text>)}
          {paths.refs.map((r) => {
            if (!r.pts.length) return null;
            const top = r.pts.reduce((a, b) => (b.alt > a.alt ? b : a));
            const px = Math.max(24, Math.min(W - 24, x(top.az)));
            return <text key={r.label} class="tick halo" text-anchor="middle" x={px} y={Math.max(12, y(top.alt) - 6)}>{r.label}</text>;
          })}
          {COMPASS.filter(([, l]) => W > 480 || l.length === 1).map(([az, l]) => {
            const px = x(az);
            return <text key={l} class="tick" text-anchor={px < 6 ? 'start' : 'middle'} x={px} y={H - 6}>{l}</text>;
          })}
        </svg>
      )}
    </div>
  );
}
