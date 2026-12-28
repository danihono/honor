/* HONOR — a pista. Uma estrada molhada à noite; cada parada é um projeto num telão, ou um portal em forma da logo.
   A lista vem do HTML (.st): data-tipo="portal | site | app | video", data-tela, data-video;
   app com data-telas="b,c" ganha dois celulares atrás do principal. */
import { T, clamp, ss, mix, FLOOR, geo, tubeGeo, VERT, BASE, dual, pair, Streaks, loadImage, blobUrl } from "./motor.js";

const D = 8;                       /* distância entre paradas */
const RATIO = { site: 1280 / 760, video: 16 / 9, reels: 9 / 16 };

export function Pista(m, els) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .05, 90), look = {};
  const C = { uCam: { value: new T.Vector3() }, uFloor: { value: FLOOR }, uT: { value: 0 }, uS: { value: 0 } };
  const NL = 24, NC = 3, road = Array.from({ length: NL }, () => new T.Vector4()), sp = Array.from({ length: NC }, () => new T.Vector3()), sc = Array.from({ length: NC }, () => new T.Color(0));

  let flip = 1;
  const st = els.map((el, i) => {
    const tipo = el.dataset.tipo, lado = tipo === "portal" ? 0 : (flip = -flip) * -1;
    el.classList.add(lado < 0 ? "dir" : "esq");             /* telão de um lado, legenda do outro */
    return { el, i, tipo, lado, z: -i * D, on: 0, cor: new T.Color(.25, .06, .02), a: el.dataset.formato === "reels" ? RATIO.reels : tipo === "app" ? +el.dataset.razao : RATIO[tipo] || 1 };
  });
  const last = st.length - 1;

  /* ---------- a linha: serpenteia por baixo de cada telão e corre pra fora no fim ---------- */
  const xs = z => { const f = clamp(-z / D, 0, last), i = Math.floor(f), a = st[i].lado, b = st[Math.min(last, i + 1)].lado; return mix(a, b, ss(0, 1, f - i)) * .95 + Math.sin(z * .35) * .12; };
  { const pos = [], nor = [], uv = [], idx = [], K = 8, n = Math.round((last + 4) * D / .16), y0 = FLOOR + .13;
    for (let i = 0; i <= n; i++) { const z = 9 - i * .16; for (let k = 0; k <= K; k++) { const a = k / K * 6.28318; pos.push(xs(z) + Math.cos(a) * .021, y0 + Math.sin(a) * .021, z); nor.push(Math.cos(a), Math.sin(a), 0); uv.push(-z / D, k / K); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    pair(geo(pos, nor, uv, idx), dual(/* glsl */`uniform float uT,uS;
      void main(){ float d=vU.x-uS, on=smoothstep(3.1,2.9,d), f=max(dot(normalize(vN),normalize(uCam-vW)),0.);
        float p=fract(vU.x*.5-uT*.55), pulse=smoothstep(.86,1.,p)*smoothstep(1.,.995,p);
        vec3 c=mix(NEON*1.5,vec3(1.,.2,.05)*3.,pow(f,3.))+vec3(1.,.2,.04)*pulse*6.;
        c+=vec3(1.,.5,.25)*exp(-abs(d-3.)*30.)*8.;
        gl_FragColor=vec4(c*on*exp(-max(d,0.)*.35)*mirror(),1.); }`, C, { side: T.DoubleSide }), scene); }

  /* ---------- asfalto ---------- */
  const floor = new T.Mesh(new T.PlaneGeometry(40, 70).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { ...C, uMir: { value: 0 }, uL: { value: road }, uP: { value: sp }, uC: { value: sc } }, vertexShader: VERT, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    fragmentShader: BASE + /* glsl */`uniform vec4 uL[${NL}]; uniform vec3 uP[${NC}]; uniform vec3 uC[${NC}];
      void main(){ float g=.35+.9*vno(vW.xz*vec2(7.,1.6))*vno(vW.xz*.7)+.3*vno(vW.xz*45.); vec3 c=vec3(0.);
        for(int i=0;i<${NL};i++){ vec3 L=uL[i].xyz-vW; float d2=dot(L,L); c+=NEON*uL[i].w*.011/(d2+.09); }
        for(int i=0;i<${NC};i++){ vec3 L=uP[i]-vW; float d2=dot(L,L); c+=uC[i]*.5/(d2*.55+.6); }
        /* faixas laterais, gastas */
        float e=min(abs(vW.x-4.6),abs(vW.x+4.6)), z=fract(vW.z/2.6);
        c+=vec3(.05,.045,.04)*smoothstep(.07,.05,e)*step(z,.55)*vno(vW.xz*vec2(20.,6.))*1.6;
        gl_FragColor=vec4(c*g*exp(-distance(vW,uCam)*.07),1.); }` }));
  floor.position.y = FLOOR; floor.renderOrder = 2; scene.add(floor);

  /* ---------- telões ---------- */
  const SCREEN = /* glsl */`
    uniform sampler2D uMap; uniform vec2 uSize; uniform float uOn,uHas,uT,uR; uniform vec3 uCor;
    float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
    void main(){
      vec2 p=(vU-.5)*uSize; float d=box(p,uSize*.5-.05,uR); if(d>.05) discard;
      vec2 uv=clamp((vU-.5)*uSize/(uSize-.1)+.5,0.,1.); uv.y=1.-uv.y;
      if(uMir>.5) uv.x+=(vno(vec2(vW.x*3.,vW.y*22.))-.5)*.035;
      float ini=step(1.-uv.y,uOn*1.02), pisca=uOn<.98?.6+.4*step(.4,fract(uT*13.)):1.;
      vec3 t=uMir>.5?texture2D(uMap,uv,3.).rgb:texture2D(uMap,uv).rgb; t=pow(t,vec3(2.2)); t=-log(1.-min(t,vec3(.94)))/1.25;   /* desfaz a curva final: a tela sai com a cor original */
      vec3 off=vec3(.006,.003,.002)+NEON*.02*(1.-vU.y);
      vec3 c=mix(off,t,uHas*ini*pisca)+vec3(1.,.3,.1)*exp(-abs((1.-uv.y)-uOn)*60.)*step(.01,uOn)*step(uOn,.98)*2.;
      float m=smoothstep(.0,-.006,d), rim=smoothstep(.008,.0,abs(d-.022)-.011);
      float dist=distance(vW,uCam), fog=exp(-max(dist-5.,0.)*.11);
      vec3 col=c*m+mix(NEON*1.7,vec3(1.,.2,.05)*2.6,.4)*rim*(.07+.93*uOn);
      float k=uMir>.5 ? .5*exp(-(vW.y-uFloor)*.75) : 1.;
      gl_FragColor=vec4(col*fog*k, rim*(1.-m)); }`;
  const vazio = new T.DataTexture(new Uint8Array([8, 4, 3, 255]), 1, 1); vazio.needsUpdate = true;
  const avg = document.createElement("canvas"); avg.width = avg.height = 1; const ax = avg.getContext("2d", { willReadFrequently: true });
  const telas = st.filter(s => s.tipo !== "portal");
  for (const s of telas) {
    const g = s.g = new T.Group(); scene.add(g);
    s.u = { ...C, uMap: { value: vazio }, uSize: { value: new T.Vector2(1, 1) }, uOn: { value: 0 }, uHas: { value: 0 }, uR: { value: s.tipo === "app" || s.a < 1 ? .16 : .06 }, uCor: { value: s.cor } };
    s.mesh = pair(new T.PlaneGeometry(1, 1), dual(SCREEN, s.u, { side: T.DoubleSide }), g)[1]; s.mesh.userData.s = s;
    s.ex = (s.el.dataset.telas || "").split(",").filter(Boolean).map((src, j) => {
      const e = { src, k: j ? 1 : -1, g: new T.Group(), u: { ...s.u, uMap: { value: vazio }, uSize: { value: new T.Vector2(1, 1) }, uHas: { value: 0 } } };
      scene.add(e.g); pair(new T.PlaneGeometry(1, 1), dual(SCREEN, e.u, { side: T.DoubleSide }), e.g); return e; });
  }
  async function pinta(src, u) {
    const im = await loadImage(src), t = new T.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true;
    m.R.initTexture(t); u.uMap.value = t; u.uHas.value = 1; return im;
  }
  async function carrega(s) {
    if (s.load) return; s.load = 1;
    try {
      for (const e of s.ex) if (!e.u.uHas.value) await pinta(e.src, e.u);
      const im = await pinta(s.el.dataset.tela, s.u);
      ax.drawImage(im, 0, 0, 1, 1); const c = ax.getImageData(0, 0, 1, 1).data; s.cor.setRGB((c[0] / 255) ** 1.8, (c[1] / 255) ** 1.8, (c[2] / 255) ** 1.8);
      if (s.el.dataset.video) {
        const v = s.v = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.src = await blobUrl(s.el.dataset.video);
        if (s.el.dataset.inicio) v.currentTime = +s.el.dataset.inicio;            /* pula o começo escuro só no telão */
        v.addEventListener("playing", () => { if (s.vt) return; s.vt = new T.VideoTexture(v); s.vt.flipY = false; s.vt.generateMipmaps = false; s.vt.minFilter = T.LinearFilter; s.u.uMap.value = s.vt; });
      }
    } catch (e) { s.load = 0; s.err = (s.err || 0) + 1; if (s.err > 2) s.load = 1; }
  }

  /* ---------- portais: a logo gigante; a câmera passa por dentro do contorno ---------- */
  const tg = tubeGeo(.017, 0);
  const portais = st.filter(s => s.tipo === "portal").map(s => {
    s.u = { ...C, uDraw: { value: 0 } }; const g = s.g = new T.Group();  scene.add(g);
    pair(tg, dual(/* glsl */`uniform float uDraw,uT; void main(){ float on=smoothstep(uDraw+.002,uDraw-.002,vU.x), d=max(uDraw-vU.x,0.), f=max(dot(normalize(vN),normalize(uCam-vW)),0.);
      vec3 c=mix(NEON*1.5,vec3(1.,.2,.05)*3.2,pow(f,4.))*(.94+.06*sin(uT*47.)*sin(uT*3.))+vec3(1.,.35,.12)*exp(-d*40.)*6.*step(uDraw,.999);
      gl_FragColor=vec4(c*on*exp(-max(distance(vW,uCam)-7.,0.)*.12)*mirror(),1.); }`, s.u), g);
    return s;
  });

  const streaks = Streaks(54, 30, "z"); scene.add(streaks);

  /* ---------- enquadramento de cada parada ---------- */
  const PX = () => m.wide ? 1.05 : -.12;
  let W0 = 0, H0 = 0, BACK = 4.8;
  function arruma() {
    if (W0 === m.W && H0 === m.H) return; W0 = m.W; H0 = m.H; const wide = m.wide, ar = m.W / m.H; BACK = wide ? 4.9 : 5.7;
    const larg = 2 * BACK * Math.tan(20 * Math.PI / 180) * ar;
    for (const s of portais) { const k = wide ? 1.72 : 1.1; s.g.scale.setScalar(k); s.g.position.set(PX(), wide ? FLOOR + .04 + 1.2 * k : .22, s.z - 1); }
    for (const s of telas) {
      let h, w; if (wide) { w = Math.min(larg * .47, 3.5); h = Math.min(w / s.a, 2.55); w = h * s.a; } else { w = larg * .86; h = Math.min(w / s.a, 1.8); w = h * s.a; }
      s.w = w; s.h = h; s.u.uSize.value.set(w + .1, h + .1); s.g.scale.set(w + .1, h + .1, 1);
      const leque = s.ex.length ? (wide ? 1.42 : .98) * w : w / 2;             /* meia largura do conjunto */
      s.x = wide ? s.lado * (leque + .42) : s.lado * .12; s.y = wide ? Math.max(.12, FLOOR + .22 + h / 2) : s.a < 1 ? .02 : .1;
      s.g.position.set(s.x, s.y, s.z); s.g.rotation.y = -s.lado * (wide ? .24 : .1);
      for (const e of s.ex) { const f = wide ? .86 : .82, gw = w * f, gh = h * f, a = s.g.rotation.y, dx = e.k * (leque - gw / 2);
        e.u.uSize.value.set(gw + .1, gh + .1); e.g.scale.set(gw + .1, gh + .1, 1); e.g.rotation.y = a - e.k * .16;
        e.g.position.set(s.x + dx * Math.cos(a) - .3 * Math.sin(a), s.y - (h - gh) / 2, s.z - dx * Math.sin(a) - .3 * Math.cos(a)); }
      s.tx = wide ? s.x - s.lado * larg * .222 : 0;
    }
  }
  const A = new T.Vector3(), B = new T.Vector3(), ray = new T.Raycaster(), v2 = new T.Vector2();
  let time = 0, ps = 0, vel = 0, smx = 0, smy = 0, parada = -1;

  const api = { scene, cam, look, n: st.length, st, mx: 0, my: 0, vel: 0, ativa: null,
    /* p 0..1 → parada fracionária, com um respiro em cada telão */
    passo(p) { const f = clamp(p) * last, i = Math.min(last - 1, Math.floor(f)), x = f - i, e = clamp((x - .2) / .6); return i + .1 * x + .9 * (e * e * e * (e * (6 * e - 15) + 10)); },
    pausa() { if (parada >= 0) st[parada].el.classList.remove("vis"); parada = -1; api.ativa = null; for (const s of telas) if (s.v && !s.v.paused) s.v.pause(); },
    acerta(x, y) { const s = api.ativa; if (!s || !s.mesh) return null; ray.setFromCamera(v2.set(x, y), cam); return ray.intersectObject(s.mesh).length ? s : null; },
    update(dt, p, entra, sai) {
      arruma(); time += dt; const s = api.passo(p), wide = m.wide;
      vel += ((s - ps) / Math.max(dt, .001) - vel) * (1 - Math.exp(-dt * 8)); ps = s; api.vel = vel; const v = clamp(Math.abs(vel) / 2.2);
      smx += (api.mx - smx) * (1 - Math.exp(-dt * 4)); smy += (api.my - smy) * (1 - Math.exp(-dt * 4));
      const i = Math.min(last - 1, Math.floor(s)), f = s - i, a = st[i], b = st[i + 1], k = ss(0, 1, f);
      /* desvia de cada telão na hora de ultrapassar */
      let bx = 0; for (const q of st) if (q.lado) bx -= q.lado * (wide ? .55 : 1.35) * Math.exp(-((((s - q.i) - BACK / D) / .2) ** 2));
      /* e entra por dentro de cada portal */
      for (const q of portais) bx += (wide ? 1.75 : .35) * Math.exp(-((((s - q.i) - (BACK + 1) / D) / .12) ** 2));
      const z = -s * D + BACK + (1 - entra) * 5 - sai * 7;
      A.set(bx + mix(0, 0, k) + smx * .18, .02 + Math.sin(k * Math.PI) * -.28 - smy * .1 + (wide ? 0 : .25), z);
      B.set(mix(a.tx || 0, b.tx || 0, k) + bx * .5, mix(wide ? .12 : -.05, wide ? .12 : -.05, k) + (a.tipo === "portal" ? (1 - k) * .55 : 0) + (b.tipo === "portal" ? k * .55 : 0), z - BACK - 1.2 * Math.sin(k * Math.PI));
      cam.position.copy(A); cam.up.set(bx * .07, 1, 0); cam.lookAt(B); m.frame(cam, 40 + v * 13, 0, wide ? 0 : .17);
      C.uCam.value.copy(A); C.uT.value = time; C.uS.value = s - (1 - entra) * 3;
      floor.position.z = z - 26;

      for (let j = 0; j < NL; j++) { const lz = z + 1 - j * .95, d = -lz / D - C.uS.value; road[j].set(xs(lz), FLOOR + .13, lz, d < 3 && lz < 9 ? Math.exp(-Math.max(d, 0) * .35) : 0); }
      const perto = [];
      for (const q of telas) {
        const d = q.i - s, vis = d > -.95 && d < 3.6; q.g.visible = vis; for (const e of q.ex) e.g.visible = vis; if (d > -2 && d < 4) carrega(q);
        const alvo = d < .72 && d > -1 ? 1 : 0; q.on = alvo ? Math.min(1, q.on + dt * 1.9 * q.u.uHas.value) : Math.max(0, q.on - dt * 3); q.u.uOn.value = q.on;
        if (vis) perto.push(q);
        if (q.v) { const toca = Math.abs(d) < .6; if (toca && q.v.paused) q.v.play().catch(() => {}); else if (!toca && !q.v.paused) q.v.pause(); }
      }
      perto.sort((x, y) => Math.abs(x.i - s) - Math.abs(y.i - s));
      for (let j = 0; j < NC; j++) { const q = perto[j]; if (q) { sp[j].set(q.x, q.y - q.h * .3, q.z + .3); sc[j].copy(q.cor).multiplyScalar(q.on * .85 + .02); } else sc[j].setRGB(0, 0, 0); }
      for (const q of portais) { const d = q.i - s; q.g.visible = d > -1.3 && d < 2.6; q.u.uDraw.value = 1.01 * ss(1.25, .12, d) * (q.i ? 1 : entra); }

      const sv = Math.max(v, (1 - entra) * .9, sai); streaks.step(-z + time * 5, sv, (r, o) => [(r.a - .5) * 9, FLOOR + .1 + r.b * 4, z + 3 - (30 - o)]);
      look.time = time; look.gain = 1 - ss(.35, 1, sai); look.flash = 0; look.warp = sv;

      const perta = Math.round(s), ok = entra > .7 && sai < .2 && Math.abs(s - perta) < .3 ? perta : -1;
      if (ok !== parada) { if (parada >= 0) st[parada].el.classList.remove("vis"); if (ok >= 0) st[ok].el.classList.add("vis"); parada = ok; }
      api.ativa = ok >= 0 && st[ok].tipo !== "portal" ? st[ok] : null; api.s = s;
    } };
  return api;
}
