/* HONOR — a linha que se redesenha. Um único tubo de neon com 340 pontos; cada parada tem um desenho (path SVG)
   e, entre uma e outra, os pontos viajam de um desenho pro outro. */
import { T, clamp, ss, mix, FLOOR, mark, VERT, BASE, dual, pair } from "./motor.js";

const N = 340, K = 8, TAU = Math.PI * 2;
const NUM = { "+": "M0 92H56M28 64V120", "3": "M8 26H88L46 78A46 46 0 1 1 4 146", "0": "M50 24A46 68 0 0 1 50 160A46 68 0 0 1 50 24", "2": "M8 66A42 42 0 1 1 78 92L6 160H98" };
const DES = {
  /* 01: tudo embolado */
  descobrir: () => Array.from({ length: N }, (_, i) => { const t = i / N * TAU; return [Math.sin(t * 7 + .4) * 82 * (.75 + .25 * Math.cos(t * 3)), Math.sin(t * 5) * 78 * (.75 + .25 * Math.sin(t * 2)), Math.cos(t * 6) * 34]; }),
  /* 02: o labirinto com uma saída só */
  estrategia: "M0 200V0H200V200H40V40H160V160H80V80H120V120",
  /* 03: </> */
  executar: "M60 30L0 100L60 170M128 10L84 190M152 30L212 100L152 170",
  /* 04: sobe */
  evoluir: "M0 180C50 180 62 122 96 126S140 70 212 12M160 10L214 10L212 64",
  mais30: [["+", 0], ["3", 78], ["0", 186]], mais20: [["+", 0], ["2", 78], ["0", 192]],
  marca: () => { const r = []; for (let i = 0; i < N; i++) { const p = mark.P[Math.round(i / (N - 1) * mark.N) % mark.N]; r.push([p.x * 80, -p.y * 80, 0]); } return r; },
  dois: [["2", 0]],
};
function medir(d) {
  let pts, solto = null;
  if (typeof d === "function") pts = d();
  else {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "path"), partes = typeof d === "string" ? [[d, 0]] : d.map(([c, x]) => [NUM[c], x]), sub = [];
    for (const [s, x] of partes) for (const q of s.split(/(?=M)/)) { el.setAttribute("d", q); sub.push([q, x, el.getTotalLength()]); }
    const tot = sub.reduce((a, s) => a + s[2], 0); pts = []; solto = new Set(); let rest = N;
    sub.forEach(([q, x, l], j) => { el.setAttribute("d", q); const n = j === sub.length - 1 ? rest : Math.max(6, Math.round(N * l / tot)); rest -= n; for (let i = 0; i < n; i++) { const p = el.getPointAtLength(l * i / (n - 1)); pts.push([p.x + x, p.y, 0]); } solto.add(pts.length - 1); });
  }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min(2.5 / (y1 - y0), 3 / (x1 - x0));
  const P = new Float32Array(N * 3), V = new Float32Array(N).fill(1);
  pts.forEach((p, i) => { P[i * 3] = (p[0] - (x0 + x1) / 2) * k; P[i * 3 + 1] = ((y0 + y1) / 2 - p[1]) * k + .06; P[i * 3 + 2] = p[2] * k; });
  if (solto) solto.forEach(i => { V[i] = 0; if (i + 1 < N) V[i + 1] = 0; });
  return { P, V };
}

export function Linha(m, els) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .05, 60), look = {}, L = els.map(e => medir(DES[e.dataset.desenho])), last = L.length - 1;
  const NL = 26, luz = Array.from({ length: NL }, () => new T.Vector4()), C = { uCam: { value: new T.Vector3() }, uFloor: { value: FLOOR }, uT: { value: 0 }, uL: { value: luz } };
  const g = new T.BufferGeometry(), pos = new Float32Array(N * (K + 1) * 3), nor = new Float32Array(N * (K + 1) * 3), uv = new Float32Array(N * (K + 1) * 2), idx = [];
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("normal", new T.BufferAttribute(nor, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.setIndex(idx);
  const grp = new T.Group(); scene.add(grp);
  pair(g, dual(/* glsl */`uniform float uT; void main(){ float f=abs(dot(normalize(vN),normalize(uCam-vW))), p=fract(vU.x-uT*.22), pulse=smoothstep(.9,1.,p);
    vec3 c=mix(NEON*.8,vec3(1.,.15,.03)*1.5,pow(f,4.))*(.95+.05*sin(uT*47.)*sin(uT*3.))+vec3(1.,.22,.05)*pulse*2.2;
    gl_FragColor=vec4(c*smoothstep(.35,.9,vU.y)*mirror(),1.); }`, C, { side: T.DoubleSide, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), grp);
  const floor = new T.Mesh(new T.PlaneGeometry(26, 20).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: { ...C, uMir: { value: 0 } }, vertexShader: VERT, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
    fragmentShader: BASE + /* glsl */`uniform vec4 uL[${NL}]; void main(){ float s=0.; for(int i=0;i<${NL};i++){ vec3 L=uL[i].xyz-vW; float d2=dot(L,L); s+=uL[i].w*max(L.y,.05)/(d2*sqrt(d2)+.05); }
      gl_FragColor=vec4(NEON*s*.0085*(.5+.6*vno(vW.xz*vec2(3.,9.))+.3*vno(vW.xz*40.))*smoothstep(9.,1.5,length(vW.xz)),1.); }` }));
  floor.position.y = FLOOR; floor.renderOrder = 2; scene.add(floor);

  const P = new Float32Array(N * 3), V = new Float32Array(N), t = new T.Vector3(), n1 = new T.Vector3(), n2 = new T.Vector3(), up = new T.Vector3(0, 0, 1);
  let time = 0, smx = 0, smy = 0, parada = -1;
  const api = { scene, cam, look, n: L.length, pausa() { if (parada >= 0) els[parada].classList.remove("vis"); parada = -1; }, mx: 0, my: 0,
    update(dt, p, entra, sai) {
      time += dt; const f = clamp(p) * last, i = Math.min(last - 1, Math.floor(f)), x = ss(.28, .72, f - i), s = i + x, a = L[i], b = L[i + 1], wide = m.wide;
      smx += (api.mx - smx) * (1 - Math.exp(-dt * 4)); smy += (api.my - smy) * (1 - Math.exp(-dt * 4));
      for (let j = 0; j < N; j++) {
        const u = j / N, q = clamp(x * 1.7 - u * .7), e = q * q * (3 - 2 * q), w = Math.sin(e * Math.PI), o = j * 3;   /* a mudança corre pela linha, da ponta pro fim */
        P[o] = mix(a.P[o], b.P[o], e) + Math.sin(u * 23 + time * 2) * w * .16; P[o + 1] = mix(a.P[o + 1], b.P[o + 1], e) + Math.cos(u * 19 - time * 1.7) * w * .16; P[o + 2] = mix(a.P[o + 2], b.P[o + 2], e) + Math.sin(u * 13 + time) * w * .75;
        V[j] = Math.max(mix(a.V[j], b.V[j], e), w > .02 ? .0 : 0) * (u < entra * 1.02 ? 1 : 0);
      }
      for (let j = 0; j < N; j++) {
        const h = Math.max(0, j - 1) * 3, l = Math.min(N - 1, j + 1) * 3, o = j * 3; t.set(P[l] - P[h], P[l + 1] - P[h + 1], P[l + 2] - P[h + 2]).normalize(); n1.crossVectors(t, up); if (n1.lengthSq() < 1e-4) n1.set(1, 0, 0); n1.normalize(); n2.crossVectors(n1, t);
        for (let k = 0; k <= K; k++) { const c = k / K * TAU, cc = Math.cos(c), sn = Math.sin(c), v = (j * (K + 1) + k) * 3, r = .023; for (let d = 0; d < 3; d++) { const nn = n1.getComponent(d) * cc + n2.getComponent(d) * sn; nor[v + d] = nn; pos[v + d] = P[o + d] + nn * r; } uv[v / 3 * 2] = j / N; uv[v / 3 * 2 + 1] = V[j]; }
      }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.uv.needsUpdate = true;
      grp.rotation.y = -.3 + smx * .2 + Math.sin(time * .4) * .07 + Math.sin((s % 1) * Math.PI) * .5; grp.updateMatrixWorld();
      for (let j = 0; j < NL; j++) { const o = Math.floor((j + .5) / NL * N); luz[j].set(P[o * 3], P[o * 3 + 1], P[o * 3 + 2], 1).applyMatrix4(grp.matrixWorld); luz[j].w = V[o]; }
      cam.position.set(0, .12 + smy * .3, wide ? 7.4 : Math.max(8, 6.4 / (m.W / m.H))); cam.lookAt(0, 0, 0); m.frame(cam, 30, wide ? .2 : 0, wide ? 0 : .19);
      C.uCam.value.copy(cam.position); C.uT.value = time; look.time = time; look.gain = ss(0, .3, entra) * (1 - sai);
      const r = Math.round(f), ok = entra > .5 && sai < .3 && Math.abs(f - r) < .36 ? r : -1;
      if (ok !== parada) { if (parada >= 0) els[parada].classList.remove("vis"); if (ok >= 0) els[ok].classList.add("vis"); parada = ok; }
    } };
  return api;
}
