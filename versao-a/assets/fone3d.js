// Celular 3D da seção do WhatsApp (three.js, só as peças usadas).
// Trazido da versão B (Lucas) em 16/12/2026, a pedido do Richard: moldura prateada escovada, luz de estúdio, tela feita
// de peças desenhadas uma vez só (a animação só move e esmaece as peças, nada é reenviado à placa de vídeo) e quadro
// novo só quando algo muda. Adaptado à versão A: fonte e textos da página, data de hoje, pacote three-site.min.js.
// Monta com o navegador ocioso logo após o carregamento; o primeiro desenho é feito fora da tela, então o celular
// de CSS nunca é trocado na frente da pessoa. Sem WebGL ou com menos movimento pedido, fica o celular de CSS.
const zap = document.querySelector('.zap');
const temGL = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
if (zap && temGL && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  let foi = false;
  const vai = () => { if (foi) return; foi = true; io.disconnect(); iniciar().catch((e) => console.warn('[fone3d]', e)); };
  // monta a cena com o navegador ocioso logo após o carregamento, antes de a pessoa chegar na seção (montar no meio da rolagem engasga)
  const ocioso = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));
  if (document.readyState === 'complete') setTimeout(() => ocioso(vai), 1500); else addEventListener('load', () => setTimeout(() => ocioso(vai), 1500), { once: true });
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) vai(); }, { rootMargin: '1500px 0px' });
  io.observe(zap);
}

async function iniciar() {
  const THREE = await import('./vendor/three-site.min.js');
  const F = '"Source Sans 3", system-ui, sans-serif';
  await Promise.all(['400 34px', '500 34px', '600 34px', '700 34px'].map((f) => document.fonts.load(`${f} ${F}`))).catch(() => {});
  const respira = () => new Promise((ok) => ('requestIdleCallback' in window ? requestIdleCallback(ok, { timeout: 150 }) : setTimeout(ok, 16)));
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const caixa = document.createElement('div');
  caixa.className = 'fone3d';
  caixa.setAttribute('aria-hidden', 'true');
  zap.appendChild(caixa);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('sem contexto');
  } catch (e) { caixa.remove(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25)); // menos pixels: o 3D é o que mais pesa
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  caixa.appendChild(renderer.domElement);
  // a classe tem3d (que esconde o celular de CSS) só entra depois do primeiro desenho, no fim da montagem

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0.49, 3.15);

  /* estúdio para os reflexos: fundo escuro com softboxes, como foto de produto */
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const q = c.getContext('2d');
    const v = q.createLinearGradient(0, 0, 0, 512);
    v.addColorStop(0, '#2a3038'); v.addColorStop(0.5, '#0b0e12'); v.addColorStop(1, '#020304');
    q.fillStyle = v; q.fillRect(0, 0, 1024, 512);
    const caixaLuz = (x, y, w, h, cor, blur) => { q.save(); q.filter = `blur(${blur}px)`; q.fillStyle = cor; q.fillRect(x, y, w, h); q.restore(); };
    caixaLuz(380, 30, 300, 70, '#ffffff', 10);          // softbox grande em cima
    caixaLuz(120, 120, 34, 260, '#f2f6ff', 6);          // faixa vertical à esquerda (desenha a linha de luz na lateral)
    caixaLuz(860, 110, 28, 280, '#dfe9ff', 6);          // faixa vertical à direita
    caixaLuz(560, 150, 90, 160, 'rgba(10,161,208,.95)', 18); // luz azul da marca
    caixaLuz(0, 470, 1024, 42, 'rgba(255,255,255,.08)', 12); // rebatedor no chão
    caixaLuz(200, 20, 620, 40, '#ffffff', 14);           // faixa larga de cima (risca de luz na moldura prateada)
    caixaLuz(700, 200, 260, 120, 'rgba(255,255,255,.85)', 20); // janela à direita
    caixaLuz(40, 240, 200, 90, 'rgba(235,242,255,.7)', 20);   // rebatedor à esquerda
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer);
    cena.environment = pm.fromEquirectangular(t).texture;
    t.dispose(); pm.dispose();
  }
  await respira();

  cena.add(new THREE.HemisphereLight(0xdfefff, 0x05080b, 0.35));
  const chave = new THREE.DirectionalLight(0xffffff, 2.2); chave.position.set(-2.5, 3, 4); cena.add(chave);
  // holofote de cima à esquerda, a mesma direção da luz desenhada no CSS: acende o topo da moldura
  const topo = new THREE.SpotLight(0xe6f2ff, 26, 9, 0.5, 0.6, 1.2); topo.position.set(-1.1, 3.2, 1.6); topo.target.position.set(0, 0.6, 0); cena.add(topo, topo.target);
  const azul = new THREE.PointLight(0x0aa1d0, 18, 8, 1.6); azul.position.set(-1.8, 0.4, -1.2); cena.add(azul);
  const borda = new THREE.PointLight(0x9fd8ff, 10, 8, 1.6); borda.position.set(2, 1.2, -0.8); cena.add(borda);
  // luz branca baixa à esquerda: acende a lateral prateada com os botões
  const lateral = new THREE.PointLight(0xffffff, 16, 7, 1.4); lateral.position.set(-2.4, -0.8, 1.6); cena.add(lateral);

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
  const corpoGeo = new THREE.ExtrudeGeometry(forma(W - 0.04, H - 0.04, R - 0.02), { depth: P, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 8, curveSegments: 32 });
  corpoGeo.translate(0, 0, -P / 2);
  const escovado = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const q = c.getContext('2d'); q.fillStyle = '#7a7a7a'; q.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) { const v = 90 + Math.random() * 90 | 0; q.fillStyle = `rgba(${v},${v},${v},.35)`; q.fillRect(0, Math.random() * 256, 256, Math.random() * 1.4 + 0.3); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 6);
    return t;
  })();
  const metal = new THREE.MeshStandardMaterial({ color: 0xc4c9d0, metalness: 1, roughness: 0.3, roughnessMap: escovado, envMapIntensity: 1.5 });
  // laterais com UV próprio: os riscos do escovado seguem a volta do aparelho
  {
    const pos = corpoGeo.attributes.position, uv = corpoGeo.attributes.uv, lado = corpoGeo.groups[1];
    for (let i = lado.start; i < lado.start + lado.count; i++) uv.setXY(i, (Math.atan2(pos.getY(i), pos.getX(i)) / 6.2832 + 0.5) * 3, (pos.getZ(i) + P) / (P * 2));
  }
  const ladoMat = new THREE.MeshStandardMaterial({ color: 0xd3d8de, metalness: 1, roughness: 0.2, envMapIntensity: 2.4 }); // prata espelhado
  fone.add(new THREE.Mesh(corpoGeo, [metal, ladoMat]));
  // linhas de antena (plástico escuro cortando a moldura)
  const antenaMat = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.65, metalness: 0 });
  const antena = (x, y, vert) => { const a = new THREE.Mesh(new THREE.BoxGeometry(vert ? 0.006 : 0.02, vert ? 0.02 : 0.006, P), antenaMat); a.position.set(x, y, 0); fone.add(a); };
  antena(-W / 2 + 0.009, H / 2 - 0.3, false); antena(W / 2 - 0.009, H / 2 - 0.3, false); antena(-W / 2 + 0.009, -H / 2 + 0.3, false); antena(W / 2 - 0.009, -H / 2 + 0.3, false);
  antena(0.18, H / 2 - 0.009, true); antena(-0.2, -H / 2 + 0.009, true);
  // entrada USB-C e furos do alto-falante na base
  const furo = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.8 });
  { const usb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.06, 4, 12), furo); usb.rotation.z = Math.PI / 2; usb.scale.set(1, 1, 0.9); usb.position.set(0, -H / 2 + 0.004, 0); fone.add(usb); }
  for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 10), furo); f.position.set(sx * (0.12 + i * 0.022), -H / 2 + 0.003, 0); fone.add(f); }
  const frente = P / 2 + 0.026;
  // vidro preto da frente
  const vidro = new THREE.Mesh(new THREE.ShapeGeometry(forma(W - 0.03, H - 0.03, R - 0.015), 32), new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.06, metalness: 0, envMapIntensity: 1.4 }));
  vidro.position.z = frente; fone.add(vidro);
  // botões laterais
  // botões: cápsulas de metal polido, achatadas contra a moldura
  const botaoMat = ladoMat; // mesmo acabamento da moldura, para não destacar
  const botao = (x, y, h) => { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, h - 0.028, 6, 16), botaoMat); b.scale.set(0.45, 1, 1.25); b.position.set(x - Math.sign(x) * 0.004, y, 0); fone.add(b); };
  botao(-W / 2 - 0.004, 0.62, 0.1); botao(-W / 2 - 0.004, 0.42, 0.2); botao(-W / 2 - 0.004, 0.18, 0.2); botao(W / 2 + 0.004, 0.38, 0.3);
  // costas (para quando ele gira)
  const costas = new THREE.Mesh(new THREE.ShapeGeometry(forma(W - 0.03, H - 0.03, R - 0.015), 32), new THREE.MeshStandardMaterial({ color: 0x1b2a36, metalness: 0.3, roughness: 0.3, roughnessMap: escovado }));
  costas.position.z = -frente; costas.rotation.y = Math.PI; fone.add(costas);
  await respira();

  /* tela: cada parte é desenhada uma vez numa textura própria; a animação só move, escala e esmaece essas peças.
     Nenhuma imagem é reenviada para a placa de vídeo depois de pronta. */
  const SW = 900, SH = Math.round(SW * (H - 0.07) / (W - 0.07)); // coordenadas da tela em "px" de 900 de largura
  const u = (W - 0.07) / SW, zT = frente + 0.001;
  let g;
  const pinta = (w, h, k, fn) => {
    const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
    g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); fn();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  };
  const telaGeo = (() => {
    const w = W - 0.07, h = H - 0.07, geo = new THREE.ShapeGeometry(forma(w, h, 0.13), 24);
    const pos = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    return geo;
  })();
  const matPeca = (t, ordem) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
  // peça retangular em (x, y, w, h) da tela; pivô opcional (ax, ay) para crescer a partir de um canto
  const peca = (t, x, y, w, h, z, ordem, ax = x + w / 2, ay = y + h / 2) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w * u, h * u), matPeca(t));
    m.position.set((x + w / 2 - ax) * u, -(y + h / 2 - ay) * u, 0); m.renderOrder = ordem;
    const gr = new THREE.Group(); gr.position.set((ax - SW / 2) * u, (SH / 2 - ay) * u, zT + z); gr.add(m);
    gr.mat = m.material; fone.add(gr); return gr;
  };

  const F2 = F;
  const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const quebra = (txt, max) => {
    const ps = txt.split(' '), ls = []; let l = '';
    for (const p of ps) { const t = l ? l + ' ' + p : p; if (g.measureText(t).width > max && l) { ls.push(l); l = p; } else l = t; }
    if (l) ls.push(l); return ls;
  };
  const suave = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const pop = (x) => { x = Math.min(1, Math.max(0, x)); return x < 1 ? 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2) : 1; };

  // fundo fixo da conversa (opaco), no visual atual do WhatsApp no iOS: barras de vidro flutuando sobre o papel de parede
  const vidroUI = (x, y, w, h, r) => {
    g.fillStyle = 'rgba(46,50,52,.78)'; rr(x, y, w, h, r); g.fill();
    const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, 'rgba(255,255,255,.26)'); l.addColorStop(0.45, 'rgba(255,255,255,.05)'); l.addColorStop(1, 'rgba(255,255,255,.14)');
    g.strokeStyle = l; g.lineWidth = 2; rr(x + 1, y + 1, w - 2, h - 2, r - 1); g.stroke();
  };
  const tela = new THREE.Mesh(telaGeo, new THREE.MeshBasicMaterial({ map: pinta(SW, SH, 0.6, () => {
    g.fillStyle = '#0c1013'; g.fillRect(0, 0, SW, SH);
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
    const icones = [
      () => { rr(-22, -10, 44, 20, 10); g.stroke(); g.beginPath(); g.moveTo(0, -10); g.lineTo(0, 10); g.stroke(); },          // cápsula
      () => { g.beginPath(); g.moveTo(-6, -18); g.lineTo(6, -18); g.lineTo(6, -6); g.lineTo(18, -6); g.lineTo(18, 6); g.lineTo(6, 6); g.lineTo(6, 18); g.lineTo(-6, 18); g.lineTo(-6, 6); g.lineTo(-18, 6); g.lineTo(-18, -6); g.lineTo(-6, -6); g.closePath(); g.stroke(); }, // cruz
      () => { g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-26, -2, -12, -22, 0, -8); g.bezierCurveTo(12, -22, 26, -2, 0, 16); g.stroke(); }, // coração
      () => { rr(-18, -16, 36, 32, 6); g.stroke(); g.beginPath(); g.moveTo(-18, -4); g.lineTo(18, -4); g.stroke(); },          // caixa
      () => { g.beginPath(); g.arc(0, 0, 14, 0, 6.3); g.stroke(); g.beginPath(); g.moveTo(-10, 10); g.lineTo(10, -10); g.stroke(); }, // comprimido
    ];
    let n = 0;
    for (let y = 40; y < SH; y += 96) for (let x = (y / 96) % 2 ? 50 : 98; x < SW; x += 96) {
      g.save(); g.translate(x, y); g.rotate(((n * 37) % 7 - 3) * 0.18); icones[n++ % icones.length](); g.restore();
    }
    // véus escuros no alto e embaixo, para as barras de vidro lerem bem
    let v = g.createLinearGradient(0, 0, 0, 300); v.addColorStop(0, 'rgba(12,16,19,.95)'); v.addColorStop(1, 'rgba(12,16,19,0)'); g.fillStyle = v; g.fillRect(0, 0, SW, 300);
    v = g.createLinearGradient(0, SH - 330, 0, SH); v.addColorStop(0, 'rgba(12,16,19,0)'); v.addColorStop(0.5, 'rgba(12,16,19,.85)'); v.addColorStop(1, 'rgba(12,16,19,.98)'); g.fillStyle = v; g.fillRect(0, SH - 330, SW, 330);
    // cabeçalho: voltar (vidro), avatar, nome, e vídeo/ligação numa pílula de vidro
    g.lineCap = 'round'; g.lineJoin = 'round';
    vidroUI(36, 160, 80, 80, 40);
    g.strokeStyle = '#fff'; g.lineWidth = 5.5; g.beginPath(); g.moveTo(83, 183); g.lineTo(67, 200); g.lineTo(83, 217); g.stroke();
    const av = g.createLinearGradient(134, 162, 210, 238); av.addColorStop(0, '#5fd0f2'); av.addColorStop(1, '#0875a6');
    g.fillStyle = av; g.beginPath(); g.arc(172, 200, 38, 0, 6.3); g.fill();
    g.fillStyle = '#fff'; g.font = `700 38px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 173, 202);
    g.textAlign = 'left'; g.font = `600 34px ${F}`; g.fillText('Promefarma', 226, 184);
    const nx = 226 + g.measureText('Promefarma').width + 12;
    g.fillStyle = '#21c063'; g.beginPath(); g.arc(nx + 13, 184, 13, 0, 6.3); g.fill();
    g.strokeStyle = '#0c1013'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(nx + 7, 184); g.lineTo(nx + 11.5, 189); g.lineTo(nx + 19, 179); g.stroke();
    vidroUI(SW - 206, 160, 170, 80, 40);
    g.strokeStyle = '#fff'; g.lineWidth = 4;
    rr(SW - 186, 186, 42, 30, 8); g.stroke(); g.beginPath(); g.moveTo(SW - 144, 196); g.lineTo(SW - 128, 187); g.lineTo(SW - 128, 215); g.lineTo(SW - 144, 206); g.closePath(); g.stroke();
    g.save(); g.translate(SW - 98, 181); g.scale(1.6, 1.6); g.fillStyle = '#fff';
    g.fill(new Path2D('M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z')); g.restore();
    // "Hoje" e aviso de criptografia
    vidroUI(SW / 2 - 58, 298, 116, 46, 23);
    g.fillStyle = 'rgba(233,237,239,.85)'; g.font = `500 23px ${F}`; g.textAlign = 'center'; g.fillText('Hoje', SW / 2, 322);
    // boas-vindas da Promefarma (as perguntas para tocar ficam logo abaixo, como respostas rápidas do WhatsApp Business)
    g.textAlign = 'left'; g.font = `400 33px ${F}`;
    const bw0 = g.measureText('Olá! Como podemos ajudar?').width + 130;
    g.fillStyle = '#242626'; rr(40, 370, bw0, 77, 26); g.fill();
    g.beginPath(); g.moveTo(70, 370); g.lineTo(26, 370); g.quadraticCurveTo(38, 378, 40, 400); g.lineTo(70, 400); g.closePath(); g.fill();
    g.fillStyle = '#e9edef'; g.textBaseline = 'top'; g.fillText('Olá! Como podemos ajudar?', 62, 386);
    g.font = `500 21px ${F}`; g.fillStyle = 'rgba(233,237,239,.6)'; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText('09:40', 40 + bw0 - 18, 433);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    // barra de digitar: +, campo de mensagem e microfone verde
    const cy = SH - 130;
    vidroUI(36, cy - 38, 76, 76, 38);
    g.strokeStyle = '#fff'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(58, cy); g.lineTo(90, cy); g.moveTo(74, cy - 16); g.lineTo(74, cy + 16); g.stroke();
    vidroUI(126, cy - 38, SW - 266, 76, 38);
    g.fillStyle = 'rgba(233,237,239,.5)'; g.font = `500 27px ${F}`; g.textBaseline = 'middle'; g.fillText('Mensagem', 156, cy + 1);
    g.strokeStyle = 'rgba(233,237,239,.75)'; g.lineWidth = 3.5; const fx = SW - 186;
    g.beginPath(); g.arc(fx, cy, 16, 0, 6.3); g.stroke(); g.beginPath(); g.arc(fx, cy + 2, 8, 0.3, Math.PI - 0.3); g.stroke();
    g.fillStyle = 'rgba(233,237,239,.75)'; g.beginPath(); g.arc(fx - 6, cy - 5, 2.4, 0, 6.3); g.arc(fx + 6, cy - 5, 2.4, 0, 6.3); g.fill();
    g.fillStyle = '#21c063'; g.beginPath(); g.arc(SW - 88, cy, 38, 0, 6.3); g.fill();
    g.strokeStyle = '#0c1013'; g.lineWidth = 4; rr(SW - 98, cy - 22, 20, 30, 10); g.stroke();
    g.beginPath(); g.arc(SW - 88, cy - 2, 16, 0.25, Math.PI - 0.25); g.moveTo(SW - 88, cy + 14); g.lineTo(SW - 88, cy + 22); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.85)'; rr(SW / 2 - 140, SH - 34, 280, 10, 5); g.fill();
  }), toneMapped: false }));
  tela.position.z = zT; fone.add(tela);

  // barra de status e ilha, sempre por cima
  peca(pinta(SW, 120, 0.75, () => {
    g.fillStyle = '#fff'; g.font = `600 34px ${F}`; g.textBaseline = 'middle'; g.fillText('9:41', 96, 72);
    for (let i = 0; i < 4; i++) { g.fillRect(SW - 236 + i * 14, 84 - (i + 1) * 7, 9, (i + 1) * 7); }
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2.5; rr(SW - 160, 58, 62, 28, 8); g.stroke(); g.fillStyle = '#fff'; rr(SW - 156, 62, 46, 20, 5); g.fill();
    g.fillStyle = '#000'; rr(SW / 2 - 130, 36, 260, 72, 36); g.fill();
    g.fillStyle = '#10131a'; g.beginPath(); g.arc(SW / 2 + 90, 72, 13, 0, 6.3); g.fill();
  }), 0, 0, SW, 120, 0.0009, 5);

  // "online" / "digitando…"
  const status = (txt, cor) => peca(pinta(220, 34, 0.75, () => { g.font = `500 24px ${F}`; g.textBaseline = 'middle'; g.fillStyle = cor; g.fillText(txt, 0, 17); }), 226, 205, 220, 34, 0.0003, 1);
  const stOnline = status('online', 'rgba(233,237,239,.6)'), stDig = status('digitando…', '#21c063');

  // tela de bloqueio: sobe e é cortada na borda de cima da tela
  // a textura tem o dobro da altura (metade de baixo vazia): rolar a textura sobe o bloqueio sem sair dos cantos arredondados
  const bloqTex = pinta(SW, SH * 2, 0.6, () => {
      const b = g.createRadialGradient(SW * 0.25, 0, 0, SW * 0.25, 0, SH * 0.9);
      b.addColorStop(0, '#2a86b8'); b.addColorStop(0.5, '#0d3556'); b.addColorStop(1, '#050b14');
      g.fillStyle = b; g.fillRect(0, 0, SW, SH);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      rr(SW / 2 - 14, 210, 28, 24, 5); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(SW / 2, 210, 10, Math.PI, 0); g.stroke();
      g.font = `600 220px ${F}`; g.fillText('9:41', SW / 2, 470);
      g.font = `500 36px ${F}`; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), SW / 2, 530);
      g.fillStyle = 'rgba(255,255,255,.16)'; rr(50, 620, SW - 100, 140, 40); g.fill();
      g.fillStyle = '#25d366'; rr(80, 652, 76, 76, 20); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(118, 690, 22, 0, 6.3); g.fill(); g.fillStyle = '#25d366'; g.beginPath(); g.arc(118, 690, 15, 0, 6.3); g.fill();
      g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `600 32px ${F}`; g.fillText('Promefarma', 180, 680);
      g.font = `500 30px ${F}`; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText('Olá! Como podemos ajudar?', 180, 724);
      g.font = `500 24px ${F}`; g.fillStyle = 'rgba(255,255,255,.55)'; g.textAlign = 'right'; g.fillText('agora', SW - 80, 680);
      g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.7)'; g.font = `500 28px ${F}`; g.fillText('Role para abrir', SW / 2, SH - 110);
      g.fillStyle = 'rgba(255,255,255,.85)'; rr(SW / 2 - 140, SH - 50, 280, 10, 5); g.fill();
  });
  bloqTex.repeat.set(1, 0.5); bloqTex.offset.set(0, 0.5);
  const bloq = new THREE.Mesh(telaGeo, new THREE.MeshBasicMaterial({ map: bloqTex, transparent: true, depthWrite: false, toneMapped: false }));
  bloq.position.z = zT + 0.0006; bloq.renderOrder = 4; fone.add(bloq);

  // conversas
  // conversas: os mesmos textos do celular de CSS da página
  const textoBolha = (el) => { if (!el) return ''; const c = el.cloneNode(true); c.querySelectorAll('.hora').forEach((h) => h.remove()); return c.textContent.trim(); };
  const convs = [...zap.querySelectorAll('.conv')].map((c) => ({ q: textoBolha(c.querySelector('.bolha.eu')), r: textoBolha(c.querySelector('.bolha.ela.r')) })).filter((c) => c.q && c.r);
  if (!convs.length) convs.push({ q: 'Vocês atendem hospitais em Santa Catarina?', r: 'Atendemos sim! Hospitais, clínicas e órgãos públicos no Paraná, em Santa Catarina e em outros estados.' });
  await respira();
  const medida = document.createElement('canvas').getContext('2d');
  const RAB = 14; // rabinho do balão
  const formaBolha = (x, w, h, eu, cor) => {
    g.fillStyle = cor; rr(x, 0, w, h, 26); g.fill();
    g.beginPath();
    if (eu) { g.moveTo(x + w - 30, 0); g.lineTo(x + w + RAB, 0); g.quadraticCurveTo(x + w + 2, 8, x + w, 30); g.lineTo(x + w - 30, 30); }
    else { g.moveTo(x + 30, 0); g.lineTo(x - RAB, 0); g.quadraticCurveTo(x - 2, 8, x, 30); g.lineTo(x + 30, 30); }
    g.closePath(); g.fill();
  };
  const bolha = (txt, eu, y) => {
    g = medida; g.font = `400 33px ${F}`;
    const max = SW * 0.64, ls = quebra(txt, max);
    const ult = g.measureText(ls[ls.length - 1]).width, meta = eu ? 118 : 86; // espaço da hora (e dos tiques) na última linha
    const cabe = ult + meta < max;
    const w = Math.max(Math.min(max, Math.max(...ls.map((l) => g.measureText(l).width))), cabe ? ult + meta : 0) + 44;
    const h = ls.length * 43 + (cabe ? 34 : 70);
    const x = eu ? SW - 40 - w : 40;
    const t = pinta(w + RAB, h, 0.75, () => {
      const bx = eu ? 0 : RAB;
      formaBolha(bx, w, h, eu, eu ? '#144d37' : '#242626');
      g.font = `400 33px ${F}`; g.fillStyle = '#e9edef'; g.textBaseline = 'top';
      ls.forEach((l, i) => g.fillText(l, bx + 22, 16 + i * 43));
      g.font = `500 21px ${F}`; g.fillStyle = 'rgba(233,237,239,.6)'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      const hx = bx + w - (eu ? 50 : 18);
      g.fillText('09:41', hx, h - 14);
      if (eu) { g.strokeStyle = '#53bdeb'; g.lineWidth = 2.6; const tx = bx + w - 42, ty = h - 22; g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 6, ty + 6); g.lineTo(tx + 17, ty - 7); g.moveTo(tx + 10, ty + 2); g.lineTo(tx + 14, ty + 6); g.lineTo(tx + 25, ty - 7); g.stroke(); }
    });
    const sx = eu ? x : x - RAB;
    return { gr: peca(t, sx, y, w + RAB, h, 0.0003, 2, eu ? x + w : x, y), h, w };
  };
  // botões de resposta rápida (como os do WhatsApp Business), logo abaixo da resposta
  const botoes = (w) => pinta(w, 2 * 72 + 6, 0.75, () => {
    ['Fazer cotação', 'Falar com consultor'].forEach((t, i) => {
      const y = i * 78;
      g.fillStyle = '#242626'; rr(0, y, w, 72, 22); g.fill();
      g.font = `500 29px ${F}`; g.fillStyle = '#21c063'; g.textAlign = 'center'; g.textBaseline = 'middle';
      const tw = g.measureText(t).width;
      g.fillText(t, w / 2 + 18, y + 37);
      g.strokeStyle = '#21c063'; g.lineWidth = 3; const ix = w / 2 - tw / 2 - 16, iy = y + 37;
      g.beginPath(); g.moveTo(ix + 6, iy - 10); g.lineTo(ix - 6, iy); g.lineTo(ix + 6, iy + 10); g.moveTo(ix - 6, iy); g.quadraticCurveTo(ix + 14, iy - 1, ix + 16, iy + 12); g.stroke();
    });
  });
  const pontoTex = pinta(16, 16, 1, () => { g.fillStyle = '#e9edef'; g.beginPath(); g.arc(8, 8, 8, 0, 6.3); g.fill(); });
  const digTex = pinta(140 + RAB, 70, 0.75, () => formaBolha(RAB, 140, 70, false, '#242626'));
  const Y0 = 600;
  const cs = convs.map((c) => {
    const q = bolha(c.q, true, Y0);
    const y1 = Y0 + q.h + 22;
    const r = bolha(c.r, false, y1);
    const bw = Math.max(r.w, 460);
    const bt = peca(botoes(bw), 40, y1 + r.h + 8, bw, 2 * 72 + 6, 0.0003, 2);
    const dig = peca(digTex, 40 - RAB, y1, 140 + RAB, 70, 0.0003, 2, 40, y1);
    const pts = [0, 1, 2].map((i) => peca(pontoTex, 66 + i * 30, y1 + 27, 16, 16, 0.00035, 3));
    return { q: q.gr, r: r.gr, bt, btY: bt.position.y, dig, pts, btR: { x: 40, y: y1 + r.h + 8, w: bw } };
  });

  // perguntas para tocar (interativo): cada uma abre a conversa dela no celular
  const perguntas = ['Atendem em SC?', 'Licitações', 'Linhas de produtos'];
  const CHY = 462, CHH = 62; // logo abaixo do "Olá! Como podemos ajudar?"
  g = medida; g.font = `500 26px ${F}`;
  let chx = 40;
  const chips = perguntas.map((t) => {
    const w = Math.ceil(g.measureText(t).width) + 52, x = chx; chx += w + 14;
    const tex = (est) => pinta(w, CHH, 0.75, () => {
      g.fillStyle = est === 2 ? 'rgba(33,192,99,.2)' : est === 1 ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.08)'; rr(1, 1, w - 2, CHH - 2, CHH / 2); g.fill();
      g.strokeStyle = est === 2 ? '#21c063' : 'rgba(255,255,255,.2)'; g.lineWidth = 2; rr(1, 1, w - 2, CHH - 2, CHH / 2); g.stroke();
      g.font = `500 26px ${F}`; g.fillStyle = est === 2 ? '#21c063' : '#e9edef'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, CHH / 2 + 1);
    });
    return { x, w, est: [0, 1, 2].map((e) => peca(tex(e), x, CHY, w, CHH, 0.0003, 2)) };
  });
  let sobre = '', btOp = 0;
  const atualizaChips = () => chips.forEach((c, i) => {
    const e = i === convAtual && abertoK > 0.5 ? 2 : sobre === 'c' + i ? 1 : 0;
    c.est.forEach((m, k) => { m.visible = k === e; m.mat.opacity = 1; });
  });

  // reflexo no vidro: faixa de luz diagonal que atravessa a tela conforme o celular gira
  let reflexo;
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const q = c.getContext('2d');
    q.fillStyle = 'rgba(255,255,255,.05)'; q.fillRect(0, 0, 512, 512); // véu leve do vidro
    q.translate(256, 256); q.rotate(-0.55); q.translate(-256, -256);
    const faixa = (x, w, a) => { const l = q.createLinearGradient(x - w, 0, x + w, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.5, `rgba(255,255,255,${a})`); l.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = l; q.fillRect(x - w, -400, w * 2, 1400); };
    faixa(200, 70, 0.22); faixa(300, 18, 0.16);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.set(0.55, 1);
    reflexo = new THREE.Mesh(telaGeo, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    reflexo.position.z = frente + 0.002; reflexo.renderOrder = 9; fone.add(reflexo);
  }
  // luzes de baixo: as mesmas cores das luzes da seção (mudam a cada conversa) batem na moldura e no vidro
  const luzBaixo = [[-0.9, -1.1, 0.7], [0.9, -1.1, 0.7], [0, -1.2, 1.0]].map((p) => { const l = new THREE.PointLight(0xffffff, 0, 6, 1.4); l.position.set(...p); cena.add(l); return l; });
  let rebatida;
  {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const q = c.getContext('2d'); const l = q.createLinearGradient(0, 256, 0, 0);
    l.addColorStop(0, 'rgba(255,255,255,.95)'); l.addColorStop(0.3, 'rgba(255,255,255,.45)'); l.addColorStop(0.55, 'rgba(255,255,255,.12)'); l.addColorStop(0.8, 'rgba(255,255,255,0)');
    q.fillStyle = l; q.fillRect(0, 0, 4, 256);
    rebatida = new THREE.Mesh(telaGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    rebatida.position.z = frente + 0.0021; rebatida.renderOrder = 10; fone.add(rebatida);
  }
  const luzesCss = zap.querySelector('.luzes');
  const lerCor = (v) => { const m = (v || '').match(/[\d.]+/g) || [0, 0, 0, 0]; return { c: new THREE.Color(m[0] / 255, m[1] / 255, m[2] / 255), a: +(m[3] ?? 1) }; };
  const CORES_PADRAO = ['rgba(80,130,170,.6)', 'rgba(70,120,160,.55)', 'rgba(0,153,207,.3)']; // as da versão B com a seção parada
  const corAlvo = () => { const cs = luzesCss ? getComputedStyle(luzesCss) : null; return ['--c1', '--c2', '--c3'].map((k, i) => lerCor((cs && cs.getPropertyValue(k).trim()) || CORES_PADRAO[i])); };
  let coresAlvo = corAlvo(), classeLuz = luzesCss ? luzesCss.className : '';
  const coresAgora = coresAlvo.map((x) => ({ c: x.c.clone(), a: x.a }));
  const aplicaLuzes = () => {
    coresAgora.forEach((x, i) => { luzBaixo[i].color.copy(x.c); luzBaixo[i].intensity = x.a * (i === 2 ? 30 : 24); });
    rebatida.material.color.copy(coresAgora[2].c).lerp(coresAgora[0].c, 0.4).multiplyScalar(Math.min(1, coresAgora[2].a * 1.6 + 0.25));
  };
  aplicaLuzes();
  // sombra no "chão"
  let sombra;
  {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const q = c.getContext('2d'); const r = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,.75)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    q.fillStyle = r; q.fillRect(0, 0, 128, 128);
    sombra = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sombra.rotation.x = -Math.PI / 2; sombra.position.y = -H / 2 - 0.22; cena.add(sombra);
  }

  const mostra = (gr, vis, op, esc = 1) => { gr.visible = vis && op > 0.001; if (gr.visible) { gr.mat.opacity = op; gr.scale.setScalar(esc); } };
  const atualizaTela = (agora, aberto, abertoK, conv, tConv) => {
    const s = (agora - tConv) / 1000;
    const digitando = aberto && s > 1.3 && s < 3.2;
    stOnline.visible = !digitando; stDig.visible = digitando;
    const sai = 1 - suave((s - 7.4) / 0.5);
    cs.forEach((c, j) => {
      const on = aberto && j === conv;
      const kq = (s - 0.5) / 0.45, kr = (s - 3.2) / 0.45, kb = suave((s - 4.1) / 0.5), kd = Math.min(1, (s - 1.3) / 0.3);
      mostra(c.q, on && s > 0.5, Math.min(1, kq * 1.4) * sai, 0.6 + 0.4 * pop(kq));
      mostra(c.r, on && s > 3.2, Math.min(1, kr * 1.4) * sai, 0.6 + 0.4 * pop(kr));
      mostra(c.bt, on && s > 4.1, kb * sai); if (on) btOp = s > 4.1 ? kb * sai : 0; c.bt.position.y = c.btY - (1 - kb) * 20 * u;
      mostra(c.dig, on && digitando, kd * sai);
      c.pts.forEach((p, i) => mostra(p, on && digitando, kd * sai * (0.35 + 0.65 * Math.max(0, Math.sin(agora / 180 - i * 0.9)))));
    });
    bloq.visible = abertoK < 1;
    if (bloq.visible) { bloqTex.offset.y = 0.5 - 0.5 * suave(abertoK); bloq.material.opacity = 1 - 0.7 * abertoK; }
  };

  /* estado vindo do site.js (o celular de CSS continua sendo a fonte: aberto e conversa ativa) */
  const telaCss = zap.querySelector('.tela');
  const convsCss = [...zap.querySelectorAll('.conv')];
  let convAtual = -1, tConv = performance.now(), abertoK = 0;

  /* tamanho */
  const ajusta = () => {
    const w = caixa.clientWidth, h = caixa.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // no celular o aparelho encolhe com a largura da tela (senão fica do tamanho do desktop) e a câmera centraliza nele
    const cel = w < 900;
    camera.zoom = cel ? Math.max(0.56, w / 700) : 1;
    camera.position.x = cel ? 0.02 : 0;
    camera.updateProjectionMatrix(); poseAnt = '';
  };

  /* mouse */
  let mx = 0, my = 0, rx = 0, ry = 0;
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  /* toque na tela: raio da câmera até o vidro, convertido para as coordenadas da tela */
  const raio = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let ptr = null, ptrMudou = false;
  addEventListener('pointermove', (e) => { ptr = e; ptrMudou = true; }, { passive: true });
  const dentro = (x, y, rx0, ry0, w, h) => x >= rx0 && x <= rx0 + w && y >= ry0 && y <= ry0 + h;
  const alvoEm = (cx, cy) => {
    if (!(telaCss ? telaCss.classList.contains('aberto') : true) || abertoK < 0.9) return '';
    const rc = renderer.domElement.getBoundingClientRect();
    if (cx < rc.left || cx > rc.right || cy < rc.top || cy > rc.bottom) return '';
    ndc.set((cx - rc.left) / rc.width * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
    fone.updateMatrixWorld(); raio.setFromCamera(ndc, camera);
    const hit = raio.intersectObject(tela, false)[0]; if (!hit) return '';
    const lp = fone.worldToLocal(hit.point.clone()), x = lp.x / u + SW / 2, y = SH / 2 - lp.y / u;
    for (let i = 0; i < chips.length; i++) if (dentro(x, y, chips[i].x, CHY, chips[i].w, CHH)) return 'c' + i;
    const c = cs[convAtual];
    if (c && btOp > 0.5) for (let i = 0; i < 2; i++) if (dentro(x, y, c.btR.x, c.btR.y + i * 78, c.btR.w, 72)) return 'b' + i;
    return 'tela';
  };
  const textos = ['Olá! Gostaria de fazer uma cotação.', 'Olá! Gostaria de falar com um consultor.'];
  zap.addEventListener('click', (e) => {
    if (e.target.closest('a, button')) return;
    const a = alvoEm(e.clientX, e.clientY);
    if (a[0] === 'c') { const i = +a[1]; if (i === convAtual) convAtual = -1; if (zap.__vaiConv) zap.__vaiConv(i); }
    else if (a[0] === 'b') open('https://wa.me/554131657900?text=' + encodeURIComponent(textos[+a[1]]), '_blank', 'noopener');
  });

  const POSE = { rx: -0.42, ry: 0.32, rz: 0.45, x: 0.26, y: 0.08, z: 0, s: 0.88 }; // deitado na diagonal, mostrando a lateral com os botões
  window.__foneRefaz = () => { poseAnt = ''; };
  let rodando = false, ant = 0, poseAnt = '', estadoAnt = '', eS = -1;
  new ResizeObserver(ajusta).observe(caixa); ajusta();
  atualizaTela(performance.now(), false, 0, 0, performance.now());
  // compila os shaders em paralelo quando o navegador permite (sem travar a página), senão de uma vez, agora
  try { if (renderer.compileAsync) await renderer.compileAsync(cena, camera); else renderer.compile(cena, camera); } catch (e) { renderer.compile(cena, camera); }
  await respira();

  // pausa na rolagem só em telas muito grandes com mouse (4K com placa integrada: o WebGL e a rolagem disputavam a GPU,
  // medido em 14/12/2026); no resto o celular acompanha a rolagem
  const telaGrande = screen.width * devicePixelRatio > 2600 && matchMedia('(hover: hover) and (pointer: fine)').matches;
  let rolouEm = -1e9;
  if (telaGrande) addEventListener('scroll', () => { rolouEm = performance.now(); }, { passive: true });

  const loop = (agora) => {
    if (!rodando) return;
    requestAnimationFrame(loop);
    if (agora - rolouEm < 160) { ant = agora; return; }
    const dt = Math.min(64, agora - (ant || agora)) / 1000; ant = agora;
    const aberto = telaCss ? telaCss.classList.contains('aberto') : true;
    const ativa = Math.max(0, convsCss.findIndex((c) => c.classList.contains('ativa')));
    if (ativa !== convAtual) { convAtual = ativa; tConv = agora; }
    if (aberto && abertoK === 0) tConv = agora; // a primeira conversa começa quando desbloqueia
    abertoK += ((aberto ? 1 : 0) - abertoK) * Math.min(1, dt * 3.2);
    if (Math.abs(abertoK - (aberto ? 1 : 0)) < 0.002) abertoK = aberto ? 1 : 0;
    const sc = (agora - tConv) / 1000;
    const anima = (abertoK > 0 && abertoK < 1) || (aberto && (sc < 4.8 || sc > 7.3));
    const estado = `${convAtual}|${aberto}|${abertoK}`;
    let luzMudou = false;
    if (luzesCss && luzesCss.className !== classeLuz) { classeLuz = luzesCss.className; coresAlvo = corAlvo(); }
    coresAgora.forEach((x, i) => {
      const alvo = coresAlvo[i], k = Math.min(1, dt * 1.6);
      if (Math.abs(x.c.r - alvo.c.r) + Math.abs(x.c.g - alvo.c.g) + Math.abs(x.c.b - alvo.c.b) + Math.abs(x.a - alvo.a) > 0.003) { x.c.lerp(alvo.c, k); x.a += (alvo.a - x.a) * k; luzMudou = true; }
    });
    if (luzMudou) aplicaLuzes();
    let mudou = anima || luzMudou || estado !== estadoAnt;
    if (mudou) { atualizaTela(agora, aberto, abertoK, convAtual, tConv); estadoAnt = estado; }

    // pose: inclinado quando a seção entra, se endireita conforme ela sobe; segue o mouse
    const r = zap.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.9)));
    const eAlvo = 1 - Math.pow(1 - p, 3);
    if (eS < 0) eS = eAlvo;
    eS += (eAlvo - eS) * Math.min(1, dt * 3); // suaviza: o giro segue a rolagem sem tremer
    if (Math.abs(eAlvo - eS) < 0.0005) eS = eAlvo;
    const e = eS;
    rx += ((reduz ? 0 : my * 0.16) - rx) * Math.min(1, dt * 4);
    ry += ((reduz ? 0 : mx * 0.3) - ry) * Math.min(1, dt * 4);
    const pose = `${e.toFixed(4)}|${rx.toFixed(3)}|${ry.toFixed(3)}`;
    if (pose !== poseAnt) {
      poseAnt = pose; mudou = true;
      const B = window.__pose || POSE;
      fone.rotation.set(B.rx + 0.25 * (1 - e) + rx, B.ry - 0.2 * (1 - e) + ry, B.rz + 0.12 * (1 - e));
      fone.position.set(B.x, B.y - 0.6 * (1 - e), B.z); fone.scale.setScalar(B.s);
      sombra.visible = false; // deitado, sem sombra de chão
      reflexo.material.map.offset.x = 0.1 + ry * 1.1 - rx * 0.6; // a luz desliza no vidro só com o mouse
    }
    if (ptr && (ptrMudou || mudou)) {
      ptrMudou = false;
      const a = alvoEm(ptr.clientX, ptr.clientY);
      if (a !== sobre) { sobre = a; mudou = true; zap.style.cursor = a[0] === 'c' || a[0] === 'b' ? 'pointer' : ''; }
    }
    if (!mudou) return; // parado = nenhum quadro desenhado
    atualizaChips();
    renderer.render(cena, camera);
  };
  // primeiro desenho agora, mesmo fora da tela: quando a pessoa chegar, o 3D já está no lugar do celular de CSS
  {
    const r = zap.getBoundingClientRect(), p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.9)));
    eS = 1 - Math.pow(1 - p, 3);
    const e = eS;
    fone.rotation.set(POSE.rx + 0.25 * (1 - e), POSE.ry - 0.2 * (1 - e), POSE.rz + 0.12 * (1 - e));
    fone.position.set(POSE.x, POSE.y - 0.6 * (1 - e), POSE.z); fone.scale.setScalar(POSE.s); sombra.visible = false;
    atualizaChips(); renderer.render(cena, camera);
    zap.classList.add('tem3d');
  }
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !rodando) { rodando = true; ant = 0; poseAnt = ''; requestAnimationFrame(loop); }
    else if (!v) rodando = false;
  }, { rootMargin: '200px 0px' }).observe(caixa);
}
