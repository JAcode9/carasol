import { useState } from 'preact/hooks';
import { decodeShare, exportBackup, mergeSpots, parseBackup, type Spot } from '../core/spots';
import { go, Page } from './common';
import { InstallSteps, isIOS, isStandalone } from './install';

async function download(text: string) {
  const file = new File([text], `carasol-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  // En iOS instalada no hay descargas fiables; la hoja de compartir permite «Guardar en Archivos».
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}

export function Data({ spots, onStore, toast }: { spots: Spot[]; onStore: (s: Spot[]) => void; toast: (s: string) => void }) {
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const restore = async (e: Event) => {
    const input = e.target as HTMLInputElement, file = input.files?.[0];
    if (!file) return;
    const found = parseBackup(await file.text());
    input.value = '';
    if (!found.length) return toast('Ese archivo no es una copia de Carasol.');
    onStore(mergeSpots(spots, found));
    toast(found.length === 1 ? '1 lugar recuperado' : `${found.length} lugares recuperados`);
  };
  const paste = (e: Event) => {
    e.preventDefault();
    const s = decodeShare(link);
    if (!s) return setError('Ese enlace no es válido.');
    onStore([...spots, s]);
    go('lugar/' + s.id);
  };
  return (
    <Page title="Ajustes" back="">
      <section class="card">
        <h2>Copia de seguridad</h2>
        <p>Tus lugares están solo en este dispositivo. Guarda una copia para no perderlos o para llevarlos a otro.</p>
        <div class="actions">
          <button type="button" class="btn" disabled={!spots.length} onClick={() => download(exportBackup(spots))}>Guardar copia</button>
          <label class="btn file">Recuperar copia<input type="file" accept=".json,application/json" onChange={restore} /></label>
        </div>
      </section>
      <section class="card">
        <h2>Abrir un enlace compartido</h2>
        <form class="form" onSubmit={paste}>
          <label>Enlace<input name="link" value={link} autocomplete="off" autocapitalize="off"
            onInput={(e) => { setLink(e.currentTarget.value); setError(''); }} /></label>
          {error && <p class="error" role="alert">{error}</p>}
          <button class="btn" disabled={!link.trim()}>Añadir lugar</button>
        </form>
      </section>
      {!isStandalone() && <section class="card"><h2>Instalar en iPhone</h2><InstallSteps /></section>}
      <section class="card">
        <h2>Privacidad y precisión</h2>
        <p>La cámara y la ubicación se usan solo en tu dispositivo: no se envía ni se graba nada. Al compartir un enlace, la ubicación se redondea a 1 km.</p>
        <p>La posición del sol se calcula con un error menor de 0,1°. El margen real depende de cómo traces el perfil: la brújula puede desviarse 10° o más cerca de metal, y por eso conviene ajustarla apuntando al sol.</p>
        <p><a href="https://github.com/JAcode9/carasol">Código en GitHub</a></p>
      </section>
    </Page>
  );
}
