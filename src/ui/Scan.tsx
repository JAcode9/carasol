import { useEffect, useRef, useState } from 'preact/hooks';
import { angleDiff, BIN, BINS, binOf, fillGaps, paint, type Layer, type Point } from '../core/horizon';
import { cameraDirection, isFlat, meanAngle, project, rotation, sunCalibration, topHeading, type Mat3 } from '../core/orientation';
import type { Spot } from '../core/spots';
import { sunPosition } from '../core/sun';
import { dayStart, wallClock } from '../core/time';
import { mod360 } from '../core/sun';
import { Segmented } from './common';

type Phase = 'intro' | 'level' | 'trace' | 'error';
type Trace = Record<Layer, (number | null)[]>;
const blank = () => new Array<number | null>(BINS).fill(null);
/** Campo de visión habitual del lado largo de la cámara principal en vídeo. Solo afecta al dibujo superpuesto. */
const LONG_FOV = 65;
const FLAT_SAMPLES = 40;

const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const cardinal = (az: number) => CARDINALS[Math.round(mod360(az) / 45) % 8];

export function Scan({ spot, onSave }: { spot: Spot; onSave: (s: Spot) => void }) {
  const [phase, setPhase] = useState<Phase>('intro');
  const [problem, setProblem] = useState('');
  const [note, setNote] = useState('');
  const [layer, setLayer] = useState<Layer>('floor');
  const [level, setLevel] = useState(0);
  const [coverage, setCoverage] = useState(0);
  const [aim, setAim] = useState<Point>({ az: 0, alt: 0 });
  const [camera, setCamera] = useState(true);
  const [holding, setHolding] = useState(false);

  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const cleanup = useRef<(() => void)[]>([]);
  // Estado de alta frecuencia: fuera de Preact para no repintar 60 veces por segundo.
  const live = useRef({
    phase: 'intro' as Phase, m: null as Mat3 | null, offset: 0, samples: [] as number[], down: false,
    last: null as Point | null, layer: 'floor' as Layer, trace: { floor: blank(), ceil: blank() } as Trace,
  }).current;
  live.layer = layer;
  const to = (p: Phase) => { live.phase = p; setPhase(p); };

  const direction = (): Point | null => {
    if (!live.m) return null;
    const d = cameraDirection(live.m);
    return { az: mod360(d.az + live.offset), alt: d.alt };
  };

  const onOrientation = (e: DeviceOrientationEvent) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return;
    live.m = rotation(e.alpha, e.beta, e.gamma);
    if (live.phase === 'level') {
      const heading = (e as any).webkitCompassHeading as number | undefined;
      const accuracy = (e as any).webkitCompassAccuracy as number | undefined;
      const usable = typeof heading === 'number' && heading >= 0 && (accuracy === undefined || accuracy >= 0);
      if (usable && isFlat(live.m)) live.samples.push(mod360(heading - topHeading(live.m)));
      else live.samples = [];
      setLevel(Math.min(1, live.samples.length / FLAT_SAMPLES));
      if (live.samples.length >= FLAT_SAMPLES) {
        live.offset = meanAngle(live.samples);
        if (accuracy !== undefined && accuracy > 20) setNote('La brújula es poco precisa aquí. Si ves el sol, ajústala apuntando a él.');
        to('trace');
      }
    }
    if (live.phase === 'trace' && live.down) {
      const d = direction()!;
      // Un salto enorme entre lecturas es un fallo del sensor, no un trazo.
      if (live.last && Math.abs(angleDiff(d.az, live.last.az)) > 40 && d.alt < 70) { live.last = d; return; }
      paint(live.trace[live.layer], live.last ?? d, d);
      live.last = d;
    }
  };

  const start = async () => {
    const DOE = window.DeviceOrientationEvent as any;
    if (!DOE) return fail('Este dispositivo no tiene sensores de orientación.');
    try {
      // iOS exige pedirlo dentro del toque, antes de cualquier otra espera.
      if (typeof DOE.requestPermission === 'function' && (await DOE.requestPermission()) !== 'granted') {
        return fail('Sin permiso de movimiento no se puede saber hacia dónde apuntas. Cierra Carasol, ábrela de nuevo y acepta el permiso.');
      }
    } catch { return fail('El navegador no ha dejado usar los sensores de movimiento.'); }

    const absolute = 'ondeviceorientationabsolute' in window;
    const type = (absolute ? 'deviceorientationabsolute' : 'deviceorientation') as 'deviceorientation';
    addEventListener(type, onOrientation);
    cleanup.current.push(() => removeEventListener(type, onOrientation));

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      cleanup.current.push(() => stream.getTracks().forEach((t) => t.stop()));
      if (!video.current) { stop(); return; }
      video.current.srcObject = stream;
      // Sin await: hay WebKit que no resuelve play() y dejaría el escaneo colgado.
      video.current.play().catch(() => {});
    } catch { setCamera(false); setNote('Sin cámara: apunta mirando por el borde superior del móvil.'); }

    for (let i = 0; i < 30 && !live.m; i++) await new Promise((r) => setTimeout(r, 100));
    if (!live.m) return fail('No llegan datos de los sensores. En un ordenador, dibuja el perfil a mano.');
    to(absolute ? 'trace' : 'level');
  };
  const stop = () => { cleanup.current.forEach((f) => f()); cleanup.current = []; };
  const fail = (msg: string) => { stop(); setProblem(msg); to('error'); };
  useEffect(() => stop, []);

  // Dibujo superpuesto.
  useEffect(() => {
    if (phase !== 'trace') return;
    const now = Date.now();
    const { day } = wallClock(now, spot.tz);
    const t0 = dayStart(day, spot.tz);
    const track = Array.from({ length: 97 }, (_, i) => ({ m: i * 15, ...sunPosition(t0 + i * 900000, spot.lat, spot.lon) })).filter((p) => p.alt > 0);
    const css = getComputedStyle(document.documentElement);
    const sunColor = css.getPropertyValue('--sun').trim();
    let raf = 0, frame = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const c = canvas.current, d = direction();
      if (!c || !live.m || !d) return;
      const dpr = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
      const g = c.getContext('2d')!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const v = video.current, vw = v?.videoWidth || w, vh = v?.videoHeight || h;
      const f = (Math.max(vw, vh) * Math.max(w / vw, h / vh)) / 2 / Math.tan((LONG_FOV / 2) * (Math.PI / 180));
      const angle = screen.orientation?.angle ?? 0;
      const at = (p: Point) => { const q = project(live.m!, p, live.offset, angle); return q && { x: w / 2 + q.x * f, y: h / 2 + q.y * f }; };
      const stroke = (pts: (Point | null)[], color: string, width: number) => {
        g.beginPath();
        let pen = false;
        for (const p of pts) { const q = p && at(p); if (!q) { pen = false; continue; } if (pen) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); pen = true; }
        g.lineWidth = width + 3; g.strokeStyle = '#0008'; g.stroke();
        g.lineWidth = width; g.strokeStyle = color; g.stroke();
      };
      g.lineJoin = g.lineCap = 'round';
      stroke(track, sunColor, 2);
      g.font = '600 13px system-ui'; g.textAlign = 'center';
      for (const p of track) if (p.m % 60 === 0) {
        const q = at(p); if (!q) continue;
        g.beginPath(); g.arc(q.x, q.y, 5, 0, 7); g.fillStyle = sunColor; g.fill();
        g.lineWidth = 3; g.strokeStyle = '#000a'; g.strokeText(`${p.m / 60} h`, q.x, q.y - 11); g.fillStyle = '#fff'; g.fillText(`${p.m / 60} h`, q.x, q.y - 11);
      }
      const s = sunPosition(Date.now(), spot.lat, spot.lon), q = s.alt > 0 && at(s);
      if (q) { g.beginPath(); g.arc(q.x, q.y, 16, 0, 7); g.lineWidth = 3; g.strokeStyle = sunColor; g.stroke(); }
      for (const l of ['floor', 'ceil'] as const) {
        const t = live.trace[l];
        stroke([...t, t[0]].map((alt, i) => (alt === null ? null : { az: i * BIN, alt })), l === 'floor' ? '#ffffff' : '#9fd0ff', 4);
      }
      if (++frame % 6 === 0) { setAim(d); setCoverage(live.trace.floor.filter((x) => x !== null).length / BINS); }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const press = (down: boolean) => { live.down = down; live.last = null; setHolding(down); };

  const calibrate = () => {
    if (!live.m) return;
    const r = sunCalibration(cameraDirection(live.m), sunPosition(Date.now(), spot.lat, spot.lon));
    if ('error' in r) {
      setNote({
        low: 'El sol está demasiado bajo para ajustar con él.',
        high: 'El sol está demasiado alto para ajustar con él. Prueba a otra hora.',
        miss: 'Ahí no debería estar el sol. Céntralo en la mira y prueba otra vez.',
      }[r.error]);
      return;
    }
    // Lo ya trazado gira con la corrección.
    const shift = Math.round(angleDiff(r.offset, live.offset) / BIN);
    for (const l of ['floor', 'ceil'] as const) {
      const old = live.trace[l];
      live.trace[l] = old.map((_, i) => old[(((i - shift) % BINS) + BINS) % BINS]);
    }
    const turn = Math.abs(angleDiff(r.offset, live.offset));
    live.offset = r.offset;
    setNote(`Rumbo ajustado con el sol: ${Math.round(turn)}° de corrección.`);
  };

  const finish = () => {
    const { floor, ceil } = live.trace;
    onSave({
      ...spot,
      horizon: {
        floor: floor.some((x) => x !== null) ? fillGaps(floor, 0) : spot.horizon.floor,
        ceil: ceil.some((x) => x !== null) ? ceil.map((x) => x ?? 90) : spot.horizon.ceil,
      },
    });
  };
  const clear = () => { live.trace = { floor: blank(), ceil: blank() }; setCoverage(0); };
  const close = '#/horizonte/' + spot.id;
  const marked = coverage > 0 || live.trace.ceil.some((x) => x !== null);

  return (
    <div class="scan">
      <h1 class="sr-only">Escanear el horizonte</h1>
      <video ref={video} playsInline muted autoplay class={phase === 'trace' && camera ? '' : 'off'} />
      <canvas ref={canvas} aria-hidden="true" class={phase === 'trace' ? '' : 'off'} />
      <a class="icon-btn scan-close" href={close} aria-label="Cerrar">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></a>

      {phase === 'intro' && <div class="scan-panel">
        <h2>Escanear el horizonte</h2>
        <ol class="steps">
          <li>Ponte en el punto exacto que quieres medir.</li>
          <li>Mantén pulsado el botón y sigue con la mira el borde de los edificios, girando sobre ti.</li>
          <li>Donde haya una pared, sube la mira todo lo que puedas.</li>
        </ol>
        <p class="muted">Te pediremos permiso de movimiento y de cámara. No se graba nada.</p>
        <button type="button" class="btn primary" onClick={start}>Empezar</button>
      </div>}

      {phase === 'level' && <div class="scan-panel">
        <h2>Pon el móvil plano</h2>
        <p>Como si fuera una bandeja, con la pantalla hacia arriba, y espera un segundo. Así se orienta la brújula.</p>
        <progress value={level} max={1} aria-label="Orientando la brújula" />
        <button type="button" class="btn" onClick={() => { setNote('Brújula sin orientar. Centra el sol en la mira y pulsa «Ajustar con el sol».'); to('trace'); }}>Saltar y ajustar con el sol</button>
      </div>}

      {phase === 'error' && <div class="scan-panel">
        <h2>No se puede escanear</h2>
        <p role="alert">{problem}</p>
        <a class="btn primary" href={close}>Dibujar a mano</a>
      </div>}

      {phase === 'trace' && <>
        <div class={'crosshair' + (holding ? ' on' : '')} aria-hidden="true" />
        <p class="scan-aim">{cardinal(aim.az)} {Math.round(aim.az) % 360}° · altura {Math.round(aim.alt)}°</p>
        <div class="scan-controls">
          {note && <p class="scan-note" role="status">{note}</p>}
          <svg class="scan-map" viewBox={`0 0 ${BINS} 45`} preserveAspectRatio="none" aria-hidden="true">
            {live.trace.floor.map((v, i) => v !== null && <rect key={i} x={i} y={45 - Math.max(1, v / 2)} width="1.1" height={Math.max(1, v / 2)} />)}
            <line x1={binOf(aim.az)} x2={binOf(aim.az)} y1="0" y2="45" />
          </svg>
          <Segmented label="Qué trazas" value={layer} onChange={setLayer} options={[['floor', 'Edificios'], ['ceil', 'Techo o toldo']]} />
          <button type="button" class="btn primary hold"
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(true); }}
            onPointerUp={() => press(false)} onPointerCancel={() => press(false)} onContextMenu={(e) => e.preventDefault()}
            onKeyDown={(e) => { if (e.key === ' ' && !e.repeat) press(true); }} onKeyUp={(e) => { if (e.key === ' ') press(false); }}>
            {holding ? 'Trazando…' : 'Mantén pulsado para trazar'}</button>
          <div class="scan-row">
            <button type="button" class="btn" onClick={calibrate}>Ajustar con el sol</button>
            <button type="button" class="btn" onClick={clear}>Borrar</button>
            <button type="button" class="btn" disabled={!marked} onClick={finish}>Guardar {Math.round(coverage * 100)} %</button>
          </div>
        </div>
      </>}
    </div>
  );
}
