/* Portfólio do Daniel: a mesa em 3D.
   A luz foi gravada no Blender em dois grupos (noite e luminária); aqui eles só são somados, por isso dá para acender e apagar.
   Coordenadas em metros: x para a direita, y para cima, z para quem olha. */
import { Motor, T, clamp, ss, mix } from "./motor.js";

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], root = document.documentElement;

/* ---------- vale com ou sem 3D ---------- */
const dlg = $("#filme"), fv = $("#filme video");
function abreFilme(li) { fv.src = li.dataset.video; fv.poster = li.dataset.tela; dlg.showModal(); fv.muted = false; fv.play().catch(() => {}); }
$$("#lista [data-assistir]").forEach(b => b.onclick = () => abreFilme(b.closest("li")));
$("#fecha").onclick = () => dlg.close(); dlg.addEventListener("close", () => { fv.pause(); fv.removeAttribute("src"); fv.load(); }); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
const clara = () => root.classList.toggle("claro", $("#lista").getBoundingClientRect().top < 60 && $("footer").getBoundingClientRect().top > 60);
addEventListener("scroll", clara, { passive: true }); clara();

function desliga() { root.classList.remove("vivo", "intro"); clara(); }
if (root.classList.contains("vivo")) liga().catch(e => { console.error(e); desliga(); });

async function liga() {
  const Q = "assets/quarto/", m = new Motor($("#gl")), R = m.R, scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .05, 20);
  const grande = Math.max(screen.width, screen.height) * (devicePixelRatio || 1) > 1700 && R.capabilities.maxTextureSize >= 4096 && innerWidth > 820, suf = grande ? "" : "-m";
  const img = u => new Promise((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = no; i.src = u; });
  const tex = i => { const t = new T.Texture(i); t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 8; t.flipY = true; t.needsUpdate = true; return t; };
  const bin = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.arrayBuffer(); });
  const [J, bS, bO, bP, ...luz] = await Promise.all([fetch(Q + "quarto.json").then(r => r.json()), bin(Q + "sala.bin"), bin(Q + "obj.bin"), bin(Q + "papel.bin"), ...["noite-sala", "lamp-sala", "noite-obj", "lamp-obj"].map(n => img(Q + n + suf + ".webp").then(tex))]);
  luz.forEach(t => R.initTexture(t));

  /* ---------- geometria: posição em 16 bits, uv da luz e (nos papéis) uv do desenho ---------- */
  const geo = (b, d) => { const g = new T.BufferGeometry(), p = new Uint16Array(b, 0, d.n * 3), pos = new Float32Array(d.n * 3), o1 = d.n * 6, o2 = o1 + d.n * d.u * 2; for (let i = 0; i < p.length; i++) pos[i] = d.mn[i % 3] + p[i] / 65535 * (d.mx[i % 3] - d.mn[i % 3]);
    const u = new Uint16Array(b.slice(o1, o2)), uv = new Uint16Array(d.n * 2), u2 = new Uint16Array(d.n * 2); for (let i = 0; i < d.n; i++) { uv[i * 2] = u[i * d.u]; uv[i * 2 + 1] = u[i * d.u + 1]; if (d.u > 2) { u2[i * 2] = u[i * d.u + 2]; u2[i * 2 + 1] = u[i * d.u + 3]; } }
    g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setAttribute("uv", new T.BufferAttribute(uv, 2, true)); if (d.u > 2) g.setAttribute("uv2", new T.BufferAttribute(u2, 2, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(b.slice(o2)), 1)); return g; };
  const U = { kN: { value: new T.Color(0, 0, 0) }, kL: { value: 0 }, breu: { value: 0 }, uT: { value: 0 } };
  const LUZ = `uniform sampler2D tN,tL;uniform vec3 kN;uniform float kL,breu;vec3 abre(sampler2D t,vec2 u){vec3 c=texture2D(t,u).rgb;return c*c*c*${J.escala.toFixed(1)};}vec3 noite(vec2 u){vec3 c=abre(tN,u);return kN*mix(c,min(c,c.b*vec3(.95,1.15,1.)),breu);}`;
  const assado = (n, l, extra = {}, frag) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { ...U, tN: { value: n }, tL: { value: l }, ...extra }, vertexShader: `${extra.tP ? "attribute vec2 uvP;" : ""}varying vec2 v,v2;void main(){v=uv;v2=${extra.tP ? "uvP" : "uv"};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: "varying vec2 v,v2;" + LUZ + (frag || "void main(){gl_FragColor=vec4(noite(v)+kL*abre(tL,v),0.);}") });
  scene.add(new T.Mesh(geo(bS, J.sala), assado(luz[0], luz[1])), new T.Mesh(geo(bO, J.obj), assado(luz[2], luz[3])));

  /* ---------- papéis da parede: escritos aqui, iluminados pela luz gravada ---------- */
  const folha = document.createElement("canvas"), pt = new T.CanvasTexture(folha); folha.width = 1536; folha.height = 1024; pt.anisotropy = 8;
  const gP = geo(bP, J.papel); /* cada papel usa um pedaço da folha, na ordem em que foi exportado */
  { const p = gP.attributes.position, u = gP.attributes.uv2, C = [[.17, 1.665], [.42, 1.735], [.6, 1.725], [.425, 1.555], [.605, 1.545]], Rr = [[0, 0, .5, 1], [.5, .5, .25, .5], [.75, .5, .25, .5], [.5, 0, .25, .5], [.75, 0, .25, .5]], a = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { let k = 0, d = 9; C.forEach((c, j) => { const e = Math.max(Math.abs(p.getX(i) - c[0]) / (j ? .075 : .125), Math.abs(p.getY(i) - c[1]) / (j ? .075 : .1525)); if (e < d) { d = e; k = j; } }); const r = Rr[k]; a[i * 2] = r[0] + u.getX(i) * r[2]; a[i * 2 + 1] = r[1] + u.getY(i) * r[3]; }
    gP.setAttribute("uvP", new T.BufferAttribute(a, 2)); }
  async function escreve() {
    const c = folha.getContext("2d"); c.fillStyle = "#f3eee2"; c.fillRect(0, 0, 1536, 1024);
    await Promise.race([Promise.all(["700 90px Caveat", "600 60px Caveat"].map(f => document.fonts.load(f, "ãç"))), new Promise(r => setTimeout(r, 3000))]).catch(() => {});
    const f = await img("assets/daniel.jpg"); c.drawImage(f, 172, 40, 468, 520, 62, 66, 644, 716); c.fillStyle = "#23201b"; c.textAlign = "center"; c.font = "700 120px Caveat"; c.fillText("Eu mesmo", 384, 922);
    [["#f7c948", "HONOR", "meu estúdio", "de hoje em dia"], ["#ff8a4c", "Follow Advisor", "engenheiro de software", "desde ago/2025"], ["#e9e2d0", "Faculdade", "Engenharia", "de Software"], ["#8fc7b5", "No ar!", "App Store", "e Google Play"]].forEach((n, i) => {
      const x = 768 + i % 2 * 384, y = (i >> 1) * 512; c.fillStyle = n[0]; c.fillRect(x, y, 384, 512); c.save(); c.translate(x + 192, y); c.scale(1, 512 / 384); c.fillStyle = "#221d17"; c.font = `700 ${n[1].length > 9 ? 66 : 84}px Caveat`; c.fillText(n[1], 0, 150); c.font = "600 47px Caveat"; c.fillText(n[2], 0, 222, 350); c.fillText(n[3], 0, 276, 350); c.restore(); });
    pt.needsUpdate = true;
  }
  scene.add(new T.Mesh(gP, assado(luz[2], luz[3], { tP: { value: pt } }, "uniform sampler2D tP;void main(){vec3 p=pow(texture2D(tP,v2).rgb,vec3(2.2));gl_FragColor=vec4((noite(v)+kL*abre(tL,v))/vec3(.72,.66,.54)*p,0.);}")));

  /* ---------- o que tem luz própria ---------- */
  const aceso = (cor, k) => new T.ShaderMaterial({ uniforms: { ...U, k }, vertexShader: "varying vec3 n,p;void main(){n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);p=q.xyz;gl_Position=projectionMatrix*q;}", fragmentShader: `varying vec3 n,p;uniform float k;void main(){float f=abs(dot(normalize(n),normalize(p)));gl_FragColor=vec4(mix(vec3(${cor}),vec3(4.2,2.1,1.05),pow(f,3.)*.8)*k,1.);}` });
  const uNeon = { value: 0 }, uBulbo = { value: 0 };
  const curva = new T.CatmullRomCurve3(J.marca.map(([a, b]) => new T.Vector3(J.neon[0] + a * J.neon[2], J.neon[1] + b * J.neon[2], .035)), true);
  scene.add(new T.Mesh(new T.TubeGeometry(curva, 360, .0085, 10, true), aceso("2.2,.34,.04", uNeon)));
  const bulbo = new T.Mesh(new T.SphereGeometry(.024, 20, 14), aceso("3.4,2.2,1.15", uBulbo)); bulbo.position.fromArray(J.bulbo); scene.add(bulbo);

  /* telas: cada uma troca de imagem com uma passada de luz; a TV tem chiado de tubo */
  const vazio = new T.DataTexture(new Uint8Array([8, 9, 10, 255]), 1, 1); vazio.needsUpdate = true; const cache = {};
  const carrega = u => cache[u] ||= img(u).then(i => { const t = tex(i); t.userData.a = i.width / i.height; R.initTexture(t); return t; });
  function tela(n, tv) {
    const q = J.telas[n], g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array(q.flat()), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const V = q.map(p => new T.Vector3(...p)), A = V[0].distanceTo(V[1]) / V[0].distanceTo(V[3]), u = { a: { value: vazio }, b: { value: vazio }, ra: { value: 1 }, rb: { value: 1 }, m: { value: 1 }, liga: { value: 0 }, uT: U.uT };
    const mat = new T.ShaderMaterial({ uniforms: u, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec2 v;uniform sampler2D a,b;uniform float ra,rb,m,liga,uT;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}
      vec3 L(sampler2D t,float r,vec2 u){u-=.5;${tv ? "if(r>1.)u.y*=r;else u.x/=r;" : "if(r>1.)u.x/=r;else u.y*=r;"}u+=.5;vec3 c=pow(texture2D(t,u).rgb,vec3(2.2));return c*step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);}
      void main(){vec2 u=v;${tv ? "vec2 q=u-.5;u=.5+q*(1.+dot(q,q)*.13);" : ""}float k=smoothstep(0.,1.,m*1.3-(1.-u.y)*.3);vec3 c=mix(L(a,ra,u),L(b,rb,u),k);c+=vec3(1.,.35,.08)*.5*k*(1.-k);
      ${tv ? "float s=m<1.?1.-m:0.;c=mix(c,vec3(h(floor(u*vec2(220.,150.))+fract(uT*7.)))*.55,smoothstep(.0,.5,s));c*=.86+.2*sin(u.y*600.);c*=1.25*smoothstep(.0,.03,u.x)*smoothstep(1.,.97,u.x)*smoothstep(.0,.04,u.y)*smoothstep(1.,.96,u.y);c+=vec3(.012,.03,.026);vec2 e=abs(v-.5)-vec2(.5-.07,.5-.105);float d=length(max(e/vec2(1.,1.5),0.))-.07;c*=smoothstep(.004,-.004,d);" : ""}
      gl_FragColor=vec4(c*liga*1.05,.35);}` });
    const me = new T.Mesh(g, mat); scene.add(me); const o = { u, me, A, alvo: null, dur: .7,
      poe(t, r) { if (o.alvo === t) return; u.a.value = u.b.value; u.ra.value = u.rb.value; u.b.value = t; u.rb.value = r / A; o.alvo = t; u.m.value = 0; }, passo(dt) { u.m.value = Math.min(1, u.m.value + dt / o.dur); } };
    return o;
  }
  const mon = tela("mon"), tv = tela("tv", true), fones = [tela("fone0"), tela("fone1"), tela("fone2")], telas = [mon, tv, ...fones];

  /* ---------- os três painéis: a lista lá embaixo é a fonte de tudo ---------- */
  const P = {}; let video = null, vtex = null;
  $$(".painel[data-de]").forEach(el => { const de = el.dataset.de, it = $$("#" + de + " > li"), p = P[de] = { el, it, i: -1, ir(i, mao) {
      i = (i + it.length) % it.length; if (mao) p.mao = true; if (i === p.i) return; p.i = i; const l = it[i], q = $(".qual", el); q.classList.remove("troca"); void q.offsetWidth; q.classList.add("troca");
      $("h3", el).textContent = l.dataset.nome; $(".seg", el).innerHTML = $(".seg", l).innerHTML; $(".txt", el).textContent = $("div > p:last-child", l).textContent; $(".qual .ir", el).innerHTML = $(".ir", l).innerHTML; $(".conta", el).textContent = `${i + 1} de ${it.length}`;
      const as = $(".qual [data-assistir]", el); if (as) as.onclick = () => abreFilme(l); mostra(de, l); } };
    $(".ant", el).onclick = () => p.ir(p.i - 1, 1); $(".prox", el).onclick = () => p.ir(p.i + 1, 1); });
  let pedido = 0;
  function mostra(de, l) {
    const d = l.dataset;
    if (de === "sites") carrega(d.tela).then(t => { if (P.sites.it[P.sites.i] === l) mon.poe(t, t.userData.a); });
    else if (de === "apps") { const s = d.telas.split(","); [s[0], d.tela, s[1]].forEach((u, k) => carrega(u).then(t => { if (P.apps.it[P.apps.i] === l) setTimeout(() => fones[k].poe(t, t.userData.a), k * 90); })); }
    else { const n = ++pedido; if (video) { video.pause(); video.removeAttribute("src"); video.load(); video = null; }
      carrega(d.tela).then(t => { if (n === pedido) tv.poe(t, t.userData.a); }); tocaTV(); }
  }
  function tocaTV() { /* o vídeo só baixa quando a pessoa chega perto da TV */
    const l = P.videos.it[P.videos.i], perto = parada === 3 && !document.hidden && !dlg.open; if (!l) return;
    if (!perto) { video?.pause(); return; } if (video) { video.play().catch(() => {}); return; } if (!l.dataset.video) return;
    const v = video = document.createElement("video"), n = pedido; v.muted = v.loop = v.playsInline = true; v.preload = "auto"; v.src = l.dataset.video; if (l.dataset.inicio) v.currentTime = +l.dataset.inicio;
    v.addEventListener("playing", () => { if (n !== pedido || v !== video) return; vtex?.dispose(); vtex = new T.VideoTexture(v); vtex.minFilter = T.LinearFilter; vtex.generateMipmaps = false; tv.poe(vtex, v.videoWidth / v.videoHeight); }, { once: true }); v.play().catch(() => {});
  }
  dlg.addEventListener("close", () => tocaTV()); addEventListener("visibilitychange", () => tocaTV());

  /* ---------- câmera: cada parada diz o que enquadrar e de que lado olhar ---------- */
  const PAR = [ /* centro, largura, altura, direção, quanto do quadro ocupa (larg, alt), lado; no celular: larg, alt, sobe */
    { c: [.03, 1.72, 0], w: 2.55, h: 1.98, d: [0, .01, 1], f: [.86, .915], s: -.085, y: -.012, m: [1.2, .74, .165], mx: -.2 },
    { c: [0, 1.12, .25], w: .78, h: .47, d: [-.10, .07, 1], f: [.56, .66], s: .18, m: [.93, .5, .2] },
    { c: [.6, .92, .4], w: .40, h: .25, d: [.03, .24, 1], f: [.52, .70], s: -.19, m: [.92, .46, .2] },
    { c: [-.83, .995, .42], w: .58, h: .42, d: [.13, .06, 1], f: [.50, .72], s: .20, m: [.92, .46, .2] },
    { c: [.385, 1.645, 0], w: .64, h: .36, d: [-.09, -.03, 1], f: [.52, .66], s: .19, m: [.94, .46, .2] },
    { c: [.03, 1.72, 0], w: 2.55, h: 1.98, d: [0, .01, 1], f: [.86, .915], s: -.085, y: -.012, m: [1.2, .74, .165], mx: -.2 } ];
  const FOV = 30, tg = Math.tan(FOV * Math.PI / 360), n = PAR.length, v3 = a => new T.Vector3(...a);
  function pose(i) { const p = PAR[i], A = m.W / m.H, w = m.wide, fx = w ? p.f[0] : p.m[0], fy = w ? p.f[1] : p.m[1], d = Math.max(p.h / fy / 2 / tg, p.w / fx / 2 / tg / A); const c = v3(p.c); if (!w && p.mx) c.x += p.mx; return { c, e: c.clone().addScaledVector(v3(p.d).normalize(), d), s: w ? p.s * Math.min(1, (A - 1) / .5) : 0, y: w ? p.y || 0 : p.m[2] }; }
  const mesa = $("#mesa"), secs = $$(".pin > .st"); let parada = -1, suave = 0, relogio = 0, luzOn = true, kL = 0, breu = 0, gx = 0, gy = 0, mx = 0, my = 0, pega = null, dx = 0, dy = 0, flick = 9, lit = false, hold = !!window.segura, raf = 0, last = 0, lento = 0, ocioso = 0;
  const vai = (i, b = "smooth") => scrollTo({ top: mesa.offsetTop + (mesa.offsetHeight - innerHeight) * i / (n - 1), behavior: b });
  const PISCA = [[0, .07, .7], [.16, .2, .35], [.34, .42, .9], [.5, 99, 1]], INI = 2.1;

  function luzes(dt, q) {
    const quer = luzOn; if (relogio > INI && quer !== luzes.q) { luzes.q = quer; flick = quer ? 0 : 9; if (!quer) kL = 0; }
    flick += dt; if (quer && relogio > INI) { const b = PISCA.find(b => flick >= b[0] && flick < b[1]); kL = b ? b[2] : 0; }
    const noite = ss(.35, 2, relogio); U.kL.value = kL * J.kL; breu += ((luzOn ? 0 : 1) - breu) * (1 - Math.exp(-dt * 13));
    /* luz apagada: neon morto, sobra só o azul da janela e o brilho das telas */
    const g = noite * J.kN * (1 - .25 * kL); U.breu.value = breu; U.kN.value.setRGB(g * mix(1, .42, breu), g * mix(1, .46, breu), g * mix(1, .6, breu)); uNeon.value = noite * mix(1, .006, breu); uBulbo.value = kL; for (const t of telas) t.u.liga.value = ss(.5, 1.2, relogio);
  }
  function tick(dt) {
    if (scrollY > 40 && relogio < INI) relogio = INI; relogio += dt; U.uT.value += dt;
    const p = clamp((scrollY - mesa.offsetTop) / (mesa.offsetHeight - innerHeight)) * (n - 1), i0 = Math.min(n - 2, Math.floor(p)), alvo = i0 + ss(.22, .78, p - i0), d = alvo - suave; suave += Math.abs(d) > 2.5 ? d : d * (1 - Math.exp(-dt * 5.5)); if (Math.abs(d) < 1e-4) suave = alvo;
    luzes(dt, suave);
    if (!lit && relogio > INI + .75) { lit = true; root.classList.remove("intro"); root.classList.add("on"); }
    const i = Math.min(n - 2, Math.floor(suave)), f = suave - i, a = pose(i), b = pose(i + 1), perto = Math.round(suave);
    /* de um objeto para outro a câmera recua um pouco, como quem levanta a cabeça */
    const e = a.e.clone().lerp(b.e, f), c = a.c.clone().lerp(b.c, f), arco = Math.sin(f * Math.PI) * (i > 0 && i < n - 2 ? .32 : 0); e.z += arco; e.y += arco * .25;
    gx += (mx - gx) * (1 - Math.exp(-dt * 4)); gy += (my - gy) * (1 - Math.exp(-dt * 4)); if (!pega) { dx *= Math.exp(-dt * 2.2); dy *= Math.exp(-dt * 2.2); }
    const D = e.distanceTo(c), ent = 1 - ss(0, 3.2, relogio); e.x += D * (gx * .05 + dx); e.y = Math.max(.86, e.y + D * (-gy * .03 + dy)); e.z -= ent * .5;
    cam.position.copy(e); cam.lookAt(c); m.frame(cam, FOV, mix(a.s, b.s, f), mix(a.y, b.y, f));
    const pr = lit && Math.abs(suave - perto) < .22 ? perto : -1;
    if (pr !== parada) { parada = pr; root.dataset.parada = pr; secs.forEach((s, k) => s.classList.toggle("vis", k === pr)); ocioso = 0; tocaTV(); }
    for (const t of telas) t.passo(dt);
    /* enquanto ninguém mexe, o monitor vai passando os sites */
    ocioso += dt; if (ocioso > 4.2 && relogio > 3 && !P.sites.mao && P.sites.i >= 0 && (parada === 0 || parada === 1 || parada === 5)) { ocioso = 0; P.sites.ir(P.sites.i + 1); }
    $("#cue").classList.toggle("vis", lit && parada === 0 && relogio > 4.5);
    m.render(scene, cam, { time: U.uT.value, gain: 1 });
  }
  function frame(now) { raf = requestAnimationFrame(frame); const real = (now - last) / 1000; last = now; if (mesa.getBoundingClientRect().bottom < 0) return; lento = real > .024 && real < .3 ? lento + 1 : Math.max(0, lento - 1.5); if (lento > 45 && m.q > .5) { m.q *= .8; lento = 0; m.size(); } tick(Math.min(.05, real)); }
  const go = () => { cancelAnimationFrame(raf); if (!document.hidden && !hold) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  /* ---------- mexer nas coisas ---------- */
  const app = nome => P.apps.ir(P.apps.it.findIndex(l => l.dataset.nome === nome), 1), vid = nome => P.videos.ir(P.videos.it.findIndex(l => l.dataset.nome === nome), 1);
  const abre = de => { const b = $(".qual .ir a, .qual .ir button", P[de].el); b?.click(); };
  const COISAS = [ /* nome, caixa (centro, tamanho), dica, o que faz */
    [[0, 1.13, .25], [.78, .47, .05], () => parada === 1 ? "Abrir este site" : "Sites", () => parada === 1 ? abre("sites") : vai(1)],
    [[.6, .9, .4], [.40, .25, .08], () => parada === 2 ? "" : "Apps", () => parada !== 2 && vai(2)],
    [[-.83, 1.02, .27], [.56, .40, .32], () => parada === 3 ? "Assistir com som" : "Vídeos", () => parada === 3 ? abre("videos") : vai(3)],
    [[.385, 1.645, .01], [.62, .36, .02], () => parada === 4 ? "" : "Quem sou eu", () => parada !== 4 && vai(4)],
    [[.96, 1.2, .24], [.28, .62, .2], () => luzOn ? "Apagar a luz" : "Acender a luz", () => troca()],
    [[J.neon[0], J.neon[1], .04], [.55, .64, .04], () => "HONOR, meu estúdio", () => location.href = "./"],
    [[-.565, 1.87, .11], [.2, .26, .2], () => "Partiu, app de viagens", () => { app("Partiu"); vai(2); }],
    [[-.785, 1.82, .105], [.18, .18, .18], () => "Bolão, app de palpites", () => { app("Bolão"); vai(2); }],
    [[-.385, 1.82, .115], [.17, .19, .1], () => "O caminho do pH", () => { vid("O caminho do pH"); vai(3); }],
    [[1.13, 1.5, .03], [.14, .8, .05], () => "App da Level, Jiu-Jitsu", () => { app("App da Level"); vai(2); }] ];
  const caixas = COISAS.map((o, i) => { const b = new T.Mesh(new T.BoxGeometry(...o[1])); b.position.set(...o[0]); b.updateMatrixWorld(); b.userData.i = i; return b; }), raio = new T.Raycaster(), dica = $("#dica");
  const acerta = (x, y) => { cam.updateMatrixWorld(); raio.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), cam); const h = raio.intersectObjects(caixas)[0]; return h ? COISAS[h.object.userData.i] : null; };
  const livre = e => lit && mesa.getBoundingClientRect().bottom > e.clientY && !e.target.closest("a,button,dialog,.qual,.passa");
  let ac; const clique = () => { try { ac ||= new AudioContext(); const t = ac.currentTime, b = ac.createBuffer(1, 900, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 900; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 90); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = .22; s.connect(g).connect(ac.destination); s.start(t); } catch {} };
  const troca = () => { luzOn = !luzOn; clique(); const b = $("#luz"); b.setAttribute("aria-pressed", luzOn); b.textContent = luzOn ? "Apagar a luz" : "Acender a luz"; };
  $("#luz").onclick = troca; $("#skip").onclick = () => relogio = Math.max(relogio, INI);
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; const o = livre(e) && !pega?.andou && acerta(e.clientX, e.clientY), t = o && o[2](); dica.textContent = t || dica.textContent; dica.classList.toggle("vis", !!t); dica.style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - dica.offsetWidth - 14)}px,${e.clientY - 14}px)`; document.body.style.cursor = t ? "pointer" : ""; }
    if (pega) { const x = (e.clientX - pega.x) / innerWidth, y = (e.clientY - pega.y) / innerHeight; if (Math.hypot(e.clientX - pega.x, e.clientY - pega.y) > 7) pega.andou = true; dx = clamp(pega.dx - x * .7, -.42, .42); if (e.pointerType === "mouse") dy = clamp(pega.dy + y * .4, -.12, .25); } });
  addEventListener("pointerdown", e => { if (livre(e)) pega = { x: e.clientX, y: e.clientY, dx, dy, andou: false }; });
  addEventListener("pointerup", e => { const p = pega; pega = null; if (p && !p.andou && livre(e)) acerta(e.clientX, e.clientY)?.[3](); }); addEventListener("pointercancel", () => pega = null);
  addEventListener("keydown", e => { const p = [0, P.sites, P.apps, P.videos][parada]; if (p && !dlg.open && (e.key === "ArrowRight" || e.key === "ArrowLeft")) p.ir(p.i + (e.key === "ArrowRight" ? 1 : -1), 1); });
  $("#gl").addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(raf); desliga(); });

  m.size(); new ResizeObserver(() => m.size()).observe($("#gl")); addEventListener("visibilitychange", go);
  escreve(); P.sites.ir(0); P.apps.ir(0); P.videos.ir(1); window.quartoOK = true; root.classList.add("pronto");
  if (scrollY > 40 || location.hash === "#lista") relogio = INI; go();
  /* só para conferência */
  window.quarto = { vai, app, vid, P, async quadro(i, t = 9, luz = true) { hold = true; cancelAnimationFrame(raf); luzOn = luz; vai(i, "instant"); await new Promise(r => setTimeout(r, 60)); suave = i; relogio = t; if (t > INI + 1) { flick = 5; luzes.q = undefined; } for (let k = 0; k < 3; k++) { tick(t > INI + 1 ? .6 : .001); await new Promise(r => setTimeout(r, 150)); } }, solta() { hold = false; go(); }, get parada() { return parada; } };
}
