// Interações do site da Promefarma: rolagem suave, topo, menus, animações, notícias e formulários.
(() => {
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const topo = document.getElementById('topo');
  const temCapa = document.body.dataset.capa === 'escura';

  /* rolagem suave */
  let lenis = null;
  if (!reduz && window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1, smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }
  const irPara = (alvo) => {
    if (!alvo) return;
    if (lenis) lenis.scrollTo(alvo, { offset: -(parseFloat(getComputedStyle(alvo).scrollMarginTop) || 84), duration: 1.4 });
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
  if (location.hash) addEventListener('load', () => setTimeout(() => irPara(document.querySelector(location.hash)), 150));

  /* topo: sólido fora da capa, some ao descer e volta ao subir */
  let ultimo = scrollY;
  const aoRolar = () => {
    const y = scrollY;
    const limite = temCapa ? Math.min(innerHeight * 0.55, 420) : 10;
    topo.classList.toggle('solido', y > limite || !temCapa);
    if (!topo.classList.contains('menu-aberto')) topo.classList.toggle('oculto', y > 500 && y > ultimo + 2);
    if (y < ultimo - 2) topo.classList.remove('oculto');
    ultimo = y;
  };
  addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();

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
    if (a) { topo.classList.remove('oculto'); if (lenis) lenis.stop(); document.body.style.overflow = 'hidden'; } else fecharMenu();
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
    // só recalcula quando a rolagem ou o tamanho da tela mudam
    let yQ = -1, hQ = -1;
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
      if (P.classList.contains('hero')) continue; // a foto de abertura da home fica inteira, sem onda
      const cP = corDe(P) || papel, cN = corDe(N) || papel;
      // a onda sempre avança com a cor lisa por cima da foto (ou da seção anterior)
      let sobe = false, frente, atrasEscuro;
      if (fotoP) { frente = cN; atrasEscuro = true; }
      else if (fotoN) { sobe = true; frente = cP; atrasEscuro = true; }
      else { if (perto(cP, cN)) continue; frente = cN; atrasEscuro = escuro(cP); }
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
        return {
          p, base: n === 1 ? 50 : 16 + (j / (n - 1)) * 40, amp: 13 - j * 1.5,
          k1: 1 + j * 0.35, k2: 2.2 + j * 0.5, vel: (j % 2 ? -1 : 1) * (0.0035 + j * 0.0012), fase: i * 1.7 + j * 2.1,
        };
      });
      el.appendChild(svg);
      P.after(el);
      ondas.push({ el, camadas, visivel: true });
    }
    const desenha = (o, y, forca) => {
      for (const c of o.camadas) {
        const ph = c.fase + y * c.vel;
        let d = 'M0 100';
        for (let x = 0; x <= 1440; x += 24) {
          const t = (x / 1440) * 6.2832;
          const yy = c.base + c.amp * forca * (0.65 * Math.sin(t * c.k1 + ph) + 0.35 * Math.sin(t * c.k2 - ph * 1.3));
          d += ` L${x} ${yy.toFixed(2)}`;
        }
        c.p.setAttribute('d', d + ' L1440 100 Z');
      }
    };
    if (ondas.length) {
      ondas.forEach((o) => desenha(o, scrollY, 1));
      if (!reduz) {
        const io2 = new IntersectionObserver((es) => es.forEach((e) => {
          const o = ondas.find((w) => w.el === e.target);
          if (o) o.visivel = e.isIntersecting;
        }), { rootMargin: '120px 0px' });
        ondas.forEach((o) => io2.observe(o.el));
        // a fase acompanha a rolagem; a altura da onda cresce um pouco quando se rola mais rápido
        let yAnt = scrollY, yFeito = scrollY, agito = 0;
        const loop = () => {
          const y = scrollY;
          agito += (Math.min(1, Math.abs(y - yAnt) / 30) - agito) * 0.08;
          yAnt = y;
          if (y !== yFeito || agito > 0.002) {
            yFeito = y;
            const f = 0.85 + agito * 0.7;
            for (const o of ondas) if (o.visivel) desenha(o, y, f);
          }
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
  /* WhatsApp: o celular desbloqueia ao aparecer e as conversas se revezam */
  const zap = document.querySelector('.zap');
  if (zap) {
    const tela = zap.querySelector('.tela'), convs = [...zap.querySelectorAll('.conv')];
    let k = 0;
    const ciclo = () => { tela.classList.remove('ciclo'); void tela.offsetWidth; tela.classList.add('ciclo'); };
    let timer = 0;
    const vai = (i) => { convs[k].classList.remove('ativa'); k = i; convs[k].classList.add('ativa'); ciclo(); };
    const roda = () => { clearInterval(timer); timer = setInterval(() => { if (!document.hidden) vai((k + 1) % convs.length); }, 8000); };
    const abrir = () => {
      tela.classList.add('aberto'); ciclo();
      if (!reduz) roda();
    };
    // o celular 3D chama isto quando tocam numa das perguntas da tela (igual à versão B)
    zap.__vaiConv = (i) => { if (!tela.classList.contains('aberto')) tela.classList.add('aberto'); vai(i); if (!reduz) roda(); };
    // a conversa começa quando o próprio aparelho aparece (antes era 35% da seção inteira + 1,6 s: no celular, onde a
    // seção é alta, dava para ficar olhando a tela de bloqueio parada)
    const io3 = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      io3.disconnect(); zap.classList.add('visto');
      setTimeout(abrir, reduz ? 0 : 400);
    }), { threshold: 0.2 });
    io3.observe(zap.querySelector('.zap-palco') || zap);
  }
  /* selos e certificações: seletor acompanha a leitura e o selo escolhido ganha destaque */
  const caps = [...document.querySelectorAll('.cap')];
  if (caps.length) {
    const botoes = [...document.querySelectorAll('.seletor a')];
    const marcar = (id) => botoes.forEach((b) => {
      const sim = b.dataset.alvo === id;
      b.classList.toggle('atual', sim);
      if (sim) { b.setAttribute('aria-current', 'true'); b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } else b.removeAttribute('aria-current');
    });
    const focar = (id) => {
      const c = document.getElementById(id);
      if (!c || !c.classList.contains('cap')) return;
      c.classList.remove('foco'); void c.offsetWidth; c.classList.add('foco');
    };
    const io4 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) marcar(e.target.id); }), { rootMargin: '-45% 0px -50% 0px' });
    caps.forEach((c) => io4.observe(c));
    const io5 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io5.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' });
    document.querySelectorAll('.cap-linha li').forEach((li) => io5.observe(li));
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (a) setTimeout(() => focar(a.getAttribute('href').slice(1)), 900);
    });
    if (location.hash) addEventListener('load', () => setTimeout(() => { marcar(location.hash.slice(1)); focar(location.hash.slice(1)); }, 1200));
  }
  /* liderança: cada pessoa aparece quando o topo passa de 75% da tela e só some quando sai toda */
  const lids = [...document.querySelectorAll('.lid-item')];
  if (lids.length) {
    const olhaLid = () => {
      const vh = innerHeight;
      lids.forEach((el) => {
        const r = el.getBoundingClientRect();
        const dentro = r.top < vh && r.bottom > 0;
        el.classList.toggle('on', el.classList.contains('on') ? dentro : dentro && r.top < vh * 0.75);
      });
    };
    addEventListener('scroll', olhaLid, { passive: true });
    addEventListener('resize', olhaLid);
    olhaLid();
  }
  /* =====================================================
     Interações: tudo responde ao mouse ou à rolagem, sem
     mudar o tamanho das fotos nem mexer a foto atrás da página.
     ===================================================== */
  const mouseFino = matchMedia('(hover: hover) and (pointer: fine)').matches && !reduz;

  /* barra de progresso da leitura e botão de voltar ao topo com anel */
  const barra = document.createElement('div'); barra.className = 'progresso'; barra.setAttribute('aria-hidden', 'true');
  document.body.appendChild(barra);
  const subir = document.createElement('button');
  subir.type = 'button'; subir.className = 'subir'; subir.setAttribute('aria-label', 'Voltar ao topo');
  subir.innerHTML = '<svg class="anel" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22"/><circle class="cheio" cx="24" cy="24" r="22"/></svg><svg class="seta-cima" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>';
  document.body.appendChild(subir);
  subir.addEventListener('click', () => { if (lenis) lenis.scrollTo(0, { duration: 1.6 }); else scrollTo({ top: 0, behavior: reduz ? 'auto' : 'smooth' }); });
  const cheio = subir.querySelector('.cheio');
  const progresso = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    barra.style.transform = `scaleX(${p})`;
    cheio.style.strokeDashoffset = String(138.2 * (1 - p));
    subir.classList.toggle('mostra', scrollY > innerHeight * 0.9);
  };
  addEventListener('scroll', progresso, { passive: true }); addEventListener('resize', progresso); progresso();

  /* títulos entram palavra por palavra */
  if (!reduz) document.querySelectorAll('main h2, .sec h2, .logistica h2, .zap h2, .final h2, .capa h1').forEach((h) => {
    if (h.children.length || h.closest('.hero') || h.classList.contains('palavras')) return;
    const palavras = h.textContent.trim().split(/\s+/);
    h.innerHTML = palavras.map((w, k) => `<span class="pw"><span style="--w:${k}">${w}</span></span>`).join(' ');
    h.classList.add('palavras');
    if (h.closest('.capa')) { h.classList.add('in'); return; }
    if (!h.closest('[data-r]')) { h.setAttribute('data-r', 'titulo'); io.observe(h); }
  });

  /* botões magnéticos e ondinha no clique */
  document.querySelectorAll('.btn, .cta-topo').forEach((b) => {
    if (mouseFino) {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2);
        b.style.translate = `${(x * 6).toFixed(1)}px ${(y * 5).toFixed(1)}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    }
    b.addEventListener('pointerdown', (e) => {
      if (reduz) return;
      const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
      const o = document.createElement('span'); o.className = 'onda-clique';
      o.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
      b.appendChild(o); setTimeout(() => o.remove(), 700);
    });
  });

  /* cartões que inclinam na direção do mouse, com um brilho que acompanha */
  if (mouseFino) document.querySelectorAll('.selos-grade a, .frente .foto, .pessoa .foto, .cap-selo, .lid-foto, .nt.destaque .foto').forEach((el) => {
    const forcaBase = el.matches('.selos-grade a, .cap-selo') ? 10 : 4;
    el.classList.add('inclina');
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      // com a medalha 3D ativa (selos3d.js) quem inclina é a medalha; o cartão fica parado e só o brilho acompanha
      const forca = el.querySelector('.selo3d-vivo') ? 0 : forcaBase;
      el.style.setProperty('--rx', `${((0.5 - y) * forca).toFixed(2)}deg`);
      el.style.setProperty('--ry', `${((x - 0.5) * forca).toFixed(2)}deg`);
      el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
    });
    el.addEventListener('pointerleave', () => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); });
  });

  /* luz que segue o mouse nas faixas escuras */
  if (mouseFino) document.querySelectorAll('.linha-med, .sustent, .zap, .rodape').forEach((sec) => {
    sec.classList.add('com-luz');
    sec.addEventListener('pointermove', (e) => {
      const r = sec.getBoundingClientRect();
      sec.style.setProperty('--mx', `${e.clientX - r.left}px`); sec.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
    sec.addEventListener('pointerleave', () => { sec.style.removeProperty('--mx'); sec.style.removeProperty('--my'); });
  });

  /* letreiro de fornecedores acelera com a velocidade da rolagem */
  const trilhos = [...document.querySelectorAll('.letreiro ul')].map((ul) => ul.getAnimations()[0]).filter(Boolean);
  if (trilhos.length && !reduz) {
    // só calcula enquanto o letreiro está na tela
    let alvo = 1, atual = 1, aplicado = 1, yAntes = scrollY, vivo = false;
    const passo = () => {
      if (!vivo) return;
      const v = Math.abs(scrollY - yAntes); yAntes = scrollY;
      alvo = 1 + Math.min(v, 80) / 6;
      atual += (alvo - atual) * 0.08;
      // muda a velocidade só em degraus de 5%: trocar playbackRate a cada quadro reenvia a animação
      // ao compositor e remonta as camadas da página toda vez (pesado em telas 4K)
      const degrau = Math.round(atual * 20) / 20;
      if (degrau !== aplicado) { aplicado = degrau; trilhos.forEach((a) => { if (a.playState !== 'paused') a.playbackRate = degrau; }); }
      requestAnimationFrame(passo);
    };
    new IntersectionObserver((es) => {
      const antes = vivo; vivo = es.some((e) => e.isIntersecting);
      if (vivo && !antes) { yAntes = scrollY; requestAnimationFrame(passo); }
    }).observe(document.querySelector('.letreiro').parentElement);
  }

  /* menu: uma pílula desliza até o item apontado */
  const navUl = document.querySelector('.topo nav > ul');
  if (navUl && mouseFino) {
    const pilula = document.createElement('li'); pilula.className = 'pilula'; pilula.setAttribute('aria-hidden', 'true');
    navUl.prepend(pilula);
    navUl.querySelectorAll(':scope > li > a, :scope > li > button').forEach((it) => {
      it.addEventListener('pointerenter', () => {
        const r = it.getBoundingClientRect(), u = navUl.getBoundingClientRect();
        pilula.style.width = `${r.width}px`; pilula.style.transform = `translateX(${r.left - u.left}px)`;
        navUl.classList.add('com-pilula');
      });
    });
    navUl.addEventListener('pointerleave', () => navUl.classList.remove('com-pilula'));
  }

  /* linha do tempo "Desde 1989" se preenche conforme a rolagem */
  const lt = document.querySelector('.linha-tempo');
  if (lt && !reduz) {
    const enche = () => {
      const r = lt.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.35)));
      lt.style.setProperty('--enche', p.toFixed(3));
      lt.querySelectorAll('.marco').forEach((m, k, all) => m.classList.toggle('aceso', p >= (k + 0.5) / all.length));
    };
    lt.classList.add('rolagem'); addEventListener('scroll', enche, { passive: true }); enche();
  }

  /* celular do WhatsApp acompanha o mouse de leve */
  const fone = document.querySelector('.fone');
  if (fone && mouseFino) {
    const palco = fone.closest('.zap');
    palco.addEventListener('pointermove', (e) => {
      const r = palco.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      fone.style.setProperty('--fx', `${(x * 8).toFixed(2)}deg`); fone.style.setProperty('--fy', `${(-y * 5).toFixed(2)}deg`);
    });
    palco.addEventListener('pointerleave', () => { fone.style.removeProperty('--fx'); fone.style.removeProperty('--fy'); });
  }
  /* selos 3D: ver assets/selos3d.js (medalha do Blender em tempo real, inclina com o mouse) */

})();
