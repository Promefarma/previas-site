// Selos 3D em tempo real (three.js), modelados no Blender no formato original de cada arte (img/selos3d/<id>.glb).
// Parados por padrão, na mesma pose da imagem do Blender. Ao passar o mouse, o selo inclina
// acompanhando o cursor e volta devagar quando o mouse sai. Nada se mexe sozinho.
//
// Desempenho: um único WebGLRenderer desenha cada selo e copia o resultado para o canvas 2D do
// selo; só redesenha o selo que está mexendo; só carrega com mouse de verdade, WebGL e sem
// "reduzir movimento". Fora disso (celular, por exemplo) fica a imagem parada do Blender.
const imgs = [...document.querySelectorAll('img[data-selo3d]')];
const mouseFino = matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduzMov = matchMedia('(prefers-reduced-motion: reduce)').matches;
const temGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();

if (imgs.length && mouseFino && !reduzMov && temGL) {
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    iniciar().catch((e) => console.warn('[selos3d]', e));
  }, { rootMargin: '400px 0px' });
  imgs.forEach((i) => io.observe(i));
}

const GRAU = Math.PI / 180;
// pose de repouso: a mesma do quadro 1 do Blender (gerar.py, função pose)
const REPOUSO = { x: 6 * GRAU, y: -24 * GRAU, z: -8 * GRAU };
// quanto o selo inclina seguindo o mouse, da borda ao centro do selo
const INCLINA = { x: 22 * GRAU, y: 34 * GRAU };

async function iniciar() {
  const THREE = await import('./vendor/three-site.min.js');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const maior = Math.ceil(Math.max(...imgs.map((i) => i.getBoundingClientRect().width || 112)) * dpr * 1.25);
  renderer.setSize(maior, maior, false);

  const cena = new THREE.Scene();
  // panorama de estúdio para os reflexos, no espírito do mundo_estudio do gerar.py: fundo escuro com faixas
  // e, por cima, as 5 luzes de área do Blender pintadas como manchas claras. No EEVEE o brilho do metal vem do
  // reflexo dessas luzes grandes; uma luz direcional do three.js não aparece refletida, por isso entram aqui.
  {
    const w = 512, h = 256, d = new Float32Array(w * h * 4);
    const faixas = [[0.22, 0.035, 2.2, 0.48, [1, 0.97, 0.91]], [0.65, 0.075, 1.0, 0.6, [0.9, 0.96, 1]], [0.9, 0.025, 1.6, 0.4, [1, 1, 1]]];
    // [direção (da medalha para a luz), abertura em radianos, intensidade, cor]
    const luzes = [[[-3.5, 4.5, 5], 0.42, 9, [1, 0.96, 0.9]], [[3, 1.8, 4.2], 0.13, 14, [1, 1, 1]], [[-3, 0.8, 5.5], 0.06, 22, [1, 1, 1]],
      [[2.5, 3, -4], 0.34, 12, [0.86, 0.94, 1]], [[-1, -3, 4], 0.4, 2.5, [1, 1, 1]]]
      .map(([v, a, e, c]) => { const n = Math.hypot(...v); return [v.map((x) => x / n), a, e, c]; });
    // manchas das luzes fracas e panorama mais escuro: nas superfícies lisas dos selos, reflexo forte deixava o metal branco
    const _sp = 0.12, _ev = 0.45;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const uvy = (h - 1 - y) / h, u = x / w, v = 1 - uvy;
      const fi = (u - 0.5) * 2 * Math.PI, te = (uvy - 0.5) * Math.PI;
      const dir = [Math.cos(te) * Math.cos(fi), Math.sin(te), Math.cos(te) * Math.sin(fi)];
      const base = 0.03 + 0.16 * Math.sin(Math.PI * v) ** 2;
      let r = base, g = base, b = base;
      for (const [c, lg, en, alt, tom] of faixas) {
        const dist = Math.min(Math.abs(u - c), 1 - Math.abs(u - c));
        const f = Math.exp(-0.5 * (dist / lg) ** 2) * Math.exp(-(((v - 0.52) / alt) ** 6)) * en;
        r += f * tom[0]; g += f * tom[1]; b += f * tom[2];
      }
      for (const [ld, ab, en, tom] of luzes) {
        const cos = dir[0] * ld[0] + dir[1] * ld[1] + dir[2] * ld[2];
        const ang = Math.acos(Math.max(-1, Math.min(1, cos)));
        const f = Math.exp(-((ang / ab) ** 4)) * en * _sp; // borda macia, miolo cheio, como um softbox
        r += f * tom[0]; g += f * tom[1]; b += f * tom[2];
      }
      const q = ((h - 1 - y) * w + x) * 4; d[q] = r; d[q + 1] = g; d[q + 2] = b; d[q + 3] = 1;
    }
    const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.FloatType);
    t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer);
    cena.environment = pm.fromEquirectangular(t).texture;
    cena.environmentIntensity = _ev;
    t.dispose(); pm.dispose();
  }
  // luz direta só para a face de esmalte e a arte (o metal brilha pelo panorama)
  const luz = (cor, int, x, y, z) => { const l = new THREE.DirectionalLight(cor, int); l.position.set(x, y, z); cena.add(l); };
  luz(0xfff4e6, 1.4, -3.5, 4.5, 5);
  luz(0xffffff, 0.5, 3, 1.8, 4.2);

  // câmera do Blender: 105 mm, sensor de 32 mm, a 8,8 de distância e 10 graus acima
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(16 / 105) / GRAU, 1, 0.1, 50);
  camera.position.set(0, 8.8 * Math.sin(10 * GRAU), 8.8 * Math.cos(10 * GRAU));
  camera.lookAt(0, 0, 0);

  const loader = new THREE.GLTFLoader();
  loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  const verniz = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.8, depthWrite: false });
  // cada selo tem o próprio modelo, recortado no formato da arte (3d/selos/formas.py); baixa os 8 em paralelo
  const modelos = await Promise.all(imgs.map((img) => loader.loadAsync(img.dataset.glb).then((g) => g.scene).catch(() => null)));

  const selos = [];
  for (const [k, img] of imgs.entries()) {
    if (!modelos[k]) continue; // sem o modelo, fica a imagem parada
    // materiais para o tempo real: a resina do Blender (Fresnel sobre transparência) vira um verniz transparente;
    // o metal ganha um pouco mais de reflexo, como no render
    modelos[k].traverse((o) => {
      if (!o.isMesh) return;
      const troca = (m) => {
        if (/resina|epoxi/i.test(m.name)) { o.renderOrder = 2; return verniz; }
        if (/platina/i.test(m.name)) m.envMapIntensity = 1.35;
        if (m.map) m.map.anisotropy = 4;
        return m;
      };
      o.material = Array.isArray(o.material) ? o.material.map(troca) : troca(o.material);
    });
    const pivo = new THREE.Group();
    pivo.add(modelos[k]);
    pivo.rotation.set(REPOUSO.x, REPOUSO.y, REPOUSO.z);

    const tela = document.createElement('canvas');
    tela.className = img.className + ' selo3d-vivo';
    tela.setAttribute('aria-hidden', 'true');
    const css = img.getBoundingClientRect().width || 112;
    const px = Math.round(css * dpr);
    tela.width = tela.height = px;
    tela.style.width = tela.style.height = css + 'px';
    const s = { img, tela, ctx: tela.getContext('2d'), pivo, px, alvo: { ...REPOUSO }, atual: { ...REPOUSO }, sujo: true };
    selos.push(s);

    const area = img.closest('a, .cap-selo') || img.parentElement;
    area.addEventListener('pointermove', (e) => {
      const r = tela.getBoundingClientRect();
      const mx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      const my = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      s.alvo = { x: REPOUSO.x + my * INCLINA.x, y: -6 * GRAU + mx * INCLINA.y, z: REPOUSO.z * (1 - Math.abs(mx)) };
      anda();
    });
    area.addEventListener('pointerleave', () => { s.alvo = { ...REPOUSO }; anda(); });
  }

  const desenha = (s) => {
    cena.add(s.pivo);
    renderer.setViewport(0, 0, s.px, s.px);
    renderer.setScissor(0, 0, s.px, s.px); renderer.setScissorTest(true);
    renderer.render(cena, camera);
    cena.remove(s.pivo);
    s.ctx.clearRect(0, 0, s.px, s.px);
    s.ctx.drawImage(renderer.domElement, 0, maior - s.px, s.px, s.px, 0, 0, s.px, s.px);
  };

  // troca a imagem pelo canvas só depois do primeiro desenho, sem piscar
  for (const s of selos) { desenha(s); s.img.replaceWith(s.tela); s.sujo = false; }
  document.documentElement.classList.add('selos3d-ok');

  let rodando = false, ant = 0;
  function anda() { if (!rodando) { rodando = true; ant = performance.now(); requestAnimationFrame(passo); } }
  function passo(agora) {
    const dt = Math.min(0.05, (agora - ant) / 1000); ant = agora;
    const k = 1 - Math.exp(-dt * 9);
    let mexendo = false;
    for (const s of selos) {
      let mudou = false;
      for (const eixo of ['x', 'y', 'z']) {
        const dif = s.alvo[eixo] - s.atual[eixo];
        if (Math.abs(dif) > 0.0005) { s.atual[eixo] += dif * k; mudou = true; } else s.atual[eixo] = s.alvo[eixo];
      }
      if (mudou) { s.pivo.rotation.set(s.atual.x, s.atual.y, s.atual.z); desenha(s); mexendo = true; }
    }
    if (mexendo) requestAnimationFrame(passo); else rodando = false;
  }
}
