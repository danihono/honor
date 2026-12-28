/* HONOR — som, desligado por padrão. Tudo sintetizado: zumbido do neon + motor que sobe com a velocidade do scroll. */
export function Som(btn) {
  let ac, hum, eng, filt, out, on = false;
  function monta() {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    hum = ac.createGain(); hum.gain.value = .05; const hf = ac.createBiquadFilter(); hf.type = "bandpass"; hf.frequency.value = 480; hf.Q.value = .8; hum.connect(out); hf.connect(hum);
    for (const f of [120, 240.6]) { const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.connect(hf); o.start(); }
    filt = ac.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = 90; eng = ac.createGain(); eng.gain.value = 0; filt.connect(eng); eng.connect(out);
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let x = 0; for (let i = 0; i < d.length; i++) { x = (x + (Math.random() * 2 - 1) * .06) * .985; d[i] = x * 2.2; }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(filt); s.start();
    const o = ac.createOscillator(); o.type = "sawtooth"; o.frequency.value = 46; const og = ac.createGain(); og.gain.value = .25; o.connect(og); og.connect(filt); o.start(); api.o = o;
  }
  const api = { vel(v) { if (!on) return; const t = ac.currentTime; v = Math.min(1, v); eng.gain.setTargetAtTime(.12 + v * .75, t, .12); filt.frequency.setTargetAtTime(90 + v * 900, t, .12); api.o.frequency.setTargetAtTime(46 + v * 78, t, .15); } };
  btn.onclick = () => { try { if (!ac) monta(); on = !on; ac.resume(); out.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .25); btn.setAttribute("aria-pressed", on); btn.querySelector("span").textContent = on ? "Som ligado" : "Som"; } catch (e) { btn.hidden = true; } };
  document.addEventListener("visibilitychange", () => { if (ac && on) document.hidden ? ac.suspend() : ac.resume(); });
  return api;
}
