import { useRef, useState } from 'preact/hooks';
import { sunIntervals, totalMinutes } from '../core/analysis';
import { balconyHorizon, cloneHorizon, openHorizon, paint, type Horizon, type Layer } from '../core/horizon';
import type { Spot } from '../core/spots';
import { fmtDuration, wallClock } from '../core/time';
import { go, Page, Segmented } from './common';
import { Panorama } from './Panorama';

const FACING: [number, string][] = [[0, 'Norte'], [45, 'Noreste'], [90, 'Este'], [135, 'Sureste'], [180, 'Sur'], [225, 'Suroeste'], [270, 'Oeste'], [315, 'Noroeste']];

export function HorizonEditor({ spot, onChange }: { spot: Spot; onChange: (s: Spot) => void }) {
  const [h, setH] = useState<Horizon>(spot.horizon);
  const [layer, setLayer] = useState<Layer>('floor');
  const [undo, setUndo] = useState<Horizon[]>([]);
  const [facing, setFacing] = useState(180);
  const [front, setFront] = useState(20);
  const [roof, setRoof] = useState(90);
  const current = useRef(h);

  const set = (next: Horizon) => { current.current = next; setH(next); };
  const remember = () => { const now = current.current; setUndo((u) => [...u.slice(-29), now]); };
  const replace = (next: Horizon) => { remember(); set(next); };

  const save = () => { onChange({ ...spot, horizon: h }); go('lugar/' + spot.id); };
  const { day } = wallClock(Date.now(), spot.tz);
  const year = day.slice(0, 4);
  const hours = (d: string) => fmtDuration(totalMinutes(sunIntervals({ ...spot, horizon: h }, d, 5)));
  const num = (f: (n: number) => void) => (e: Event) => f(Number((e.target as HTMLInputElement).value));

  return (
    <Page title="Lo que tapa el sol" back={'lugar/' + spot.id}
      action={<button type="button" class="link" onClick={save}>Guardar</button>}>
      <section class="card">
        <h2>Con la cámara</h2>
        <p>Es lo más preciso. Ponte donde quieras medir y recorre con la mira el borde de los edificios.</p>
        <a class="btn primary" href={'#/escanear/' + spot.id}>Escanear con el móvil</a>
      </section>

      <section class="card">
        <h2>A mano</h2>
        <p>Arrastra el dedo o el ratón sobre el cielo para dibujar el perfil.</p>
        <Segmented label="Qué dibujas" value={layer} onChange={setLayer}
          options={[['floor', 'Edificios'], ['ceil', 'Techo o toldo']]} />
        <Panorama place={{ ...spot, horizon: h }} day={day} layer={layer} height={280} onStroke={remember}
          onPaint={(a, b) => { const n = cloneHorizon(current.current); paint(n[layer], a, b); set(n); }} />
        <p class="muted" role="status">Sol directo: {hours(`${year}-06-21`)} el 21 de junio, {hours(`${year}-12-21`)} el 21 de diciembre.</p>
        <div class="actions">
          <button type="button" class="btn" disabled={!undo.length}
            onClick={() => { set(undo[undo.length - 1]); setUndo(undo.slice(0, -1)); }}>Deshacer</button>
          <button type="button" class="btn" onClick={() => replace(openHorizon())}>Despejar todo</button>
        </div>
      </section>

      <section class="card">
        <h2>Con una plantilla</h2>
        <p>Para un balcón o una ventana en una fachada recta.</p>
        <div class="form">
          <label>Mira hacia el
            <select name="facing" value={facing} onChange={num(setFacing)}>
              {FACING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Altura del edificio de enfrente: {front}°
            <input name="front" type="range" min="0" max="80" value={front} onInput={num(setFront)} /></label>
          <label>Techo o balcón de arriba: {roof >= 90 ? 'no hay' : `tapa desde ${roof}°`}
            <input name="roof" type="range" min="20" max="90" value={roof} onInput={num(setRoof)} /></label>
          <button type="button" class="btn" onClick={() => replace(balconyHorizon({ facing, front, roof }))}>Aplicar plantilla</button>
        </div>
      </section>

      <div class="actions">
        <button type="button" class="btn primary" onClick={save}>Guardar y ver el sol</button>
      </div>
    </Page>
  );
}
