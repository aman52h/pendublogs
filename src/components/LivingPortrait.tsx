import { useEffect, useMemo, useRef } from 'react';
import { FadeIn } from './FadeIn';
import { PORTRAIT_STATES, renderPortraitCanvas, type PortraitState } from '../utils/portraitRenderer';

const RING = ['e', 'ene', 'ne', 'nne', 'n', 'nnw', 'nw', 'wnw', 'w', 'wsw', 'sw', 'ssw', 's', 'sse', 'se', 'ese'] as const;
const EYEFILE: Record<string, PortraitState> = {
  e: 'right',
  ene: 'ene',
  ne: 'upright',
  nne: 'nne',
  n: 'up',
  nnw: 'nnw',
  nw: 'wnw',
  wnw: 'wnw',
  w: 'left',
  wsw: 'wsw',
  sw: 'downleft',
  ssw: 'ssw',
  s: 'down',
  sse: 'sse',
  se: 'downright',
  ese: 'ese',
  half: 'half',
  closed: 'closed',
};
const HAIRS: PortraitState[] = ['pink', 'blue', 'blonde'];

const OVER = 1.7;
const N = 72;
const M = N + 1;
const SPAN = OVER / N;
const ORIGIN = 0.5 - OVER / 2;
const WOBBLE = 2.3 * 2 * Math.PI;
const REACH = 0.085 / SPAN;
const C = REACH * WOBBLE;
const GAMMA = 2 * 0.14 * WOBBLE;
const NU = 0.2 * C;

const SPOT = {
  nose: [0.5, 0.54] as [number, number],
  cheekR: [0.66, 0.57] as [number, number],
};

type ActStep = [string, number, number, { jolt?: [number, number, number, number, number]; lean?: [number, number]; call?: (now: number) => void }?];

export function LivingPortrait() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLImageElement>(null);
  const flyRef = useRef<SVGSVGElement>(null);
  const handRef = useRef<SVGSVGElement>(null);

  const fallbackSrc = useMemo(() => {
    if (typeof document === 'undefined') return '';
    return renderPortraitCanvas('rest', 512).toDataURL();
  }, []);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const fly = flyRef.current;
    const hand = handRef.current;
    if (!wrap || !canvas || !fly || !hand) return;

    const glCtx = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!glCtx) return;
    const gl: WebGLRenderingContext = glCtx;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let disposed = false;

    const VS = `attribute vec2 a, d; attribute float s; varying vec2 vUv; varying float vS;
      uniform vec2 lean; uniform float overS;
      void main(){ vUv = a; vS = s; vec2 p = a + d + lean; gl_Position = vec4(vec2(p.x-.5, .5-p.y)*2./overS, 0., 1.); }`;
    const FS = `precision highp float; varying vec2 vUv; varying float vS;
      uniform sampler2D faceA, faceB;
      uniform float fade;
      void main(){
        if(vUv.x<0.||vUv.y<0.||vUv.x>1.||vUv.y>1.){ gl_FragColor = vec4(0.); return; }
        vec4 c = mix(texture2D(faceA,vUv), texture2D(faceB,vUv), fade);
        if(c.a<.004){ gl_FragColor = vec4(0.); return; }
        gl_FragColor = vec4(c.rgb*vS, c.a);
      }`;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };

    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const U = {
      over_: gl.getUniformLocation(prog, 'overS'),
      lean: gl.getUniformLocation(prog, 'lean'),
      faceA: gl.getUniformLocation(prog, 'faceA'),
      faceB: gl.getUniformLocation(prog, 'faceB'),
      fade: gl.getUniformLocation(prog, 'fade'),
    };
    gl.uniform1f(U.over_, OVER);
    gl.uniform1i(U.faceA, 0);
    gl.uniform1i(U.faceB, 1);

    // Elastic sheet mesh buffers
    const count = M * M;
    const ux = new Float32Array(count);
    const uy = new Float32Array(count);
    const vx = new Float32Array(count);
    const vy = new Float32Array(count);
    const rest = new Float32Array(count * 2);
    const dyn = new Float32Array(count * 3);
    const sx = new Float32Array(count);
    const sy = new Float32Array(count);

    for (let j = 0, k = 0; j < M; j++) {
      for (let i = 0; i < M; i++) {
        rest[k++] = ORIGIN + i * SPAN;
        rest[k++] = ORIGIN + j * SPAN;
      }
    }

    const idx = new Uint16Array(N * N * 6);
    for (let j = 0, k = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const a = j * M + i;
        const b = a + 1;
        const c = a + M;
        const d = c + 1;
        idx[k++] = a;
        idx[k++] = c;
        idx[k++] = b;
        idx[k++] = b;
        idx[k++] = c;
        idx[k++] = d;
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, rest, gl.STATIC_DRAW);
    const aa = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(aa);
    gl.vertexAttribPointer(aa, 2, gl.FLOAT, false, 0, 0);

    const dynBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
    gl.bufferData(gl.ARRAY_BUFFER, dyn, gl.DYNAMIC_DRAW);
    const ad = gl.getAttribLocation(prog, 'd');
    const as = gl.getAttribLocation(prog, 's');
    gl.enableVertexAttribArray(ad);
    gl.vertexAttribPointer(ad, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(as);
    gl.vertexAttribPointer(as, 1, gl.FLOAT, false, 12, 8);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);

    let brush: { u: number; v: number; list: [number, number, number, number][]; px: number; py: number } | null = null;
    function takeHold(u: number, v: number, radius = 0.22) {
      const list: [number, number, number, number][] = [];
      for (let k = 0; k < count; k++) {
        const dx = rest[k * 2] + ux[k] - u;
        const dy = rest[k * 2 + 1] + uy[k] - v;
        const w = Math.exp(-(dx * dx + dy * dy) / (radius * radius));
        if (w > 0.02) list.push([k, w, ux[k], uy[k]]);
      }
      brush = { u, v, list, px: 0, py: 0 };
    }

    // Untangle pass prevents sheet folding
    const GAP = SPAN * 0.34;
    const lineA = new Float32Array(M);
    const lineB = new Float32Array(M);
    const lineP = new Float32Array(M);
    const restX = new Float32Array(count);
    const restY = new Float32Array(count);
    for (let k = 0; k < count; k++) {
      restX[k] = rest[k * 2];
      restY[k] = rest[k * 2 + 1];
    }

    function order(start: number, stride: number, field: Float32Array, base: Float32Array) {
      for (let i = 0; i < M; i++) {
        const k = start + i * stride;
        lineP[i] = base[k] + field[k];
      }
      lineA[0] = lineP[0];
      for (let i = 1; i < M; i++) lineA[i] = Math.max(lineP[i], lineA[i - 1] + GAP);
      lineB[N] = lineP[N];
      for (let i = N - 1; i >= 0; i--) lineB[i] = Math.min(lineP[i], lineB[i + 1] - GAP);
      for (let i = 0; i < M; i++) {
        const k = start + i * stride;
        field[k] = (lineA[i] + lineB[i]) / 2 - base[k];
      }
    }

    function untangle() {
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < M; j++) order(j * M, 1, sx, restX);
        for (let i = 0; i < M; i++) order(i, M, sy, restY);
      }
    }

    const H = 1 / 240;
    let simLeft = 0;
    function step(dt: number) {
      const c2 = C * C;
      const wo2 = WOBBLE * WOBBLE;
      for (let j = 1; j < N; j++) {
        for (let i = 1; i < N; i++) {
          const k = j * M + i;
          const l = k - 1;
          const r = k + 1;
          const t = k - M;
          const b = k + M;
          const lx = ux[l] + ux[r] + ux[t] + ux[b] - 4 * ux[k];
          const ly = uy[l] + uy[r] + uy[t] + uy[b] - 4 * uy[k];
          const lvx = vx[l] + vx[r] + vx[t] + vx[b] - 4 * vx[k];
          const lvy = vy[l] + vy[r] + vy[t] + vy[b] - 4 * vy[k];
          vx[k] += (c2 * lx - wo2 * ux[k] - GAMMA * vx[k] + NU * lvx) * dt;
          vy[k] += (c2 * ly - wo2 * uy[k] - GAMMA * vy[k] + NU * lvy) * dt;
        }
      }
      if (brush) {
        for (const [k, w, u0, v0] of brush.list) {
          const K = 3000 * w;
          const D = 90 * w;
          vx[k] += ((u0 + brush.px * w - ux[k]) * K - vx[k] * D) * dt;
          vy[k] += ((v0 + brush.py * w - uy[k]) * K - vy[k] * D) * dt;
        }
      }
      for (let k = 0; k < count; k++) {
        ux[k] += vx[k] * dt;
        uy[k] += vy[k] * dt;
      }
    }

    function poke(u: number, v: number, dx: number, dy: number, radius = 0.09) {
      for (let k = 0; k < count; k++) {
        const ax = rest[k * 2] - u;
        const ay = rest[k * 2 + 1] - v;
        const w = Math.exp(-(ax * ax + ay * ay) / (radius * radius));
        vx[k] += dx * w;
        vy[k] += dy * w;
      }
    }

    // Textures
    const tex: Partial<Record<PortraitState, WebGLTexture>> = {};
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    function upload(name: PortraitState, srcCanvas: HTMLCanvasElement) {
      const t = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE5);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      tex[name] = t;
    }

    let alphaMap: Uint8ClampedArray | null = null;
    function buildHitMap(srcCanvas: HTMLCanvasElement) {
      const a = document.createElement('canvas');
      a.width = 128;
      a.height = 128;
      const ac = a.getContext('2d', { willReadFrequently: true })!;
      ac.drawImage(srcCanvas, 0, 0, 128, 128);
      alphaMap = ac.getImageData(0, 0, 128, 128).data;
    }

    const ACTS: Record<string, ActStep[] | 'fly' | 'tug' | 'hair'> = {
      yawn: [['yawn1', 140, 240], ['yawn2', 140, 200], ['yawn', 170, 900], ['yawn2', 150, 130], ['yawn4', 180, 700]],
      whistle: [['whistle1', 150, 700], ['whistle2', 100, 700], ['whistle1', 100, 620], ['whistle2', 100, 620]],
      shifty: [['eye:w', 60, 520], ['eye:e', 60, 600], ['eye:w', 60, 400], ['eye:rest', 60, 260]],
      roll: [['eye:w', 70, 200], ['eye:wnw', 50, 55], ['eye:nw', 50, 55], ['eye:nnw', 50, 60], ['eye:n', 50, 140], ['eye:nne', 50, 60], ['eye:ne', 50, 55], ['eye:ene', 50, 55], ['eye:e', 50, 240], ['eye:rest', 90, 200], ['deadpan', 120, 700]],
      sneeze: [['sneeze1', 130, 380], ['half', 90, 120], ['sneeze1', 90, 560], ['sneeze2', 50, 300, { jolt: [0.5, 0.6, 0, 1.5, 0.34], lean: [0, 0.03] }], ['dizzy', 110, 620], ['shy', 140, 650]],
      gum: [['gum1', 130, 800], ['gum2', 180, 460], ['gum3', 200, 760], ['gumpop', 40, 1300, { jolt: [0.5, 0.63, 0, -1.1, 0.3] }], ['deadpan', 200, 700], ['laugh', 130, 700]],
      doze: [['half', 450, 700, { lean: [0.006, 0.006] }], ['closed', 320, 500, { lean: [0.012, 0.012] }], ['half', 200, 340], ['closed', 400, 1100, { lean: [0.02, 0.02] }], ['snore', 260, 3400, { lean: [0.03, 0.03] }], ['shock', 50, 650, { jolt: [0.5, 0.5, 0, -0.9, 0.3] }]],
      flirt: [['smug', 130, 520], ['winkr', 80, 420], ['kiss', 120, 560], ['hearts', 120, 900], ['shy', 160, 620]],
      cheeky: [['winkl', 90, 340], ['tongue', 110, 900], ['grin', 120, 620]],
      cross: [['cross', 140, 800], ['fish', 130, 800], ['puff', 120, 700, { jolt: [0.5, 0.6, 0, -0.25, 0.3] }], ['laugh', 90, 800]],
      sad: [['raised', 140, 500], ['cry', 240, 1500], ['shy', 200, 520]],
      wow: [['stars', 130, 1000], ['grin', 140, 640]],
      fly: 'fly',
      tug: 'tug',
      hair: 'hair',
    };
    const ROTATION = ['yawn', 'shifty', 'gum', 'fly', 'flirt', 'roll', 'sneeze', 'hair', 'tug', 'cross', 'whistle', 'doze', 'cheeky', 'wow', 'sad'];
    const ZONES = {
      hover: { eyeL: 'winkl', eyeR: 'winkr', nose: 'cross', mouth: 'kiss' } as Record<string, string>,
      tap: { brow: 'angry', eyeL: 'ouch', eyeR: 'ouch', nose: 'act:sneeze', mouth: 'tongue', cheek: 'puff', chin: 'laugh' } as Record<string, string>,
    };

    const zoneAt = (u: number, v: number) => {
      const a = (u - 0.505) / 0.225;
      const b = (v - 0.485) / 0.33;
      if (a * a + b * b > 1 || v < 0.23) return 'hair';
      if (v < 0.385) return 'brow';
      if (Math.abs(v - 0.455) < 0.05 && u > 0.33 && u < 0.455) return 'eyeL';
      if (Math.abs(v - 0.455) < 0.05 && u > 0.545 && u < 0.67) return 'eyeR';
      if (Math.abs(u - 0.5) < 0.055 && v < 0.6) return 'nose';
      if (v > 0.6 && v < 0.71 && Math.abs(u - 0.5) < 0.1) return 'mouth';
      return v > 0.71 ? 'chin' : 'cheek';
    };

    let ready = false;
    let tStart = 0;
    let last = performance.now();
    let pu = 0.5;
    let pv = 0.5;
    let onHead = false;
    let zone: string | null = null;
    let zoneSince = 0;
    let lastInput = -1e9;
    let awake = false;
    let pressed = false;
    let downAt = 0;
    let downU = 0;
    let downV = 0;
    let lastX = 0;
    let lastY = 0;
    let speed = 0;
    let shake = 0;
    let moodFace: PortraitState | null = null;
    let moodUntil = 0;
    let pulls: number[] = [];
    let lookAt: (() => [number, number]) | null = null;
    let act: ActStep[] | null = null;
    let actI = 0;
    let actT = 0;
    let rotation: string[] = [];
    let nextIdle = 30000;
    let faceA: PortraitState = 'rest';
    let faceB: PortraitState = 'rest';
    let fadeT = 0;
    let fadeMs = 1;
    let logical: PortraitState = 'rest';
    let logicalMs = 70;
    let eyeNow = 'rest';
    let eyeNowMs = 40;
    let nextBlink = 0;
    let blinkStep = -1;
    let blinkT = 0;
    let leanX = 0;
    let leanY = 0;
    let lvX = 0;
    let lvY = 0;
    let wantLean: [number, number] = [0, 0];
    let hairI = -1;
    let wantEyes: string | null = null;
    let handHeld = false;
    let handFrom: [number, number] = [1.4, 0.9];
    let handTo: [number, number] = [1.4, 0.9];
    let flyFrom: [number, number] = [1.4, 0];
    let flyTo: [number, number] = [1.4, 0];
    let moveT = 0;
    let moveMs = 1;
    let handGrip: string | false = false;
    let flyPos: [number, number] = [1.4, 0];
    let visible = true;

    const fileOf = (cell: string): PortraitState => (cell === 'rest' ? 'rest' : EYEFILE[cell] || 'rest');
    const setFace = (n: PortraitState, ms: number) => {
      logical = n;
      logicalMs = ms;
    };
    const setEye = (cell: string, ms: number) => {
      if (tex[fileOf(cell)]) {
        eyeNow = cell;
        eyeNowMs = ms;
      }
    };

    function show(n: PortraitState, ms: number, now: number) {
      if (!tex[n] || n === faceB) return;
      faceA = (now - fadeT) / fadeMs > 0.5 ? faceB : faceA;
      faceB = n;
      fadeT = now;
      fadeMs = Math.min(70, Math.max(1, ms));
    }

    function compose(now: number) {
      if (logical !== 'rest') show(logical, logicalMs, now);
      else if (hairI >= 0) show(HAIRS[hairI], 70, now);
      else show(fileOf(eyeNow), eyeNowMs, now);
    }

    const ringFor = (dx: number, dy: number) =>
      RING[Math.round(((Math.atan2(-dy, dx) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 8)) % 16];

    const place = (el: SVGSVGElement, u: number, v: number) => {
      el.style.left = (u - 0.5) * 100 + 50 + '%';
      el.style.top = (v - 0.5) * 100 + 50 + '%';
    };
    const moveHand = (u: number, v: number, ms: number) => (now: number) => {
      handFrom = handTo;
      handTo = [u, v];
      moveT = now;
      moveMs = ms;
    };
    const moveFly = (u: number, v: number, ms: number) => (now: number) => {
      flyFrom = flyTo;
      flyTo = [u, v];
      moveT = now;
      moveMs = ms;
    };

    function flyAct(): ActStep[] {
      flyTo = [1.35, 0.02];
      fly!.style.opacity = '1';
      lookAt = () => flyPos;
      const hop = (u: number, v: number, ms: number): ActStep => ['rest', 40, ms, { call: moveFly(u, v, ms * 0.9) }];
      return [
        hop(0.92, 0.2, 620),
        hop(0.1, 0.32, 680),
        hop(0.9, 0.66, 640),
        hop(0.16, 0.62, 600),
        hop(...SPOT.nose, 520),
        ['cross', 110, 950, { jolt: [0.5, 0.54, 0, 0.28, 0.05] }],
        ['whistle1', 90, 340, { call: moveFly(0.5, 0.3, 280) }],
        ['deadpan', 110, 480, { call: moveFly(...SPOT.nose, 320) }],
        ['cross', 90, 560, { jolt: [0.5, 0.54, 0, 0.28, 0.05] }],
        ['whistle2', 90, 620, { call: moveFly(1.5, -0.35, 600) }],
        ['smug', 120, 600],
      ];
    }

    function tugAct(): ActStep[] {
      handTo = [1.3, 0.86];
      hand!.style.opacity = '1';
      hand!.classList.remove('shut');
      const g = (u: number, v: number, ms: number, face: string, grip: string | false): ActStep => [
        face,
        90,
        ms,
        {
          call: (now: number) => {
            moveHand(u, v, ms * 0.8)(now);
            handGrip = grip;
          },
        },
      ];
      return [
        g(...SPOT.cheekR, 760, 'eye:se', false),
        g(...SPOT.cheekR, 240, 'shock', 'on'),
        g(0.95, 0.5, 620, 'ouch', 'pull'),
        g(0.86, 0.56, 240, 'ouch', 'pull'),
        g(0.98, 0.48, 240, 'ouch', 'pull'),
        g(0.9, 0.52, 260, 'ouch', 'pull'),
        g(1.4, 0.22, 1000, 'dizzy', 'off'),
        ['angry', 120, 620],
      ];
    }

    function hairAct(): ActStep[] {
      return [
        ['pink', 70, 950],
        ['blue', 70, 850],
        ['blonde', 70, 950],
        ['rest', 70, 200],
      ];
    }

    function endAct() {
      act = null;
      fly!.style.opacity = '0';
      hand!.style.opacity = '0';
      lookAt = null;
      if (handHeld) {
        handHeld = false;
        brush = null;
      }
    }

    function advance(now: number) {
      actI++;
      if (!act || actI >= act.length) {
        endAct();
        return;
      }
      const [s, fade, , x] = act[actI];
      actT = now;
      if (s.startsWith('eye:')) {
        setFace('rest', fade);
        setEye(s.slice(4), fade);
        wantEyes = s.slice(4);
      } else if (s === 'half' || s === 'closed') {
        setFace('rest', fade);
        setEye(s, fade);
        wantEyes = s;
      } else {
        wantEyes = null;
        setFace(s as PortraitState, fade);
      }
      if (x) {
        if (x.jolt) poke(...x.jolt);
        wantLean = x.lean || [0, 0];
        if (x.call) x.call(now);
      } else {
        wantLean = [0, 0];
      }
    }

    function startAct(name: string, now: number) {
      endAct();
      const a = ACTS[name];
      if (a === 'fly') act = flyAct();
      else if (a === 'tug') act = tugAct();
      else if (a === 'hair') act = hairAct();
      else act = a;
      actI = -1;
      actT = now;
      advance(now);
    }

    const toUv = (x: number, y: number): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [((x - r.left) / r.width - 0.5) * OVER + 0.5, ((y - r.top) / r.height - 0.5) * OVER + 0.5];
    };
    const solid = (u: number, v: number) =>
      !!alphaMap && u >= 0 && v >= 0 && u < 1 && v < 1 && alphaMap[(((v * 128) | 0) * 128 + ((u * 128) | 0)) * 4 + 3] > 40;

    function wake(now: number) {
      lastInput = now;
      if (!awake) {
        awake = true;
        nextBlink = now + 1600;
        setEye('half', 90);
        setTimeout(() => awake && setEye('rest', 100), 110);
      }
      nextIdle = 30000 + Math.random() * 15000;
    }

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      [pu, pv] = toUv(e.clientX, e.clientY);
      speed += Math.hypot(dx, dy) * 0.004;
      wake(now);
      if (act && !pressed && act !== ACTS.doze) endAct();
      else if (act === ACTS.doze) {
        actI = act.length - 2;
        advance(now);
      }
      onHead = solid(pu, pv);
      const z = onHead ? zoneAt(pu, pv) : null;
      if (z !== zone) {
        zone = z;
        zoneSince = now;
      }
      wrap.style.cursor = pressed ? 'grabbing' : onHead ? 'grab' : '';
      if (onHead && !pressed) poke(pu, pv, dx * 0.00035, dy * 0.00035, 0.07);
      if (pressed && brush) {
        let px = pu - brush.u;
        let py = pv - brush.v;
        const L = Math.hypot(px, py);
        const lim = 0.24;
        if (L > 0) {
          const k = (lim * (1 - Math.exp(-L / lim))) / L;
          px *= k;
          py *= k;
        }
        brush.px = px;
        brush.py = py;
      }
    };

    const onDown = (e: PointerEvent) => {
      const now = performance.now();
      const [u, v] = toUv(e.clientX, e.clientY);
      if (!solid(u, v)) return;
      wake(now);
      endAct();
      pressed = true;
      downAt = now;
      downU = u;
      downV = v;
      takeHold(u, v);
      moodFace = null;
      wrap.setPointerCapture(e.pointerId);
      e.preventDefault();
    };

    const release = () => {
      if (!pressed || !brush) return;
      const now = performance.now();
      const L = Math.hypot(brush.px, brush.py);
      const z = zoneAt(downU, downV);
      const held = now - downAt;
      pressed = false;
      brush = null;
      wrap.style.cursor = onHead ? 'grab' : '';
      pulls = pulls.filter((t) => now - t < 14000);
      if (L < 0.03 && held < 380) {
        if (z === 'hair') {
          hairI = hairI + 1 >= HAIRS.length ? -1 : hairI + 1;
        } else {
          const r = ZONES.tap[z];
          if (r?.startsWith('act:')) startAct(r.slice(4), now);
          else if (r) {
            moodFace = r as PortraitState;
            moodUntil = now + 1100;
          }
          poke(downU, downV, 0, 0.5, 0.06);
        }
        return;
      }
      pulls.push(now);
      const n = pulls.length;
      moodFace = n >= 8 ? 'cry' : n >= 5 ? 'angry' : L > 0.22 ? 'dizzy' : L > 0.1 ? 'scrunch' : 'deadpan';
      moodUntil = now + (n >= 5 ? 2600 : 700 + L * 2800);
    };

    const onLeave = () => {
      zone = null;
    };

    let lastScroll = window.scrollY;
    let scrollUntil = 0;
    const onScroll = () => {
      const n = performance.now();
      if (Math.abs(window.scrollY - lastScroll) > 2) {
        scrollUntil = n + 500;
        lastScroll = window.scrollY;
      }
      wake(n);
    };

    const onContactEnter = () => {
      moodFace = 'hearts';
      moodUntil = performance.now() + 1e7;
    };
    const onContactLeave = () => {
      moodFace = 'grin';
      moodUntil = performance.now() + 700;
    };

    window.addEventListener('pointermove', onMove);
    wrap.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    window.addEventListener('pointerleave', onLeave);
    window.addEventListener('scroll', onScroll, { passive: true });

    const contactBtns = Array.from(document.querySelectorAll('.contact-btn'));
    contactBtns.forEach((b) => {
      b.addEventListener('pointerenter', onContactEnter);
      b.addEventListener('pointerleave', onContactLeave);
    });

    const io = new IntersectionObserver((es) => {
      visible = es[0].isIntersecting;
    }, { threshold: 0 });
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      const r = Math.min(window.devicePixelRatio || 1, 2);
      const b = canvas.getBoundingClientRect();
      canvas.width = b.width * r;
      canvas.height = b.height * r;
      gl.viewport(0, 0, canvas.width, canvas.height);
    });
    ro.observe(canvas);

    function frame(now: number) {
      if (disposed) return;
      requestAnimationFrame(frame);
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      if (!ready || !visible) return;
      const f = (r: number) => 1 - Math.exp(-dt * r);

      speed *= Math.exp(-dt * 6);
      shake += ((speed > 1.5 ? 1 : 0) - shake) * f(speed > 1.5 ? 1.2 : 0.9);

      if (act) {
        if (now - actT > act[actI][2]) advance(now);
      } else if (!reduced && !pressed && tStart && now - Math.max(lastInput, tStart) > nextIdle) {
        if (!rotation.length) rotation = [...ROTATION];
        startAct(rotation.shift()!, now);
        lastInput = now;
        nextIdle = 30000 + Math.random() * 15000;
        if (!awake) wake(now);
      }

      const mk = Math.min(1, (now - moveT) / moveMs);
      const me = mk * mk * (3 - 2 * mk);
      flyPos = [
        flyFrom[0] + (flyTo[0] - flyFrom[0]) * me + Math.sin(now * 0.02) * 0.012 * (1 - (mk >= 1 ? 0.85 : 0)),
        flyFrom[1] + (flyTo[1] - flyFrom[1]) * me + Math.cos(now * 0.027) * 0.012 * (1 - (mk >= 1 ? 0.85 : 0)),
      ];
      place(fly!, flyPos[0], flyPos[1]);
      const hp: [number, number] = [handFrom[0] + (handTo[0] - handFrom[0]) * me, handFrom[1] + (handTo[1] - handFrom[1]) * me];
      place(hand!, hp[0], hp[1]);
      if (handGrip === 'on' && !handHeld) {
        takeHold(hp[0], hp[1], 0.22);
        handHeld = true;
        hand!.classList.add('shut');
        handGrip = 'pull';
      }
      if (handHeld && brush) {
        brush.px = hp[0] - brush.u;
        brush.py = hp[1] - brush.v;
      }
      if (handGrip === 'off' && handHeld) {
        handHeld = false;
        brush = null;
        hand!.classList.remove('shut');
        handGrip = false;
      }

      let want: PortraitState | null = 'rest';
      const pull = brush ? Math.hypot(brush.px, brush.py) : 0;
      if (act) want = null;
      else if (pressed) want = pull > 0.24 ? 'scared' : pull > 0.1 ? 'ouch' : pull > 0.02 || zoneAt(downU, downV) !== 'hair' ? 'shock' : 'rest';
      else if (moodFace && now < moodUntil) want = moodFace;
      else if (shake > 0.55) want = shake > 0.92 ? 'sick' : 'wind';
      else if (zone && now - zoneSince > 80 && ZONES.hover[zone]) want = ZONES.hover[zone] as PortraitState;
      if (want) setFace(want, want === 'rest' ? 110 : 90);

      const neutral = logical === 'rest';
      if (neutral) {
        if (wantEyes) setEye(wantEyes, 60);
        else if (!awake) setEye('closed', 200);
        else if (blinkStep >= 0) {
          const s = ((now - blinkT) / 62) | 0;
          if (s !== blinkStep) {
            blinkStep = s;
            if (s === 0) setEye('half', 20);
            else if (s === 1) setEye('closed', 20);
            else if (s === 2) setEye('half', 20);
            else blinkStep = -1;
          }
        } else {
          let target: [number, number];
          if (lookAt) {
            const p = lookAt();
            target = [p[0] - 0.5, p[1] - 0.46];
          } else if (now < scrollUntil) target = [0, 1];
          else target = [pu - 0.5, pv - 0.46];
          setEye(Math.hypot(target[0], target[1]) < 0.13 ? 'rest' : ringFor(target[0], target[1]), 50);
          if (now > nextBlink) {
            blinkStep = 0;
            blinkT = now;
            setEye('half', 20);
            nextBlink = now + 2200 + Math.random() * 3400;
          }
        }
      }

      compose(now);

      const tx = (pressed || handHeld ? (brush ? brush.px * 0.16 : 0) : awake ? (pu - 0.5) * 0.012 : 0) + wantLean[0] + Math.sin(now * 0.0009) * 0.0015;
      const ty = (pressed || handHeld ? (brush ? brush.py * 0.16 : 0) : awake ? (pv - 0.46) * 0.008 : 0) + wantLean[1] + Math.sin(now * 0.0013) * 0.0022;
      lvX += ((tx - leanX) * 70 - lvX * 8) * dt;
      lvY += ((ty - leanY) * 70 - lvY * 8) * dt;
      leanX += lvX * dt;
      leanY += lvY * dt;

      simLeft += dt;
      let steps = 0;
      while (simLeft >= H && steps < 9) {
        step(H);
        simLeft -= H;
        steps++;
      }
      if (steps === 9) simLeft = 0;

      for (let j = 0; j < M; j++) {
        for (let i = 0; i < M; i++) {
          const k = j * M + i;
          const edge = i === 0 || j === 0 || i === N || j === N;
          sx[k] = edge ? ux[k] : (ux[k] * 4 + ux[k - 1] + ux[k + 1] + ux[k - M] + ux[k + M]) / 8;
          sy[k] = edge ? uy[k] : (uy[k] * 4 + uy[k - 1] + uy[k + 1] + uy[k - M] + uy[k + M]) / 8;
        }
      }
      untangle();

      for (let k = 0, o = 0; k < count; k++) {
        dyn[o++] = sx[k];
        dyn[o++] = sy[k];
        const r = k % M;
        const c = (k / M) | 0;
        let sh = 1;
        if (r > 0 && r < N && c > 0 && c < N) {
          sh = Math.max(0.86, Math.min(1.16, 1 - (sx[k + 1] - sx[k - 1] + (sy[k + M] - sy[k - M])) * 1.8));
        }
        dyn[o++] = sh;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, dynBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn);

      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex[faceA] || tex.rest!);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, tex[faceB] || tex.rest!);
      gl.uniform1f(U.fade, Math.min(1, (now - fadeT) / fadeMs));
      gl.uniform2f(U.lean, leanX, leanY);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }

    // Generate & upload all original 58 expressions locally into WebGL textures
    const sheetSize = window.innerWidth < 760 ? 384 : 512;
    const baseCanvas = renderPortraitCanvas('rest', sheetSize);
    upload('rest', baseCanvas);
    buildHitMap(baseCanvas);
    if (fallbackRef.current) fallbackRef.current.style.visibility = 'hidden';
    ready = true;
    tStart = performance.now();
    requestAnimationFrame(frame);

    upload('closed', renderPortraitCanvas('closed', sheetSize));
    upload('half', renderPortraitCanvas('half', sheetSize));

    // Stagger remaining expressions across idle ticks so startup stays ultra-snappy
    const restStates = PORTRAIT_STATES.filter((s) => s !== 'rest' && s !== 'closed' && s !== 'half');
    let idxLoad = 0;
    const batchUpload = () => {
      if (disposed || idxLoad >= restStates.length) return;
      for (let k = 0; k < 6 && idxLoad < restStates.length; k++) {
        const s = restStates[idxLoad++];
        upload(s, renderPortraitCanvas(s, sheetSize));
      }
      if (idxLoad < restStates.length) setTimeout(batchUpload, 16);
    };
    setTimeout(batchUpload, 16);

    return () => {
      disposed = true;
      window.removeEventListener('pointermove', onMove);
      wrap.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
      window.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('scroll', onScroll);
      contactBtns.forEach((b) => {
        b.removeEventListener('pointerenter', onContactEnter);
        b.removeEventListener('pointerleave', onContactLeave);
      });
      io.disconnect();
      ro.disconnect();
    };
  }, []);

  return (
    <div className="hero-portrait-wrap" ref={wrapRef} id="magnetWrap">
      <FadeIn delay={0.6} y={30}>
        <div className="hero-portrait-inner" id="magnetInner">
          <img ref={fallbackRef} id="faceFallback" src={fallbackSrc} alt="Kairo 3D Living Portrait" />
          <canvas ref={canvasRef} id="faceGl" aria-hidden="true" />
          <div id="faceProps" aria-hidden="true">
            <svg ref={flyRef} id="faceFly" viewBox="0 0 32 32">
              <path className="wing" d="M15 15C12 9.5 4.5 8.5 2 13c2.5 4.5 10 4.5 13 2z" />
              <path className="wing r" d="M17 15c3-5.5 10.5-6.5 13-2-2.5 4.5-10 4.5-13 2z" />
              <ellipse cx="16" cy="19.5" rx="4" ry="6.5" />
              <circle cx="16" cy="11.5" r="3.3" />
            </svg>
            <svg ref={handRef} id="faceHand" viewBox="0 0 32 32">
              <path
                className="open"
                d="M10.5 16.5V8.2a1.8 1.8 0 0 1 3.6 0V14v-8a1.8 1.8 0 0 1 3.6 0V14 7a1.8 1.8 0 0 1 3.6 0v8-5a1.8 1.8 0 0 1 3.6 0v10.5c0 5-3.4 8.5-8.4 8.5-3.6 0-5.7-1.6-7.6-4.6l-3.5-5.6c-.6-1 .1-2.2 1.2-2.4 1-.2 1.9.2 2.6 1z"
              />
              <path
                className="grab"
                d="M10.5 17v-3.3a1.8 1.8 0 0 1 3.6 0V14v-1.8a1.8 1.8 0 0 1 3.6 0V14v-1.3a1.8 1.8 0 0 1 3.6 0V14v-.3a1.8 1.8 0 0 1 3.6 0v6.8c0 5-3.4 8.5-8.4 8.5-3.6 0-5.7-1.6-7.6-4.6l-2.3-3.7c-.6-1 .1-2.2 1.2-2.4 1-.2 1.9.2 2.7 1z"
              />
            </svg>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
