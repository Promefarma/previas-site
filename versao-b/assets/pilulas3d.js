// Seção "Nosso maior patrimônio": uma cápsula realista em 3D (three.js).
// Versão sóbria: branca e marinho, acetinada, gira devagar com a rolagem e segue o mouse de leve.
const sec = document.querySelector('.patri');
if (sec) {
  let foi = false;
  const vai = () => { if (foi) return; foi = true; io.disconnect(); iniciar().catch((e) => console.warn('[pilulas3d]', e)); };
  // monta a cena com o navegador ocioso logo após o carregamento, antes de a pessoa chegar na seção (montar no meio da rolagem engasga)
  const ocioso = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2500 }) : setTimeout(fn, 600));
  if (document.readyState === 'complete') ocioso(vai); else addEventListener('load', () => ocioso(vai), { once: true });
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) vai(); }, { rootMargin: '1200px 0px' });
  io.observe(sec);
}

async function iniciar() {
  const THREE = await import('./vendor/three.module.min.js');
  const F = '"Instrument Sans", system-ui, sans-serif';
  await document.fonts.load(`600 40px ${F}`).catch(() => {});
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caixa = sec.querySelector('.p3d');

  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); }
  catch (e) { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  caixa.appendChild(renderer.domElement);
  sec.classList.add('tem3d');

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200); // longe o bastante para a tampa ao fundo não ser cortada
  camera.position.set(0, 0.5, 10.5);
  camera.lookAt(0, 0, 0);

  /* estúdio claro: softboxes grandes para o verniz da cápsula refletir */
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
    const q = c.getContext('2d');
    const v = q.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, '#f4f7fa'); v.addColorStop(0.5, '#cfd8df'); v.addColorStop(1, '#b4c0c8');
    q.fillStyle = v; q.fillRect(0, 0, 1024, 512);
    q.filter = 'blur(10px)';
    q.fillStyle = '#fff'; q.fillRect(330, 40, 360, 90);   // softbox de cima
    q.fillRect(80, 140, 60, 240); q.fillRect(880, 140, 60, 240); // faixas laterais (linhas de luz no comprimento da cápsula)
        const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer); cena.environment = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
  }
  cena.add(new THREE.HemisphereLight(0xffffff, 0xb8c4cc, 0.3));
  const chave = new THREE.DirectionalLight(0xffffff, 1.6); chave.position.set(-3, 5, 5); cena.add(chave);
  // luzes de contorno por trás, frias, que desenham a silhueta da cápsula contra o branco
  const recorte = new THREE.DirectionalLight(0xcfeeff, 0.9); recorte.position.set(4, 1.5, -3); cena.add(recorte);
  const recorte2 = new THREE.DirectionalLight(0xbfe6ff, 0.5); recorte2.position.set(-4, -1, -3); cena.add(recorte2);
  // ponto de luz quente e estreito, que corre pela cápsula com o mouse e a rolagem
  const brilho = new THREE.PointLight(0xfff4e6, 2.2, 6, 2); cena.add(brilho);

  /* cápsula: corpo (branco, mais comprido) e tampa (azul, um pouco mais larga, encaixada por fora) */
  const R = 0.55, SEG = 72;
  const OFS_IMPR = 0.545; // gira o rótulo do frasco para a frente ficar para a câmera
  const perfil = (raio, yAberto, yPonta, invertido) => { // do lado aberto até a ponta arredondada
    const p = [];
    const ini = yAberto, fimCil = yPonta - raio * Math.sign(yPonta - yAberto);
    p.push(new THREE.Vector2(raio, ini), new THREE.Vector2(raio, fimCil));
    for (let i = 1; i <= 16; i++) { const a = (i / 16) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(0.0001, raio * Math.cos(a)), fimCil + Math.sign(yPonta - yAberto) * raio * Math.sin(a))); }
    if (invertido) p.reverse();
    return p;
  };
  const geoPeca = (pts) => {
    const g = new THREE.LatheGeometry(pts, SEG);
    // UV pelo comprimento real, para a gravação não sair esticada
    const pos = g.attributes.position, uv = g.attributes.uv;
    let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < pos.count; i++) { y0 = Math.min(y0, pos.getY(i)); y1 = Math.max(y1, pos.getY(i)); }
    for (let i = 0; i < pos.count; i++) uv.setY(i, (pos.getY(i) - y0) / (y1 - y0));
    g.computeVertexNormals();
    return { g, comp: y1 - y0 };
  };
  const corpo = geoPeca(perfil(R, 0.4, -1.35, true));           // vai de y 0,4 até a ponta em -1,35
  const tampa = geoPeca(perfil(R * 1.045, 0, 1.35, false));      // vai de y 0 até a ponta em 1,35: meio a meio com o corpo

  // impressão de tinta ao longo do comprimento (como nas cápsulas de verdade), duas vezes na volta
  const gravacao = (texto, cor, tinta, comp, raio, yTxt, tam) => {
    const W = 2048, H = Math.round(W * comp / (2 * Math.PI * raio));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const q = c.getContext('2d'); q.fillStyle = cor; q.fillRect(0, 0, W, H);
    q.fillStyle = tinta; q.font = `600 ${Math.round(W * tam)}px ${F}`; q.letterSpacing = '14px'; q.textAlign = 'center'; q.textBaseline = 'middle';
    for (const u of [0.25, 0.75]) { q.save(); q.translate(W * u, H * yTxt); q.rotate(-Math.PI / 2); q.fillText(texto, 0, 0); q.restore(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const verniz = { roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, envMapIntensity: 1 };
  // micro textura da gelatina: rugosidade levemente irregular, que quebra o reflexo "de plástico"
  const grao = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const q = c.getContext('2d'); const img = q.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) { const v = 150 + Math.random() * 60; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
    q.putImageData(img, 0, 0); q.filter = 'blur(1.2px)'; q.drawImage(c, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
  })();
  // corpo branco perolado (um brilho suave por baixo, como a gelatina) e tampa marinho com mais verniz
  // corpo branco com gloss de gelatina e "PROMEFARMA" impresso em tinta azul; tampa azul da marca com "1989" em branco
  const matCorpo = new THREE.MeshPhysicalMaterial({ ...verniz, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, map: gravacao('PROMEFARMA', '#f6f8f9', 'rgba(22,25,28,.85)', corpo.comp, R, 0.575, 0.027), roughnessMap: grao, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xdbe9f2), side: THREE.DoubleSide });
  const matTampa = new THREE.MeshPhysicalMaterial({ ...verniz, map: gravacao('1989', '#16191c', 'rgba(255,255,255,.9)', tampa.comp, R * 1.045, 0.6, 0.04), roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06, roughnessMap: grao, envMapIntensity: 0.9, side: THREE.DoubleSide });
  const capsula = new THREE.Group();
  const mCorpo = new THREE.Mesh(corpo.g, matCorpo), mTampa = new THREE.Mesh(tampa.g, matTampa);
  capsula.add(mCorpo, mTampa);
  // borda da tampa: o lábio onde ela encaixa no corpo, com espessura de verdade
  const labio = new THREE.Mesh(new THREE.TorusGeometry(R * 1.045 - 0.006, 0.011, 12, SEG), new THREE.MeshPhysicalMaterial({ color: 0x16191c, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.06 }));
  labio.rotation.x = Math.PI / 2; capsula.add(labio);
  // anel de trava (o vinco que segura a tampa fechada nas cápsulas duras): um sulco fino perto da borda
  const vinco = new THREE.Mesh(new THREE.TorusGeometry(R * 1.045 - 0.001, 0.0035, 8, SEG), new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.5 }));
  vinco.rotation.x = Math.PI / 2; vinco.position.y = 0.16; capsula.add(vinco);
  // sombra de contato no corpo, logo abaixo da borda da tampa
  {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64;
    const q = c.getContext('2d'); const g = q.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(10,25,35,.32)'); g.addColorStop(1, 'rgba(10,25,35,0)'); q.fillStyle = g; q.fillRect(0, 0, 4, 64);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.0015, R + 0.0015, 0.12, SEG, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.position.y = -0.06; capsula.add(m);
  }
  const pivo = new THREE.Group(); pivo.add(capsula); cena.add(pivo);

  /* frasco (desktop, com a chamada do Sobre logo acima): o canvas desta seção sobe até a chamada, e a MESMA pílula
     sai do frasco e viaja até a pose final aqui embaixo. O frasco fica lá no fundo da cena (z negativo): a pílula tem o
     tamanho de verdade o tempo todo e cresce na tela só pela perspectiva, enquanto cai em direção à câmera. */
  const chamadaSec = document.querySelector('.sobre-chamada'), lugarFrasco = chamadaSec && chamadaSec.querySelector('.sc-3d');
  const comFrasco = !!lugarFrasco && matchMedia('(min-width: 861px)').matches;
  const RB = 0.8, HB = 2.2, RN = 0.5, HN = 0.26; // raio e altura do corpo, raio e altura do gargalo (unidades do frasco)
  const ANG0 = -1.8, ANG1 = -2.5;                // deitado (boca para a direita) → tombado para despejar
  let frasco = null, viajante = null, sombraF = null, tampaF = null, sombraFundo = null;
  if (comFrasco) {
    // ===== frasco de remédio realista: PEAD branco, rótulo de papel laminado, tampa de PP preta serrilhada com lacre =====
    const ruidoTex = (tam, a, b, blur, rx, ry) => {
      const c = document.createElement('canvas'); c.width = c.height = tam;
      const q = c.getContext('2d'); const img = q.createImageData(tam, tam);
      for (let i = 0; i < img.data.length; i += 4) { const v = a + Math.random() * (b - a); img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
      q.putImageData(img, 0, 0); if (blur) { q.filter = `blur(${blur}px)`; q.drawImage(c, 0, 0); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t;
    };
    // PEAD: branco levemente quente, fosco, com "casca de laranja" bem fina e um brilho leitoso por baixo (sheen)
    const corpoMat = new THREE.MeshPhysicalMaterial({
      color: 0xf2f5f6, vertexColors: true, roughness: 0.3, roughnessMap: grao, clearcoat: 0.8, clearcoatRoughness: 0.1,
      sheen: 0.6, sheenColor: new THREE.Color(0xdbe9f2), sheenRoughness: 0.5, side: THREE.DoubleSide, // mesmo verniz do corpo branco da pílula
    });
    const p = [];
    const arco = (cx, cy, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push(new THREE.Vector2(Math.max(0.0001, cx + r * Math.cos(a)), cy + r * Math.sin(a))); } };
    p.push(new THREE.Vector2(0.0001, -HB / 2 + 0.018), new THREE.Vector2(RB * 0.5, -HB / 2 + 0.012), new THREE.Vector2(RB * 0.8, -HB / 2 + 0.002));
    arco(RB - 0.13, -HB / 2 + 0.13, 0.13, -Math.PI / 2, 0, 14);          // quina da base
    // corpo levemente abaulado (0,6%), como garrafa soprada de verdade
    const yO = HB / 2 - 0.28;
    for (let i = 1; i < 12; i++) { const y = -HB / 2 + 0.13 + (yO - (-HB / 2 + 0.13)) * i / 12; p.push(new THREE.Vector2(RB + 0.005 * Math.sin(Math.PI * i / 12), y)); }
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI / 2; p.push(new THREE.Vector2(RN + 0.06 + (RB - RN - 0.06) * Math.cos(a), yO + 0.26 * Math.sin(a))); } // ombro
    p.push(new THREE.Vector2(RN + 0.015, HB / 2 - 0.005));                // garganta do gargalo
    p.push(new THREE.Vector2(RN, HB / 2 + HN - 0.03));
    arco(RN - 0.03, HB / 2 + HN - 0.03, 0.03, 0, Math.PI, 10);           // borda da boca
    p.push(new THREE.Vector2(RN - 0.06, HB / 2 - 0.15), new THREE.Vector2(0.0001, HB / 2 - 0.15));
    const corpoGeo = new THREE.LatheGeometry(p, 160);
    // oclusão "assada" nos vértices: escurece a garganta do gargalo, o fundo côncavo e o lado de dentro
    {
      const pos = corpoGeo.attributes.position, cor = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) {
        const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), r = Math.hypot(x, z);
        let ao = 1;
        if (r < RN + 0.07 && y > HB / 2 - 0.1 && y < HB / 2 + 0.06) ao *= 0.72 + 0.28 * Math.min(1, Math.abs(y - (HB / 2 - 0.01)) / 0.07);
        if (y < -HB / 2 + 0.03 && r < RB * 0.75) ao *= 0.92;
        if (r < RN - 0.035 && y < HB / 2 + HN - 0.04) ao *= 0.45;          // parede de dentro
        cor[k * 3] = cor[k * 3 + 1] = cor[k * 3 + 2] = ao;
      }
      corpoGeo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    }
    frasco = new THREE.Group();
    frasco.add(new THREE.Mesh(corpoGeo, corpoMat));
    const brancoLiso = corpoMat.clone(); brancoLiso.vertexColors = false;
    // sombra dentro da boca: fundo escuro e parede que escurece para dentro, como um frasco aberto de verdade
    {
      const yTopo = HB / 2 + HN - 0.03, yFundo = HB / 2 - 0.145, alt = yTopo - yFundo;
      const cP = document.createElement('canvas'); cP.width = 8; cP.height = 128; const qP = cP.getContext('2d');
      const gP = qP.createLinearGradient(0, 0, 0, 128); gP.addColorStop(0, 'rgba(8,12,16,.12)'); gP.addColorStop(0.3, 'rgba(8,12,16,.6)'); gP.addColorStop(1, 'rgba(8,12,16,.97)');
      qP.fillStyle = gP; qP.fillRect(0, 0, 8, 128);
      const parede = new THREE.Mesh(new THREE.CylinderGeometry(RN - 0.062, RN - 0.062, alt, 96, 1, true),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cP), transparent: true, depthWrite: false, side: THREE.BackSide }));
      parede.position.y = yFundo + alt / 2; frasco.add(parede);
      const cF = document.createElement('canvas'); cF.width = cF.height = 128; const qF = cF.getContext('2d');
      const gF = qF.createRadialGradient(64, 64, 0, 64, 64, 64); gF.addColorStop(0, 'rgba(6,9,12,.95)'); gF.addColorStop(1, 'rgba(6,9,12,.75)');
      qF.fillStyle = gF; qF.fillRect(0, 0, 128, 128);
      const fundoB = new THREE.Mesh(new THREE.CircleGeometry(RN - 0.062, 64), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cF), transparent: true, depthWrite: false }));
      fundoB.rotation.x = -Math.PI / 2; fundoB.position.y = yFundo + 0.004; frasco.add(fundoB);
    }
    // fundo do frasco: marcas do molde em relevo (símbolo de reciclagem 2 PEAD, texto em volta, relógio de data, pontilhado)
    {
      const N = 1024, cx = N / 2;
      const desenhaFundo = (q, claro, escuro) => {
        q.strokeStyle = escuro; q.fillStyle = escuro; q.lineCap = 'round'; q.lineJoin = 'round';
        q.lineWidth = 6; q.beginPath(); q.arc(cx, cx, 470, 0, Math.PI * 2); q.stroke();
        q.lineWidth = 3; q.beginPath(); q.arc(cx, cx, 300, 0, Math.PI * 2); q.stroke();
        for (let k = 0; k < 140; k++) { const a = k / 140 * Math.PI * 2; q.beginPath(); q.arc(cx + Math.cos(a) * 452, cx + Math.sin(a) * 452, 4, 0, Math.PI * 2); q.fill(); }
        // texto em volta
        const txt = 'PROMEFARMA  ·  CURITIBA - PR  ·  FRASCO 150 mL  ·  PEAD  ·  ';
        q.font = `600 34px ${F}`; q.textAlign = 'center'; q.textBaseline = 'middle';
        for (let k = 0; k < txt.length; k++) { const a = k / txt.length * Math.PI * 2 - Math.PI / 2; q.save(); q.translate(cx + Math.cos(a) * 385, cx + Math.sin(a) * 385); q.rotate(a + Math.PI / 2); q.fillText(txt[k], 0, 0); q.restore(); }
        // símbolo de reciclagem: três setas em triângulo com o 2 e PEAD
        q.lineWidth = 14; const R3 = 120;
        for (let k = 0; k < 3; k++) {
          const a0 = -Math.PI / 2 + k * 2 * Math.PI / 3, a1 = a0 + 2 * Math.PI / 3;
          const x0 = cx + Math.cos(a0) * R3, y0 = cx - 20 + Math.sin(a0) * R3, x1 = cx + Math.cos(a1) * R3, y1 = cx - 20 + Math.sin(a1) * R3;
          const ix = x0 + (x1 - x0) * 0.18, iy = y0 + (y1 - y0) * 0.18, fx = x0 + (x1 - x0) * 0.8, fy = y0 + (y1 - y0) * 0.8;
          q.beginPath(); q.moveTo(ix, iy); q.lineTo(fx, fy); q.stroke();
          const ang = Math.atan2(y1 - y0, x1 - x0); q.beginPath(); q.moveTo(fx + Math.cos(ang) * 26, fy + Math.sin(ang) * 26);
          q.lineTo(fx + Math.cos(ang + 2.4) * 30, fy + Math.sin(ang + 2.4) * 30); q.lineTo(fx + Math.cos(ang - 2.4) * 30, fy + Math.sin(ang - 2.4) * 30); q.closePath(); q.fill();
        }
        q.font = `700 96px ${F}`; q.fillText('2', cx, cx - 4); q.font = `700 54px ${F}`; q.fillText('PEAD', cx, cx + 170);
        // relógio de data do molde e cavidade
        q.lineWidth = 4; q.beginPath(); q.arc(cx - 200, cx + 40, 56, 0, Math.PI * 2); q.stroke();
        q.font = `600 18px ${F}`; for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI * 2 - Math.PI / 2; q.fillText(String(k), cx - 200 + Math.cos(a) * 40, cx + 40 + Math.sin(a) * 40); }
        q.lineWidth = 7; q.beginPath(); q.moveTo(cx - 200, cx + 40); q.lineTo(cx - 200 + 22, cx + 40 - 14); q.stroke();
        q.font = `700 30px ${F}`; q.fillText('26', cx - 200, cx + 130);
        q.font = `700 40px ${F}`; q.fillText('C4', cx + 200, cx + 40);
      };
      const cM = document.createElement('canvas'); cM.width = cM.height = N; const qM = cM.getContext('2d');
      qM.fillStyle = '#fff'; qM.fillRect(0, 0, N, N); desenhaFundo(qM, '#fff', 'rgba(150,150,145,.55)');
      const cB = document.createElement('canvas'); cB.width = cB.height = N; const qB = cB.getContext('2d');
      qB.fillStyle = '#7a7a7a'; qB.fillRect(0, 0, N, N); desenhaFundo(qB, '#fff', '#e6e6e6'); qB.filter = 'blur(1.5px)'; qB.drawImage(cB, 0, 0);
      const mapa = new THREE.CanvasTexture(cM); mapa.colorSpace = THREE.SRGBColorSpace; mapa.anisotropy = 8;
      const fundoMat = new THREE.MeshPhysicalMaterial({ color: 0xf1f0ec, map: mapa, bumpMap: new THREE.CanvasTexture(cB), bumpScale: 5, roughness: 0.66, sheen: 0.5, sheenRoughness: 0.4 });
      const d = new THREE.Mesh(new THREE.CircleGeometry(RB - 0.135, 96), fundoMat); d.rotation.x = Math.PI / 2; d.position.y = -HB / 2 - 0.0012; frasco.add(d);
    }
    // anéis moldados acima e abaixo do rótulo (frisos de pega) e a linha do molde nos dois lados
    {
      const friso = new THREE.TorusGeometry(RB + 0.003, 0.007, 8, 160);
      for (const y of [0.54, 0.6, 0.66]) { const a = new THREE.Mesh(friso, brancoLiso); a.rotation.x = Math.PI / 2; a.position.y = y; frasco.add(a); }
      // faixa de pega serrilhada perto do fundo (nervuras verticais em relevo)
      const c = document.createElement('canvas'); c.width = 2048; c.height = 8; const q = c.getContext('2d');
      for (let k = 0; k < 120; k++) { const g = q.createLinearGradient(k * 2048 / 120, 0, (k + 1) * 2048 / 120, 0); g.addColorStop(0, '#000'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, '#000'); q.fillStyle = g; q.fillRect(k * 2048 / 120, 0, 2048 / 120, 8); }
      const pega = brancoLiso.clone(); pega.bumpMap = new THREE.CanvasTexture(c); pega.bumpScale = 4; pega.roughness = 0.6;
      const fx = new THREE.Mesh(new THREE.CylinderGeometry(RB + 0.004, RB + 0.004, 0.17, 192, 1, true), pega); fx.position.y = -0.965; frasco.add(fx);
      for (const y of [-0.875, -1.055]) { const a = new THREE.Mesh(friso, brancoLiso); a.rotation.x = Math.PI / 2; a.position.y = y; frasco.add(a); }
      const molde = new THREE.MeshStandardMaterial({ color: 0xe4e3df, roughness: 0.5 });
      const comp = HB / 2 - 0.28 - (-HB / 2 + 0.13);
      for (const sx of [1, -1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.005, comp, 0.005), molde); l.position.set(0, -HB / 2 + 0.13 + comp / 2, sx * (RB + 0.003)); frasco.add(l); }
    }
    // aba de apoio no gargalo (onde o lacre encosta) e rosca dupla
    { const a = new THREE.Mesh(new THREE.TorusGeometry(RN + 0.035, 0.018, 12, 128), brancoLiso); a.rotation.x = Math.PI / 2; a.position.y = HB / 2 + 0.035; frasco.add(a); }
    for (const fase of [0, Math.PI]) {
      const pts = [], voltas = 0.9, passo = 0.11, y0 = HB / 2 + 0.11;
      for (let i = 0; i <= 90; i++) { const ang = fase + (i / 90) * voltas * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(ang) * (RN + 0.002), y0 + passo * (ang - fase) / (Math.PI * 2), Math.sin(ang) * (RN + 0.002))); }
      frasco.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.013, 8, false), brancoLiso));
    }
    // rótulo de papel couché laminado: textura de fibra, leve relevo nas bordas, emenda sobreposta atrás
    {
      const AL = 1.32, RL = RB + 0.008, W = 4096, H = Math.round(W * AL / (2 * Math.PI * RL));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const q = c.getContext('2d');
      q.fillStyle = '#f6f8f9'; q.fillRect(0, 0, W, H);
      // fibras do papel
      
      // faixa da marca (degradê azul-água) atravessando o rótulo, na altura do ombro
      const AZ = '#16191c', AZ2 = '#2a2f34'; // preto da tampa da pílula
      const faixa = q.createLinearGradient(0, 0, W, 0); faixa.addColorStop(0, AZ); faixa.addColorStop(0.5, AZ2); faixa.addColorStop(1, AZ);
      q.fillStyle = faixa; q.fillRect(0, H * 0.06, W, H * 0.045); q.fillRect(0, H * 0.895, W, H * 0.045);
      // painel da frente, limpo: só a marca grande, um traço azul e o ano (texto ao longo do comprimento)
      q.save(); q.translate(W * 0.5, H * 0.5); q.rotate(-Math.PI / 2);
      q.textAlign = 'center'; q.textBaseline = 'alphabetic';
      q.fillStyle = 'rgba(22,25,28,.88)'; q.font = `600 70px ${F}`; q.letterSpacing = '24px'; q.fillText('PROMEFARMA', 12, 0); // mesma letra espaçada da pílula
      q.fillStyle = 'rgba(22,25,28,.55)'; q.font = `600 34px ${F}`; q.letterSpacing = '22px'; q.fillText('1989', 11, 150);
      q.restore();
      // atrás, longe da frente: código de barras e texto miúdo (só aparece se girar muito)
      q.save(); q.translate(W * 0.9, H * 0.5); q.rotate(-Math.PI / 2);
      { let x = -150; q.fillStyle = '#121518';
        for (let k = 0; k < 64; k++) { const w = [2, 4, 3, 6, 2, 5][(k * 5 + (k >> 2)) % 6]; if ((k * 7) % 5 !== 0) q.fillRect(x, -120, w, 150); x += w + 3; }
        q.font = `500 20px ${F}`; q.letterSpacing = '6px'; q.textAlign = 'center'; q.fillText('7 891989 000037', x / 2 - 75, 62); }
      q.restore();
      // emenda: sombra fina onde uma ponta do papel passa por cima da outra
      const em = q.createLinearGradient(0, 0, 14, 0); em.addColorStop(0, 'rgba(0,0,0,.18)'); em.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = em; q.fillRect(0, 0, 14, H);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.wrapS = THREE.RepeatWrapping; t.offset.x = OFS_IMPR;
      const papel = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, roughnessMap: grao, clearcoat: 0.8, clearcoatRoughness: 0.1, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xdbe9f2) }); // impresso direto, com o verniz da pílula
      const m = new THREE.Mesh(new THREE.CylinderGeometry(RL, RL, AL, 192, 1, true), papel);
      m.position.y = -0.2; frasco.add(m);
      // espessura do papel nas bordas de cima e de baixo (pega um fio de luz)
      for (const s of [1, -1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(RL - 0.002, 0.0035, 6, 192), papel); b.rotation.x = Math.PI / 2; b.position.y = -0.2 + s * AL / 2; frasco.add(b); }
    }
    // tampa de PP preta: serrilhado fino (140 nervuras em relevo), topo com anel e marca em baixo-relevo; lacre fica no gargalo
    {
      const RC = RN + 0.085, HC = 0.42;
      const listras = (() => {
        const c = document.createElement('canvas'); c.width = 2048; c.height = 8; const q = c.getContext('2d');
        q.fillStyle = '#000'; q.fillRect(0, 0, 2048, 8);
        for (let k = 0; k < 140; k++) { const g = q.createLinearGradient(k * 2048 / 140, 0, (k + 1) * 2048 / 140, 0); g.addColorStop(0, '#000'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, '#000'); q.fillStyle = g; q.fillRect(k * 2048 / 140, 0, 2048 / 140, 8); }
        return new THREE.CanvasTexture(c);
      })();
      const ppMat = (extra) => new THREE.MeshPhysicalMaterial({ color: 0x131518, roughness: 0.42, roughnessMap: ruidoTex(256, 140, 200, 1, 3, 3), clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: new THREE.Color(0x56626c), sheenRoughness: 0.5, transparent: true, ...extra });
      const lado = ppMat({ bumpMap: listras, bumpScale: 3 });
      const topo = (() => {
        const c = document.createElement('canvas'); c.width = c.height = 1024; const q = c.getContext('2d');
        q.fillStyle = '#808080'; q.fillRect(0, 0, 1024, 1024);
        q.strokeStyle = '#3a3a3a'; q.lineWidth = 10; q.beginPath(); q.arc(512, 512, 440, 0, Math.PI * 2); q.stroke();
        q.strokeStyle = '#c8c8c8'; q.lineWidth = 6; q.beginPath(); q.arc(512, 512, 452, 0, Math.PI * 2); q.stroke();
        q.fillStyle = '#b8b8b8'; q.font = `700 92px ${F}`; q.letterSpacing = '10px'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('PROMEFARMA', 512, 480);
        q.font = `600 42px ${F}`; q.letterSpacing = '6px'; q.fillText('PRESSIONE E GIRE ↺', 512, 590);
        return new THREE.CanvasTexture(c);
      })();
      const mTopo = ppMat({ bumpMap: topo, bumpScale: 2.5 });
      tampaF = new THREE.Group();
      const saia = new THREE.Mesh(new THREE.CylinderGeometry(RC, RC, HC - 0.06, 160, 1, true), lado); saia.position.y = (HC - 0.06) / 2; tampaF.add(saia);
      const pc = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI / 2; pc.push(new THREE.Vector2(RC - 0.06 + 0.06 * Math.cos(a), HC - 0.06 + 0.06 * Math.sin(a))); }
      tampaF.add(new THREE.Mesh(new THREE.LatheGeometry(pc, 160), mTopo.clone()));
      const disco = new THREE.Mesh(new THREE.CircleGeometry(RC - 0.059, 128), mTopo); disco.rotation.x = -Math.PI / 2; disco.position.y = HC + 0.0002; tampaF.add(disco);
      const fundo = new THREE.Mesh(new THREE.RingGeometry(RN - 0.02, RC, 128), ppMat({})); fundo.rotation.x = Math.PI / 2; tampaF.add(fundo); // borda de baixo
      const forro = new THREE.Mesh(new THREE.CircleGeometry(RN - 0.02, 96), ppMat({ color: 0x24282c, roughness: 0.7 })); forro.rotation.x = Math.PI / 2; forro.position.y = 0.05; tampaF.add(forro); // forro por dentro
      tampaF.mats = [lado, mTopo, ...tampaF.children.map((m) => m.material)];
      tampaF.base = HB / 2 + 0.085;
      tampaF.position.y = tampaF.base; frasco.add(tampaF);
      // anel de lacre: fica no gargalo quando a tampa sai, com as pontes de picote rompidas
      const lacre = new THREE.Group(), lm = new THREE.MeshPhysicalMaterial({ color: 0x16191c, roughness: 0.24, roughnessMap: grao, clearcoat: 1, clearcoatRoughness: 0.06 }); // preto envernizado da tampa da pílula
      const anel = new THREE.Mesh(new THREE.CylinderGeometry(RC - 0.004, RC - 0.004, 0.055, 160, 1, true), lm); lacre.add(anel);
      const anelIn = new THREE.Mesh(new THREE.RingGeometry(RN + 0.01, RC - 0.004, 128), lm); anelIn.rotation.x = -Math.PI / 2; anelIn.position.y = 0.0275; lacre.add(anelIn);
      const ponte = new THREE.BoxGeometry(0.012, 0.022, 0.012);
      for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, b = new THREE.Mesh(ponte, lm); b.position.set(Math.cos(a) * (RC - 0.006), 0.038, Math.sin(a) * (RC - 0.006)); lacre.add(b); }
      lacre.position.y = HB / 2 + 0.045; frasco.add(lacre);
    }
    // sombra suave embaixo do frasco (ele flutua)
    {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const q = c.getContext('2d'); const g = q.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(15,25,35,.32)'); g.addColorStop(1, 'rgba(15,25,35,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 128);
      sombraF = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
      sombraF.rotation.x = -Math.PI / 2; cena.add(sombraF);
    }
    pivo.scale.setScalar(0.8); // pílula um pouco menor nesta seção
    { const reb = new THREE.DirectionalLight(0xf2f6f9, 1.1); reb.position.set(0.5, -4, 2.5); cena.add(reb); } // rebatida de baixo, como um chão branco
    viajante = new THREE.Group(); capsula.children.forEach((m) => viajante.add(m.clone())); // mesmas peças da pílula
    viajante.visible = false;
    {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const q = c.getContext('2d');
      const v = q.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, '#f3f6f8'); v.addColorStop(0.45, '#b3bcc3'); v.addColorStop(1, '#6b747b');
      q.fillStyle = v; q.fillRect(0, 0, 1024, 512);
      q.fillStyle = 'rgba(40,46,52,.55)'; q.fillRect(560, 120, 300, 300);             // lado escuro (bandeira preta do estúdio)
      q.filter = 'blur(14px)'; q.fillStyle = '#ffffff';
      q.fillRect(150, 70, 300, 170);                                                    // softbox principal, de cima à esquerda
      q.fillRect(940, 150, 34, 230);                                                    // filete de recorte do outro lado
      const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
      const pm = new THREE.PMREMGenerator(renderer); const envF = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose();
      frasco.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) { m.envMap = envF; m.envMapIntensity = 1.0; m.needsUpdate = true; } });
    }
    // sombra projetada no fundo, atrás do frasco, como numa foto de produto
    {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const q = c.getContext('2d');
      const g = q.createRadialGradient(256, 128, 10, 256, 128, 128); g.addColorStop(0, 'rgba(20,35,45,.55)'); g.addColorStop(0.6, 'rgba(20,35,45,.18)'); g.addColorStop(1, 'rgba(20,35,45,0)');
      q.setTransform(2, 0, 0, 1, -256, 0); q.fillStyle = g; q.fillRect(0, 0, 512, 256);
      sombraFundo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.55 }));
      cena.add(sombraFundo);
    }
    cena.add(frasco, viajante);
  }
  /* sombra suave no chão */
  const sombra = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const q = c.getContext('2d'); const g = q.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(20,40,60,.22)'); g.addColorStop(1, 'rgba(20,40,60,0)'); q.fillStyle = g; q.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = -1.6; cena.add(m); return m;
  })();

  const suave = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  const vaiVolta = (x) => { x = Math.min(1, Math.max(0, x)); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  let mx = 0, my = 0, rx = 0, ry = 0, abre = 0, kS = -1, tAgora = 0, travado = false;
  /* sequência numa tomada só, controlada por p (0 = pílula no frasco; 1 = pílula pousada no patrimônio). A pílula se move
     com física simples (sai com embalo e cai acelerando pela gravidade) e a tela é uma "câmera" com mola que vai atrás dela,
     com um pouco de atraso, e assenta suave quando ela pousa. Voltar é a mesma sequência de trás para frente. */
  let p = reduz ? 1 : 0, dirP = 0, tPouso = -10, rolando = false, sx = 0, sv = 0;
  const SEQ = 3.4; // segundos da sequência inteira
  const SEQ_R = 3.2; let sR = 0; // volta: começa parada e ganha velocidade, depois segue constante
  const easeR = (x) => { const a = 0.25; return x < a ? x * x / (a * (2 - a)) : (2 * x - a) / (2 - a); };
  const c1 = new THREE.Vector3(), c2 = new THREE.Vector3();
  const bez = (o, a, b, c, d, u) => { const v = 1 - u; return o.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * u).addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u); };
  const qExit = new THREE.Quaternion(), Ex = new THREE.Vector3();
  // ordem de quem faz de verdade: desenrosca, levanta a tampa, pousa a tampa ao lado, inclina o frasco, a pílula escorrega e cai
  const K_CAP = [0, 0.26], K_LIFT = [0.25, 0.32], K_TOSS = [0.3, 0.52], K_POUSA = [0.47, 0.58], K_TOMBA = [0.32, 0.62], K_SAI = [0.5, 0.66];
  // giro de verdade: a mão gira ~225°, solta, pega de novo (pausa curta) e gira outra vez; 4 giros = 2½ voltas
  const giros = (x) => { const N = 4, sg = x * N, i = Math.min(N - 1, Math.floor(sg)), f = sg - i, m = suave(Math.min(1, f / 0.72)); return { a: (i + m) / N, mov: f < 0.72 ? Math.sin(Math.PI * f / 0.72) : 0 }; };
  // quique com perda de energia (restituição): cada pulo tem e² da altura e e da duração do anterior
  const quique = (tp, h0, T0, e) => { let h = h0, d = T0; for (let n = 0; n < 6; n++) { if (tp < d) { const f = tp / d; return h * 4 * f * (1 - f); } tp -= d; h *= e * e; d *= e; } return 0; };
  const mLoc = new THREE.Matrix4(), mW = new THREE.Matrix4(), mInv = new THREE.Matrix4(), UM = new THREE.Vector3(1, 1, 1);
  const tP0 = new THREE.Vector3(), tP1 = new THREE.Vector3(), tS0 = new THREE.Vector3(), tPos = new THREE.Vector3(), tV = new THREE.Vector3();
  const tQ0 = new THREE.Quaternion(), tQ1 = new THREE.Quaternion(), tQ = new THREE.Quaternion(), tQa = new THREE.Quaternion(), tE = new THREE.Euler(); // trechos de p
  const fx = (q, k) => Math.min(1, Math.max(0, (q - k[0]) / (k[1] - k[0])));
  const voltaComSobra = (x) => { const c = 1.4; x = Math.min(1, Math.max(0, x)); return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); }; // passa um pouco e volta
  let estA = 0, estB = 1; // paradas da rolagem: chamada do Sobre centralizada e esta seção centralizada
  let T = 0, Hp = 0, FS = 1, B = new THREE.Vector3();
  const v3 = new THREE.Vector3(), dirF = new THREE.Vector3(), E = new THREE.Vector3(), Fp = new THREE.Vector3(), Fs = new THREE.Vector3();
  const Fq = new THREE.Quaternion(), qIni = new THREE.Quaternion(), qGiro = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  // ponto da página (em px do canvas) projetado no plano z da cena
  const noPlano = (px, py, z = 0) => {
    camera.updateMatrixWorld();
    const w = caixa.clientWidth, h = Hp + T;
    const d = new THREE.Vector3(px / w * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    return camera.position.clone().addScaledVector(d, (z - camera.position.z) / d.z);
  };
  let ZF = 8;
  const posicionaFrasco = () => {
    const cr = caixa.getBoundingClientRect(), fr = lugarFrasco.getBoundingClientRect();
    const px = fr.left + fr.width / 2 - cr.left, py = fr.top + fr.height * 0.45 - cr.top;
    FS = 2.7 / (0.42 * (HB + HN)); // tamanho real: a pílula (2,7 de comprimento) tem uns 42% da altura do frasco
    const p0 = noPlano(px, py + 100).distanceTo(noPlano(px, py)) / 100; // unidades por px no plano da pílula
    const alvoPx = Math.min(fr.height * 0.6, 400);                       // altura do frasco na tela
    const D0 = camera.position.z;
    ZF = Math.max(2, D0 * ((HB + HN) * FS / (p0 * alvoPx)) - D0);        // empurra para o fundo até ficar desse tamanho
    B = noPlano(px, py, -ZF);
  };
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  const desenha = (t, dt) => {
    // abertura pela rolagem: começa quando a seção chega na tela e termina com ela no meio
    const r = sec.getBoundingClientRect();
    const alvo = reduz ? 0.6 : suave((innerHeight * 0.45 - r.top) / (innerHeight * 0.45)); // fechada ao entrar; abre com a seção chegando ao topo
    abre += (alvo - abre) * Math.min(1, dt * 5);
    // pose: deitada na diagonal, girando no próprio eixo para mostrar a gravação, flutuando e seguindo o mouse
    rx += ((reduz ? 0 : my * 0.35) - rx) * Math.min(1, dt * 4);
    ry += ((reduz ? 0 : mx * 0.5) - ry) * Math.min(1, dt * 4);
    const fl = reduz ? 0 : Math.sin(t * 0.6);
    const fl2 = reduz ? 0 : Math.sin(t * 0.47 + 1.3), bal = reduz ? 0 : Math.sin(t * 0.33); // frasco num ritmo próprio; balanço lento
    capsula.rotation.y = 2.5 + abre * 2.212 + (reduz ? 0 : Math.sin(t * 0.4) * 0.08); // gira devagar com a rolagem; no meio dela a gravação fica de frente
    pivo.rotation.set(0.12 + rx * 0.6 + bal * 0.03, ry * 0.6 + bal * 0.07, -1.5 + abre * 0.3 + fl * 0.05); // termina mais deitada, com a gravação de frente e fácil de ler
    pivo.position.y = 0.05 + fl * 0.11;
    sombra.scale.setScalar((comFrasco ? 0.8 : 1) * (1 - fl * 0.05));
    sombra.material.opacity = 0.9 - fl * 0.08;
    // iluminação viva: a luz principal e o ponto de brilho seguem o mouse; os reflexos do estúdio deslizam com a rolagem
    chave.position.set(-3 + mx * 5, 5 - my * 3, 5);
    brilho.position.set(1.6 + mx * 2.4, 1.4 - my * 1.6 - abre * 0.8, 2.4);
    if (cena.environmentRotation) cena.environmentRotation.y = abre * 0.5 + Math.sin(t * 0.15) * 0.2;
    if (comFrasco) {
      const cl = (x) => Math.min(1, Math.max(0, x));
      p = 0; dirP = 0; // estático: o frasco fica fechado e parado (só segue o mouse); a pílula fica sempre na pose final
      if (false) {}
      else if (dirP < 0) { sR = Math.min(1, sR + dt / SEQ_R); p = 1 - easeR(sR); if (sR === 1) { p = 0; dirP = 0; } }
      else if (!reduz && !travado) {
        // rolando sem a rodinha (barra, teclado): pílula pousada se a tela passou do meio do caminho, senão no frasco
        const alvoP = scrollY > (estA + estB) / 2 ? 1 : 0;
        if (alvoP !== p) { p = alvoP; if (p === 1) tPouso = t - 5; }
      }
      // frasco: tomba devagar de boca para baixo, passa um pouco do ponto e assenta
      // antecipação (recua um pouco), vira com peso, passa do ponto e assenta; quando a pílula sai, o frasco dá um leve tranco
      const xt = fx(p, K_TOMBA);
      const ante = 0.07 * Math.sin(Math.PI * Math.min(1, xt / 0.18));
      const inc = xt < 0.18 ? 0 : voltaComSobra(suave((xt - 0.18) / 0.82) * 0.5 + ((xt - 0.18) / 0.82) * 0.5);
      const gC = giros(fx(p, K_CAP)), torce = -0.035 * gC.mov;           // a outra mão segura o frasco e ele cede um pouco a cada giro
      const xs = (p - K_SAI[1]) / 0.06, recuo = xs > 0 && xs < 1 ? 0.05 * Math.sin(Math.PI * xs) * (1 - xs) : 0;
      frasco.position.set(B.x, B.y + fl2 * 0.14 + Math.sin(Math.PI * Math.min(1, xt)) * 0.22 * FS + recuo * FS, -ZF);
      frasco.rotation.set(rx * 0.5 + bal * 0.02, -0.5 + ry * 0.5 - bal * 0.06, 2.55 + fl2 * 0.04); // espelhado e inclinado: boca para baixo, à esquerda
      { // alinha a boca do frasco com a pílula principal: o frasco anda para a direita até a boca ficar sobre ela
        pivo.updateMatrixWorld(true); pivo.getWorldPosition(tP1);
        dirF.copy(Y).applyQuaternion(frasco.quaternion);
        frasco.position.x = tP1.x - dirF.x * FS * (HB / 2 + HN) + 0.25 * FS;
      }
      frasco.scale.setScalar(FS);
      sombraF.position.set(frasco.position.x - 0.2 * FS, B.y - RB * FS - 0.9, -ZF); sombraF.scale.set((HB + HN) * FS * 1.15, RB * FS * 1.6, 1);
      sombraF.material.opacity = 1 - fl2 * 0.15;
      sombraFundo.position.set(frasco.position.x + 0.18 * FS, frasco.position.y - 0.22 * FS, frasco.position.z - 1.2 * FS);
      sombraFundo.rotation.set(0, 0, frasco.rotation.z + Math.PI / 2);
      sombraFundo.scale.set((HB + HN + 0.4) * FS * 1.05, RB * 2 * FS * 1.25, 1);
      // tampa: gira em 4 pegadas subindo pela rosca, solta com um pequeno salto, a mão leva em arco e pousa em pé à direita
      {
        const cL = fx(p, K_LIFT), cB = fx(p, K_TOSS), cP = fx(p, K_POUSA);
        const salto = voltaComSobra(cL);                                       // sai da rosca e passa um tiquinho
        tampaF.visible = false; // frasco aberto
        tPos.set(0, tampaF.base + gC.a * 0.1 + salto * 0.38, 0); tQa.setFromAxisAngle(Y, gC.a * Math.PI * 2.5 + salto * 0.25);
        if (cB <= 0) { tampaF.position.copy(tPos); tampaF.quaternion.copy(tQa); tampaF.scale.setScalar(1); }
        else {
          frasco.updateMatrixWorld(true);
          mW.multiplyMatrices(frasco.matrixWorld, mLoc.compose(tPos, tQa, UM)); mW.decompose(tP0, tQ0, tS0);
          tP1.set(B.x + 2.0 * FS, B.y - RB * FS - 0.9, -ZF - 0.5 * FS);          // no chão, à direita e um pouco atrás (fora do caminho da pílula)
          tQ1.setFromEuler(tE.set(0, -0.6, 0));
          const hx = suave(Math.min(1, cB / 0.82));                              // anda de lado e chega antes de descer
          const vy = suave(cB);
          tV.set(tP0.x + (tP1.x - tP0.x) * hx, tP0.y + (tP1.y - tP0.y) * vy + Math.sin(Math.PI * Math.min(1, cB * 1.15)) * 0.7 * FS, tP0.z + (tP1.z - tP0.z) * hx);
          tQ.slerpQuaternions(tQ0, tQ1, suave(Math.min(1, cB / 0.85)));
          // ao tocar o chão, balança e assenta
          const bal = cP > 0 && cP < 1 ? 0.14 * Math.sin(cP * Math.PI * 3) * Math.pow(1 - cP, 2) : 0;
          tQa.setFromAxisAngle(X, bal); tQ.multiply(tQa);
          mW.compose(tV, tQ, tS0); mInv.copy(frasco.matrixWorld).invert(); mW.premultiply(mInv);
          mW.decompose(tampaF.position, tampaF.quaternion, tampaF.scale);
        }
      }
      dirF.copy(Y).applyQuaternion(frasco.quaternion); // para onde aponta a boca
      qExit.setFromUnitVectors(Y, dirF);
      pivo.updateMatrixWorld(true); capsula.matrixWorld.decompose(Fp, Fq, Fs); // pose final
      const cr = caixa.getBoundingClientRect(), topoPag = cr.top + scrollY;
      let alvoRol = estA;
      if (true) {
        capsula.visible = true; alvoRol = estB;
        // cena congelada como foto estroboscópica: pílulas da boca do frasco até a principal, cada vez mais espaçadas (gravidade)
        // e girando aos poucos até chegar na pose da pílula principal
        const N = 8;
        if (!viajante.trilha) { viajante.trilha = [viajante]; for (let n = 1; n < N; n++) { const c = viajante.clone(); cena.add(c); viajante.trilha.push(c); } }
        const Lp = 2.7 * Fs.x;
        Ex.copy(B).addScaledVector(dirF, FS * (HB / 2 + HN) + 0.42 * Lp); Ex.x = frasco.position.x + dirF.x * (FS * (HB / 2 + HN) + 0.42 * Lp);
        // a tampa caindo junto, congelada no ar perto da boca, um pouco ao lado das pílulas
        if (!tampaF.solta) { tampaF.solta = tampaF.clone(); cena.add(tampaF.solta); }
        const ciclo = (tt) => { if (reduz) return 0; const u = ((tt % 48) + 48) % 48; return u < 20 ? suave(u / 20) : u < 24 ? 1 : u < 44 ? 1 - suave((u - 24) / 20) : 0; }; // cai devagar, espera, sobe devagar, espera
        {
          const ts = tampaF.solta, w = caixa.clientWidth, H = Hp + T;
          v3.copy(Ex).project(camera); const ax = (v3.x + 1) / 2 * w, ay = (1 - v3.y) / 2 * H;
          ts.visible = true;
          const phc = ciclo(t - 1.5), kc = 0.6 + 0.22 * phc;                     // a tampa desce e sobe junto, um pouco atrasada
          ts.scale.setScalar(FS * 1.2);
          // caiu na frente das pílulas: já está lá embaixo, perto da principal, ao fundo
          const by = (() => { v3.copy(Fp).project(camera); return (1 - v3.y) / 2 * H; })();
          ts.position.copy(noPlano(ax + 335, ay + (by - ay) * kc + Math.sin(t * 0.7 + 2.1) * 6, Ex.z - 4 * FS)); // lá embaixo, perto da principal, mas bem ao fundo (pequena) para não roubar a cena
          // mesma orientação que tinha no gargalo (topo para onde a boca aponta), tombando um pouco e girando no próprio eixo
          ts.quaternion.copy(frasco.quaternion);
          qGiro.setFromAxisAngle(X, 0.72 + Math.sin(t * 0.5) * 0.04); ts.quaternion.multiply(qGiro); qGiro.setFromAxisAngle(tV.set(0, 0, 1), 0.35); ts.quaternion.multiply(qGiro); // vista 3/4: topo e serrilhado
          qGiro.setFromAxisAngle(Y, t * 0.25); ts.quaternion.multiply(qGiro);
          qGiro.setFromAxisAngle(X, phc * 1.1); ts.quaternion.multiply(qGiro); // tomba enquanto cai e desvira ao subir
        }
        viajante.trilha.forEach((pl, n) => {
          // posição em tela (da boca até a principal), espaçamento cresce um pouco como numa queda; profundidade vai do frasco à pílula
          // poucas pílulas soltas em lugares "aleatórios" (fixos), só perto do frasco; a principal fica sozinha lá embaixo
          const SOLTAS = [[0.0, 230, 0.3, 0.2, 1], [0.15, -170, 1.2, 0.15, 1], [0.29, 130, -0.6, 0.35, 1], [0.43, -90, 2.1, 0.25, 1], [0.57, 190, 0.7, 0.1, 1],
            [0.74, -230, -0.9, 0.3, 0.6], [0.86, 240, 1.6, 0.2, 0.5], [1.0, -310, 0.4, 0.4, 0.42]]; // as últimas dividem a tela com a principal, menores, para ela continuar em destaque // [altura no caminho, desvio px, giro z, giro y]
          const [k0, dx0, gz, gy] = SOLTAS[n];
          // o grupo todo cai devagar, espera, e sobe devagar de volta (cada pílula com um leve atraso); ninguém some
          const ph = ciclo(t - n * 0.35), k = k0 * 0.86 + 0.14 * ph, ky = k, dx = dx0;
          const esc = SOLTAS[n][4];
          const w = caixa.clientWidth, H = Hp + T;
          v3.copy(Ex).project(camera); const ax = (v3.x + 1) / 2 * w, ay = (1 - v3.y) / 2 * H;
          v3.copy(Fp).project(camera); const bx = (v3.x + 1) / 2 * w, by = (1 - v3.y) / 2 * H;
          const zk = Ex.z + (Fp.z - Ex.z) * k;
          pl.visible = true; pl.scale.copy(Fs).multiplyScalar((0.6 + 0.3 * Math.min(k, 0.6)) * esc);
          pl.position.copy(noPlano(ax + (bx - ax) * k + dx, ay + (by - ay) * ky, zk));
          pl.position.y += Math.sin(t * 0.8 + n * 1.3) * 0.03 * Lp;
          pl.quaternion.copy(qExit);
          const gira = ph * (0.9 + 0.3 * (n % 3)) * (n % 2 ? 1 : -1);               // tomba ao cair e desvira ao subir
          qGiro.setFromEuler(tE.set(0.1 * n + gira * 0.5, gy + gira * 0.3, gz + gira + Math.sin(t * 0.6 + n) * 0.04)); pl.quaternion.premultiply(qGiro);
        });
      } else {
        capsula.visible = false; viajante.visible = true; viajante.scale.copy(Fs);
        const dIni = -0.3, dSai = HB / 2 + HN + 1.45 * Fs.x / FS;
        const P2 = K_SAI[1];
        const dS = FS * (dSai - dIni);
        Ex.copy(B).addScaledVector(dirF, FS * dSai);
        /* física de verdade e um trajeto só para ida e volta: dentro do frasco a pílula escorrega a partir do repouso (aceleração
           constante na rampa); ao sair pela boca, vira um projétil: velocidade horizontal constante e gravidade constante para baixo,
           começando exatamente na direção do gargalo. A volta percorre o mesmo trajeto ao contrário. */
        const wS = P2 - K_SAI[0], wF = 1 - P2;
        const Dx = Fp.x - Ex.x, Dy = Fp.y - Ex.y;
        let Vx = Dx, Vy = Math.abs(dirF.x) > 0.15 && Dx * dirF.x > 0 ? Dx * dirF.y / dirF.x : 0;
        let Gy = 2 * (Dy - Vy); if (Gy > -0.5) { Gy = -0.5; Vy = Dy - Gy / 2; }
        const cS = Math.min(3, Math.max(0, (Math.hypot(Vx, Vy) / wF) * wS / dS)); // velocidade na boca igual dentro e fora
        if (p < P2) {
          const k = fx(p, K_SAI);
          const g = (cS - 2) * k * k * k + (3 - cS) * k * k;
          viajante.position.copy(B).addScaledVector(dirF, FS * dIni + g * dS);
          viajante.quaternion.copy(qExit);
        } else {
          const u = cl((p - P2) / wF), H = Hp + T;
          viajante.position.set(Ex.x + Vx * u, Ex.y + Vy * u + 0.5 * Gy * u * u, Ex.z + (Fp.z - Ex.z) * u);
          // tomba de ponta a ponta com giro quase constante e chega já na pose de pouso
          viajante.quaternion.copy(qExit).slerp(Fq, suave(u));
          qGiro.setFromAxisAngle(tV.set(0, 0, 1), -2 * Math.PI * (1 - (0.25 * u + 0.75 * suave(u)))); viajante.quaternion.premultiply(qGiro);
          // câmera: mantém a pílula num ponto da tela que vai da boca do frasco até o lugar onde ela pousa
          v3.copy(Ex).project(camera); const exY = (1 - v3.y) / 2 * H;
          v3.copy(Fp).project(camera); const fY = (1 - v3.y) / 2 * H;
          v3.copy(viajante.position).project(camera); const cy = (1 - v3.y) / 2 * H;
          const yIni = exY + topoPag - estA, yFim = fY + topoPag - estB;
          alvoRol = topoPag + cy - (yIni + (yFim - yIni) * suave(u / 0.45));
        }
        sombra.material.opacity *= suave((p - 0.85) / 0.15);
      }
      // a tela vai atrás da pílula como uma câmera com mola (atraso natural, sem tranco) enquanto a sequência roda
      if (rolando) {
        const W = 11, ac = W * W * (alvoRol - sx) - 2 * W * sv;
        sv += ac * dt; sx += sv * dt;
        window.__lenis?.scrollTo(sx, { immediate: true, force: true });
        if (!dirP && Math.abs(alvoRol - sx) < 1 && Math.abs(sv) < 8) { rolando = false; window.__lenis?.scrollTo(alvoRol, { immediate: true, force: true }); setTimeout(() => { travado = false; }, 250); }
      }
    }
    renderJanela();
  };

  /* desenha só a faixa visível: o canvas tem a altura da tela e desliza dentro da caixa.
     'camera' continua sendo a câmera da caixa inteira (todas as contas de posição usam ela); 'camR' recorta a janela */
  const camR = camera.clone(), tela = renderer.domElement;
  let chAnt = -1, wAnt = -1;
  const renderJanela = () => {
    const W = caixa.clientWidth, Ht = comFrasco ? Hp + T : caixa.clientHeight;
    const ch = Math.max(1, Math.min(Ht, Math.ceil(innerHeight) + 2));
    const off = Math.max(0, Math.min(Ht - ch, Math.round(-caixa.getBoundingClientRect().top)));
    if (ch !== chAnt || W !== wAnt) { renderer.setSize(W, ch, false); tela.style.height = ch + 'px'; chAnt = ch; wAnt = W; }
    tela.style.transform = `translate3d(0,${off}px,0)`;
    camR.copy(camera, false);
    const v = camera.view;
    if (v && v.enabled) camR.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX, v.offsetY + off, W, ch);
    else camR.setViewOffset(W, Ht, 0, off, W, ch);
    renderer.render(cena, camR);
  };

  const ajusta = () => {
    Hp = sec.clientHeight;
    T = comFrasco ? Math.max(0, Math.round(sec.getBoundingClientRect().top - chamadaSec.getBoundingClientRect().top)) : 0;
    if (comFrasco) { caixa.style.top = -T + 'px'; caixa.style.setProperty('--meio', (T + Hp / 2) + 'px'); }
    const w = caixa.clientWidth, h = comFrasco ? Hp + T : caixa.clientHeight;
    chAnt = -1; // o canvas é redimensionado em renderJanela (só a altura da tela)
    if (comFrasco) { camera.aspect = w / Hp; camera.setViewOffset(w, Hp, 0, -T, w, h); } // mantém o enquadramento antigo da pílula embaixo
    else camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (comFrasco) {
      posicionaFrasco();
      const ys = chamadaSec.getBoundingClientRect(), yp = sec.getBoundingClientRect();
      const yf = lugarFrasco.getBoundingClientRect(); estA = Math.round(yf.top + scrollY + yf.height / 2 - innerHeight / 2); // frasco no meio da tela
      estB = Math.round(yp.top + scrollY + yp.height / 2 - innerHeight / 2);
    }
    if (reduz) desenha(0, 1);
  };
  /* um único scroll dispara a sequência (para baixo) ou a desfaz (para cima); a rodinha fica travada enquanto ela roda */
  if (comFrasco && !reduz) {
    addEventListener('wheel', (e) => {
      const L = window.__lenis; if (!L || e.ctrlKey) return;
      const y = L.scroll, sg = Math.sign(e.deltaY);
      if (travado) { e.preventDefault(); e.stopPropagation(); return; }
      let alvo = null;
      if (sg > 0 && y >= estA - innerHeight * 0.45 && y < estB - 4) alvo = estB;
      else if (sg < 0 && y > estA + 4 && y <= estB + innerHeight * 0.3) alvo = estA;
      if (alvo === null) return;
      e.preventDefault(); e.stopPropagation();
      travado = true;
      L.scrollTo(alvo, { duration: 1.5, easing: vaiVolta, force: true, onComplete: () => setTimeout(() => { travado = false; }, 250) });
      setTimeout(() => { travado = false; }, 2200); // garantia caso o onComplete não venha
    }, { capture: true, passive: false });
  }
  new ResizeObserver(ajusta).observe(sec); if (chamadaSec) new ResizeObserver(ajusta).observe(chamadaSec); ajusta();
  renderer.compile(cena, camR);
  desenha(0, 1);
  if (reduz) { addEventListener('scroll', () => desenha(0, 1), { passive: true }); return; }

  let rodando = false, ant = 0;
  const t0 = performance.now();
  const loop = (agora) => { if (!rodando) return; requestAnimationFrame(loop); const dt = Math.min(64, agora - (ant || agora)) / 1000; ant = agora; desenha((agora - t0) / 1000, dt); };
  new IntersectionObserver((es) => {
    const v = es[0].isIntersecting;
    if (v && !rodando) { rodando = true; ant = 0; requestAnimationFrame(loop); } else if (!v) rodando = false;
  }).observe(caixa);
}
