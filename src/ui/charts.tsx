import { useEffect, useRef, useState } from 'preact/hooks';
import { NIGHT, SLOTS, YEAR_STEP, type Interval, type YearMap } from '../core/analysis';
import { addDays, fmtTime, utcOf, type Day } from '../core/time';
import { fmtDay, fmtHours, MONTHS } from './common';

export function DayStrip({ sun, day, minute }: { sun: Interval[]; day: Interval | null; minute?: number }) {
  const pct = (m: number) => `${(m / 1440) * 100}%`;
  const span = (i: Interval) => ({ left: pct(i.from), width: pct(i.to - i.from) });
  return (
    <div class="strip" aria-hidden="true">
      <div class="strip-bar">
        {day && <i class="shade" style={span(day)} />}
        {sun.map((s) => <i key={s.from} class="sun" style={span(s)} />)}
        {minute !== undefined && <b style={{ left: pct(minute) }} />}
      </div>
      <div class="strip-ticks">{[0, 6, 12, 18, 24].map((h) => <span key={h} style={{ left: pct(h * 60) }}>{h}</span>)}</div>
    </div>
  );
}

const cssVar = (n: string) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
const LABELS = ['de noche', 'en sombra', 'al sol'];

/** Mapa del año: un día por columna y la hora del reloj en vertical. */
export function YearCarpet({ map, day, minute, state, onPick }: {
  map: YearMap; day: Day; minute: number;
  /** Estado exacto del momento elegido; las celdas redondean a 10 minutos. */
  state: number; onPick: (day: Day, minute: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const plot = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ d: number; s: number } | null>(null);

  // Recorta las horas en que siempre es de noche.
  let first = SLOTS, last = 0;
  for (let i = 0; i < map.cells.length; i++) if (map.cells[i] !== NIGHT) {
    first = Math.min(first, i % SLOTS); last = Math.max(last, i % SLOTS);
  }
  if (first > last) { first = 0; last = SLOTS - 1; }
  const perHour = 60 / YEAR_STEP;
  first = Math.floor(first / perHour) * perHour;
  last = Math.ceil((last + 1) / perHour) * perHour;
  const rows = last - first;

  useEffect(() => {
    const draw = () => {
      const c = canvas.current!, g = c.getContext('2d')!;
      c.width = map.days; c.height = rows;
      const colors = ['--night', '--shade', '--sun'].map(cssVar);
      for (let v = 0; v < 3; v++) {
        g.fillStyle = colors[v];
        for (let d = 0; d < map.days; d++) for (let s = 0; s < rows; s++) {
          if (map.cells[d * SLOTS + first + s] === v) g.fillRect(d, s, 1, 1);
        }
      }
    };
    draw();
    const mq = matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', draw);
    return () => mq.removeEventListener('change', draw);
  }, [map, first, rows]);

  const cell = (e: { clientX: number; clientY: number }) => {
    const r = plot.current!.getBoundingClientRect();
    const f = (v: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor(v * n)));
    return { d: f((e.clientX - r.left) / r.width, map.days), s: first + f((e.clientY - r.top) / r.height, rows) };
  };
  const start = `${map.year}-01-01`;
  const selD = (utcOf(day) - utcOf(start)) / 86400000;
  const step = rows / perHour > 14 ? 4 : 3;
  const hours: number[] = [];
  for (let h = Math.ceil(first / perHour / step) * step; h <= last / perHour; h += step) hours.push(h);
  const inView = minute / YEAR_STEP >= first && minute / YEAR_STEP <= last;

  return (
    <figure class="carpet">
      <div class="carpet-grid">
        <div class="carpet-hours" aria-hidden="true">
          {hours.map((h) => <span key={h} style={{ top: `${((h * perHour - first) / rows) * 100}%` }}>{h}</span>)}
        </div>
        <div ref={plot} class="carpet-plot"
          onPointerMove={(e) => e.pointerType === 'mouse' && setHover(cell(e))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => { const c = cell(e); onPick(addDays(start, c.d), c.s * YEAR_STEP); }}>
          <canvas ref={canvas} role="img" aria-label="Mapa del año: horas de sol, sombra y noche de cada día" />
          {selD >= 0 && selD < map.days && <i class="v" style={{ left: `${((selD + 0.5) / map.days) * 100}%` }} />}
          {inView && <i class="h" style={{ top: `${((minute / YEAR_STEP - first) / rows) * 100}%` }} />}
        </div>
        <div class="carpet-months" aria-hidden="true">{MONTHS.map((m) => <span key={m}>{m[0].toUpperCase()}</span>)}</div>
      </div>
      <figcaption>
        <span class="readout">{hover
          ? `${fmtDay(addDays(start, hover.d))}, ${fmtTime(hover.s * YEAR_STEP)}: ${LABELS[map.cells[hover.d * SLOTS + hover.s]]}`
          : `${fmtDay(day)}, ${fmtTime(minute)}: ${LABELS[state]}`}</span>
        <span class="legend"><i class="sun" />Sol<i class="shade" />Sombra<i class="night" />Noche</span>
      </figcaption>
    </figure>
  );
}

/** Horas medias de sol al día por mes. `max` permite comparar varios lugares con la misma escala. */
export function MonthBars({ monthly, max }: { monthly: number[]; max?: number }) {
  const [on, set] = useState<number | null>(null);
  const top = Math.max(1, max ?? Math.max(...monthly));
  const hi = monthly.indexOf(Math.max(...monthly)), lo = monthly.indexOf(Math.min(...monthly));
  return (
    <figure class="months">
      <div class="months-plot">
        {monthly.map((v, i) => (
          <div key={i} class="month" tabIndex={0} role="img" aria-label={`${MONTHS[i]}: ${fmtHours(v)} de sol al día`}
            onPointerEnter={() => set(i)} onPointerLeave={() => set(null)} onFocus={() => set(i)} onBlur={() => set(null)}>
            <div class="month-col">
              <span class={'val' + (on === i || (on === null && (i === hi || i === lo)) ? '' : ' off')} aria-hidden="true">
                {v.toLocaleString('es', { maximumFractionDigits: 1 })}</span>
              <i style={{ height: `${(v / top) * 100}%` }} />
            </div>
            <span aria-hidden="true">{MONTHS[i][0].toUpperCase()}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}

