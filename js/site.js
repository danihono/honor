/* HONOR — orquestra: lê o scroll, escolhe a cena, passa a bola pro motor. */
import { Motor, measureMark, clamp, ss } from "./motor.js";
import { Hero, INICIO } from "./hero.js";
import { Pista } from "./pista.js";
import { Linha } from "./linha.js";
import { Tigre } from "./tigre.js";
import { Som } from "./som.js";

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;

/* ---------- vale com ou sem 3D ---------- */
const dlg = $("#filme"), fv = $("#filme video");
function abreFilme(el) { fv.src = el.dataset.video; fv.poster = el.dataset.tela; dlg.showModal(); fv.muted = false; fv.play().catch(() => {}); }
$$("[data-assistir]").forEach(b => b.onclick = () => abreFilme(b.closest(".it")));
$("#fecha").onclick = () => dlg.close(); dlg.addEventListener("close", () => { fv.pause(); fv.removeAttribute("src"); fv.load(); }); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });

/* citação: palavra por palavra */
const voz = $("#voz blockquote"); voz.innerHTML = ""; const palavras = voz.dataset.t.split(" ").map((w, i) => { const s = document.createElement("span"); s.textContent = w; if (i) voz.append(" "); voz.append(s); return s; });
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("vis"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px" }); $$(".rv").forEach(e => io.observe(e));
const porta = $("#porta"), batente = $(".batente"), menor = matchMedia("(prefers-reduced-motion: reduce)").matches;
function leve() {
  const vh = innerHeight, r = voz.getBoundingClientRect(), k = menor ? 1 : clamp((vh * .82 - r.top) / (r.height + vh * .28)), n = Math.round(k * palavras.length); palavras.forEach((s, i) => s.classList.toggle("ac", i < n));
  const t = batente.getBoundingClientRect(), o = $("#voz").getBoundingClientRect(); root.classList.toggle("claro", o.top < 50 && o.bottom > 50);
  if (!menor) batente.style.setProperty("--a", (.12 + .74 * ss(vh * .95, vh * .2, t.top)).toFixed(3));
}
addEventListener("scroll", leve, { passive: true }); addEventListener("resize", leve); leve();

/* a porta: abre conforme chega perto; clicar entra por ela */
$$("a.entra").forEach(a => a.addEventListener("click", e => { if (menor || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); porta.classList.add("entrando"); setTimeout(() => location.href = a.href, 720); }));
addEventListener("pageshow", () => porta.classList.remove("entrando"));

if (root.classList.contains("vivo")) try { liga(); } catch (e) { console.error(e); desliga(); }
function desliga() { root.classList.remove("vivo", "intro"); root.classList.add("on"); }

function liga() {
  const m = new Motor($("#gl")); measureMark($("#mark")); m.size();
  const hero = Hero(m), pista = Pista(m, $$("#projetos .st")), linha = Linha(m, $$("#processo .st")), tigre = Tigre(m, "assets/tela/tigre.webp"), som = Som($("#som"));
  window.heroOK = true;
  const S = { hero: $("#topo"), pista: $("#projetos"), linha: $("#processo"), tigre: $("#contato") }, flood = $("#flood"), caps = $$("#topo .cap"), WIN = [[-1, .09], [.17, .33], [.37, .56], [.6, .79]], shade = $("#topo .shade");
  const suave = { hero: 0, pista: 0, linha: 0, tigre: 0 };
  let last = 0, raf = 0, slow = 0, lit = false, down = null, hold = !!window.segura, cena = "", mouse = false;

  /* progresso de cada trecho preso: 0 quando encosta no topo, 1 quando solta */
  const prog = el => { const r = el.getBoundingClientRect(), len = r.height - innerHeight; return { p: clamp(-r.top / Math.max(1, len)), top: r.top, bot: r.bottom }; };

  function tick(dt) {
    const vh = innerHeight, G = {}; for (const k in S) G[k] = prog(S[k]);
    if (scrollY > 30) hero.skip();
    for (const k in S) { const d = G[k].p - suave[k]; suave[k] += Math.abs(d) > .3 ? d : d * (1 - Math.exp(-dt * 6)); if (Math.abs(d) < 1e-5) suave[k] = G[k].p; }
    const ph = suave.hero;
    let c = G.pista.top > 1 ? "hero" : G.linha.top > 1 ? "pista" : G.linha.bot > 0 ? "linha" : G.tigre.top < vh ? "tigre" : "";
    if (c === "pista" && ph < .97) c = "hero"; if (G.hero.bot > vh + 1) c = "hero";
    if (c !== cena) { cena = c; root.dataset.cena = c; if (c !== "pista") pista.pausa(); if (c !== "linha") linha.pausa(); }

    /* o laranja da hero cobre a tela e se abre na pista */
    const pp = G.pista.p * (G.pista.bot - G.pista.top - vh) / vh;             /* em alturas de tela */
    flood.style.opacity = c === "hero" ? ss(.93, .985, ph) : c === "pista" ? 1 - ss(0, .45, pp) : 0;
    root.classList.toggle("cheio", flood.style.opacity > .5);
    if (G.tigre.top < vh * 3) tigre.carrega();

    if (c === "hero") { hero.update(dt, ph); m.render(hero.scene, hero.cam, hero.look); som.vel(Math.abs(G.hero.p - ph) * 6); }
    else if (c === "pista") {
      const n = (S.pista.offsetHeight - vh) / vh, a = 1 / n, b = 1 - 1 / n, q = suave.pista;
      pista.update(dt, (q - a) / (b - a), ss(0, a, q), ss(b, 1, q)); m.render(pista.scene, pista.cam, pista.look); som.vel(Math.abs(pista.vel) / 2);
    } else if (c === "linha") { const n = (S.linha.offsetHeight - vh) / vh, a = .7 / n, b = 1 - .5 / n, q = suave.linha; linha.update(dt, (q - a) / (b - a), ss(0, a, q), ss(b, 1, q)); m.render(linha.scene, linha.cam, linha.look); som.vel(Math.abs(G.linha.p - q) * 12); }
    else if (c === "tigre") { tigre.update(dt, clamp((vh - G.tigre.top) / (vh * 1.55))); m.render(tigre.scene, tigre.cam, tigre.look); som.vel(0); }

    if (!lit && hero.clock > INICIO + (m.wide ? .55 : 1.15)) { lit = true; pista.aquece(); root.classList.remove("intro"); root.classList.add("on"); }
    caps.forEach((e, i) => e.classList.toggle("vis", lit && c === "hero" && ph >= WIN[i][0] && ph < WIN[i][1]));
    $("#cue").classList.toggle("vis", ph < .04 && hero.clock > INICIO + 2.4); shade.style.opacity = ph > .8 ? 1 - ss(.8, .9, ph) : "";
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); const real = (now - last) / 1000; last = now;
    slow = cena && real > .024 && real < .3 ? slow + 1 : Math.max(0, slow - 1.5); if (slow > 45 && m.q > .45) { m.q *= .8; slow = 0; m.size(); }
    tick(Math.min(.05, real));
  }
  const go = () => { cancelAnimationFrame(raf); if (!document.hidden && !hold) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  new ResizeObserver(() => m.size()).observe($("#gl")); addEventListener("visibilitychange", go); go();

  /* ir pra uma parada da pista */
  const vai = (i, behavior = "smooth") => { const vh = innerHeight, tot = S.pista.offsetHeight - vh; scrollTo({ top: S.pista.offsetTop + vh + (tot - 2 * vh) * i / (pista.n - 1), behavior }); };
  /* fichas: a lista de telões em texto, pra clicar ou andar com Tab */
  pista.st.forEach(q => { q.fichas.forEach((b, j) => b.onclick = () => pista.foca(q.foco === q.it[j] ? null : q.it[j])); q.el.querySelector(".todos").onclick = () => pista.foca(null); });
  addEventListener("keydown", e => { if (e.key === "Escape" && !dlg.open && cena === "pista") pista.foca(null); });
  $$("[data-parada]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); vai(+a.dataset.parada, "instant"); }));
  /* âncoras: chega já dentro da cena */
  $$('a[href="#processo"]').forEach(a => a.addEventListener("click", e => { e.preventDefault(); scrollTo({ top: S.linha.offsetTop + innerHeight * .75, behavior: "instant" }); }));

  addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; for (const s of [hero, pista, linha, tigre]) { s.mx = x; s.my = y; } if (cena === "pista") { const t = !e.target.closest("a,button,dialog") && pista.acerta(x, -y); pista.passa(t); document.body.style.cursor = t ? "pointer" : ""; } else if (document.body.style.cursor) document.body.style.cursor = ""; }
    if (hero.grab) { const d = (e.clientX - hero.grab.x) / innerWidth * 3.4; hero.drag += d; hero.dv = hero.dv * .6 + d / Math.max(.008, (e.timeStamp - hero.grab.t) / 1000) * .4; hero.grab = { x: e.clientX, t: e.timeStamp }; }
  });
  addEventListener("pointerdown", e => { if (e.target.closest("a,button,input,dialog")) return; if (cena === "hero" && lit) { hero.grab = { x: e.clientX, t: e.timeStamp }; hero.dv = 0; } });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => hero.grab = null);
  /* clicar num telão traz ele pra frente; clicar de novo abre o projeto; clicar fora volta pro paredão */
  addEventListener("click", e => { if (cena !== "pista" || e.target.closest("a,button,input,dialog")) return; const t = pista.acerta(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2);
    if (t && t === pista.foco()) t.el.querySelector("a,button")?.click(); else pista.foca(t); });
  $("#gl").addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(raf); desliga(); });
  $("#skip").onclick = () => hero.skip();
  if (location.hash && location.hash !== "#topo") hero.skip();

  /* só para conferência: para o relógio, posiciona e desenha um quadro */
  window.quadro = async (y, t, pre = 40) => { hold = true; cancelAnimationFrame(raf); scrollTo({ top: y, behavior: "instant" }); if (t != null) { hero.clock = Math.max(0, t - .1); for (let i = 0; i < 4; i++) tick(.03); return; } for (let i = 0; i < pre; i++) { tick(.05); if (i % 8 === 0) await new Promise(r => setTimeout(r, 25)); } };
  window.solta = () => { hold = false; go(); }; window.pista = pista;
}
