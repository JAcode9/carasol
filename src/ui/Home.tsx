import { useMemo } from 'preact/hooks';
import { daylight, sunIntervals, totalMinutes } from '../core/analysis';
import { demoSpot, type Spot } from '../core/spots';
import { fmtDuration, wallClock } from '../core/time';
import { DayStrip } from './charts';
import { go, Page, useNow, useStatus } from './common';
import { InstallHint } from './install';

function Card({ spot, now }: { spot: Spot; now: number }) {
  const { day, minute } = wallClock(now, spot.tz);
  const status = useStatus(spot, day, minute);
  const { sun, light } = useMemo(() => ({ sun: sunIntervals(spot, day), light: daylight(spot, day) }), [spot, day]);
  return (
    <li>
      <a class="card spot" href={'#/lugar/' + spot.id}>
        <h2>{spot.name}</h2>
        <p class="status"><strong>{status.title}</strong>{status.title === 'Sin sol ahora' ? ', ' : ' '}{status.detail}</p>
        <DayStrip sun={sun} day={light} minute={minute} />
        <p class="muted">Hoy: {fmtDuration(totalMinutes(sun))} de sol directo</p>
      </a>
    </li>
  );
}

export function Home({ spots, onAdd }: { spots: Spot[]; onAdd: (s: Spot) => void }) {
  const now = useNow();
  const demo = () => { const s = demoSpot(); onAdd(s); go('lugar/' + s.id); };
  return (
    <Page title="Carasol" action={<a class="icon-btn" href="#/ajustes" aria-label="Ajustes y copias">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10M14 4.5v5M10 14.5v5" /></svg></a>}>
      <InstallHint />
      {spots.length === 0 ? (
        <section class="welcome">
          <img src="./icon.svg" alt="" width="88" height="88" />
          <h2>¿A qué horas te da el sol?</h2>
          <p>Recorre con la cámara el borde de los edificios que ves desde tu balcón, terraza o ventana.
            Carasol calcula el sol directo que recibe ese punto exacto, cada día del año.</p>
          <a class="btn primary" href="#/nuevo">Añadir un lugar</a>
          <button type="button" class="btn" onClick={demo}>Ver un ejemplo</button>
          <p class="muted">Funciona sin conexión. Tus lugares se guardan solo en este dispositivo.</p>
        </section>
      ) : (
        <>
          <ul class="spots">{spots.map((s) => <Card key={s.id} spot={s} now={now} />)}</ul>
          <div class="actions">
            <a class="btn primary" href="#/nuevo">Añadir un lugar</a>
            {spots.length > 1 && <a class="btn" href="#/comparar">Comparar lugares</a>}
          </div>
        </>
      )}
    </Page>
  );
}
