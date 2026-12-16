// Celular 3D da seção do WhatsApp (three.js, só as peças usadas).
// Otimizações: não baixa nada no celular (toque), sem WebGL ou se o sistema pedir menos movimento;
// só baixa quando a seção chega perto da tela e o navegador está ocioso;
// só desenha enquanto a seção está visível e a aba está aberta;
// a tela do celular só é redesenhada quando muda alguma coisa;
// pausa enquanto a página rola (só com mouse) e usa menos pixels em telas 4K;
// a montagem começa cedo e é feita em pedaços (respira), com os shaders compilados em paralelo.
// Sem WebGL fica o celular de CSS que já está na página.
const zap = document.querySelector('.zap');
const temGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
const reduzMov = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Só no computador com mouse. No celular (toque) fica o celular de CSS, que tem a mesma conversa animada: medido em
// 16/12/2026 num celular simulado, o 3D começava a montar uns 2 s depois de o aparelho aparecer e trocava de lugar com o
// de CSS uns segundos mais tarde, o que parecia travado; além disso eram 680 KB a mais para baixar.
const mouseFino = matchMedia('(hover: hover) and (pointer: fine)').matches;
if (zap && temGL && !reduzMov && mouseFino) {
  const io = new IntersectionObserver((es) => {
    if (!es.some((e) => e.isIntersecting)) return;
    io.disconnect();
    const vai = () => iniciar().catch((e) => console.warn('[fone3d]', e));
    if ('requestIdleCallback' in window) requestIdleCallback(vai, { timeout: 1200 }); else setTimeout(vai, 200);
  }, { rootMargin: '1600px 0px' }); // começa cedo: a montagem fica pronta antes de a seção chegar
  io.observe(zap);
}

// Devolve a vez ao navegador entre as etapas da montagem: no celular ela custava uns 0,6 s seguidos (com a CPU 4x mais
// lenta) e a página travava bem quando o aparelho aparecia. Em pedaços, a rolagem continua no meio.
const respira = () => new Promise((ok) => ('requestIdleCallback' in window ? requestIdleCallback(ok, { timeout: 150 }) : setTimeout(ok, 16)));

async function iniciar() {
  const THREE = await import('./vendor/three-site.min.js');
  await document.fonts.ready;
  await respira();
  const reduz = false;

  const caixa = document.createElement('div');
  caixa.className = 'fone3d';
  caixa.setAttribute('aria-hidden', 'true');
  (zap.querySelector('.zap-palco') || zap).appendChild(caixa);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('sem contexto');
  } catch (e) { caixa.remove(); return; }
  const estreito = innerWidth < 700;
  // telas muito grandes (4K): no máximo 1,25 pixel por ponto; o celular continua nítido e a GPU trabalha bem menos
  const telaGrande = screen.width * devicePixelRatio > 2600;
  let densidade = Math.min(devicePixelRatio, estreito || telaGrande ? 1.25 : 1.5);
  renderer.setPixelRatio(densidade);
  let somaDt = 0, nDt = 0;
  const vigia = (dt) => {
    somaDt += dt; nDt++;
    if (nDt < 90) return;
    const media = somaDt / nDt; somaDt = 0; nDt = 0;
    if (media > 0.022 && densidade > 1) { densidade = Math.max(1, densidade - 0.25); renderer.setPixelRatio(densidade); ajusta(); }
  };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  caixa.appendChild(renderer.domElement);
  // a classe tem3d (que esconde o celular de CSS) só entra depois do primeiro desenho, ver o loop
  await respira();

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0.49, 3.15);

  /* ambiente para os reflexos do metal: um "estúdio" pintado num canvas */
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    const v = g.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, '#ffffff'); v.addColorStop(0.35, '#9fb4c4'); v.addColorStop(0.55, '#1a2630'); v.addColorStop(1, '#05080b');
    g.fillStyle = v; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(10,161,208,.9)'; g.fillRect(40, 90, 70, 60);   // luz azul da marca
    g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(300, 40, 120, 40); // softbox
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    cena.environment = pm.fromEquirectangular(t).texture;
    t.dispose(); pm.dispose();
  }
  await respira();

  cena.add(new THREE.HemisphereLight(0xdfefff, 0x05080b, 0.6));
  const chave = new THREE.DirectionalLight(0xffffff, 1.6); chave.position.set(-2.5, 3, 4); cena.add(chave);
  const azul = new THREE.PointLight(0x0aa1d0, 18, 8, 1.6); azul.position.set(-1.8, 0.4, -1.2); cena.add(azul);
  const borda = new THREE.PointLight(0x9fd8ff, 10, 8, 1.6); borda.position.set(2, 1.2, -0.8); cena.add(borda);

  /* corpo do celular */
  const W = 1.0, H = 2.06, R = 0.17;
  const forma = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  const fone = new THREE.Group();
  cena.add(fone);
  const P = 0.07; // espessura
  const corpoGeo = new THREE.ExtrudeGeometry(forma(W - 0.04, H - 0.04, R - 0.02), { depth: P, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 5, curveSegments: 24 });
  corpoGeo.translate(0, 0, -P / 2);
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x3a3c42, metalness: 1, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  fone.add(new THREE.Mesh(corpoGeo, metal));
  const frente = P / 2 + 0.026;
  // vidro preto da frente
  const vidro = new THREE.Mesh(new THREE.ShapeGeometry(forma(W - 0.03, H - 0.03, R - 0.015), 32), new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: 0.08, metalness: 0, clearcoat: 1 }));
  vidro.position.z = frente; fone.add(vidro);
  // botões laterais
  const botao = (x, y, h) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.018, h, 0.045), metal); b.position.set(x, y, 0); fone.add(b); };
  botao(-W / 2 - 0.004, 0.62, 0.1); botao(-W / 2 - 0.004, 0.42, 0.2); botao(-W / 2 - 0.004, 0.18, 0.2); botao(W / 2 + 0.004, 0.38, 0.3);
  // costas (para quando ele gira)
  const costas = new THREE.Mesh(new THREE.ShapeGeometry(forma(W - 0.03, H - 0.03, R - 0.015), 32), new THREE.MeshPhysicalMaterial({ color: 0x1b2a36, metalness: 0.3, roughness: 0.35, clearcoat: 1 }));
  costas.position.z = -frente; costas.rotation.y = Math.PI; fone.add(costas);
  await respira();

  /* tela: um canvas desenhado a cada quadro com a conversa */
  const SW = 900, SH = Math.round(SW * (H - 0.07) / (W - 0.07)), K = 0.7; // desenha em coordenadas de 900px, guarda em 630px
  const novaTela = () => { const c = document.createElement('canvas'); c.width = Math.round(SW * K); c.height = Math.round(SH * K); const x = c.getContext('2d'); x.setTransform(K, 0, 0, K, 0, 0); return [c, x]; };
  const [tc, gTela] = novaTela();
  let g = gTela;
  const telaGeo = (() => {
    const w = W - 0.07, h = H - 0.07, geo = new THREE.ShapeGeometry(forma(w, h, 0.13), 24);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    return geo;
  })();
  const tex = new THREE.CanvasTexture(tc); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = false;
  const tela = new THREE.Mesh(telaGeo, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  tela.position.z = frente + 0.001; fone.add(tela);
  // brilho do vidro por cima da tela
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const q = c.getContext('2d'); const l = q.createLinearGradient(0, 0, 256, 512);
    l.addColorStop(0, 'rgba(255,255,255,.16)'); l.addColorStop(0.38, 'rgba(255,255,255,.03)'); l.addColorStop(0.42, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(255,255,255,.05)');
    q.fillStyle = l; q.fillRect(0, 0, 256, 512);
    const t = new THREE.CanvasTexture(c);
    const b = new THREE.Mesh(telaGeo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    b.position.z = frente + 0.002; fone.add(b);
  }
  // sombra no "chão"
  {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const q = c.getContext('2d'); const r = q.createRadialGradient(128, 128, 0, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = r; q.fillRect(0, 0, 256, 256);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    s.rotation.x = -Math.PI / 2; s.position.y = -H / 2 - 0.22; cena.add(s);
    var sombra = s;
  }

  /* desenho da tela */
  const textoBolha = (el) => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('.hora').forEach((h) => h.remove()); return c.textContent.trim(); };
  const convs = [...zap.querySelectorAll('.conv')].map((c) => ({ q: textoBolha(c.querySelector('.bolha.eu')), r: textoBolha(c.querySelector('.bolha.ela.r')), chips: [...c.querySelectorAll('.chips span')].map((x) => x.textContent.trim()) }));
  if (!convs.length) convs.push({ q: 'Olá!', r: 'Olá! Como podemos ajudar?', chips: [] });
  const F = '"Source Sans 3", system-ui, sans-serif';
  const FT = '"Sora", "Source Sans 3", system-ui, sans-serif';
  const logo = await new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = 'img/p.svg'; });
  const hoje = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const quebra = (txt, max) => {
    const ps = txt.split(' '), ls = []; let l = '';
    for (const p of ps) { const t = l ? l + ' ' + p : p; if (g.measureText(t).width > max && l) { ls.push(l); l = p; } else l = t; }
    if (l) ls.push(l); return ls;
  };
  const suave = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const pop = (x) => { x = Math.min(1, Math.max(0, x)); return x < 1 ? 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2) : 1; };

  const bolha = (txt, lado, y, k, hora) => {
    g.font = `500 34px ${F}`;
    const max = SW * 0.62, ls = quebra(txt, max);
    const w = Math.min(max, Math.max(...ls.map((l) => g.measureText(l).width))) + 56 + (hora ? 0 : 0);
    const h = ls.length * 44 + 64;
    const x = lado === 'eu' ? SW - 44 - w : 44;
    g.save(); g.globalAlpha *= Math.min(1, k * 1.4);
    const ox = lado === 'eu' ? x + w : x, oy = y + h;
    g.translate(ox, oy); g.scale(0.6 + 0.4 * pop(k), 0.6 + 0.4 * pop(k)); g.translate(-ox, -oy);
    g.fillStyle = lado === 'eu' ? '#005c4b' : '#202c33';
    rr(x, y, w, h, 30); g.fill();
    g.fillStyle = '#e9edef'; g.textBaseline = 'top';
    ls.forEach((l, i) => g.fillText(l, x + 28, y + 22 + i * 44));
    g.font = `500 22px ${F}`; g.fillStyle = 'rgba(233,237,239,.55)'; g.textAlign = 'right';
    g.fillText('09:41', x + w - (lado === 'eu' ? 52 : 22), y + h - 34);
    if (lado === 'eu') { g.strokeStyle = '#53bdeb'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + w - 44, y + h - 22); g.lineTo(x + w - 38, y + h - 16); g.lineTo(x + w - 26, y + h - 30); g.moveTo(x + w - 34, y + h - 18); g.lineTo(x + w - 32, y + h - 16); g.lineTo(x + w - 18, y + h - 30); g.stroke(); }
    g.textAlign = 'left'; g.restore();
    return h;
  };

  const camada = (fn) => { const [c, x] = novaTela(); g = x; fn(); g = gTela; return c; };
  const cFundo = camada(() => {
    g.fillStyle = '#0b141a'; g.fillRect(0, 0, SW, SH);
    g.fillStyle = 'rgba(255,255,255,.025)';
    for (let y = 300; y < SH; y += 46) for (let x = (y / 46) % 2 ? 20 : 43; x < SW; x += 46) { g.beginPath(); g.arc(x, y, 2.2, 0, 6.3); g.fill(); }
    // cabeçalho
    g.fillStyle = '#1f2c34'; g.fillRect(0, 0, SW, 270);
    g.strokeStyle = '#0a84ff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(70, 182); g.lineTo(50, 206); g.lineTo(70, 230); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(136, 206, 36, 0, 6.3); g.fill();
    if (logo) g.drawImage(logo, 114, 182, 44, 48); else { g.fillStyle = '#0875a6'; g.font = `700 34px ${FT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 136, 207); }
    g.fillStyle = '#fff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `600 36px ${FT}`; g.fillText('Promefarma', 192, 190);
    g.fillStyle = '#182229'; rr(SW / 2 - 50, 300, 100, 40, 12); g.fill();
    g.fillStyle = 'rgba(233,237,239,.6)'; g.font = `500 22px ${F}`; g.textAlign = 'center'; g.fillText('Hoje', SW / 2, 321); g.textAlign = 'left';
  });
  await respira();
  const cBloq = camada(() => {
      const b = g.createRadialGradient(SW * 0.25, 0, 0, SW * 0.25, 0, SH * 0.9);
      b.addColorStop(0, '#2a86b8'); b.addColorStop(0.5, '#0d3556'); b.addColorStop(1, '#050b14');
      g.fillStyle = b; g.fillRect(0, 0, SW, SH);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      rr(SW / 2 - 14, 210, 28, 24, 5); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(SW / 2, 210, 10, Math.PI, 0); g.stroke();
      g.font = `600 200px ${FT}`; g.fillText('9:41', SW / 2, 470);
      g.font = `500 36px ${F}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(hoje, SW / 2, 530);
      g.fillStyle = 'rgba(255,255,255,.16)'; rr(50, 620, SW - 100, 140, 40); g.fill();
      g.fillStyle = '#fff'; rr(80, 652, 76, 76, 20); g.fill();
      if (logo) g.drawImage(logo, 96, 664, 44, 52);
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `600 32px ${FT}`; g.fillText('Promefarma', 180, 680);
      g.font = `500 30px ${F}`; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Olá! Como podemos ajudar?', 180, 724);
      g.font = `500 24px ${F}`; g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'right'; g.fillText('agora', SW - 80, 680);
      g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `500 28px ${F}`; g.fillText('Deslize para abrir', SW / 2, SH - 110);
      g.fillStyle = 'rgba(255,255,255,.85)'; rr(SW / 2 - 140, SH - 50, 280, 10, 5); g.fill();
  });
  await respira();
  const cTopo = camada(() => {
    g.fillStyle = '#fff'; g.font = `600 34px ${F}`; g.textBaseline = 'middle'; g.fillText('9:41', 96, 72);
    for (let i = 0; i < 4; i++) { g.fillRect(SW - 236 + i * 14, 84 - (i + 1) * 7, 9, (i + 1) * 7); }
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2.5; rr(SW - 160, 58, 62, 28, 8); g.stroke(); g.fillStyle = '#fff'; rr(SW - 156, 62, 46, 20, 5); g.fill();
    g.fillStyle = '#000'; rr(SW / 2 - 130, 36, 260, 72, 36); g.fill();
    g.fillStyle = '#10131a'; g.beginPath(); g.arc(SW / 2 + 90, 72, 13, 0, 6.3); g.fill();
  });
  const desenhaTela = (agora, aberto, abertoK, conv, tConv) => {
    g.drawImage(cFundo, 0, 0, SW, SH);
    const s = (agora - tConv) / 1000;
    const digitando = aberto && s > 1.3 && s < 3.2;
    g.font = `500 24px ${F}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = digitando ? '#25d366' : 'rgba(233,237,239,.6)';
    g.fillText(digitando ? 'digitando…' : 'online', 192, 228);
    // mensagens da conversa atual
    if (aberto) {
      const c = convs[conv];
      const sai = 1 - suave((s - 7.4) / 0.5);
      g.save(); g.globalAlpha = sai;
      let y = 380;
      if (s > 0.5) y += bolha(c.q, 'eu', y, (s - 0.5) / 0.45) + 24;
      if (digitando) {
        const k = Math.min(1, (s - 1.3) / 0.3);
        g.save(); g.globalAlpha *= k; g.fillStyle = '#202c33'; rr(44, y, 140, 76, 30); g.fill();
        for (let i = 0; i < 3; i++) { const a = 0.35 + 0.65 * Math.max(0, Math.sin(agora / 180 - i * 0.9)); g.fillStyle = `rgba(233,237,239,${a})`; g.beginPath(); g.arc(84 + i * 30, y + 38, 8, 0, 6.3); g.fill(); }
        g.restore();
      }
      if (s > 3.2) {
        y += bolha(c.r, 'ela', y, (s - 3.2) / 0.45) + 28;
        const k = suave((s - 4.1) / 0.5);
        if (k > 0) {
          g.save(); g.globalAlpha *= k; g.font = `500 28px ${F}`;
          let x = 44;
          for (const t of (c.chips.length ? c.chips : ['Fazer cotação', 'Falar com consultor'])) {
            const w = g.measureText(t).width + 48;
            g.strokeStyle = 'rgba(37,211,102,.7)'; g.lineWidth = 2.5; rr(x, y + (1 - k) * 20, w, 60, 30); g.stroke();
            g.fillStyle = '#25d366'; g.textBaseline = 'middle'; g.fillText(t, x + 24, y + 30 + (1 - k) * 20); x += w + 16;
          }
          g.restore();
        }
      }
      g.restore();
    }
    if (abertoK < 1) {
      g.save(); g.translate(0, -SH * suave(abertoK)); g.globalAlpha = 1 - 0.7 * abertoK;
      g.drawImage(cBloq, 0, 0, SW, SH);
      g.restore();
    }
    g.drawImage(cTopo, 0, 0, SW, SH);
    tex.needsUpdate = true;
  };

  /* estado vindo do site.js (o celular de CSS continua sendo a fonte: aberto e conversa ativa) */
  const telaCss = zap.querySelector('.tela');
  const convsCss = [...zap.querySelectorAll('.conv')];
  let convAtual = -1, tConv = performance.now(), abertoK = 0;

  /* tamanho */
  const ajusta = () => {
    const w = caixa.clientWidth, h = caixa.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // tela estreita: afasta a câmera para o aparelho caber inteiro na largura
    camera.position.z = Math.min(6, 3.15 * Math.max(1, 0.95 / camera.aspect));
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(ajusta).observe(caixa); ajusta();
  await respira();
  let zapTopo = 0;
  const mede = () => { zapTopo = zap.getBoundingClientRect().top + scrollY; };
  mede(); new ResizeObserver(mede).observe(document.body); addEventListener('load', mede);

  /* mouse */
  let mx = 0, my = 0, rx = 0, ry = 0;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) zap.addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });
  zap.addEventListener('pointerleave', () => { mx = 0; my = 0; });

  let visivel = true, rodando = false;
  const liga = () => { if (!rodando && visivel && !document.hidden) { rodando = true; ant = performance.now(); requestAnimationFrame(loop); } };
  new IntersectionObserver((es) => { visivel = es[0].isIntersecting; liga(); }, { rootMargin: '250px 0px' }).observe(caixa);
  document.addEventListener('visibilitychange', liga);

  // Enquanto a página rola, o 3D pausa na última pose e volta quando a rolagem para (desenhar em ritmo reduzido
  // não adiantou: qualquer quadro de WebGL durante a rolagem disputa a GPU).
  // Motivo: no Chrome a mesma thread da GPU desenha o WebGL e os pedaços novos da página; em telas grandes
  // (4K com GPU integrada) os dois juntos derrubavam a rolagem para uns 30 fps. Medido: sem desenhar o 3D, 57 fps.
  // Só no computador com mouse: no celular a rolagem por toque tem inércia e dispara 'scroll' sem parar, então a pausa
  // deixava o aparelho congelado inclinado e ele só se endireitava quando a rolagem acabava.
  let rolouEm = -1e9, desenhouEm = 0;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) addEventListener('scroll', () => { rolouEm = performance.now(); }, { passive: true });

  let ant = performance.now(), ultimaChave = '', ultimoDesenho = 0, pS = 0;
  const loop = (agora) => {
    if (!visivel || document.hidden) { rodando = false; return; }
    requestAnimationFrame(loop);
    // pausa só depois do primeiro desenho: o celular já aparece mesmo se a seção entrar durante a rolagem
    if (desenhouEm && agora - rolouEm < 160) { ant = agora; return; }
    desenhouEm = agora;
    const dt = Math.min(64, agora - ant) / 1000; ant = agora;
    if (dt < 0.2) vigia(dt);
    const aberto = telaCss ? telaCss.classList.contains('aberto') : true;
    const ativa = Math.max(0, convsCss.findIndex((c) => c.classList.contains('ativa')));
    if (ativa !== convAtual) { convAtual = ativa; tConv = agora; }
    if (aberto && abertoK === 0) tConv = agora; // a primeira conversa começa quando desbloqueia
    abertoK += ((aberto ? 1 : 0) - abertoK) * Math.min(1, dt * 3.2);
    if (Math.abs(abertoK - (aberto ? 1 : 0)) < 0.002) abertoK = aberto ? 1 : 0;
    const sc = (agora - tConv) / 1000;
    const anima = (abertoK > 0 && abertoK < 1) || (aberto && (sc < 4.8 || sc > 7.3));
    const chave = `${convAtual}|${aberto}|${abertoK}|${anima}`;
    if (chave !== ultimaChave || (anima && agora - ultimoDesenho > 14)) { desenhaTela(agora, aberto, abertoK, convAtual, tConv); ultimaChave = chave; ultimoDesenho = agora; }

    // pose: inclinado quando a seção entra, se endireita conforme ela sobe; flutua; segue o mouse
    const topo = zapTopo - scrollY;
    const p = Math.min(1, Math.max(0, (innerHeight - topo) / (innerHeight * 0.9)));
    pS += (p - pS) * (1 - Math.exp(-dt * 7));
    const e = 1 - Math.pow(1 - pS, 3);
    const am = 1 - Math.exp(-dt * 5);
    rx += ((reduz ? 0 : my * 0.16) - rx) * am;
    ry += ((reduz ? 0 : mx * 0.3) - ry) * am;
    const flu = reduz ? 0 : Math.sin(agora / 1400), bal = reduz ? 0 : Math.sin(agora / 2300);
    fone.rotation.set(0.32 * (1 - e) + 0.04 + rx + flu * 0.025, -0.55 * (1 - e) - 0.16 + ry + bal * 0.06, 0.1 * (1 - e) + 0.02 + flu * 0.012);
    fone.position.y = -0.35 * (1 - e) + flu * 0.045 - 0.02; // entrada curta: mesmo pausado na rolagem, o celular fica à vista
    sombra.material.opacity = 0.45 + 0.25 * e;
    sombra.scale.setScalar(1 - flu * 0.04);
    renderer.render(cena, camera);
    if (!pronto) { pronto = true; zap.classList.add('tem3d'); }
  };
  // compila os shaders em paralelo (sem travar a página) antes do primeiro desenho
  let pronto = false;
  if (renderer.compileAsync) { try { await renderer.compileAsync(cena, camera); } catch (e) { /* segue e compila no desenho */ } }
  await respira();
  liga();
}
