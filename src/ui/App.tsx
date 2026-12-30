import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { decodeShare, loadSpots, saveSpots, type Spot } from '../core/spots';
import { Home } from './Home';
import { SpotView } from './SpotView';
import { SpotForm } from './SpotForm';
import { HorizonEditor } from './HorizonEditor';
import { Scan } from './Scan';
import { Compare } from './Compare';
import { Data } from './Data';
import { Import } from './Import';
import { go, Page } from './common';

const readStore = () => { try { return loadSpots(localStorage); } catch { return []; } };
const route = () => location.hash;

export function App() {
  const [spots, setSpots] = useState<Spot[]>(readStore);
  const [hash, setHash] = useState(route);
  const [toast, setToast] = useState('');
  const updating = useRef(false);
  const [update, setUpdate] = useState<ServiceWorker | null>(null);

  useEffect(() => {
    const on = () => setHash(route());
    addEventListener('hashchange', on);
    // Otra pestaña ha guardado cambios: se cargan para no pisarlos.
    const sync = (e: StorageEvent) => { if (e.key?.startsWith('carasol.')) setSpots(readStore()); };
    addEventListener('storage', sync);
    return () => { removeEventListener('hashchange', on); removeEventListener('storage', sync); };
  }, []);

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    // En la primera visita el worker que se instala no es una actualización.
    let first = !navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating.current) location.reload(); });
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      const seen = new Set<ServiceWorker>();
      const watch = (w: ServiceWorker | null) => {
        if (!w || seen.has(w)) return;
        seen.add(w);
        if (first) { first = false; return; }
        w.addEventListener('statechange', () => { if (w.state === 'installed') setUpdate(w); });
      };
      if (reg.waiting && !first) setUpdate(reg.waiting);
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const store = useCallback((next: Spot[]) => {
    setSpots(next);
    try {
      saveSpots(localStorage, next);
      navigator.storage?.persist?.().catch(() => {});
    } catch { setToast('No se ha podido guardar: el navegador no deja espacio.'); }
  }, []);
  const put = useCallback((s: Spot) => {
    store(spots.some((x) => x.id === s.id) ? spots.map((x) => (x.id === s.id ? s : x)) : [...spots, s]);
  }, [spots, store]);
  const remove = (s: Spot) => { store(spots.filter((x) => x.id !== s.id)); go(''); setToast(`«${s.name}» eliminado`); };

  const [view, id] = hash.replace(/^#\/?/, '').split('/');
  const spot = spots.find((s) => s.id === id);

  let page;
  if (hash.startsWith('#s=')) page = <Import spot={decodeShare(hash)} onSave={(s) => { put(s); go('lugar/' + s.id); }} />;
  else if (view === 'nuevo') page = <SpotForm onSave={(s) => { put(s); go('horizonte/' + s.id); }} />;
  else if (view === 'comparar') page = <Compare spots={spots} />;
  else if (view === 'ajustes') page = <Data spots={spots} onStore={store} toast={setToast} />;
  else if (spot && view === 'lugar') page = <SpotView key={id} spot={spot} onRemove={remove} toast={setToast} />;
  else if (spot && view === 'editar') page = <SpotForm key={id} spot={spot} onSave={(s) => { put(s); go('lugar/' + s.id); }} />;
  else if (spot && view === 'horizonte') page = <HorizonEditor key={id} spot={spot} onChange={put} />;
  else if (spot && view === 'escanear') page = <Scan key={id} spot={spot} onSave={(s) => { put(s); go('lugar/' + s.id); }} />;
  else if (view) page = <Page title="No encontrado" back=""><p>Este lugar no está guardado en este dispositivo.</p></Page>;
  else page = <Home spots={spots} onAdd={put} />;

  return (
    <>
      {page}
      <div class="toasts" role="status">
        {toast && <p class="toast">{toast}</p>}
        {update && view !== 'escanear' && <p class="toast">Hay una versión nueva.
          <button type="button" onClick={() => { updating.current = true; update.postMessage('update'); }}>Actualizar</button></p>}
      </div>
    </>
  );
}
