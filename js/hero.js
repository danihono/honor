/* HONOR — hero. Dois relógios:
   1. abertura (tempo): preto → três closes com um risco de luz → a linha contorna a logo → acende
   2. scroll: um movimento só de câmera; a logo enche de laranja e a câmera mergulha nela */
import { T, clamp, ss, mix, FLOOR, mark, at, geo, tubeGeo, VERT, BASE, dual, pair, Streaks } from "./motor.js";

/* ---------- tempos da abertura, em segundos ---------- */
const CUTS = [
  /* t0,  t1,   câmera de → até,                         alvo,              risco de → até */
  { a: .9,  b: 1.75, p: [[1.5, -.75, 1.0], [1.35, -.2, 1.15]],  l: [.75, -.55, .2], u: [.02, .36] },
  { a: 1.95, b: 2.65, p: [[-.1, 1.75, 1.2], [-.5, 1.5, 1.3]],    l: [.3, .8, .2],    u: [.3, .68] },
  { a: 2.8, b: 3.3, p: [[-1.7, -.75, 1.1], [-1.45, -.95, 1.0]], l: [-.6, -.3, .2],  u: [.55, .9] },
];
export const DRAW0 = 3.75, DRAW1 = 7.35, DONE = DRAW1 + .75;


export function Hero(m) {
  const { N, P, NO } = mark, uS = { value: 1 };
  const DZ = .27, BV = .075;

  /* corpo: lateral com quina arredondada + duas tampas */
  function bodyGeo() {
    const prof = [], K = 7;
    for (let k = 0; k <= K; k++) { const a = Math.PI / 2 * (1 - k / K); prof.push([BV * (1 - Math.cos(a)), DZ - BV + BV * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    for (let k = 0; k <= K; k++) { const a = Math.PI / 2 * k / K; prof.push([BV * (1 - Math.cos(a)), -DZ + BV - BV * Math.sin(a), Math.cos(a), -Math.sin(a)]); }
    const pos = [], nor = [], idx = [], M = prof.length;
    for (const [ins, z, c, s] of prof) for (let i = 0; i <= N; i++) {
      const p = P[i % N], n = NO[i % N]; pos.push(p.x - n.x * ins, p.y - n.y * ins, z); nor.push(n.x * c, n.y * c, s);
    }
    for (let j = 0; j < M - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const inner = P.map((p, i) => p.clone().addScaledVector(NO[i], -BV)), tri = T.ShapeUtils.triangulateShape(inner, []);
    for (const s of [1, -1]) { const o = pos.length / 3; inner.forEach(p => { pos.push(p.x, p.y, DZ * s); nor.push(0, 0, s); });
      tri.forEach(t => s > 0 ? idx.push(o + t[0], o + t[1], o + t[2]) : idx.push(o + t[0], o + t[2], o + t[1])); }
    return geo(pos, nor, null, idx);
  }
  /* ---------- uniforms divididos por todos ---------- */
  const NL = 28, lights = Array.from({ length: NL }, () => new T.Vector4());
  const U = {
    uT: { value: 0 }, uHead: { value: 0 }, uTail: { value: 0 }, uPow: { value: 0 }, uHot: { value: 0 }, uPulse: { value: -1 },
    uL: { value: lights }, uSweep: { value: -2 }, uSweepI: { value: 0 }, uFill: { value: 0 }, uFlash: { value: 0 }, uCam: { value: new T.Vector3() }, uFloor: { value: FLOOR },
  };
  const VARS = /* glsl */`
    uniform float uT,uHead,uTail,uPow,uHot,uPulse,uSweep,uSweepI,uFill,uFlash; uniform vec4 uL[${NL}];`;

  /* pintura preta: quase nada de cor, só reflexo das faixas de luz e do neon */
  const bodyMat = dual(VARS + /* glsl */`
    float strip(float x,float c,float w){ x=(x-c)/w; return exp(-x*x); }
    void main(){
      vec3 N=normalize(vN), V=normalize(uCam-vW), Rf=reflect(-V,N);
      float fr=.05+.95*pow(1.-max(dot(N,V),0.),5.);
      float a=Rf.x*.85+Rf.y*.55+vW.x*.12+vW.y*.08;
      vec3 env=vec3(1.,.27,.09)*(strip(a,uSweep,.05)*5.+strip(a,uSweep-.22,.02)*2.)*uSweepI;
      env+=vec3(.5,.55,.7)*strip(Rf.y,.86,.16)*.1*uPow;
      vec3 dif=vec3(0.),spe=vec3(0.);
      for(int i=0;i<${NL};i++){ vec3 L=uL[i].xyz-vW; float d2=dot(L,L); vec3 l=L*inversesqrt(d2+1e-5); float I=uL[i].w;
        dif+=I*max(dot(N,l)*.8+.2,0.)/(d2*3.+.05); vec3 h=normalize(l+V); spe+=I*pow(max(dot(N,h),0.),90.)/(d2*2.+.04); }
      vec3 c=vec3(.0012)*uPow+env*(fr*2.+.06)+NEON*(dif*.0032+spe*.04)+NEON*fr*uPow*.05;
      /* laranja derretido subindo */
      float y=vW.y+sin(vW.x*5.+uT*1.3)*.035+sin(vW.x*11.-uT*1.9+vW.z*6.)*.018, lv=mix(-1.45,1.45,uFill);
      float m=smoothstep(lv+.012,lv-.012,y);
      vec3 hot=vec3(1.,.062,.008)*(.3+.75*max(N.z,0.)+.35*max(N.y,0.))+NEON*fr*.5+vec3(1.,.6,.4)*strip(a,uSweep,.16)*uSweepI*.22;
      c=mix(c,hot,m)+NEON*3.5*exp(-abs(y-lv)*34.)*step(.001,uFill)*step(uFill,.995);
      c+=NEON*uFlash*.05;
      gl_FragColor=vec4(c*mirror(),1.); }`, U);

  /* o neon */
  const neon = VARS + /* glsl */`
    uniform float uDim;
    void main(){
      float u=vU.x, on=smoothstep(uHead+.0015,uHead-.0015,u)*smoothstep(uTail-.002,uTail+.06*step(.001,uTail),u);
      float d=max(uHead-u,0.), head=exp(-d*26.)*uHot;
      float pd=abs(fract(u-uPulse+.5)-.5), pulse=exp(-pd*pd*900.)*step(0.,uPulse);
      float f=max(dot(normalize(vN),normalize(uCam-vW)),0.);
      float hum=.94+.06*sin(uT*47.+u*20.)*sin(uT*3.1);
      vec3 c=mix(NEON*1.6,vec3(1.,.2,.05)*3.2,pow(f,4.))*uPow*hum;
      c+=vec3(1.,.17,.03)*(head*6.+pulse*3.*uPow)+vec3(1.,.6,.35)*exp(-d*110.)*uHot*5.;
      gl_FragColor=vec4(c*on*uDim*mirror(),1.); }`;
  const frontMat = dual(neon, U), backMat = dual(neon, U);
  frontMat.forEach(m => m.uniforms.uDim = { value: 1 }); const backDim = { value: 0 }; backMat.forEach(m => m.uniforms.uDim = backDim);

  const scene = new T.Scene(), logo = new T.Group(), bg = bodyGeo(), tf = tubeGeo(.017, DZ - .012), tb = tubeGeo(.012, -DZ + .012);
  for (const [g, mt] of [[bg, bodyMat], [tf, frontMat], [tb, backMat]]) pair(g, mt, logo);
  scene.add(logo);

  /* chão molhado: soma a luz do neon por cima do reflexo */
  const floor = new T.Mesh(new T.PlaneGeometry(26, 20).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { ...U, uMir: { value: 0 } }, vertexShader: VERT, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    fragmentShader: BASE + VARS + /* glsl */`
      void main(){ float s=0.; for(int i=0;i<${NL};i++){ vec3 L=uL[i].xyz-vW; float d2=dot(L,L); s+=uL[i].w*L.y/(d2*sqrt(d2)+.05); }
        float g=.55+.6*vno(vW.xz*vec2(3.,9.))+.3*vno(vW.xz*40.); float r=length(vW.xz);
        float ring=exp(-pow((r-(1.-uFlash)*7.)*2.2,2.))*uFlash;
        gl_FragColor=vec4(NEON*(s*.0075*g+ring*.7*g)*smoothstep(9.,1.5,r),1.); }`,
  }));
  floor.position.y = FLOOR; floor.renderOrder = 2; scene.add(floor);

  /* faíscas e brasas */
  const NS = 340, sp = new Float32Array(NS * 3), sa = new Float32Array(NS), sv = [], sg = new T.BufferGeometry();
  for (let i = 0; i < NS; i++) sv.push({ x: 0, y: 0, z: 0, l: 0, m: 1, e: i < 70 });
  sg.setAttribute("position", new T.BufferAttribute(sp, 3)); sg.setAttribute("a", new T.BufferAttribute(sa, 1));
  const sm = new T.ShaderMaterial({ uniforms: { uS }, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: "attribute float a;uniform float uS;varying float vA;void main(){vA=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(uS/-p.z,1.5,16.);}",
    fragmentShader: "varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.2,.04)*3.*vA*smoothstep(.5,.05,d),1.);}" });
  const sparks = new T.Points(sg, sm); sparks.frustumCulled = false; sparks.renderOrder = 3; scene.add(sparks);
  let si = 70;
  const tmp = new T.Vector3();
  function spit(u, n, k) { for (; n > 0; n--) { const s = sv[si]; si = si + 1 < NS ? si + 1 : 70; const q = at(u); tmp.set(q.x, q.y, DZ).applyMatrix4(logo.matrixWorld);
    sp[(sv.indexOf(s)) * 3] = tmp.x; const i = sv.indexOf(s) * 3; sp[i + 1] = tmp.y; sp[i + 2] = tmp.z;
    const a = Math.random() * 6.28, v = (.3 + Math.random() * 1.5) * k; s.x = Math.cos(a) * v; s.y = Math.sin(a) * v + .5 * k; s.z = Math.random() * v; s.l = s.m = .35 + Math.random() * .9; } }
  function stepSparks(dt, vis) {
    for (let i = 0; i < NS; i++) { const s = sv[i], j = i * 3;
      if (s.e) { if (s.l <= 0) { sp[j] = (Math.random() - .5) * 7; sp[j + 1] = FLOOR + Math.random() * 2.4; sp[j + 2] = (Math.random() - .5) * 4; s.l = s.m = 3 + Math.random() * 5; s.x = (Math.random() - .5) * .12; s.y = .06 + Math.random() * .16; }
        s.l -= dt; sa[i] = Math.sin(clamp(s.l / s.m) * 3.14) * .55 * vis; }
      else if (s.l > 0) { s.l -= dt; s.y -= 3.6 * dt; if (sp[j + 1] < FLOOR + .01 && s.y < 0) { s.y *= -.4; s.x *= .7; } sa[i] = clamp(s.l / s.m) * 1.6; } else { sa[i] = 0; continue; }
      sp[j] += s.x * dt; sp[j + 1] += s.y * dt; sp[j + 2] += s.z * dt; }
    sg.attributes.position.needsUpdate = sg.attributes.a.needsUpdate = true;
  }

  const streaks = Streaks(26, 14); scene.add(streaks);
  const cam = new T.PerspectiveCamera(30, 1, .02, 60);

  /* ---------- scroll: chaves da câmera (órbita em volta de um alvo) ---------- */
  /*        p    ângulo  altura  dist  alvo x,y        giro   lado  encher */
  const KEYS = [
    [0,    0,     .02,   1,    0, 0,          -.36,  1,   0],
    [.2,   .55,   -.12,  .62,  -.1, -.1,      -.2,   1,   0],
    [.38,  1.15,  .1,    .55,  0, .25,        .15,   1,   .06],
    [.58,  -.5,   .5,    .72,  0, 0,          .5,    1,   .42],
    [.76,  -.1,   .08,   .8,   0, 0,          .3,    1,   .86],
    [.88,  0,     0,     .5,   .5, .1,        0,     .2,  1],
    [1,    0,     0,     .085, .62, .1,       0,     0,   1],
  ];
  const key = p => { let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1][0]) i++; const a = KEYS[i], b = KEYS[i + 1], m1 = KEYS[Math.max(0, i - 1)], b2 = KEYS[Math.min(KEYS.length - 1, i + 2)], h = b[0] - a[0], t = clamp((p - a[0]) / h);
    return a.map((v, k) => { /* Hermite monótona: um movimento contínuo, sem passar do ponto */
      const d = (b[k] - v) / h, d0 = i ? (v - m1[k]) / (a[0] - m1[0]) : 0, d1 = b2 !== b ? (b2[k] - b[k]) / (b2[0] - b[0]) : 0;
      const s0 = d0 * d > 0 ? 2 * d0 * d / (d0 + d) : 0, s1 = d1 * d > 0 ? 2 * d1 * d / (d1 + d) : 0, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * h * s0 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * s1; }); };

  let time = 0, burst = false, sweepT = 9, smx = 0, smy = 0;
  const cp = new T.Vector3(), ct = new T.Vector3(), look = {};
  const h = { scene, cam, look, clock: 0, drag: 0, dv: 0, grab: null, mx: 0, my: 0,
    skip() { if (h.clock < DRAW1 - .02) h.clock = DRAW1 - .02; },
    replay() { h.clock = 0; burst = false; },
    update(dt, p) {
    const W = m.W, H = m.H; h.clock += dt; time += dt; U.uT.value = time; uS.value = 16 * m.d * H / 800;
    smx += (h.mx - smx) * (1 - Math.exp(-dt * 4)); smy += (h.my - smy) * (1 - Math.exp(-dt * 4));
    if (!h.grab) { h.drag += h.dv * dt; h.dv *= Math.exp(-dt * 2.5); h.drag *= Math.exp(-dt * .9); }
    const drag = h.drag;

    const wide = W / H > 1, base = wide ? 7.3 : Math.max(7.4, 5.9 / (W / H)), t = h.clock;
    const cut = CUTS.find(c => t >= c.a && t < c.b);
    let gain = 1, head = 1, tail = 0, pow = 1, hot = 0, sweep = -3, sweepI = 0, streak = 0, flash = 0, side = 0, rot, fill = 0;

    if (t < DRAW0) {                                   /* preto + closes */
      gain = 0; rot = 0;
      if (cut) { const k = (t - cut.a) / (cut.b - cut.a);
        gain = ss(0, .08, k) * ss(1, .86, k); hot = 1; pow = .75; head = mix(cut.u[0], cut.u[1], k); tail = Math.max(.001, head - .13);
        sweep = mix(-1.3, 1.3, k); sweepI = 1; streak = cut === CUTS[2] ? .9 : .35;
        cp.set(...cut.p[0]).lerp(ct.set(...cut.p[1]), k); ct.set(...cut.l);
        if (!wide) cp.sub(ct).multiplyScalar(1.45).add(ct); }
      if (cut && Math.random() < dt * 60) spit(head, 1, .9);
    } else {
      const d = clamp((t - DRAW0) / (DRAW1 - DRAW0)), after = t - DRAW1;
      head = d < 1 ? .004 + .996 * (d * .35 + .65 * ss(0, 1, d)) : 1.01;
      hot = d < 1 ? 1 : Math.exp(-after * 5); pow = .62;
      if (d < 1 && d > .01) { if (Math.random() < dt * 70) spit(head, 1, 1); }
      if (after >= 0) { if (!burst) { burst = true; sweepT = 0; for (let i = 0; i < 90; i++) spit(Math.random(), 1, 1.7); }
        /* pisca feito letreiro ligando e firma */
        const f = after < .06 ? 1.7 : after < .13 ? .12 : after < .2 ? 1.3 : after < .29 ? .25 : 1; pow = after < .29 ? f : mix(1.5, 1, ss(.29, 1.2, after)); flash = Math.exp(-after * 1.9); }
      const k = key(p), set = ss(.15, 1.9, after), idle = Math.sin(time * .5) * .04;
      side = k[7] * set; fill = k[8];
      rot = mix(0, k[6], set) + idle * set * (1 - ss(.8, .95, p)) + (smx * .22 + drag) * set * (1 - ss(.82, .95, p));
      const dist = base * k[3] * mix(mix(.98, 1.1, d), 1, set), an = k[1], el = k[2] + smy * .08 * set * (1 - ss(.82, .95, p));
      ct.set(k[4], k[5], 0); cp.set(Math.sin(an) * Math.cos(el), Math.sin(el), Math.cos(an) * Math.cos(el)).multiplyScalar(dist); cp.x += k[4]; cp.y += k[5];
      cp.y = Math.max(cp.y, FLOOR + .12);
      /* faixa de luz varrendo a pintura: ao acender, de tempos em tempos e com o scroll */
      sweepT += dt; if (sweepT > 6.5) sweepT = 0;
      sweep = p > .03 ? Math.sin(p * 17) * .9 : mix(-1.6, 1.6, sweepT / 2.4); sweepI = after > 0 ? .55 : 0;
      if (after >= 0 && Math.random() < dt * .5) spit(Math.random(), 7, .7);
    }

    backDim.value = cut ? .4 : .5 * ss(.3, 1.4, t - DRAW1); logo.rotation.y = rot; logo.updateMatrixWorld();
    cam.position.copy(cp); cam.lookAt(ct); m.frame(cam, 30, wide ? .215 * side : 0, wide ? 0 : .235 * side);
    U.uCam.value.copy(cam.position); U.uHead.value = head; U.uTail.value = tail; U.uPow.value = pow; U.uHot.value = hot; U.uFlash.value = flash; U.uFill.value = fill;
    U.uSweep.value = sweep; U.uSweepI.value = sweepI; U.uPulse.value = t > DONE + .8 ? (time * .16) % 1 : -1;
    for (let i = 0; i < NL; i++) { const u = (i + .5) / NL, a = at(u); lights[i].set(a.x, a.y, DZ, 1).applyMatrix4(logo.matrixWorld);
      const e = 1 / NL; lights[i].w = clamp((head - u) / e + .5) * clamp((u - tail) / e + .5) * pow + hot * 5 * Math.exp(-Math.pow((u - head) / e, 2)); }
    stepSparks(dt, t > DRAW0 ? 1 : 0); streaks.step(time * 26, streak, (r, o) => [o - 7, r.a * 3.6 - 1.2, r.b * 3 - 2.2]);
    look.gain = gain; look.flash = flash; look.time = time;

    } };
  return h;
}
