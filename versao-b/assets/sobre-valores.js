// Página Sobre, "Nossos valores": cartela de cápsulas em three.js, no nível de detalhe do celular da home.
// Cada alvéolo é um valor; escolher um deles desliza a cartela e a luz até ele. Flutua sozinha enquanto está na tela; fora dela não desenha nada.
const sec = document.querySelector('.val-sec'), caixa = sec?.querySelector('.val-cena'), abas = sec ? [...sec.querySelectorAll('.val-lista button')] : [];
const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches, retrato = matchMedia('(max-width: 860px)'), TAU = Math.PI * 2;
let ativo = 0, acorda = () => {};
const escolhe = (i) => { ativo = i; abas.forEach((b, k) => b.setAttribute('aria-expanded', k === i)); acorda(); };
if (sec) { abas.forEach((b, i) => b.addEventListener('click', () => escolhe(i))); sec.classList.add('viva'); escolhe(0); }

async function monta() {
  const THREE = await import('./vendor/three.module.min.js'), F = '"Instrument Sans", system-ui, sans-serif';
  await document.fonts.load(`600 40px ${F}`).catch(() => {});
  const renderer = new THREE.WebGLRenderer({ antialias: false }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setClearColor(0x000000);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 3, 60), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  let env;
  /* estúdio: caixas de luz grandes com degradê; o alumínio vive do que reflete */
  { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const q = c.getContext('2d'), v = q.createLinearGradient(0, 0, 0, 1024);
    [[0, '#3b4349'], [0.35, '#171b1e'], [0.6, '#08090a'], [1, '#020203']].forEach(([p, x]) => v.addColorStop(p, x)); q.fillStyle = v; q.fillRect(0, 0, 2048, 1024);
    const caixaLuz = (x, y, w, h, cor, borrao, dir) => { q.filter = `blur(${borrao}px)`; const g = dir ? q.createLinearGradient(x, 0, x + w, 0) : q.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cor); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(x, y, w, h); q.filter = 'none'; };
    caixaLuz(1130, 20, 210, 330, '#ffffff', 12, true); caixaLuz(1395, 10, 46, 360, '#dfe6ea', 7, false); caixaLuz(1500, 60, 260, 380, '#aeb8be', 20, true); caixaLuz(700, 90, 190, 420, '#ffffff', 6, false); caixaLuz(930, 40, 46, 470, '#ffffff', 4, false); caixaLuz(260, 250, 300, 260, '#4d6f80', 30, false); caixaLuz(1820, 200, 90, 400, '#dfe8ed', 8, false);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const pm = new THREE.PMREMGenerator(renderer); env = cena.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); }

  /* medidas: 2 colunas x 3 linhas, com faixa da marca em cima */
  const LG = 3.8, AL = 4.06, CY = -0.33, ALT_TEX = 4.7, CY_TEX = -0.65, PE = CY - AL / 2, RC = 0.2, CX = 0.9, LIN = [0.8, -0.32, -1.44], ME = 0.39, RA = 0.38, ALT = 0.56, RP = 0.258;
  const ALV = [0, 1, 2, 3, 4, 5].map((i) => V3(i % 2 ? CX : -CX, LIN[Math.floor(i / 2)], 0));
  let sem = 5; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const contorno = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI); return s; };

  /* folha de alumínio: cor, relevo da selagem e brilho já vêm prontos (3d/cartela/texturas.mjs) */
  const [iCor, iNor, iRug, iPal] = await Promise.all(['cor', 'relevo', 'brilho', 'palco'].map((n) => new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' }).loadAsync(`img/cartela/${n}.webp?v=11`)));
  const tex = (c, cor) => { const t = new THREE.CanvasTexture(c); if (c instanceof ImageBitmap) t.flipY = false; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (cor) t.colorSpace = THREE.SRGBColorSpace; return t; }, tRug = tex(iRug);
  const folha = new THREE.MeshPhysicalMaterial({ map: tex(iCor, true), normalMap: tex(iNor), normalScale: new THREE.Vector2(0.75, 0.75), roughnessMap: tRug, metalnessMap: tRug, metalness: 1, roughness: 0.55, clearcoat: 0.5, clearcoatMap: tRug, clearcoatRoughness: 0.1, envMap: env });

  folha.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, vec3(0.006) + outgoingLight * 0.07, 1.0 - smoothstep(0.02, 0.45, metalnessFactor));\n#include <opaque_fragment>'); }; // tinta preta fosca
  const cartela = new THREE.Group(); cena.add(cartela);
  { const g = new THREE.ShapeGeometry(contorno(LG, AL, RC), 24), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / LG + 0.5, (p.getY(i) + CY - CY_TEX) / ALT_TEX + 0.5); const m = new THREE.Mesh(g, folha); m.receiveShadow = true; m.position.y = CY; cartela.add(m);
    const b = new THREE.Mesh(new THREE.ExtrudeGeometry(contorno(LG - 0.012, AL - 0.012, RC), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.009, bevelSize: 0.009, bevelSegments: 4, curveSegments: 24 }), new THREE.MeshPhysicalMaterial({ color: 0xc9d2d7, metalness: 0.55, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 })); b.position.set(0, CY, -0.03); cartela.add(b); }

  /* alvéolo de PVC: cúpula de parede quase reta, topo abaulado e aba arredondada na base */
  const alveolo = (() => { const perfil = [[0, 1]]; for (let i = 1; i <= 34; i++) { const a = i / 34 * Math.PI / 2; perfil.push([Math.pow(Math.sin(a), 0.62) * 0.985, Math.pow(Math.cos(a), 0.62) * 0.94 + 0.06 * (1 - Math.pow(Math.sin(a), 2))]); } const pf = perfil.map(([d, h]) => [d * RA, 0.02 + h * (ALT - 0.02)]); for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pf.push([RA * 0.985 + 0.03 * (1 - Math.cos(a)), 0.024 - 0.02 * Math.sin(a)]); }
    const NT = 120, pos = [], ix = [], L = NT + 1; for (const [d, z] of pf) for (let j = 0; j <= NT; j++) { const a = j / NT * TAU, c = Math.cos(a), k = Math.abs(c) < 1e-6 ? 0 : Math.tanh(c * 14); pos.push(k * ME + c * d, Math.sin(a) * d, z); }
    for (let i = 0; i < pf.length - 1; i++) for (let j = 0; j < NT; j++) { const a = i * L + j; ix.push(a, a + L, a + 1, a + 1, a + L, a + L + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
    const n = g.attributes.normal; for (let i = 0; i < pf.length; i++) { const a = i * L, b = a + NT, v = V3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } return g; })();
  const ACESO = { value: 0 }, FORTES = [[folha, 3.1]], TELA = { value: new THREE.Vector2(1, 0.8) }; // materiais que refletem o estúdio com mais força
  const UN = { value: V3(0, 0, 1) }; // normal da cartela vista da câmera
  // filme fino não desvia a imagem: só reflete, e fica leitoso onde é visto de lado
  const pvc = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.05, envMap: env, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  pvc.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <opaque_fragment>', 'float lado = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0); outgoingLight += vec3(0.17, 0.18, 0.185) * lado * ACESO; gl_FragColor = vec4(outgoingLight, 0.03 + 0.34 * lado);').replace('void main() {', 'uniform float ACESO;\nvoid main() {'); h.uniforms.ACESO = ACESO; }; FORTES.push([pvc, 4.2]);

  /* cápsula: duas metades de gelatina, encaixe com lábio, travas e impressão */
  const grao = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), d = q.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 205 + rnd() * 50; d.data[i + 3] = 255; } q.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
  const metade = (r, reta, lado, vincos) => { const p = []; const N = 36; for (let i = 0; i <= N; i++) { const s = i / N * reta; let rr = r; for (const [c, f] of vincos) rr -= f * Math.exp(-(((s - c) / 0.008) ** 2)); p.push(new THREE.Vector2(rr, s)); } for (let i = 1; i <= 22; i++) { const a = i / 22 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.0001, r * Math.cos(a)), reta + r * Math.sin(a) * 0.98)); } if (lado < 0) { p.forEach((v) => { v.y *= -1; }); p.reverse(); }
    const g = new THREE.LatheGeometry(p, 96), q = g.attributes.position, uv = g.attributes.uv, comp = reta + r; for (let i = 0; i < q.count; i++) uv.setY(i, lado > 0 ? q.getY(i) / comp : 1 + q.getY(i) / comp); return { g, comp }; };
  const RT = RP, RB = RP * 0.955, gT = metade(RT, 0.312, 1, [[0.072, 0.0032], [0.232, 0.002]]), gB = metade(RB, 0.384, -1, [[0.29, 0.0017]]);
  const impressao = (txt, fundo, tinta, comp, r, centro, tam) => { const W = 1024, H = Math.round(W * comp / (TAU * r)), c = document.createElement('canvas'); c.width = W; c.height = H; const q = c.getContext('2d'); q.fillStyle = fundo; q.fillRect(0, 0, W, H); q.fillStyle = tinta; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `600 ${tam}px ${F}`; q.letterSpacing = tam * 0.06 + 'px'; for (const u of [0.25, 0.75]) { q.save(); q.translate(W * u, H * centro); q.rotate(-Math.PI / 2); q.fillText(txt, 0, 0); q.restore(); } return tex(c, true); };
  const gel = { clearcoat: 0.9, clearcoatRoughness: 0.09, roughnessMap: grao };
  const mT = new THREE.MeshPhysicalMaterial({ ...gel, map: impressao('1989', '#14171a', 'rgba(255,255,255,.9)', gT.comp, RT, 0.58, 60), roughness: 0.3 }), mB = new THREE.MeshPhysicalMaterial({ ...gel, map: impressao('promefarma', '#eff1f1', 'rgba(22,25,28,.88)', gB.comp, RB, 0.47, 46), roughness: 0.34 }), gL = new THREE.TorusGeometry(RT - 0.0025, 0.006, 10, 96);
  // a parte de baixo da cápsula fica no fundo do alvéolo: recebe pouca luz do ambiente
  for (const x of [mT, mB]) x.onBeforeCompile = (h) => { h.uniforms.UN = UN; h.fragmentShader = h.fragmentShader.replace('void main() {', 'uniform vec3 UN;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight *= mix(0.16, 1.0, smoothstep(-0.75, 0.55, dot(normal, UN)));\n#include <opaque_fragment>'); };
  ALV.forEach((c, i) => { const g = new THREE.Group(), roda = new THREE.Group(); g.position.set(c.x - 0.015, c.y, RP + 0.012); g.rotation.z = -Math.PI / 2 + (rnd() - 0.5) * 0.05; g.add(roda); for (const m of [new THREE.Mesh(gT.g, mT), new THREE.Mesh(gB.g, mB), new THREE.Mesh(gL, mT)]) { m.castShadow = m.receiveShadow = true; roda.add(m); } roda.children[2].rotation.x = Math.PI / 2; cartela.add(g); const a = new THREE.Mesh(alveolo, pvc); a.position.set(c.x, c.y, 0.001); cartela.add(a); roda.rotation.y = Math.PI * 1.5 + (rnd() - 0.5) * 0.25; ; });

  /* luzes: chave com sombra, contraluz azul e um foco suave que acompanha o valor escolhido */
  const chave = new THREE.SpotLight(0xfff6ec, 0, 0, 0.3, 0.75, 0), PC = V3(-7, 10.5, 6.5); chave.position.copy(PC); chave.castShadow = true; chave.shadow.mapSize.set(1536, 1536); chave.shadow.camera.near = 5; chave.shadow.camera.far = 22; chave.shadow.radius = reduz ? 2 : 5; chave.shadow.bias = -0.0004; chave.shadow.normalBias = 0.006;
  const foco = new THREE.SpotLight(0xffffff, 0, 0, 0.14, 1, 0), PF = V3(-2.4, 5.2, 6), azul = new THREE.PointLight(0x0aa1d0, 0, 12, 1.6); foco.position.copy(PF); azul.position.set(4.8, 1.2, 2.4); cena.add(foco, foco.target);

  /* cenário: a cartela flutua sobre degraus de pedra. A luz da pedra (janela, azul da direita) já vem pronta de 3d/cartela/palco.mjs; medidas iguais às de lá */
  const HD = 2.2, HE = 1.7, ZF = 2.4, ZT = -5.6, X0 = -12, X1 = 14, ZR = -1.6;
  const palco = new THREE.Group(); palco.rotation.set(0.33, 0.3, 0); cena.add(palco); palco.add(chave, chave.target, azul); chave.target.position.set(0, 2.1, 0.6);
  const pedra = (() => { const t = new THREE.Texture(iPal); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const faces = [[0, ZF, 0, -1, ZF - ZR, 180], [0, ZR, 1, 0, HD, 150], [HD, ZR, 0, -1, ZR - ZT, 220], [HD, ZT, 1, 0, HE, 90], [HD + HE, ZT, 0, -1, 8, 160], [-3, ZF, 1, 0, 3, 100]], T = faces.reduce((a, f) => a + f[5], 0), pos = [], uv = [], ix = []; let b = 0;
    faces.forEach(([y, z, vy, vz, tam, l], i) => { const v0 = 1 - (b + 0.6) / T, v1 = 1 - (b + l - 0.6) / T; b += l; pos.push(X0, y, z, X1, y, z, X0, y + vy * tam, z + vz * tam, X1, y + vy * tam, z + vz * tam); uv.push(0, v0, 1, v0, 0, v1, 1, v1); const k = i * 4; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const mt = new THREE.MeshBasicMaterial({ map: t }); mt.onBeforeCompile = (h) => { h.uniforms.TELA = TELA; h.vertexShader = h.vertexShader.replace('void main() {', 'varying vec3 vP;\nvoid main() { vP = position;'); // grão fino da pedra e bordas sumindo no preto
      h.fragmentShader = h.fragmentShader.replace('void main() {', `varying vec3 vP; uniform vec2 TELA;
        float hp(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float np(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hp(i), hp(i + vec3(1, 0, 0)), f.x), mix(hp(i + vec3(0, 1, 0)), hp(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hp(i + vec3(0, 0, 1)), hp(i + vec3(1, 0, 1)), f.x), mix(hp(i + vec3(0, 1, 1)), hp(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
        void main() {`).replace('#include <opaque_fragment>', `vec3 q = vP + 40.0; float g = np(q * 1.3) * 0.5 + np(q * 5.0) * 0.28 + np(q * 21.0) * 0.22; outgoingLight *= 0.86 + 0.28 * g; outgoingLight *= 1.0 - 0.3 * smoothstep(0.8, 0.9, np(q * vec3(9.0, 13.0, 13.0))) * smoothstep(0.5, 0.75, np(q * 2.3));
        outgoingLight *= smoothstep(${X0.toFixed(1)}, ${(X0 + 5).toFixed(1)}, vP.x) * (1.0 - smoothstep(${(X1 - 5).toFixed(1)}, ${X1.toFixed(1)}, vP.x)) * smoothstep(-13.0, -7.0, vP.z) * (1.0 - smoothstep(TELA.y, 1.0, gl_FragCoord.y / TELA.x));
        #include <opaque_fragment>`); };
    g.computeVertexNormals(); const x = new THREE.Mesh(g, mt), so = new THREE.Mesh(g, new THREE.ShadowMaterial({ color: 0x010305, opacity: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); so.material.onBeforeCompile = (h) => { h.fragmentShader = h.fragmentShader.replace('#include <shadowmask_pars_fragment>', THREE.ShaderChunk.shadowmask_pars_fragment.replace(/spotLight\.shadowRadius/g, '(spotLight.shadowRadius * 1.9)')); }; so.receiveShadow = true; so.renderOrder = 1; x.renderOrder = 0; palco.add(x, so); return x; /* so = sombra da cartela, ao vivo */ })();
  cartela.children.forEach((x) => { if (x.isMesh && !x.material.transparent) x.castShadow = true; });

  /* foto: parada, a cena soma 40 quadros com a luz e a lente levemente deslocadas. Dá sombra macia, foco de lente e borda lisa; depois não desenha mais nada */
  const AM = 48, alvoRT = (n) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: n, depthBuffer: n !== null }), rtBase = alvoRT(4), rtUm = alvoRT(0), rtSoma = alvoRT(null); rtSoma.samples = 0;
  const camQ = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const soma = new THREE.ShaderMaterial({ uniforms: { t: { value: rtUm.texture } }, vertexShader: VS, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(12.0)), 1.0); }', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false, toneMapped: false });
  const final = new THREE.ShaderMaterial({ uniforms: { a: { value: rtBase.texture }, b: { value: rtSoma.texture }, n: { value: 0 }, k: { value: 0 } }, vertexShader: VS, depthTest: false, depthWrite: false,
    fragmentShader: `uniform sampler2D a, b; uniform float n, k; varying vec2 vUv; float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() { vec3 c = texture2D(a, vUv).rgb; if (n > 0.5) c = mix(c, texture2D(b, vUv).rgb / n, k); gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (h(gl_FragCoord.xy) + h(gl_FragCoord.xy + 71.7) - 1.0) * 0.016 * smoothstep(0.0, 0.12, gl_FragColor.g) + (h(gl_FragCoord.xy + 13.1) - 0.5) / 255.0; }` });
  const passa = (mat, rt) => { quad.material = mat; renderer.setRenderTarget(rt); renderer.render(quad, camQ); }, R2 = (i, a) => (0.5 + i * a) % 1, DF = V3(), lx = V3(), ly = V3(); let am = 0, focoZ = 0;
  const amostra = () => {
    const i = am + 1, r = Math.sqrt(R2(i, 0.7548777)), an = TAU * R2(i, 0.5698403), r2 = Math.sqrt((am + 0.5) / AM), an2 = am * 2.3999632, D0 = camera.position.z - focoZ, dx = 0.075 * r2 * Math.cos(an2), dy = 0.075 * r2 * Math.sin(an2), e = camera.projectionMatrix.elements;
    for (const [l, P, raio] of [[chave, PC, 1.25], [foco, PF, 0.6]]) { DF.copy(P).normalize(); lx.set(-DF.y, DF.x, 0).normalize(); ly.crossVectors(DF, lx); l.position.copy(P).addScaledVector(lx, raio * r * Math.cos(an)).addScaledVector(ly, raio * r * Math.sin(an)); }
    camera.position.x = dx; camera.position.y = dy; e[8] = -e[0] * dx / D0 + (R2(i, 0.4142136) - 0.5) * 2 / rtUm.width; e[9] = -e[5] * dy / D0 + (R2(i, 0.7320508) - 0.5) * 2 / rtUm.height; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.setRenderTarget(rtUm); renderer.render(cena, camera);
    camera.position.x = camera.position.y = 0; e[8] = e[9] = 0; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); chave.position.copy(PC); foco.position.copy(PF);
    if (!am) { renderer.setRenderTarget(rtSoma); renderer.clear(); } renderer.autoClear = false; passa(soma, rtSoma); renderer.autoClear = true; am++;
    final.uniforms.n.value = am; final.uniforms.k.value = THREE.MathUtils.smoothstep(am, 3, AM * 0.8); passa(final, null); return am < AM;
  };

  /* uma posição só para os seis valores, como a pílula da home: a cartela fica parada, flutuando de leve, e quem muda de lugar é a luz.
     g = giro em x, y, z; l = força da luz geral; b = balanço (giro x, y, z e subida) */
  const POSE = { g: [-0.26, 0.24, 0.04], l: 1, b: [0.01, 0.035, 0.012, 0.045] };
  // quanto a parte que importa (cápsulas e nomes) ocupa em cada posição: define tamanho e centro para caber sempre inteira
  const encaixa = (larg, alt, dist) => { const q = V3(), e = new THREE.Euler(); { const p = POSE; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const X of [-LG / 2, LG / 2]) for (const Y of [PE - 0.3, AL / 2 + CY]) { q.set(X, Y, 0.1).applyEuler(e.set(...p.g)); const f = dist / (dist - q.z); x0 = Math.min(x0, q.x * f); x1 = Math.max(x1, q.x * f); y0 = Math.min(y0, q.y * f); y1 = Math.max(y1, q.y * f); }
    const z = Math.min(1.12, (alt - 0.12) / (y1 - y0), larg / (x1 - x0)); p.v = [...p.g, z, (x0 + x1) / 2 * z, (y0 + y1) / 2 * z, ...p.b, p.l]; } };
  let nitidez = 1, lento = 0; // se o computador não acompanhar, baixa um pouco a resolução em vez de travar
  const P = [];
  const alvo = V3(), pos = V3(), vel = V3(), D = V3(), E = new THREE.Euler(); let tempo = 0, luz = 0, visto = false, perto = false, rodando = false, ant = 0, m = false, meioX = 0, meioY = 0; pos.copy(ALV[0]);
  const ajusta = () => { const W = caixa.clientWidth, H = caixa.clientHeight; if (!W || !H) return false; m = retrato.matches; renderer.setPixelRatio(Math.min(devicePixelRatio, m ? 2 : 1.5) * nitidez); renderer.setSize(W, H, false); { const p = renderer.getPixelRatio(); for (const x of [rtBase, rtUm, rtSoma]) x.setSize(Math.round(W * p), Math.round(H * p)); } TELA.value.set(rtBase.height, m ? 0.62 : 0.72); camera.aspect = W / H; 
    // a cartela afunda na onda branca de baixo, como o celular da home; a onda só corta alumínio liso: as seis cápsulas e os nomes ficam sempre à vista
    const r = caixa.getBoundingClientRect(), onda = document.querySelector('.val-sec + .onda-sec')?.offsetHeight || 0, topo = m ? 14 : 22, esq = m ? 14 : sec.querySelector('.val-lista').getBoundingClientRect().right - r.left + 44, dir = W - (m ? 14 : 44), base = H - onda * 0.9;
    const k = Math.max(20, Math.min((dir - esq) / 4.4, (Math.min(base, H) - topo) / 4.1)); // pixels por unidade
    camera.position.set(0, 0, H / k / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))); meioX = ((esq + dir) / 2 - W / 2) / k; meioY = (H / 2 - (topo + Math.min(base, H)) / 2) / k; camera.updateProjectionMatrix(); encaixa((dir - esq) / k, (Math.min(base, H) - topo) / k, camera.position.z); P.splice(0, 11, ...POSE.v); { const v = V3(0, 0, 0.6).applyEuler(palco.rotation); palco.position.set(meioX - v.x, meioY - (Math.min(base, H) - topo) / k / 2 + 0.12 - v.y, -0.2 - v.z); } return true; };
  const desenha = (dt) => {
    let anda = false; const vai = (a, b, v) => { if (reduz || Math.abs(b - a) < 0.0015) return b; anda = true; return a + (b - a) * Math.min(1, dt * v); };
    luz = vai(luz, visto ? 1 : 0, 1.5); alvo.copy(ALV[ativo]);
    if (reduz) pos.copy(alvo); else if (pos.distanceTo(alvo) > 0.005 || vel.length() > 0.012) { anda = true; D.subVectors(alvo, pos).multiplyScalar(11).addScaledVector(vel, -6.6); vel.addScaledVector(D, dt); pos.addScaledVector(vel, dt); }
    // flutua sozinha, no ritmo da pílula da home; as cápsulas ficam presas na cartela
    tempo += reduz ? 0 : dt; const w = tempo * 0.6, bx = P[6] * Math.sin(w + 1.2), by = P[7] * Math.sin(w), bz = P[8] * Math.sin(w + 0.5), sobe = P[9] * Math.sin(w + 2.2);
    const chega = 1 - luz;
E.set(P[0] + bx - chega * 0.08, P[1] + by - chega * 0.18, P[2] + bz); cartela.rotation.copy(E); cartela.scale.setScalar(P[3]);
    cartela.position.set(meioX - P[4], meioY + sobe - P[5] - chega * 0.18, 0);
    cena.environmentRotation.set(bx * 1.6, by * 1.8 - P[1] * 1.1 - chega * 0.2, -P[2] * 0.4); cena.environmentIntensity = 0.04 + 0.5 * luz; for (const [x, k] of FORTES) { x.envMapRotation.copy(cena.environmentRotation); x.envMapIntensity = k * (0.08 + 0.92 * luz); } ACESO.value = luz; chave.intensity = 2.0 * luz * P[10]; azul.intensity = 6.5 * luz; pedra.material.color.setScalar(luz * 0.85);
    cartela.updateMatrixWorld(); foco.target.position.copy(D.copy(pos).setZ(0.22).applyMatrix4(cartela.matrixWorld)); foco.target.updateMatrixWorld(); foco.intensity = 4.6 * luz * (0.45 + 0.55 * Math.min(1, P[10])); focoZ = foco.target.position.z; UN.value.set(0, 0, 1).applyQuaternion(cartela.quaternion);
    am = 0; final.uniforms.n.value = 0; renderer.setRenderTarget(rtBase); renderer.render(cena, camera); passa(final, null); return anda;
  };
  let parada = false;
  const laco = (a) => {
    const dt = Math.min(0.05, (a - (ant || a - 16)) / 1000); ant = a; lento = lento * 0.96 + dt * 0.04; if (!reduz && nitidez > 0.8 && lento > 0.0195) { nitidez *= 0.88; lento = 0.012; ajusta(); } if (parada) { if (amostra() && perto) requestAnimationFrame(laco); else rodando = false; return; } const anda = desenha(dt); parada = reduz && !anda; if (perto) requestAnimationFrame(laco); else rodando = false; };
  acorda = () => { parada = false; if (perto && !rodando) { rodando = true; ant = 0; requestAnimationFrame(laco); } };
  if (!ajusta()) return; renderer.domElement.setAttribute('aria-hidden', 'true'); await renderer.compileAsync(cena, camera).catch(() => {}); desenha(0); caixa.append(renderer.domElement);
  new IntersectionObserver(([e]) => { perto = e.isIntersecting; acorda(); }).observe(caixa);
  new IntersectionObserver(([e], o) => { if (e.isIntersecting) { visto = true; o.disconnect(); acorda(); } }, { threshold: 0.35 }).observe(caixa);
  new ResizeObserver(() => { if (ajusta()) { desenha(0); acorda(); } }).observe(caixa);
  caixa.dataset.pronta = '1'; caixa.quadros = () => renderer.info.render.frame;
}
// só monta quando a seção se aproxima
if (sec) new IntersectionObserver(([e], o) => { if (!e.isIntersecting) return; o.disconnect(); monta().catch((x) => console.warn('[valores]', x)); }, { rootMargin: '1400px 0px' }).observe(sec);
