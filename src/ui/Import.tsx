import { useMemo } from 'preact/hooks';
import { totalMinutes, sunIntervals } from '../core/analysis';
import type { Spot } from '../core/spots';
import { fmtDuration, wallClock } from '../core/time';
import { Page } from './common';
import { isIOS, isStandalone } from './install';
import { Panorama } from './Panorama';

export function Import({ spot: decoded, onSave }: { spot: Spot | null; onSave: (s: Spot) => void }) {
  const spot = useMemo(() => decoded, [location.hash]);
  if (!spot) return <Page title="Enlace no válido" back=""><p>El enlace está incompleto o dañado. Pide que te lo envíen de nuevo.</p></Page>;
  const { day } = wallClock(Date.now(), spot.tz);
  return (
    <Page title={spot.name} back="">
      <section class="card">
        <h2>Te han compartido un lugar</h2>
        <Panorama place={spot} day={day} />
        <p>Hoy recibe {fmtDuration(totalMinutes(sunIntervals(spot, day)))} de sol directo.</p>
        <button type="button" class="btn primary" onClick={() => onSave(spot)}>Guardar en mis lugares</button>
        {isIOS() && !isStandalone() && <p class="muted">Si ya tienes Carasol instalada, copia este enlace y pégalo en la app, en Ajustes.</p>}
      </section>
    </Page>
  );
}
