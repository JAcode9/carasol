import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import { statusAt, type Place, type Status } from '../core/analysis';
import { fmtTime, utcOf, type Day } from '../core/time';

export const go = (path: string) => { location.hash = '#/' + path; };

export const fmtDay = (day: Day, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) =>
  new Intl.DateTimeFormat('es', { ...opts, timeZone: 'UTC' }).format(utcOf(day));

export const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const fmtHours = (h: number) => h.toLocaleString('es', { maximumFractionDigits: 1 }) + ' h';

export function statusText(s: Status): { title: string; detail: string } {
  if (s.kind === 'sun') return { title: 'Al sol', detail: s.until >= 1440 ? 'todo el resto del día' : `hasta las ${fmtTime(s.until)}` };
  if (!s.next) return { title: 'Sin sol directo', detail: 'en todo el año' };
  const at = fmtTime(s.next.minute);
  const detail = s.next.inDays === 0 ? `le da a las ${at}`
    : s.next.inDays === 1 ? `le da mañana a las ${at}`
    : `vuelve el ${fmtDay(s.next.day)} a las ${at}`;
  return { title: 'Sin sol ahora', detail };
}
export const useStatus = (p: Place, day: Day, minute: number) => statusText(statusAt(p, day, Math.floor(minute)));

export function useNow(): number {
  const [now, set] = useState(Date.now());
  useEffect(() => {
    const tick = () => set(Date.now());
    const id = setInterval(tick, 30000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  return now;
}

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, set] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current!;
    set(el.clientWidth);
    const ro = new ResizeObserver(() => set(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

export function Page({ title, back, action, children }: {
  title: string; back?: string; action?: ComponentChildren; children: ComponentChildren;
}) {
  useEffect(() => { document.title = `${title} · Carasol`; window.scrollTo(0, 0); }, [title]);
  return (
    <>
      <header class="bar">
        {back !== undefined && <a class="icon-btn" href={'#/' + back} aria-label="Volver">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></a>}
        <h1>{title}</h1>
        {action}
      </header>
      <main>{children}</main>
    </>
  );
}

export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: [T, string][]; onChange: (v: T) => void;
}) {
  return (
    <div class="segmented" role="group" aria-label={label}>
      {options.map(([v, text]) => (
        <button type="button" key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}
