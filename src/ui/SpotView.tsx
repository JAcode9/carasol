import { useMemo, useState } from 'preact/hooks';
import { daylight, growingSeasonHours, NIGHT, plantAdvice, SHADE, SUN, sunIntervals, totalMinutes, yearMap } from '../core/analysis';
import { encodeShare, type Spot } from '../core/spots';
import { fmtDuration, fmtTime, wallClock, type Day } from '../core/time';
import { DayStrip, MonthBars, YearCarpet } from './charts';
import { fmtDay, fmtHours, MONTHS, Page, useNow, useStatus } from './common';
import { Panorama } from './Panorama';

export async function shareSpot(spot: Spot, toast: (s: string) => void) {
  const url = location.href.split('#')[0] + '#s=' + encodeShare(spot);
  try {
    if (navigator.share) await navigator.share({ title: `${spot.name}, en Carasol`, url });
    else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); }
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast('No se ha podido compartir el enlace.');
  }
}

export function SpotView({ spot, onRemove, toast }: { spot: Spot; onRemove: (s: Spot) => void; toast: (s: string) => void }) {
  const now = wallClock(useNow(), spot.tz);
  const [picked, setPicked] = useState<{ day: Day; minute: number } | null>(null);
  const { day, minute } = picked ?? now;
  const status = useStatus(spot, now.day, now.minute);
  const year = Number(day.slice(0, 4));
  const map = useMemo(() => yearMap(spot, year), [spot, year]);
  const { sun, light } = useMemo(() => ({ sun: sunIntervals(spot, day), light: daylight(spot, day) }), [spot, day]);
  const within = (x: { from: number; to: number }) => minute >= x.from && minute < x.to;
  const state = sun.some(within) ? SUN : light && within(light) ? SHADE : NIGHT;
  const plants = plantAdvice(growingSeasonHours(map.monthly, spot.lat));
  const annual = map.daily.reduce((a, b) => a + b, 0) / 60;

  return (
    <Page title={spot.name} back="" action={
      <button type="button" class="icon-btn" aria-label="Compartir lugar" onClick={() => shareSpot(spot, toast)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8" /></svg></button>}>
      <p class="hero"><strong>{status.title}</strong> {status.detail}</p>

      <div class="columns">
        <section class="card">
          <div class="card-head">
            <h2>{day === now.day ? 'Hoy' : fmtDay(day)}</h2>
            {picked && <button type="button" class="link" onClick={() => setPicked(null)}>Volver a ahora</button>}
          </div>
          <Panorama place={spot} day={day} minute={minute} />
          <div class="pair">
            <label>Fecha<input name="date" type="date" value={day} min="1950-01-01" max="2100-12-31" onChange={(e) => {
              const v = e.currentTarget.value;
              if (/^(19[5-9]\d|20\d\d|2100)-/.test(v)) setPicked({ day: v, minute });
            }} /></label>
            <label>Hora: {fmtTime(minute)}
              <input name="time" type="range" min="0" max="1439" step="5" value={Math.round(minute)}
                onInput={(e) => setPicked({ day, minute: Number(e.currentTarget.value) })} /></label>
          </div>
          <DayStrip sun={sun} day={light} minute={minute} />
          <p class="day-summary">{sun.length
            ? <><strong>{fmtDuration(totalMinutes(sun))} de sol directo</strong>: {sun.map((s) => `${fmtTime(s.from)}–${fmtTime(s.to)}`).join(', ')}</>
            : <strong>Ese punto no recibe sol directo en todo el día</strong>}</p>
        </section>

        <section class="card">
          <h2>{year} de un vistazo</h2>
          <p class="muted">Cada columna es un día y la altura es la hora. Toca un punto para ver ese momento.</p>
          <YearCarpet map={map} day={day} minute={minute} state={state} onPick={(d, m) => setPicked({ day: d, minute: m })} />
        </section>

        <section class="card">
          <h2>Horas de sol al día, por mes</h2>
          <MonthBars monthly={map.monthly} />
          <p>{Math.round(annual).toLocaleString('es')} horas de sol directo al año con cielo despejado.</p>
          <details><summary>Ver en tabla</summary>
            <table><thead><tr><th>Mes</th><th>Media al día</th></tr></thead>
              <tbody>{map.monthly.map((h, i) => <tr key={i}><td>{MONTHS[i]}</td><td>{fmtHours(h)}</td></tr>)}</tbody></table>
          </details>
        </section>

        <section class="card">
          <h2>Para plantas: {plants.title.toLowerCase()}</h2>
          <p>En los meses cálidos recibe {fmtHours(growingSeasonHours(map.monthly, spot.lat))} de sol al día. {plants.title} es {plants.range}.</p>
          <ul class="chips">{plants.plants.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      </div>

      <div class="actions">
        <a class="btn" href={'#/horizonte/' + spot.id}>Cambiar lo que tapa el sol</a>
        <a class="btn" href={'#/editar/' + spot.id}>Editar nombre y ubicación</a>
        <button type="button" class="btn danger" onClick={() => { if (confirm(`¿Eliminar «${spot.name}»? No se puede deshacer.`)) onRemove(spot); }}>Eliminar</button>
      </div>
      <p class="muted">El cálculo supone cielo despejado: las nubes no se tienen en cuenta.</p>
    </Page>
  );
}
