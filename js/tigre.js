/* HONOR — o tigre: a arte tigre.webp vira brasas (um ponto por pixel aceso) que se juntam com o scroll;
   quando assenta, a imagem inteira acende por baixo. */
import { T, clamp, ss, mix, loadImage } from "./motor.js";

export function Tigre(m, src) {
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .05, 30), look = {}, U = { uA: { value: 0 }, uT: { value: 0 }, uS: { value: 1 }, uMap: { value: null }, uM: { value: new T.Vector2() } };
  let ready = 0, time = 0, smx = 0, smy = 0; const grp = new T.Group(); scene.add(grp);
  const AR = 1280 / 720;
  async function carrega() {
    if (ready) return; ready = 1;
    try {
      const im = await loadImage(src), w = 336, h = 189, c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
      const px = x.getImageData(0, 0, w, h).data, pos = [], col = [], rnd = [];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = (j * w + i) * 4, l = Math.max(px[o], px[o + 1], px[o + 2]) / 255; if (l < .2 || Math.random() > l * 1.5) continue;
        pos.push((i / w - .5) * AR, .5 - j / h, (l - .5) * .05); col.push((px[o] / 255) ** 2.2, (px[o + 1] / 255) ** 2.2, (px[o + 2] / 255) ** 2.2); rnd.push(Math.random(), Math.random(), Math.random()); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("col", new T.Float32BufferAttribute(col, 3)); g.setAttribute("rnd", new T.Float32BufferAttribute(rnd, 3));
      const pt = new T.Points(g, new T.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending,
        vertexShader: /* glsl */`attribute vec3 col,rnd; uniform float uA,uT,uS; uniform vec2 uM; varying vec3 vC;
          void main(){ float d=rnd.x*.45+(.5-position.x*.45)*.12, t=clamp((uA-d)/.42,0.,1.); t=1.-pow(1.-t,3.);
            vec3 s=position+vec3(-1.5*rnd.y-.2,(rnd.z-.5)*1.3,(rnd.x-.3)*1.6); float a=uT*.5+rnd.z*6.28; s+=vec3(sin(a),cos(a*1.3),sin(a*.7))*.07;
            vec3 p=mix(s,position,t); p.y+=sin(t*3.1416)*(rnd.y-.5)*.5; p+=vec3(sin(uT*1.3+rnd.x*40.),cos(uT*1.1+rnd.y*40.),0.)*.0016;
            vec4 w=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*w; gl_PointSize=clamp(uS*(.5+rnd.y*.9)/-w.z*(1.+(1.-t)*1.4),1.,14.);
            vC=mix(vec3(1.,.1,.015)*.9,col*1.5,t)*mix(.35+.65*step(.75,rnd.z),1.,t)*smoothstep(0.,.12,uA); }`,
        fragmentShader: "varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC*1.6*smoothstep(.5,.1,d),.5);}" }));
      pt.frustumCulled = false;
      const t = new T.Texture(im); t.flipY = false; t.needsUpdate = true; U.uMap.value = t;
      const pl = new T.Mesh(new T.PlaneGeometry(AR, 1), new T.ShaderMaterial({ uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: T.AdditiveBlending, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform sampler2D uMap;uniform float uA,uT;varying vec2 v;void main(){vec3 c=pow(texture2D(uMap,vec2(v.x,1.-v.y)).rgb,vec3(2.2));c=max(c-.004,0.);
          float e=smoothstep(0.,.06,v.x)*smoothstep(1.,.95,v.x)*smoothstep(0.,.08,v.y)*smoothstep(1.,.92,v.y);gl_FragColor=vec4(c*(1.25+.12*sin(uT*2.1))*e*smoothstep(.72,1.05,uA),.5);}` }));
      pl.position.z = -.01; grp.add(pl, pt); ready = 2;
    } catch (e) { ready = 0; }
  }
  const api = { scene, cam, look, mx: 0, my: 0, carrega,
    update(dt, p) {
      time += dt; smx += (api.mx - smx) * (1 - Math.exp(-dt * 3)); smy += (api.my - smy) * (1 - Math.exp(-dt * 3));
      const ar = m.W / m.H, wide = m.wide; U.uT.value = time; U.uA.value = p * 1.12;
      const k = wide ? Math.max(1, ar / AR) : .72; grp.scale.setScalar(k); grp.position.set(wide ? 0 : -.27 * AR * k, wide ? 0 : .17, 0); grp.rotation.set(smy * .05, smx * .09, 0);
      const z = .5 / Math.tan(15 * Math.PI / 180) * (1.12 - .12 * ss(0, 1, p)); cam.position.set(smx * .03, 0, z); cam.lookAt(0, 0, 0); m.frame(cam, 30, 0, 0);
      U.uS.value = m.H * m.d * .0098 * k; look.time = time; look.gain = 1; look.flash = 0;
    } };
  return api;
}
