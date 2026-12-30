import { useMemo } from 'preact/hooks';
import { yearMap } from '../core/analysis';
import type { Spot } from '../core/spots';
import { MonthBars } from './charts';
import { fmtHours, Page } from './common';

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function Compare({ spots }: { spots: Spot[] }) {
  const year = new Date().getFullYear();
  const rows = useMemo(() => spots.map((spot) => ({ spot, map: yearMap(spot, year) }))
    .sort((a, b) => mean(b.map.daily) - mean(a.map.daily)), [spots, year]);
  const max = Math.max(1, ...rows.flatMap((r) => r.map.monthly));
  return (
    <Page title="Comparar" back="">
      {rows.length === 0 ? <p>Aún no hay lugares que comparar.</p> : <>
        <p class="muted">Horas de sol directo al día, de más a menos soleado. Todas las gráficas usan la misma escala.</p>
        <div class="columns">
          {rows.map(({ spot, map }) => {
            const m = map.monthly;
            const warm = mean([m[5], m[6], m[7]]), cold = mean([m[11], m[0], m[1]]);
            return (
              <section class="card" key={spot.id}>
                <h2><a href={'#/lugar/' + spot.id}>{spot.name}</a></h2>
                <dl class="stats">
                  <div><dt>Todo el año</dt><dd>{fmtHours(mean(map.daily) / 60)}</dd></div>
                  <div><dt>Junio a agosto</dt><dd>{fmtHours(warm)}</dd></div>
                  <div><dt>Diciembre a febrero</dt><dd>{fmtHours(cold)}</dd></div>
                </dl>
                <MonthBars monthly={m} max={max} />
              </section>
            );
          })}
        </div></>}
    </Page>
  );
}
