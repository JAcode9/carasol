import { useState } from 'preact/hooks';
import { openHorizon } from '../core/horizon';
import { newId, type Spot } from '../core/spots';
import { deviceZone, isValidZone } from '../core/time';
import { CITIES } from './cities';
import { Page } from './common';

const parse = (s: string) => (s.trim() ? Number(s.trim().replace(',', '.')) : NaN);

export function SpotForm({ spot, onSave }: { spot?: Spot; onSave: (s: Spot) => void }) {
  const [name, setName] = useState(spot?.name ?? '');
  const [lat, setLat] = useState(spot ? String(spot.lat) : '');
  const [lon, setLon] = useState(spot ? String(spot.lon) : '');
  const [tz, setTz] = useState(spot?.tz ?? deviceZone());
  const [geo, setGeo] = useState('');
  const [error, setError] = useState('');

  const locate = () => {
    if (!navigator.geolocation) { setGeo('Este navegador no da la ubicación. Elige una ciudad.'); return; }
    setGeo('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLat(coords.latitude.toFixed(4)); setLon(coords.longitude.toFixed(4)); setTz(deviceZone());
        setGeo('Ubicación lista.');
      },
      (e) => setGeo(e.code === e.PERMISSION_DENIED
        ? 'No hay permiso de ubicación. Actívalo en los ajustes del navegador o elige una ciudad.'
        : 'No se ha podido obtener la ubicación. Elige la ciudad más cercana.'),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  };
  const city = (e: Event) => {
    const c = CITIES.find(([n]) => n === (e.target as HTMLSelectElement).value);
    if (!c) return;
    setLat(String(c[1])); setLon(String(c[2])); setTz(c[3]); setGeo(`Ubicación: ${c[0]}.`);
  };
  const submit = (e: Event) => {
    e.preventDefault();
    const la = parse(lat), lo = parse(lon);
    if (!name.trim()) return setError('Ponle un nombre al lugar.');
    if (!(Math.abs(la) <= 90 && Math.abs(lo) <= 180)) return setError('Falta la ubicación: usa la tuya, elige una ciudad o escribe las coordenadas.');
    if (!isValidZone(tz)) return setError('La zona horaria no es válida. Ejemplo: Europe/Madrid.');
    onSave({
      id: spot?.id ?? newId(), created: spot?.created ?? Date.now(), horizon: spot?.horizon ?? openHorizon(),
      name: name.trim().slice(0, 60), lat: la, lon: lo, tz,
    });
  };
  const text = (f: (v: string) => void) => (e: Event) => { f((e.target as HTMLInputElement).value); setError(''); };

  return (
    <Page title={spot ? 'Editar lugar' : 'Nuevo lugar'} back={spot ? 'lugar/' + spot.id : ''}>
      <form class="form" onSubmit={submit} noValidate>
        <label>Nombre
          <input name="name" value={name} onInput={text(setName)} maxLength={60} placeholder="Balcón del salón" autocomplete="off" /></label>
        <fieldset>
          <legend>Ubicación</legend>
          <button type="button" class="btn" onClick={locate}>Usar mi ubicación</button>
          <label>O elige una ciudad
            <select name="city" onChange={city}><option value="">Elegir…</option>
              {CITIES.map(([n]) => <option key={n}>{n}</option>)}</select></label>
          <p class="muted" role="status">{geo}</p>
          <details open={!!spot}>
            <summary>Coordenadas y zona horaria</summary>
            <div class="pair">
              <label>Latitud<input name="lat" value={lat} onInput={text(setLat)} inputMode="text" placeholder="36.53" /></label>
              <label>Longitud<input name="lon" value={lon} onInput={text(setLon)} inputMode="text" placeholder="-6.29" /></label>
            </div>
            <label>Zona horaria<input name="tz" value={tz} onInput={text(setTz)} autocapitalize="off" autocomplete="off" /></label>
          </details>
        </fieldset>
        {error && <p class="error" role="alert">{error}</p>}
        <button class="btn primary">{spot ? 'Guardar cambios' : 'Continuar'}</button>
      </form>
    </Page>
  );
}
