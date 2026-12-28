/* HONOR — a pista. Uma estrada molhada à noite com três paredões: sites, apps e conteúdos, cada um aceso de uma vez.
   Entre um e outro a câmera atravessa a logo. Tudo vem do HTML: cada .st é um paredão e cada .it um telão
   (data-tipo="site | app | video", data-tela, data-video, data-formato="reels"; app com data-telas="b,c" abre mais dois celulares).
   Passar o mouse mostra a legenda; clicar traz o telão pra frente. */
import { T, clamp, ss, mix, FLOOR, geo, tubeGeo, VERT, BASE, dual, pair, Streaks, loadImage, blobUrl } from "./motor.js";

const D = 14;                      /* distância entre paredões */
const RATIO = { site: 1280 / 760, video: 16 / 9, reels: 9 / 16 };

export function Pista(m, els) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .05, 90), look = {};
  const C = { uCam: { value: new T.Vector3() }, uFloor: { value: FLOOR }, uT: { value: 0 }, uS: { value: 0 } };
  const NL = 24, NC = 3, road = Array.from({ length: NL }, () => new T.Vector4()), sp = Array.from({ length: NC }, () => new T.Vector3()), sc = Array.from({ length: NC }, () => new T.Color(0));

  const st = els.map((el, i) => {
    const lado = i % 2 ? -1 : 1; el.classList.add(lado < 0 ? "dir" : "esq");       /* telões de um lado, legenda do outro */
    const s = { el, i, lado, z: -i * D, t: 0, foco: null, hov: null };
    s.fichas = [...el.querySelectorAll(".fichas [data-ir]")];
    s.it = [...el.querySelectorAll(".it")].map((e, j) => { const tipo = e.dataset.tipo; return { el: e, s, j, tipo, on: 0, f: 0, h: 0, d: 1, cor: new T.Color(.25, .06, .02), a: e.dataset.formato === "reels" ? RATIO.reels : tipo === "app" ? .461 : RATIO[tipo] }; });
    s.padrao = s.it.find(t => "padrao" in t.el.dataset) || null; return s;
  });
  const last = st.length - 1, telas = st.flatMap(s => s.it);

  /* ---------- a linha: serpenteia por baixo de cada telão e corre pra fora no fim ---------- */
  const xs = z => { const f = clamp(-z / D, 0, last), i = Math.floor(f), a = st[i].lado, b = st[Math.min(last, i + 1)].lado; return mix(a, b, ss(0, 1, f - i)) * .95 + Math.sin(z * .35) * .12; };
  { const pos = [], nor = [], uv = [], idx = [], K = 8, n = Math.round((last + 4) * D / .16), y0 = FLOOR + .13;
    for (let i = 0; i <= n; i++) { const z = 9 - i * .16; for (let k = 0; k <= K; k++) { const a = k / K * 6.28318; pos.push(xs(z) + Math.cos(a) * .021, y0 + Math.sin(a) * .021, z); nor.push(Math.cos(a), Math.sin(a), 0); uv.push(-z / 8, k / K); } }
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
    uniform sampler2D uMap; uniform vec2 uSize; uniform float uOn,uHas,uT,uR,uDim,uRim; uniform vec3 uCor;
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
      vec3 col=c*m+mix(NEON*1.7,vec3(1.,.2,.05)*2.6,.4)*rim*(.07+.93*uOn)*uRim;
      float k=uMir>.5 ? .5*exp(-(vW.y-uFloor)*.75) : 1.;
      gl_FragColor=vec4(col*fog*k*uDim, rim*(1.-m)); }`;
  const vazio = new T.DataTexture(new Uint8Array([8, 4, 3, 255]), 1, 1); vazio.needsUpdate = true;
  const avg = document.createElement("canvas"); avg.width = avg.height = 1; const ax = avg.getContext("2d", { willReadFrequently: true });
  for (const s of telas) {
    const g = s.g = new T.Group(); scene.add(g);
    s.u = { ...C, uMap: { value: vazio }, uSize: { value: new T.Vector2(1, 1) }, uOn: { value: 0 }, uHas: { value: 0 }, uR: { value: .06 }, uDim: { value: 1 }, uRim: { value: .5 }, uCor: { value: s.cor } };
    s.mesh = pair(new T.PlaneGeometry(1, 1), dual(SCREEN, s.u, { side: T.DoubleSide }), g)[1]; s.mesh.userData.s = s;
    s.ex = (s.el.dataset.telas || "").split(",").filter(Boolean).map((src, j) => {
      const e = { src, k: j ? 1 : -1, g: new T.Group(), u: { ...s.u, uMap: { value: vazio }, uSize: { value: new T.Vector2(1, 1) }, uHas: { value: 0 }, uOn: { value: 0 }, uR: { value: .1 }, uDim: { value: 1 }, uRim: { value: 1 } } };
      scene.add(e.g); pair(new T.PlaneGeometry(1, 1), dual(SCREEN, e.u, { side: T.DoubleSide }), e.g); return e; });
  }
  async function pinta(src, u) {
    const im = await loadImage(src), t = new T.Texture(im); t.flipY = false; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true;
    m.R.initTexture(t); u.uMap.value = t; u.uHas.value = 1; return im;
  }
  async function carrega(s) {
    if (s.load) return; s.load = 1;
    try {
      const im = await pinta(s.el.dataset.tela, s.u);
      ax.drawImage(im, 0, 0, 1, 1); const c = ax.getImageData(0, 0, 1, 1).data; s.cor.setRGB((c[0] / 255) ** 1.8, (c[1] / 255) ** 1.8, (c[2] / 255) ** 1.8);
    } catch (e) { s.load = 0; s.err = (s.err || 0) + 1; if (s.err > 2) s.load = 1; }
  }

  /* o resto (celulares extras, vídeo) só baixa quando alguém se interessa pelo telão */
  async function completa(s) {
    if (s.full) return; s.full = 1;
    try {
      for (const e of s.ex) await pinta(e.src, e.u);
      if (s.el.dataset.video) {
          const v = s.v = document.createElement("video"); v.muted = v.loop = v.playsInline = true; v.src = await blobUrl(s.el.dataset.video);
          if (s.el.dataset.inicio) v.currentTime = +s.el.dataset.inicio;            /* pula o começo escuro só no telão */
          v.addEventListener("playing", () => { if (s.vt) return; s.vt = new T.VideoTexture(v); s.vt.flipY = false; s.vt.generateMipmaps = false; s.vt.minFilter = T.LinearFilter; s.u.uMap.value = s.vt; });
        }
    } catch (e) { s.full = 0; }
  }

  /* ---------- portais: a logo gigante; a câmera passa por dentro do contorno ---------- */
  const tg = tubeGeo(.017, 0);
  const portais = st.slice(0, -1).map(q => {
    const s = { i: q.i + .6 }; s.u = { ...C, uDraw: { value: 0 } }; const g = s.g = new T.Group();  scene.add(g);
    pair(tg, dual(/* glsl */`uniform float uDraw,uT; void main(){ float on=smoothstep(uDraw+.002,uDraw-.002,vU.x), d=max(uDraw-vU.x,0.), f=max(dot(normalize(vN),normalize(uCam-vW)),0.);
      vec3 c=mix(NEON*1.5,vec3(1.,.2,.05)*3.2,pow(f,4.))*(.94+.06*sin(uT*47.)*sin(uT*3.))+vec3(1.,.35,.12)*exp(-d*40.)*6.*step(uDraw,.999);
      gl_FragColor=vec4(c*on*exp(-max(distance(vW,uCam)-7.,0.)*.12)*mirror(),1.); }`, s.u), g);
    return s;
  });

  const streaks = Streaks(54, 30, "z"); scene.add(streaks);

  /* ---------- arrumação de cada paredão: devolve [x, y, largura, altura] em unidades soltas; depois é só encaixar ---------- */
  function blocos(it, W, H) {
    if (it[0].tipo === "app") { const w = .461; return it.map((t, j) => j ? [2 * w + (j - 1) % 3 * w, Math.floor((j - 1) / 3), w, 1] : [0, 0, 2 * w, 2]); }
    if (it.some(t => t.a < 1)) { const c = 16 / 9; let k = 0, v = 0; return it.map((t, j) => t.a < 1 ? [2 * c, 2 * v++, 9 / 8, 2] : j ? [k % 2 * c, 2 + Math.floor(k++ / 2), c, 1] : [0, 0, 2 * c, 2]); }
    const a = it[0].a; let C = 1, m0 = 0; for (let c = 1; c <= it.length; c++) { const e = Math.min(W / (c * a), H / Math.ceil(it.length / c)); if (e > m0) { m0 = e; C = c; } }
    return it.map((t, j) => [j % C * a, Math.floor(j / C), a, 1]);
  }
  let W0 = 0, H0 = 0, BACK = 4.8;
  function arruma() {
    if (W0 === m.W && H0 === m.H) return; W0 = m.W; H0 = m.H; const wide = m.wide, ar = m.W / m.H; BACK = wide ? 4.9 : 5.7;
    const larg = 2 * BACK * Math.tan(20 * Math.PI / 180) * ar, W = wide ? Math.min(larg * .56, 4.3) : larg * .92, H = wide ? 2.55 : 1.8, vao = wide ? .13 : .075;
    for (const q of portais) { const k = wide ? 1.72 : 1.1; q.g.scale.setScalar(k); q.g.position.set(wide ? -.7 : -.12, wide ? FLOOR + .04 + 1.2 * k : .22, -(q.i * D - BACK)); }
    for (const s of st) {
      const B = blocos(s.it, W, H), bw = Math.max(...B.map(b => b[0] + b[2])), bh = Math.max(...B.map(b => b[1] + b[3])), e = Math.min(W / bw, H / bh);
      s.w = bw * e; s.h = bh * e; s.x = s.lado * (wide ? s.w / 2 + .4 : 0); s.y = wide ? Math.max(.12, FLOOR + .2 + s.h / 2) : .06; s.rot = -s.lado * (wide ? .2 : .06);
      s.tx = wide ? s.x - s.lado * larg * .215 : 0;
      s.it.forEach((t, j) => { const b = B[j]; let w = b[2] * e - vao, h = b[3] * e - vao; if (w / h > t.a) w = h * t.a; else h = w / t.a;
        t.w = w; t.alt = h; t.x = (b[0] + b[2] / 2) * e - s.w / 2; t.y = s.h / 2 - (b[1] + b[3] / 2) * e;
        t.fh = Math.min((wide ? Math.min(W * .8, 2.75) : larg * .78) / t.a, wide ? 1.95 : 1.5); t.fw = t.fh * t.a; });
    }
  }
  /* põe um retângulo no paredão: posição local, tamanho e giro */
  function poe(g, u, s, lx, ly, lz, w, h, giro, r) {
    const c = Math.cos(s.rot), n = Math.sin(s.rot); u.uSize.value.set(w + .1, h + .1); u.uR.value = r; g.scale.set(w + .1, h + .1, 1);
    g.position.set(s.x + lx * c + lz * n, s.y + ly, s.z - lx * n + lz * c); g.rotation.y = s.rot + giro;
  }
  const naTela = s => s.foco || s.hov || s.padrao;
  function legenda(s) {
    const t = naTela(s); for (const q of s.it) q.el.classList.toggle("vis", q === t);
    s.el.classList.toggle("tem", !!t); s.el.classList.toggle("focado", !!s.foco); s.fichas.forEach((b, j) => b.setAttribute("aria-pressed", s.it[j] === t)); if (t) completa(t);
  }
  const A = new T.Vector3(), B = new T.Vector3(), ray = new T.Raycaster(), v2 = new T.Vector2();
  let time = 0, ps = 0, vel = 0, smx = 0, smy = 0, parada = -1;

  const api = { scene, cam, look, n: st.length, st, mx: 0, my: 0, vel: 0, ativa: null,
    /* p 0..1 → parada fracionária, com um respiro em cada telão */
    passo(p) { const f = clamp(p) * last, i = Math.min(last - 1, Math.floor(f)), x = f - i, e = clamp((x - .2) / .6); return i + .1 * x + .9 * (e * e * e * (e * (6 * e - 15) + 10)); },
    pausa() { if (parada >= 0) { const s = st[parada]; s.el.classList.remove("vis"); s.foco = s.hov = null; } parada = -1; api.ativa = null; for (const t of telas) if (t.v && !t.v.paused) t.v.pause(); },
    /* carrega o primeiro paredão antes de chegar nele */
    aquece() { st[0].it.forEach(carrega); },
    acerta(x, y) { const s = api.ativa; if (!s) return null; ray.setFromCamera(v2.set(x, y), cam); const h = ray.intersectObjects(s.it.map(t => t.mesh))[0]; return h ? h.object.userData.s : null; },
    passa(t) { const s = api.ativa; if (s && t && !s.foco && s.hov !== t) { s.hov = t; legenda(s); } },
    foca(t) { const s = api.ativa; if (!s) return; s.foco = t; if (!t) s.hov = null; legenda(s); },
    foco: () => api.ativa && api.ativa.foco,
    update(dt, p, entra, sai) {
      arruma(); time += dt; const s = api.passo(p), wide = m.wide;
      vel += ((s - ps) / Math.max(dt, .001) - vel) * (1 - Math.exp(-dt * 8)); ps = s; api.vel = vel; const v = clamp(Math.abs(vel) / 2.2);
      smx += (api.mx - smx) * (1 - Math.exp(-dt * 4)); smy += (api.my - smy) * (1 - Math.exp(-dt * 4));
      const i = Math.min(last - 1, Math.floor(s)), f = s - i, a = st[i], b = st[i + 1], k = ss(0, 1, f);
      /* desvia de cada paredão na hora de ultrapassar */
      let bx = 0; for (const q of st) bx -= q.lado * (wide ? .55 : 1.35) * Math.exp(-((((s - q.i) * D - BACK) / 1.6) ** 2));
      if (!wide) for (const q of portais) bx += .35 * Math.exp(-(((s - q.i) * D) ** 2));
      const z = -s * D + BACK + (1 - entra) * 5 - sai * 7;
      A.set(bx + mix(0, 0, k) + smx * .18, .02 + Math.sin(k * Math.PI) * -.28 - smy * .1 + (wide ? 0 : .25), z);
      B.set(mix(a.tx || 0, b.tx || 0, k) + bx * .5, mix(wide ? .12 : -.05, wide ? .12 : -.05, k), z - BACK - 1.2 * Math.sin(k * Math.PI));
      cam.position.copy(A); cam.up.set(bx * .07, 1, 0); cam.lookAt(B); m.frame(cam, 40 + v * 13, 0, wide ? 0 : .17);
      C.uCam.value.copy(A); C.uT.value = time; C.uS.value = s * D / 8 - (1 - entra) * 3;
      floor.position.z = z - 26;

      for (let j = 0; j < NL; j++) { const lz = z + 1 - j * .95, d = -lz / 8 - C.uS.value; road[j].set(xs(lz), FLOOR + .13, lz, d < 3 && lz < 9 ? Math.exp(-Math.max(d, 0) * .35) : 0); }
      const kf = 1 - Math.exp(-dt * 7);
      for (const q of st) {
        const d = q.i - s, vis = d > -.5 && d < .85; if (d < 1.3 && d > -1) q.it.forEach(carrega);
        q.t = d < .42 && d > -.5 && entra > .25 ? q.t + dt : 0; const sel = naTela(q);
        for (const t of q.it) {
          t.g.visible = vis; if (!vis) { t.on = 0; for (const e of t.ex) e.g.visible = false; if (t.v && !t.v.paused) t.v.pause(); continue; }
          t.on = q.t > t.j * .07 ? Math.min(1, t.on + dt * 2.2 * t.u.uHas.value) : Math.max(0, t.on - dt * 3); t.u.uOn.value = t.on;
          const puxa = wide ? -q.lado * .28 : 0, F = q.foco === t, S = sel === t; t.f += ((F ? 1 : 0) - t.f) * kf; t.h += ((S && !F ? 1 : 0) - t.h) * kf; t.d += ((q.foco && !F ? .13 : 1) - t.d) * kf;
          t.u.uDim.value = t.d; t.u.uRim.value = mix(.42, 1, Math.max(t.f, t.h));
          const f = t.f, z1 = 1 + t.h * .05, w = mix(t.w * z1, t.fw, f), h = mix(t.alt * z1, t.fh, f), r = (t.a < 1 ? .09 : .04) * Math.min(w, 1.2) + .012;
          poe(t.g, t.u, q, mix(t.x, puxa, f), t.y * (1 - f), mix(t.x * t.x * .07 + t.h * .16, wide ? .8 : .5, f), w, h, -t.x * .11 * (1 - f), r);
          for (const e of t.ex) {
            e.g.visible = f > .02; if (!e.g.visible) continue; const z = wide ? .86 : .82, gw = t.fw * z, gh = t.fh * z, dx = e.k * ((wide ? 1.42 : .98) * t.fw - gw / 2);
            e.u.uOn.value = f * e.u.uHas.value; e.u.uRim.value = f; poe(e.g, e.u, q, (dx + puxa) * f, -(t.fh - gh) / 2 * f, (wide ? .8 : .5) * f - .28, gw, gh, -e.k * .16, .09 * gw + .012);
          }
          if (t.v) { const toca = S && Math.abs(d) < .3; if (toca && t.v.paused) t.v.play().catch(() => {}); else if (!toca && !t.v.paused) t.v.pause(); }
        }
      }
      /* o chão pega a cor do paredão mais próximo */
      const pq = st[Math.round(clamp(s, 0, last))], ps1 = naTela(pq);
      for (let j = 0; j < NC; j++) { sp[j].set(pq.x + (j - 1) * pq.w / 3, pq.y - pq.h * .3, pq.z + .35); sc[j].setRGB(.02, .008, .004); const fatia = pq.it.filter(t => t.j % NC === j); for (const t of fatia) sc[j].lerp(t.cor, t.on * t.d * .6 / fatia.length); if (pq.foco) sc[j].lerp(ps1.cor, .5); }
      for (const q of portais) { const d = q.i - s; q.g.visible = d > -.2 && d < .52; q.u.uDraw.value = 1.01 * ss(.5, .22, d); }

      const sv = Math.max(v, (1 - entra) * .9, sai); streaks.step(-z + time * 5, sv, (r, o) => [(r.a - .5) * 9, FLOOR + .1 + r.b * 4, z + 3 - (30 - o)]);
      look.time = time; look.gain = 1 - ss(.35, 1, sai); look.flash = 0; look.warp = sv;

      const perta = Math.round(s), ok = entra > .7 && sai < .2 && Math.abs(s - perta) < .16 ? perta : -1;
      if (ok !== parada) { api.pausa(); if (ok >= 0) { legenda(st[ok]); st[ok].el.classList.add("vis"); } parada = ok; }
      api.ativa = ok >= 0 ? st[ok] : null; api.s = s;
    } };
  return api;
}
