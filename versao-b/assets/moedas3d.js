// Página de selos: cada selo dos blocos vira uma moeda 3D, no mesmo estilo da medalha do topo.
// Desempenho: o 3D só é montado quando a primeira moeda chega perto da tela; cada face só é preparada
// quando a sua moeda aparece; um só renderizador desenha as moedas visíveis e copia o quadro para o canvas do bloco.
// Até a moeda ficar pronta, aparece a imagem plana do selo (e ela continua se não houver WebGL).
const blocos = [...document.querySelectorAll('.cert-selo')];
if (blocos.length) {
  // espera a página carregar e a medalha do topo começar; aí monta quando a primeira moeda estiver chegando
  const vigia = () => {
    const io0 = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io0.disconnect();
      iniciar().catch((e) => console.warn('[moedas3d]', e));
    }, { rootMargin: '250px 0px' });
    blocos.forEach((b) => io0.observe(b));
  };
  const depois = () => setTimeout(vigia, 1500);
  if (document.readyState === 'complete') depois(); else addEventListener('load', depois, { once: true });
}

async function iniciar() {
  const THREE = await import('./vendor/three.module.min.js');
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return; }
  const PR = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 1.25;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0, 5.1);
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const q = c.getContext('2d');
    const v = q.createLinearGradient(0, 0, 0, 256); v.addColorStop(0, '#6a7884'); v.addColorStop(0.5, '#3a444c'); v.addColorStop(1, '#1a1f24');
    q.fillStyle = v; q.fillRect(0, 0, 512, 256);
    q.filter = 'blur(6px)';
    q.fillStyle = '#fff'; q.fillRect(190, 15, 140, 40);
    q.fillStyle = '#bfe6f5'; q.fillRect(45, 75, 35, 110);
    q.fillStyle = '#e8eef2'; q.fillRect(430, 85, 30, 100);
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
  }
  cena.add(new THREE.AmbientLight(0xffffff, 0.9));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(-2, 3, 4); cena.add(sol);

  /* face: selo sobre disco escuro (512 px basta para o tamanho em que a moeda aparece) */
  const face = (img) => {
    const N = 512, c = document.createElement('canvas'); c.width = c.height = N;
    const q = c.getContext('2d'); q.imageSmoothingQuality = 'high';
    const g = q.createRadialGradient(N * 0.42, N * 0.38, N * 0.05, N / 2, N / 2, N / 2);
    g.addColorStop(0, '#34414b'); g.addColorStop(1, '#141b20');
    q.fillStyle = g; q.fillRect(0, 0, N, N);
    const redondo = /carbono|cbpda|gafo|esg|cotolengo|principe/.test(img.src);
    if (!redondo) { q.strokeStyle = 'rgba(255,255,255,.14)'; q.lineWidth = 3; q.beginPath(); q.arc(N / 2, N / 2, N * 0.43, 0, Math.PI * 2); q.stroke(); }
    const L = N * (redondo ? 0.84 : 0.62), r = img.width / img.height, w = r >= 1 ? L : L * r, h = r >= 1 ? L / r : L;
    q.drawImage(img, N / 2 - w / 2, N / 2 - h / 2, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    t.center.set(0.5, 0.5); t.rotation = Math.PI / 2;
    return t;
  };
  const R = 1, E = 0.16;
  const serr = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 4; const q = c.getContext('2d');
    for (let x = 0; x < 256; x += 2) { q.fillStyle = x % 4 ? '#000' : '#fff'; q.fillRect(x, 0, 2, 4); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(24, 1); return t;
  })();
  // materiais "standard": bem mais leves de compilar que os "physical", e a diferença não aparece nesse tamanho
  const borda = new THREE.MeshStandardMaterial({ color: 0x8a949c, metalness: 0.9, roughness: 0.32, bumpMap: serr, bumpScale: 2 });
  const vazia = new THREE.CanvasTexture(document.createElement('canvas'));
  const matF = new THREE.MeshStandardMaterial({ map: vazia, roughness: 0.4, metalness: 0 });
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(R, R, E, 96, 1), [borda, matF, matF]);
  disco.rotation.x = Math.PI / 2;
  const aroMat = new THREE.MeshStandardMaterial({ color: 0xc9d2d8, metalness: 1, roughness: 0.22 });
  const aro = (z) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R - 0.012, 0.03, 12, 120), aroMat); m.position.z = z; return m; };
  const moeda = new THREE.Group();
  moeda.add(disco, aro(E / 2), aro(-E / 2));
  cena.add(moeda);
  renderer.compile(cena, camera);

  /* cada bloco ganha um canvas; a face é feita só quando a moeda aparece */
  const carrega = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const moedas = blocos.map((b, k) => {
    const img = b.querySelector('img'); if (!img) return null;
    const cv = document.createElement('canvas'); cv.className = 'moeda3d'; cv.setAttribute('aria-hidden', 'true');
    return { b, cv, src: img.src, q: null, tex: null, preparando: false, vis: false, giro: 0, rx: 0, ry: 0, fase: k * 1.7 };
  }).filter(Boolean);
  if (!moedas.length) return;

  let W = 0, H = 0;
  const ajusta = () => {
    W = Math.round(blocos[0].querySelector('.selo-img').clientWidth * PR); H = W;
    renderer.setSize(W, H, false);
    moedas.forEach((m) => { if (m.q) { m.cv.width = W; m.cv.height = H; } });
  };
  new ResizeObserver(ajusta).observe(blocos[0].querySelector('.selo-img')); ajusta();

  const prepara = async (m) => {
    if (m.preparando) return; m.preparando = true;
    const i = await carrega(m.src); if (!i) return;
    m.tex = face(i);
    m.cv.width = W; m.cv.height = H; m.q = m.cv.getContext('2d');
    m.b.querySelector('.selo-img').append(m.cv);
    m.b.classList.add('tem-moeda');
    if (!reduz) m.giro = -Math.PI * 2; // entra girando, só na primeira vez
    desenhaUma(m, performance.now() / 1000);
    if (!rodando) { rodando = true; ant = 0; requestAnimationFrame(loop); }
  };

  let px = innerWidth / 2, py = innerHeight / 2;
  addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; }, { passive: true });

  const desenhaUma = (m, t) => {
    matF.map = m.tex; // mesma estrutura de material: trocar a textura não recompila nada
    const s = t + m.fase;
    moeda.rotation.set(0.05 + m.rx + Math.sin(s * 0.5) * 0.015, m.giro + m.ry + Math.sin(s * 0.4) * 0.025, 0);
    moeda.position.y = Math.sin(s * 0.8) * 0.02;
    renderer.render(cena, camera);
    m.q.clearRect(0, 0, W, H); m.q.drawImage(renderer.domElement, 0, 0);
  };

  let ant = 0, rodando = false;
  const loop = (agora) => {
    const vis = moedas.filter((m) => m.vis && m.tex);
    if (!vis.length) { rodando = false; return; }
    requestAnimationFrame(loop);
    const dt = Math.min(64, agora - (ant || agora)) / 1000; ant = agora;
    vis.forEach((m) => {
      // a moeda acompanha o cursor só um pouco (até ~17°)
      const r = m.cv.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const ax = Math.max(-1, Math.min(1, (px - cx) / (innerWidth * 0.45)));
      const ay = Math.max(-1, Math.min(1, (py - cy) / (innerHeight * 0.6)));
      m.rx += (ay * 0.22 - m.rx) * Math.min(1, dt * 3);
      m.ry += (ax * 0.3 - m.ry) * Math.min(1, dt * 3);
      m.giro += (0 - m.giro) * Math.min(1, dt * 2.6);
      desenhaUma(m, agora / 1000);
    });
  };
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    const m = moedas.find((x) => x.b === e.target); if (!m) return;
    m.vis = e.isIntersecting;
    if (m.vis && !m.tex) { prepara(m); return; }
    if (m.vis && !rodando) { rodando = true; ant = 0; requestAnimationFrame(loop); }
  }), { rootMargin: '80px 0px' });
  moedas.forEach((m) => io.observe(m.b));
}
