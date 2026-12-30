import { useEffect, useState } from 'preact/hooks';

export const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

let deferred: any = null;
const waiting = new Set<() => void>();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; waiting.forEach((f) => f()); });

export function InstallSteps() {
  return (
    <ol class="steps">
      <li>Abre esta página en Safari.</li>
      <li>Pulsa Compartir (el cuadrado con la flecha hacia arriba). Si no lo ves, está en el menú «…».</li>
      <li>Elige «Añadir a pantalla de inicio» y confirma.</li>
    </ol>
  );
}

export function InstallHint() {
  const [, refresh] = useState(0);
  const [closed, setClosed] = useState(() => { try { return !!localStorage.getItem('carasol.hint'); } catch { return false; } });
  useEffect(() => {
    const f = () => refresh((n) => n + 1);
    waiting.add(f);
    return () => { waiting.delete(f); };
  }, []);
  if (closed || isStandalone() || !(isIOS() || deferred)) return null;
  const close = () => { try { localStorage.setItem('carasol.hint', '1'); } catch { /* sin almacenamiento */ } setClosed(true); };
  return (
    <aside class="card hint">
      {isIOS() ? (
        <details>
          <summary>Instala Carasol en tu iPhone</summary>
          <InstallSteps />
          <p class="muted">Instálala antes de crear lugares: la app instalada guarda sus datos aparte de Safari.</p>
        </details>
      ) : (
        <button type="button" class="link" onClick={async () => { await deferred.prompt(); deferred = null; refresh((n) => n + 1); }}>
          Instalar Carasol en este dispositivo</button>
      )}
      <button type="button" class="icon-btn" aria-label="Ocultar aviso de instalación" onClick={close}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </aside>
  );
}
