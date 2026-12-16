// Interações do site da Promefarma: rolagem suave, topo, menus, animações, notícias e formulários.
(() => {
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const topo = document.getElementById('topo');
  const temCapa = document.body.dataset.capa === 'escura';

  /* rolagem suave */
  let lenis = null;
  if (!reduz && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
    window.__lenis = lenis; // a pílula da home usa para a descida automática entre o Sobre e a seção dela
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const irPara = (alvo) => {
    if (!alvo) return;
    if (lenis) lenis.scrollTo(alvo, { offset: -84, duration: 1.4 });
    else alvo.scrollIntoView({ behavior: reduz ? 'auto' : 'smooth' });
  };
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href*="#"]');
    if (!a) return;
    const url = new URL(a.href, location.href);
    if (url.pathname.replace(/index\.html$/, '') !== location.pathname.replace(/index\.html$/, '') || !url.hash) return;
    const alvo = document.querySelector(url.hash);
    if (!alvo) return;
    e.preventDefault();
    fecharMenu();
    irPara(alvo);
    history.replaceState(null, '', url.hash);
  });
  /* chegou com #âncora (ex.: selo da home → bloco na página de certificações): vai direto ao bloco e confere de novo
     depois que as imagens carregam (o layout cresce), a menos que a pessoa já tenha começado a rolar */
  if (location.hash) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let mexeu = false;
    ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, () => { mexeu = true; }, { once: true, passive: true }));
    const vaiHash = () => {
      if (mexeu) return;
      let el = null; try { el = document.querySelector(location.hash); } catch (_) {}
      if (!el) return;
      const y = Math.max(0, el.getBoundingClientRect().top + scrollY - 84);
      if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y);
    };
    requestAnimationFrame(vaiHash);
    addEventListener('load', () => { vaiHash(); setTimeout(vaiHash, 400); setTimeout(vaiHash, 1200); });
  }

  /* topo igual ao do site 3: transparente no topo, some ao descer, volta em vidro ao subir */
  let ultimo = scrollY;
  const aoRolar = () => {
    const y = scrollY;
    if (!topo.classList.contains('menu-aberto')) {
      if (y <= 10) topo.classList.remove('on', 'vidro');
      else if (Math.abs(y - ultimo) > 400) { topo.classList.add('vidro'); topo.classList.remove('on'); } // salto (recarregar no meio da página, âncora): mostra o topo
      else if (y > ultimo + 2) { topo.classList.add('on'); topo.classList.remove('vidro'); }
      else if (y < ultimo - 2) { topo.classList.add('vidro'); topo.classList.remove('on'); }
    }
    ultimo = y;
  };
  addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();
  // ao recarregar no meio da página o navegador devolve a rolagem depois: garante o topo visível (em vidro)
  const topoInicial = () => { if (scrollY > 10 && !topo.classList.contains('menu-aberto')) { topo.classList.add('vidro'); topo.classList.remove('on'); } ultimo = scrollY; };
  topoInicial(); addEventListener('load', () => { topoInicial(); setTimeout(topoInicial, 300); });

  /* submenus */
  topo.querySelectorAll('nav li > button').forEach((b) => b.addEventListener('click', () => {
    const li = b.parentElement, abrir = !li.classList.contains('aberto');
    topo.querySelectorAll('nav li.aberto').forEach((x) => { x.classList.remove('aberto'); x.firstElementChild.setAttribute('aria-expanded', 'false'); });
    li.classList.toggle('aberto', abrir); b.setAttribute('aria-expanded', abrir);
  }));
  document.addEventListener('click', (e) => { if (!e.target.closest('nav li')) topo.querySelectorAll('nav li.aberto').forEach((x) => x.classList.remove('aberto')); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { topo.querySelectorAll('nav li.aberto').forEach((x) => x.classList.remove('aberto')); fecharMenu(); } });

  /* menu no celular */
  const mb = topo.querySelector('.menu-btn');
  function fecharMenu() {
    topo.classList.remove('menu-aberto'); mb.setAttribute('aria-expanded', 'false'); mb.setAttribute('aria-label', 'Abrir menu');
    if (lenis) lenis.start(); document.body.style.overflow = '';
  }
  mb.addEventListener('click', () => {
    const a = topo.classList.toggle('menu-aberto');
    mb.setAttribute('aria-expanded', a); mb.setAttribute('aria-label', a ? 'Fechar menu' : 'Abrir menu');
    if (a) { topo.classList.remove('on'); topo.classList.add('vidro'); if (lenis) lenis.stop(); document.body.style.overflow = 'hidden'; } else fecharMenu();
  });

  /* entrada dos elementos ao aparecer */
  document.querySelectorAll('[data-rs]').forEach((g) => [...g.children].forEach((c, i) => { if (!c.hasAttribute('data-r')) c.setAttribute('data-r', ''); c.style.setProperty('--i', i); }));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('in'); io.unobserve(e.target);
    if (e.target.dataset.conta) contar(e.target);
  }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  document.querySelectorAll('[data-r],[data-conta]').forEach((el) => io.observe(el));

  /* números contando */
  function contar(el) {
    const fim = +el.dataset.conta, pre = el.dataset.pre || '', suf = el.dataset.suf || '';
    if (reduz) return;
    const t0 = performance.now(), dur = 1800;
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(2, -10 * p);
      el.textContent = pre + Math.round(fim * (p === 1 ? 1 : e)).toLocaleString('pt-BR') + suf;
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  /* paralaxe e frase da crença presa à rolagem */
  const par = [...document.querySelectorAll('[data-par]')];
  const crenca = document.querySelector('.crenca');
  let palavras = [];
  if (crenca && !reduz) {
    crenca.innerHTML = crenca.textContent.trim().split(/\s+/).map((w) => `<span class="w">${w}</span>`).join(' ');
    palavras = [...crenca.querySelectorAll('.w')];
  }
  const quadro = () => {
    const h = innerHeight;
    for (const el of par) {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -100 || r.top > h + 100) continue;
      const f = parseFloat(el.dataset.par);
      const meio = r.top + r.height / 2 - h / 2;
      el.style.transform = `translate3d(0,${(-meio * f).toFixed(1)}px,0)`;
    }
    if (palavras.length) {
      const r = crenca.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (h * 0.85 - r.top) / (h * 0.5)));
      const n = Math.round(p * palavras.length);
      palavras.forEach((w, i) => w.classList.toggle('on', i < n));
    }
  };
  if (!reduz && (par.length || palavras.length)) {
    let yQ = -1, hQ = 0; // só recalcula quando a página rolou ou mudou de tamanho
    const loop = () => { if (scrollY !== yQ || innerHeight !== hQ) { yQ = scrollY; hQ = innerHeight; quadro(); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  /* ondas entre seções: camadas nas cores da marca que se mexem com a rolagem */
  {
    const NS = 'http://www.w3.org/2000/svg';
    const main = document.getElementById('conteudo');
    const secs = [...(main ? main.children : []), document.querySelector('.rodape')]
      .filter((s) => s && /^(SECTION|FOOTER)$/.test(s.tagName) && s.offsetHeight > 0);
    const corDe = (el) => {
      const m = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
      return !m || (m.length > 3 && +m[3] === 0) ? null : m.slice(0, 3).map(Number);
    };
    const papel = corDe(document.body) || [255, 255, 255];
    const escuro = (c) => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 < 0.45;
    const perto = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 24;
    // a seção tem foto encostada na borda de cima ("topo") ou de baixo ("base")?
    const temFoto = (s, lado) => {
      const r = s.getBoundingClientRect();
      return [...s.querySelectorAll(':scope > .hero-fundo, :scope > .capa-fundo, :scope > .par, :scope > .banda')].some((f) => {
        const q = f.getBoundingClientRect();
        return lado === 'topo' ? q.top - r.top < 4 : r.bottom - q.bottom < 4;
      });
    };
    const ondas = [];
    for (let i = 1; i < secs.length; i++) {
      const P = secs[i - 1], N = secs[i];
      const fotoP = temFoto(P, 'base'), fotoN = temFoto(N, 'topo');
      if (fotoP && fotoN) continue;
      if (N.hasAttribute('data-sem-onda')) continue; // data-sem-onda: sem onda antes desta seção
      if (P.classList.contains('hero')) continue; // a foto de abertura da home fica inteira, sem onda
      if (fotoN && (N.classList.contains('logistica') || N.classList.contains('final'))) continue; // aqui a foto nasce do preto por degradê, sem curva
      const cP = corDe(P) || papel, cN = corDe(N) || papel;
      // a onda sempre avança com a cor lisa por cima da foto (ou da seção anterior)
      let sobe = false, frente, atrasEscuro;
      if (fotoP) { frente = cN; atrasEscuro = true; }
      else if (fotoN) { sobe = true; frente = cP; atrasEscuro = true; }
      else { if (perto(cP, cN) && !N.hasAttribute('data-onda')) continue; // data-onda: força a onda mesmo com cores iguais
        frente = cN; atrasEscuro = escuro(cP); }
      // ondas do site original (camadas nas cores da marca), com desenho mais leve
      const fe = escuro(frente);
      const cores = fe ? (atrasEscuro ? ['#0AA1D0'] : ['#BFE3F2', '#0AA1D0']) : (atrasEscuro ? ['#0AA1D0', '#BFE3F2'] : ['#BFE3F2']);
      cores.push(`rgb(${frente.join(',')})`);
      const el = document.createElement('div');
      el.className = 'onda-sec' + (sobe ? ' sobe' : '');
      el.setAttribute('aria-hidden', 'true');
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 1440 100');
      svg.setAttribute('preserveAspectRatio', 'none');
      const n = cores.length;
      const camadas = cores.map((cor, j) => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('fill', cor);
        svg.appendChild(p);
        return { p, base: n === 1 ? 50 : 18 + (j / (n - 1)) * 40, amp: 12 - j * 1.5, k1: 1 + j * 0.35, k2: 2.2 + j * 0.5, vel: (j % 2 ? -1 : 1) * (1 + j * 0.35), fase: i * 1.7 + j * 2.1 };
      });
      el.appendChild(svg);
      P.after(el);
      // o conteúdo da seção de cima não fica embaixo da onda
      if (!sobe) P.style.paddingBottom = `calc(${getComputedStyle(P).paddingBottom} + var(--onda-h))`;
      ondas.push({ el, camadas, visivel: true });
    }
    const desenha = (o, t, forca) => {
      for (const c of o.camadas) {
        const ph = c.fase + t * c.vel;
        let d = 'M0 100';
        for (let x = 0; x <= 1440; x += 36) {
          const u = (x / 1440) * 6.2832;
          d += ' L' + x + ' ' + (c.base + c.amp * forca * (0.65 * Math.sin(u * c.k1 + ph) + 0.35 * Math.sin(u * c.k2 - ph * 1.3))).toFixed(1);
        }
        c.p.setAttribute('d', d + ' L1440 100 Z');
      }
    };
    if (ondas.length) {
      ondas.forEach((o) => desenha(o, 0, 1));
      if (!reduz) {
        const io2 = new IntersectionObserver((es) => es.forEach((e) => {
          const o = ondas.find((w) => w.el === e.target);
          if (o) o.visivel = e.isIntersecting;
        }), { rootMargin: '80px 0px' });
        ondas.forEach((o) => io2.observe(o.el));
        // anda devagar sozinha e acompanha a rolagem; cresce um pouco quando se rola rápido. Só desenha as que estão na tela
        let yAnt = scrollY, t = 0, ant = performance.now(), agito = 0, meio = 0;
        const loop = (agora) => {
          const dt = Math.min(64, agora - ant); ant = agora;
          const dy = scrollY - yAnt; yAnt = scrollY;
          agito += (Math.min(1, Math.abs(dy) / 30) - agito) * 0.08;
          t += dt * 0.00035 + dy * 0.0035;
          const f = 0.85 + agito * 0.6;
          // parada, a onda anda tão devagar que 20 quadros por segundo bastam
          meio = (meio + 1) % 3;
          if (dy !== 0 || meio === 0) for (const o of ondas) if (o.visivel) desenha(o, t, f);
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }
    }
  }

  /* notícias: filtro e "carregar mais" */
  const lista = document.querySelector('.nt-todas:not(.relacionadas)');
  if (lista) {
    const itens = [...lista.children], botao = document.querySelector('.mais button');
    let filtro = new URLSearchParams(location.search).get('categoria') || 'todas', mostrando = 9;
    const desenhar = (animar) => {
      let visiveis = 0, ordem = 0;
      itens.forEach((it) => {
        const passa = filtro === 'todas' || it.dataset.cat.split(' ').includes(filtro);
        const mostra = passa && visiveis < mostrando;
        if (passa) visiveis++;
        const estava = !it.classList.contains('esconde');
        it.classList.toggle('esconde', !mostra);
        if (mostra && (animar || !estava)) { it.classList.remove('surge'); void it.offsetWidth; it.style.setProperty('--i', ordem++); it.classList.add('surge'); }
      });
      const total = itens.filter((it) => filtro === 'todas' || it.dataset.cat.split(' ').includes(filtro)).length;
      botao.parentElement.hidden = mostrando >= total;
      document.querySelectorAll('.filtros button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === filtro));
      if (lenis) lenis.resize();
    };
    document.querySelectorAll('.filtros button').forEach((b) => b.addEventListener('click', () => {
      filtro = b.dataset.f; mostrando = 9; desenhar(true);
      history.replaceState(null, '', filtro === 'todas' ? location.pathname : `?categoria=${filtro}`);
    }));
    botao.addEventListener('click', () => { mostrando += 9; desenhar(false); });
    desenhar(false);
  }

  /* acordeões com abertura suave */
  document.querySelectorAll('details.suave').forEach((d) => {
    const s = d.querySelector('summary'), c = d.querySelector('.conteudo');
    s.addEventListener('click', (e) => {
      if (reduz) return;
      e.preventDefault();
      if (d.open) {
        const a = c.animate([{ height: c.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 380, easing: 'cubic-bezier(.22,.8,.22,1)' });
        d.classList.add('fechando');
        a.onfinish = () => { d.open = false; d.classList.remove('fechando'); if (lenis) lenis.resize(); };
      } else {
        d.open = true;
        const h = c.offsetHeight;
        c.animate([{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.22,.8,.22,1)' }).onfinish = () => lenis && lenis.resize();
      }
    });
  });

  /* compartilhar notícia */
  const copiar = document.querySelector('[data-copiar]');
  if (copiar) copiar.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); } catch (_) { /* sem permissão */ }
    const ok = document.querySelector('.compartilhar .ok'); ok.classList.add('sim'); setTimeout(() => ok.classList.remove('sim'), 2200);
  });

  /* formulários (prévia: valida e mostra a confirmação, sem enviar) */
  document.querySelectorAll('form[data-form]').forEach((f) => {
    f.querySelectorAll('.campo.arq input').forEach((inp) => inp.addEventListener('change', () => {
      const b = inp.closest('.campo').querySelector('.rot b');
      b.textContent = inp.files.length ? inp.files[0].name : b.dataset.vazio;
    }));
    f.querySelectorAll('select').forEach((s) => s.addEventListener('change', () => s.closest('.campo').classList.remove('erro')));
    f.addEventListener('input', (e) => e.target.closest('.campo')?.classList.remove('erro'));
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      let primeiro = null;
      f.querySelectorAll('[required]').forEach((c) => {
        const campo = c.closest('.campo');
        let ok = c.type === 'file' ? c.files.length > 0 : c.value.trim() !== '';
        let msg = c.type === 'file' ? 'Anexe um arquivo.' : 'Preencha este campo.';
        if (ok && c.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.value)) { ok = false; msg = 'Confira o e-mail: falta o @ ou o domínio.'; }
        if (ok && c.type === 'file' && c.files[0].size > 5 * 1024 * 1024) { ok = false; msg = 'O arquivo passa de 5 MB. Envie um menor.'; }
        campo.classList.toggle('erro', !ok);
        campo.querySelector('.msg').textContent = msg;
        if (!ok && !primeiro) primeiro = c;
      });
      if (primeiro) { primeiro.focus({ preventScroll: true }); irPara(primeiro.closest('.campo')); return; }
      const card = f.closest('.cartao-form');
      const btn = f.querySelector('[type=submit]');
      btn.disabled = true; btn.firstChild.textContent = 'Enviando... ';
      setTimeout(() => { card.classList.add('ok'); irPara(card); }, 700);
    });
  });
})();

/* liderança: cada pessoa aparece quando o topo passa de 75% da tela e só some quando sai toda (igual ao site 3) */
(() => {
  const itens = [...document.querySelectorAll('.lid-item')];
  if (!itens.length) return;
  const olha = () => {
    const vh = innerHeight;
    itens.forEach((el) => {
      const r = el.getBoundingClientRect();
      const dentro = r.top < vh && r.bottom > 0;
      el.classList.toggle('on', el.classList.contains('on') ? dentro : dentro && r.top < vh * 0.75);
    });
  };
  addEventListener('scroll', olha, { passive: true });
  addEventListener('resize', olha);
  olha();
})();

/* WhatsApp (igual ao site 3): o celular desbloqueia quando a seção chega a 30% da tela e as conversas trocam a cada 8s */
(() => {
  const zp = document.querySelector('.zap');
  if (!zp) return;
  const tela = zp.querySelector('.tela'), luzes = zp.querySelector('.luzes'), convs = [...zp.querySelectorAll('.conv')];
  const subs = [...zp.querySelectorAll('.cab-nome .st')];
  let conv = 0, aberto = false;
  const pinta = () => {
    tela.classList.toggle('aberto', aberto);
    luzes.classList.remove('lzpb', 'lzp0', 'lzp1', 'lzp2');
    luzes.classList.add(aberto ? 'lzp' + conv : 'lzpb');
    convs.forEach((c, i) => c.classList.toggle('ativa', i === conv));
    subs.forEach((c, i) => c.classList.toggle('ativa', i === conv));
  };
  const olha = () => {
    const ab = zp.getBoundingClientRect().top < innerHeight * 0.3;
    if (ab !== aberto) { aberto = ab; pinta(); }
  };
  addEventListener('scroll', olha, { passive: true });
  let timer;
  const roda = () => { clearInterval(timer); timer = setInterval(() => { conv = (conv + 1) % convs.length; pinta(); }, 8000); };
  zp.__vaiConv = (i) => { conv = i; pinta(); roda(); }; // o celular 3D chama isto quando tocam numa pergunta
  roda(); olha(); pinta();
})();

/* menu suspenso (desktop): abre ao passar o mouse nos itens com data-mega e fecha ao sair do header */
(() => {
  const topo = document.querySelector('.t3'); if (!topo || !matchMedia('(hover: hover)').matches) return;
  const itens = [...topo.querySelectorAll('[data-mega]')], paineis = [...topo.querySelectorAll('.mega-p')];
  let fechar;
  const abre = (k) => {
    clearTimeout(fechar);
    topo.classList.toggle('mega-on', !!k);
    itens.forEach((a) => a.classList.toggle('ativo', a.dataset.mega === k));
    paineis.forEach((p) => p.classList.toggle('on', p.dataset.p === k));
  };
  itens.forEach((a) => { a.addEventListener('mouseenter', () => abre(a.dataset.mega)); a.addEventListener('focus', () => abre(a.dataset.mega)); });
  topo.querySelectorAll('.t3-nav a:not([data-mega]), .t3-marca').forEach((a) => a.addEventListener('mouseenter', () => abre(null)));
  topo.addEventListener('mouseleave', () => { fechar = setTimeout(() => abre(null), 160); });
  topo.addEventListener('mouseenter', () => clearTimeout(fechar));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') abre(null); });
  addEventListener('scroll', () => { if (topo.classList.contains('mega-on') && topo.classList.contains('on')) abre(null); }, { passive: true });
  /* selos: máscara do brilho com a própria imagem */
  document.querySelectorAll('.selo-it').forEach((it) => {
    const img = it.querySelector('.selo-img img'), box = it.querySelector('.selo-img');
    if (img && box) box.style.setProperty("--m", `url("${img.src}")`); // endereço completo: url() em variável CSS resolve a partir do .css
  });
  /* desempenho: pausa as animações CSS infinitas das seções que saíram da tela */
  const ioFora = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('fora', !e.isIntersecting)), { rootMargin: '100px 0px' });
  document.querySelectorAll('main > section, footer').forEach((el) => ioFora.observe(el));
})();
