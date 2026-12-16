// Página de selos: medalha 3D no topo. Segue o mouse de leve e vira sozinha, mostrando um selo de cada vez.
// Clicar na medalha leva ao bloco do selo que está aparecendo. Sem WebGL, a página segue normal (só não há medalha).
const caixa = document.querySelector('.medalha');
// começa depois que a página já apareceu, num momento ocioso
const comecar = () => iniciar().catch((e) => console.warn('[medalha3d]', e));
if (caixa) {
  const ocioso = () => ('requestIdleCallback' in window ? requestIdleCallback(comecar, { timeout: 900 }) : setTimeout(comecar, 200));
  if (document.readyState === 'complete') ocioso(); else addEventListener('load', ocioso, { once: true });
}

async function iniciar() {
  const selos = JSON.parse(caixa.dataset.selos || '[]');
  if (!selos.length) return;
  const THREE = await import('./vendor/three.module.min.js');
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nome = caixa.querySelector('.medalha-nome');

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 1.25;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  caixa.prepend(renderer.domElement);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0, 6.2);

  /* estúdio escuro com softboxes, para o metal e o verniz terem reflexo */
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

  /* faces: cada selo desenhado sobre um disco escuro */
  const carrega = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  const imgs = new Array(selos.length).fill(null);
  const face = (img) => {
    const N = 768, c = document.createElement('canvas'); c.width = c.height = N;
    const q = c.getContext('2d');
    const g = q.createRadialGradient(N * 0.42, N * 0.38, N * 0.05, N / 2, N / 2, N / 2);
    g.addColorStop(0, '#34414b'); g.addColorStop(1, '#141b20');
    q.fillStyle = g; q.fillRect(0, 0, N, N);
    q.strokeStyle = 'rgba(255,255,255,.14)'; q.lineWidth = 6; q.beginPath(); q.arc(N / 2, N / 2, N * 0.43, 0, Math.PI * 2); q.stroke();
    if (img) {
      const L = N * 0.62, r = img.width / img.height, w = r >= 1 ? L : L * r, h = r >= 1 ? L / r : L;
      q.save(); q.translate(N / 2, N / 2); q.drawImage(img, -w / 2, -h / 2, w, h); q.restore();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; // deixa o selo em pé nas duas faces
    return t;
  };
    // cada face é feita só quando vai aparecer (a imagem é carregada antes)
  const faces = new Array(selos.length).fill(null);
  const pega = async (k) => { if (!faces[k]) { imgs[k] = imgs[k] || await carrega(selos[k].img); faces[k] = face(imgs[k]); } return faces[k]; };
  await pega(0); pega(1 % selos.length);
  const frente = { get: (k) => faces[k] || faces[0] }, verso = frente;

  /* medalha: disco com borda serrilhada de metal escuro e um aro claro em cada face */
  const R = 1, E = 0.16;
  const serr = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 8; const q = c.getContext('2d');
    for (let x = 0; x < 512; x += 4) { q.fillStyle = x % 8 ? '#000' : '#fff'; q.fillRect(x, 0, 4, 8); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(24, 1); return t;
  })();
  const borda = new THREE.MeshStandardMaterial({ color: 0x8a949c, metalness: 0.9, roughness: 0.32, bumpMap: serr, bumpScale: 2 });
  const matF = new THREE.MeshStandardMaterial({ map: frente.get(0), roughness: 0.4, metalness: 0 });
  const matV = new THREE.MeshStandardMaterial({ map: verso.get(1 % selos.length), roughness: 0.4, metalness: 0 });
  const disco = new THREE.Mesh(new THREE.CylinderGeometry(R, R, E, 128, 1), [borda, matF, matV]);
  disco.rotation.x = Math.PI / 2;
  const aroMat = new THREE.MeshStandardMaterial({ color: 0xc9d2d8, metalness: 1, roughness: 0.22 });
  const aro = (z) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R - 0.012, 0.03, 16, 160), aroMat); m.position.z = z; return m; };
  const medalha = new THREE.Group();
  medalha.add(disco, aro(E / 2), aro(-E / 2));
  cena.add(medalha);

  /* sombra suave no chão */
  {
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d');
    const g = q.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = g; q.fillRect(0, 0, 256, 256);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    s.position.set(0, -1.32, -0.4); cena.add(s);
  }

  const ajusta = () => {
    const w = caixa.clientWidth, h = caixa.clientHeight || w;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(ajusta).observe(caixa); ajusta();

  /* virada: a cada intervalo gira meia volta; antes de girar, a face escondida recebe o próximo selo */
  let atual = 0, ang = 0, alvo = 0, prox = -1, tVirada = performance.now() + 3200;
  const mostraNome = (i) => { nome.textContent = selos[i].nome; nome.href = 'certificacoes/index.html#' + selos[i].id; };
  const virar = () => {
    prox = (atual + 1) % selos.length;
    const frenteVisivel = Math.round(alvo / Math.PI) % 2 === 0;
    if (frenteVisivel) matV.map = verso.get(prox); else matF.map = frente.get(prox);
    pega((prox + 1) % selos.length); // já prepara a seguinte
    alvo += Math.PI;
  };
  renderer.domElement.addEventListener('click', () => nome.click());

  /* mouse */
  let mx = 0, my = 0, rx = 0, ry = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  let rodando = false, ant = 0;
  const desenha = (agora) => {
    const dt = Math.min(64, agora - (ant || agora)) / 1000; ant = agora;
    if (!reduz && agora > tVirada && Math.abs(alvo - ang) < 0.01) { virar(); tVirada = agora + 3600; }
    const antes = ang;
    ang += (alvo - ang) * Math.min(1, dt * 3.2);
    // troca o nome quando a medalha passa de lado (meia virada)
    if (prox >= 0 && Math.floor((antes + Math.PI / 2) / Math.PI) !== Math.floor((ang + Math.PI / 2) / Math.PI)) { atual = prox; prox = -1; mostraNome(atual); }
    rx += (my * 0.35 - rx) * Math.min(1, dt * 4);
    ry += (mx * 0.6 - ry) * Math.min(1, dt * 4);
    const t = agora / 1000;
    medalha.rotation.set(0.12 + rx + Math.sin(t * 0.6) * 0.04, ang + ry + Math.sin(t * 0.45) * 0.08, Math.sin(t * 0.35) * 0.03);
    medalha.position.y = Math.sin(t * 0.9) * 0.05;
    renderer.render(cena, camera);
  };
  const loop = (agora) => { if (!rodando) return; requestAnimationFrame(loop); desenha(agora); };
  mostraNome(0);
  renderer.compile(cena, camera);
  desenha(performance.now());
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !rodando) { rodando = true; ant = 0; requestAnimationFrame(loop); } else if (!v) rodando = false;
  }).observe(caixa);
}
