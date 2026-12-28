/* HONOR — hero. Dois relógios:
   1. abertura (tempo): preto → piscadas → a linha contorna a logo na parede → preenche → começa
   2. scroll: um movimento só de câmera; a logo enche de laranja e a câmera mergulha nela */
import { T, clamp, ss, mix, FLOOR, mark, at, geo, tubeGeo, VERT, BASE, dual, pair, loadImage } from "./motor.js";

/* ---------- tempos da abertura, em segundos ----------
   preto → piscadas de um neon tentando ligar → a linha contorna a logo na parede → preenche → vira a hero */
const PISCA = [ /* início, fim, força, até onde do contorno */
  [.75, .84, .55, .16], [1.2, 1.27, .8, .3], [1.31, 1.44, .5, .3], [1.75, 1.9, .16, 1.01],
];
const DRAW0 = 2.3, DRAW1 = 5.1, CHEIO0 = 5.45, CHEIO1 = 6.55;
export const INICIO = 7;            /* a parede some, a logo gira pro lado e o texto entra */
const VOLTA = .32;                  /* o contorno começa no alto da logo e desce pela diagonal */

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
    uL: { value: lights }, uSweep: { value: -2 }, uSweepI: { value: 0 }, uFill: { value: 0 }, uFlash: { value: 0 }, uCam: { value: new T.Vector3() }, uFloor: { value: FLOOR }, uChao: { value: 1 },
  };
  const VARS = /* glsl */`
    uniform float uT,uHead,uTail,uPow,uHot,uPulse,uSweep,uSweepI,uFill,uFlash,uChao; uniform vec4 uL[${NL}];`;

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
      vec3 c=vec3(.0012)*uPow+env*(fr*2.+.06)+NEON*(dif*.0032+spe*.04)+NEON*fr*uPow*.05; c*=mix(.45,1.,uChao);
      /* laranja derretido subindo */
      float y=vW.y+sin(vW.x*5.+uT*1.3)*.035+sin(vW.x*11.-uT*1.9+vW.z*6.)*.018, lv=mix(-1.45,1.45,uFill);
      float m=smoothstep(lv+.012,lv-.012,y);
      vec3 hot=vec3(1.,.062,.008)*(.3+.75*max(N.z,0.)+.35*max(N.y,0.))+NEON*fr*.5+vec3(1.,.6,.4)*strip(a,uSweep,.16)*uSweepI*.22;
      c=mix(c,hot,m)+NEON*3.5*exp(-abs(y-lv)*34.)*step(.001,uFill)*step(uFill,.995);
      c+=NEON*uFlash*.05;
      gl_FragColor=vec4(c*mirror()*(uMir>.5?uChao:1.),1.); }`, U);

  /* o neon */
  const neon = VARS + /* glsl */`
    uniform float uDim;
    void main(){
      float u=fract(vU.x-0.32), on=smoothstep(uHead+.0015,uHead-.0015,u)*smoothstep(uTail-.002,uTail+.06*step(.001,uTail),u);
      float d=max(uHead-u,0.), head=exp(-d*26.)*uHot;
      float pd=abs(fract(u-uPulse+.5)-.5), pulse=exp(-pd*pd*900.)*step(0.,uPulse);
      float f=max(dot(normalize(vN),normalize(uCam-vW)),0.);
      float hum=.94+.06*sin(uT*47.+u*20.)*sin(uT*3.1);
      vec3 c=mix(NEON*1.6,vec3(1.,.2,.05)*3.2,pow(f,4.))*uPow*hum;
      c+=vec3(1.,.17,.03)*(head*6.+pulse*3.*uPow)+vec3(1.,.6,.35)*exp(-d*110.)*uHot*5.;
      gl_FragColor=vec4(c*on*uDim*mirror()*(uMir>.5?uChao:1.),1.); }`;
  const frontMat = dual(neon, U), backMat = dual(neon, U);
  frontMat.forEach(m => m.uniforms.uDim = { value: 1 }); const backDim = { value: 0 }; backMat.forEach(m => m.uniforms.uDim = backDim);

  const reflexo = [], scene = new T.Scene(), logo = new T.Group(), bg = bodyGeo(), tf = tubeGeo(.017, DZ - .012), tb = tubeGeo(.012, -DZ + .012);
  for (const [g, mt] of [[bg, bodyMat], [tf, frontMat], [tb, backMat]]) reflexo.push(pair(g, mt, logo)[0]);
  scene.add(logo);

  /* chão molhado: soma a luz do neon por cima do reflexo */
  const floor = new T.Mesh(new T.PlaneGeometry(26, 20).rotateX(-Math.PI / 2), new T.ShaderMaterial({
    uniforms: { ...U, uMir: { value: 0 } }, vertexShader: VERT, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    fragmentShader: BASE + VARS + /* glsl */`
      void main(){ float s=0.; for(int i=0;i<${NL};i++){ vec3 L=uL[i].xyz-vW; float d2=dot(L,L); s+=uL[i].w*L.y/(d2*sqrt(d2)+.05); }
        float g=.55+.6*vno(vW.xz*vec2(3.,9.))+.3*vno(vW.xz*40.); float r=length(vW.xz);
        float ring=exp(-pow((r-(1.-uFlash)*7.)*2.2,2.))*uFlash;
        gl_FragColor=vec4(NEON*(s*.0075*g+ring*.7*g)*smoothstep(9.,1.5,r)*uChao,1.); }`,
  }));
  floor.position.y = FLOOR; floor.renderOrder = 2; scene.add(floor);

  /* parede de reboco da abertura: o relevo vem de assets/tela/parede.webp, a luz vem do próprio neon */
  const PW = { uMap: { value: null }, uWall: { value: 0 }, uAmb: { value: 0 } };
  const parede = new T.Mesh(new T.PlaneGeometry(10.6, 5.96), new T.ShaderMaterial({ uniforms: { ...U, ...PW, uMir: { value: 0 } }, vertexShader: VERT, fragmentShader: BASE + VARS + /* glsl */`
      uniform sampler2D uMap; uniform float uWall,uAmb;
      void main(){
        vec2 px=vec2(1./1280.,1./720.)*1.5; float h=texture2D(uMap,vU).r-.5;
        vec2 g=vec2(texture2D(uMap,vU+vec2(px.x,0.)).r-texture2D(uMap,vU-vec2(px.x,0.)).r, texture2D(uMap,vU+vec2(0.,px.y)).r-texture2D(uMap,vU-vec2(0.,px.y)).r);
        vec3 N=normalize(vec3(-g*2.6,1.)); float s=0.;
        for(int i=0;i<${NL};i++){ vec3 L=vec3(uL[i].xy-vW.xy,.2); float d2=dot(L,L); s+=uL[i].w*max(dot(N,L*inversesqrt(d2)),0.)/(d2*(1.+d2*1.2)+.03); }
        float tex=clamp(.72+h*4.2,.05,3.), r=length((vU-.5)*vec2(8.5,6.));
        vec3 c=NEON*s*.021*tex;
        float topo=max(dot(N,normalize(vec3(-.35,.8,.5))),0.);
        c+=vec3(.023,.015,.012)*topo*tex*uAmb*smoothstep(4.6,.6,r);
        gl_FragColor=vec4(c*uWall*smoothstep(.5,.24,abs(vU.x-.5))*smoothstep(.5,.24,abs(vU.y-.5)),0.); }` }));
  parede.position.z = -DZ - .02; parede.visible = false; scene.add(parede);
  let pronta = false; loadImage("assets/tela/parede.webp").then(im => { const t = new T.Texture(im); t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true; m.R.initTexture(t); PW.uMap.value = t; pronta = true; }).catch(() => { pronta = true; });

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

  let time = 0, burst = false, sweepT = 9, espera = 0, smx = 0, smy = 0;
  const cp = new T.Vector3(), ct = new T.Vector3(), look = {};
  const h = { scene, cam, look, clock: 0, drag: 0, dv: 0, grab: null, mx: 0, my: 0,
    skip() { if (h.clock < INICIO - .02) h.clock = INICIO - .02; },
    replay() { h.clock = 0; burst = false; espera = 0; },
    update(dt, p) {
    const W = m.W, H = m.H;
    if (!pronta && h.clock < .7 && h.clock + dt >= .7 && espera < 2.5) espera += dt; else h.clock += dt;          /* preto = carregando */
    time += dt; U.uT.value = time; uS.value = 16 * m.d * H / 800;
    smx += (h.mx - smx) * (1 - Math.exp(-dt * 4)); smy += (h.my - smy) * (1 - Math.exp(-dt * 4));
    if (!h.grab) { h.drag += h.dv * dt; h.dv *= Math.exp(-dt * 2.5); h.drag *= Math.exp(-dt * .9); }
    const drag = h.drag;

    const wide = W / H > 1, base = wide ? 7.3 : Math.max(7.4, 5.9 / (W / H)), t = h.clock;
    let gain = t < .6 ? 0 : 1, head = 0, tail = 0, pow = 0, hot = 0, sweep = -3, sweepI = 0, flash = 0, side = 0, rot, fill = 0;
    const d = clamp((t - DRAW0) / (DRAW1 - DRAW0)), fechou = t - DRAW1, after = t - INICIO;
    {
      if (t < DRAW0) {                                 /* o neon tenta ligar e falha */
        const b = PISCA.find(c => t >= c[0] && t < c[1]);
        if (b) { const k = (t - b[0]) / (b[1] - b[0]); pow = b[2] * (1 - k * k * .7); head = b[3]; tail = b[3] > 1 ? 0 : .001; if (Math.random() < dt * 40) spit(Math.random() * b[3] + VOLTA, 2, .7); }
      } else {                                         /* agora pega: contorna a logo inteira */
        head = d < 1 ? .004 + .996 * (d * .35 + .65 * ss(0, 1, d)) : 1.01;
        hot = d < 1 ? 1 : Math.exp(-fechou * 5); pow = .62;
        if (d < 1 && d > .01 && Math.random() < dt * 70) spit(head + VOLTA, 1, 1);
      }
      if (fechou >= 0) { if (!burst) { burst = true; sweepT = 0; for (let i = 0; i < 90; i++) spit(Math.random(), 1, 1.7); }
        pow = mix(1.45, 1, ss(0, 1.1, fechou)); flash = Math.exp(-fechou * 1.9) * .22; }
      const cheio = ss(CHEIO0, CHEIO1, t);
      const k = key(p), set = ss(.15, 1.9, after), idle = Math.sin(time * .5) * .04;
      side = k[7] * set;
      /* cheia de laranja na parede; ao virar pro 3D o laranja escorre e sobra o neon, que o scroll enche de novo */
      fill = Math.max(k[8], cheio * (1 - ss(.15, 1.7, after)));
      rot = mix(0, k[6], set) + idle * set * (1 - ss(.8, .95, p)) + (smx * .22 + drag) * set * (1 - ss(.82, .95, p));
      const dist = base * k[3] * mix(mix(1.02, 1.12, ss(DRAW0, INICIO, t)), 1, set), an = k[1], el = k[2] + smy * .08 * set * (1 - ss(.82, .95, p));
      ct.set(k[4], k[5], 0); cp.set(Math.sin(an) * Math.cos(el), Math.sin(el), Math.cos(an) * Math.cos(el)).multiplyScalar(dist); cp.x += k[4]; cp.y += k[5];
      cp.y = Math.max(cp.y, FLOOR + .12);
      /* faixa de luz varrendo a pintura: ao acender, de tempos em tempos e com o scroll */
      sweepT += dt; if (sweepT > 6.5) sweepT = 0;
      sweep = p > .03 ? Math.sin(p * 17) * .9 : mix(-1.6, 1.6, sweepT / 2.4); sweepI = fechou > 0 ? .55 : 0;
      if (after >= 0 && Math.random() < dt * .5) spit(Math.random(), 7, .7);
    }

    const muro = 1 - ss(0, 1.1, after), chao = ss(.5, 1.7, after);
    parede.scale.setScalar(wide ? Math.max(1, W / H / 1.75) : 1.75); parede.visible = muro > .001 && !!PW.uMap.value; PW.uWall.value = muro; PW.uAmb.value = ss(CHEIO0, CHEIO1 + .3, t);
    U.uChao.value = chao; floor.visible = chao > .001; for (const o of reflexo) o.visible = chao > .001;
    backDim.value = .5 * ss(.3, 1.4, after); logo.rotation.y = rot; logo.updateMatrixWorld();
    cam.position.copy(cp); cam.lookAt(ct); m.frame(cam, 30, wide ? .215 * side : 0, wide ? 0 : .235 * side);
    U.uCam.value.copy(cam.position); U.uHead.value = head; U.uTail.value = tail; U.uPow.value = pow; U.uHot.value = hot; U.uFlash.value = flash; U.uFill.value = fill;
    U.uSweep.value = sweep; U.uSweepI.value = sweepI; U.uPulse.value = after > 1.5 ? (time * .16) % 1 : -1;
    for (let i = 0; i < NL; i++) { const u = (i + .5) / NL, a = at(u + VOLTA); lights[i].set(a.x, a.y, DZ, 1).applyMatrix4(logo.matrixWorld);
      const e = 1 / NL; lights[i].w = clamp((head - u) / e + .5) * clamp((u - tail) / e + .5) * pow + hot * 5 * Math.exp(-Math.pow((u - head) / e, 2)); }
    stepSparks(dt, ss(DRAW1, INICIO + 1, t));
    look.gain = gain; look.flash = flash; look.time = time;

    } };
  return h;
}
