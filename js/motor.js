/* HONOR — motor: renderizador único da página, luz neon, reflexo no chão e brilho (bloom).
   As cenas (hero, pista, linha, tigre) só descrevem o que existe; quem desenha é daqui. */
import * as T from "../assets/vendor/three.module.min.js";
export { T };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const mix = (a, b, t) => a + (b - a) * t;
export const FLOOR = -1.31;

/* ---------- a logo: medida do path #mark, que está no HTML ---------- */
const N = 420, S = 2.4 / 543, P = [], NO = [];
export const mark = { N, P, NO };
export function measureMark(path) {
  const len = path.getTotalLength();
  for (let i = 0; i < N; i++) { const q = path.getPointAtLength(i / N * len); P.push(new T.Vector2((q.x - 245) * S, (285.5 - q.y) * S)); }
  for (let i = 0; i < N; i++) { const d = P[(i + 1) % N].clone().sub(P[(i + N - 1) % N]).normalize(); NO.push(new T.Vector2(d.y, -d.x)); }
}
export const at = u => { const f = ((u % 1) + 1) % 1 * N, i = Math.floor(f) % N; return P[i].clone().lerp(P[(i + 1) % N], f % 1); };

export function geo(pos, nor, uv, idx) {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  if (uv) g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
/* tubo que segue o contorno da logo; uv.x = posição na linha */
export function tubeGeo(r, z) {
  const pos = [], nor = [], uv = [], idx = [], K = 10;
  for (let i = 0; i <= N; i++) for (let k = 0; k <= K; k++) {
    const p = P[i % N], n = NO[i % N], a = k / K * 6.28318, c = Math.cos(a), s = Math.sin(a);
    pos.push(p.x + n.x * (.012 + r * c), p.y + n.y * (.012 + r * c), z + r * s); nor.push(n.x * c, n.y * c, s); uv.push(i / N, k / K);
  }
  for (let i = 0; i < N; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  return geo(pos, nor, uv, idx);
}

/* ---------- GLSL comum ----------
   Cada malha pode ter um gêmeo refletido (uMir = 1): a posição é espelhada só na hora de projetar.
   O alfa de saída diz quanto aquele pixel alimenta o brilho: neon = 1, telas = quase nada. */
export const VERT = /* glsl */`
  uniform float uMir,uFloor; varying vec3 vW,vN; varying vec2 vU;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv;
    if(uMir>.5) w.y=2.*uFloor-w.y; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const BASE = /* glsl */`
  uniform float uMir,uFloor; uniform vec3 uCam; varying vec3 vW,vN; varying vec2 vU;
  const vec3 NEON=vec3(1.,.058,.006);
  float mirror(){ return uMir>.5 ? .42*exp(-(vW.y-uFloor)*1.15) : 1.; }
  float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
  float vno(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }`;
export const dual = (frag, uni, opt = {}) => [0, 1].map(m => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: BASE + frag, uniforms: { ...uni, uMir: { value: m } }, side: m ? T.BackSide : T.FrontSide, ...opt }));
export const pair = (g, mats, parent) => [1, 0].map(m => { const o = new T.Mesh(g, mats[m]); o.frustumCulled = false; parent.add(o); return o; });

/* fetch → blob: imagem e vídeo entram limpos na GPU em qualquer hospedagem */
export const blobUrl = async src => URL.createObjectURL(await (await fetch(src)).blob());
export async function loadImage(src) { const im = new Image(); im.src = await blobUrl(src); await im.decode(); return im; }

/* faixas de luz que passam voando */
export function Streaks(n, span, axis = "x") {
  const m = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
  const o = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m, n), M4 = new T.Matrix4(), RY = new T.Matrix4().makeRotationY(Math.PI / 2);
  const d = Array.from({ length: n }, () => ({ a: Math.random(), b: Math.random(), o: Math.random() * span, l: 1.5 + Math.random() * 3, w: .003 + Math.random() * .008 }));
  d.forEach((r, i) => o.setColorAt(i, new T.Color().setRGB(3, .2 + Math.random() * .5, .03 + Math.random() * .1)));
  o.frustumCulled = false; o.renderOrder = 3;
  o.step = (travel, k, place) => { o.visible = k > .01; if (!o.visible) return; m.opacity = k;
    d.forEach((r, i) => { M4.makeScale(r.l, r.w, 1); if (axis === "z") M4.premultiply(RY); const q = place(r, ((r.o + travel) % span + span) % span); M4.setPosition(q[0], q[1], q[2]); o.setMatrixAt(i, M4); }); o.instanceMatrix.needsUpdate = true; };
  return o;
}

export class Motor {
  constructor(canvas) {
    this.canvas = canvas; this.q = 1; this.W = this.H = 0;
    const R = this.R = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    R.autoClear = false; R.setClearColor(0, 1);
    const float = R.extensions.has("EXT_color_buffer_float") || R.extensions.has("EXT_color_buffer_half_float");
    this.type = float ? T.HalfFloatType : T.UnsignedByteType; this.mips = [];
    this.fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.fs = new T.Scene(); this.fs.add(this.quad);
    const pass = (frag, u, extra) => new T.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new T.Vector2() }, ...u }, depthTest: false, depthWrite: false, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 v;uniform sampler2D t;uniform vec2 px;" + frag, ...extra });
    this.down = pass(`uniform float first;vec3 g(vec2 o){vec4 c=texture2D(t,v+px*o);if(first>.5){c.rgb*=clamp(c.a,0.,1.);c.rgb=min(c.rgb,vec3(9.));c.rgb*=smoothstep(.85,1.9,max(c.r,max(c.g,c.b)));}return c.rgb;}
      void main(){gl_FragColor=vec4((g(vec2(-1,-1))+g(vec2(1,-1))+g(vec2(-1,1))+g(vec2(1,1))+4.*g(vec2(0)))*.125,1.);}`, { first: { value: 0 } });
    this.up = pass(`void main(){vec3 c=4.*texture2D(t,v).rgb;c+=2.*(texture2D(t,v+px*vec2(1,0)).rgb+texture2D(t,v-px*vec2(1,0)).rgb+texture2D(t,v+px*vec2(0,1)).rgb+texture2D(t,v-px*vec2(0,1)).rgb);
      c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+px*vec2(1,-1)).rgb+texture2D(t,v+px*vec2(-1,1)).rgb;gl_FragColor=vec4(c*.0575,1.);}`, {}, { transparent: true, blending: T.AdditiveBlending });
    this.fin = pass(`uniform sampler2D b;uniform float time,flash,gain,warp;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 q=v-.5;vec2 ca=q*dot(q,q)*(.006+warp*.05);vec3 c=vec3(texture2D(t,v-ca).r,texture2D(t,v).g,texture2D(t,v+ca).b);
        c+=texture2D(b,v).rgb*.42+vec3(1.,.08,.01)*flash*.06*exp(-dot(q,q)*5.);
        c*=1.-dot(q,q)*.55;c=1.-exp(-c*1.25*gain);c=pow(max(c,0.),vec3(1./2.2));
        c+=(h(v+fract(time))-.5)*.022;gl_FragColor=vec4(c,1.);}`, { b: { value: null }, time: { value: 0 }, flash: { value: 0 }, gain: { value: 1 }, warp: { value: 0 } });
  }
  size() {
    const W = this.canvas.clientWidth, H = this.canvas.clientHeight; if (!W || !H) return; this.W = W; this.H = H;
    const d = this.d = Math.min(devicePixelRatio || 1, 1.75) * this.q; this.R.setPixelRatio(d); this.R.setSize(W, H, false);
    const w = Math.max(2, Math.round(W * d)), h = Math.max(2, Math.round(H * d));
    this.main && this.main.dispose(); this.mips.forEach(m => m.dispose());
    this.main = new T.WebGLRenderTarget(w, h, { type: this.type, samples: 4 }); this.mips = [];
    for (let i = 1; i <= 6; i++) this.mips.push(new T.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type: this.type, depthBuffer: false }));
  }
  get wide() { return this.W / this.H > 1; }
  /* câmera com deslocamento de enquadramento: sx empurra o assunto pra direita, sy pra cima */
  frame(cam, fov, sx, sy) { cam.fov = fov; cam.aspect = this.W / this.H; cam.setViewOffset(this.W, this.H, -this.W * sx, this.H * sy, this.W, this.H); cam.updateMatrixWorld(); }
  blit(mat, to, clear) { this.quad.material = mat; this.R.setRenderTarget(to); if (clear) this.R.clear(); this.R.render(this.fs, this.fcam); }
  render(scene, cam, look) {
    const { R, main, mips, down, up, fin } = this; if (!main) return;
    R.setRenderTarget(main); R.clear(); R.render(scene, cam);
    let src = main; mips.forEach((m, i) => { down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.first.value = i ? 0 : 1; this.blit(down, m, true); src = m; });
    for (let i = mips.length - 1; i > 0; i--) { up.uniforms.t.value = mips[i].texture; up.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); this.blit(up, mips[i - 1]); }
    const u = fin.uniforms; u.t.value = main.texture; u.b.value = mips[0].texture; u.time.value = look.time % 10; u.flash.value = look.flash || 0; u.gain.value = look.gain ?? 1; u.warp.value = look.warp || 0;
    this.blit(fin, null, true);
  }
}
