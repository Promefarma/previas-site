// Página Sobre: ficha de cada líder.
(() => {
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* liderança: a foto do cartão cresce e vira a ficha (View Transitions; sem suporte, só abre) */
  const dlg = document.querySelector('.lider-ficha');
  if (dlg) {
    const cards = [...document.querySelectorAll('.lider')], raiz = document.documentElement, foto = dlg.querySelector('img'), corpo = dlg.querySelector('.lf-corpo'); let i = 0;
    const enche = (k) => {
      i = (k + cards.length) % cards.length; const c = cards[i], im = c.querySelector('img');
      foto.src = im.src; foto.alt = im.alt; dlg.querySelector('.lf-cargo').textContent = c.querySelector('.lider-cargo').textContent;
      dlg.querySelector('.lf-nome').textContent = c.querySelector('.lider-nome').textContent; corpo.innerHTML = c.parentElement.querySelector('.lider-bio').innerHTML; dlg.querySelector('.lf-in').scrollTop = 0;
    };
    const anima = (antes, muda, depois) => {
      if (reduz || !document.startViewTransition) { muda(); return; }
      raiz.classList.add('vt-lider'); if (antes) antes.style.viewTransitionName = 'lider';
      const t = document.startViewTransition(() => { if (antes) antes.style.viewTransitionName = ''; muda(); if (depois) depois().style.viewTransitionName = 'lider'; });
      t.finished.finally(() => { raiz.classList.remove('vt-lider'); foto.style.viewTransitionName = ''; cards.forEach((c) => { c.querySelector('img').style.viewTransitionName = ''; }); });
    };
    const fecha = () => anima(foto, () => dlg.close(), () => cards[i].querySelector('img'));
    cards.forEach((c, k) => c.addEventListener('click', () => { anima(c.querySelector('img'), () => { enche(k); dlg.showModal(); dlg.querySelector('.lf-x').focus({ preventScroll: true }); dlg.querySelector('.lf-in').scrollTop = 0; window.__lenis?.stop(); document.body.style.overflow = 'hidden'; }, () => foto); }));
    dlg.querySelector('.lf-x').addEventListener('click', fecha);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) fecha(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); fecha(); });
    dlg.addEventListener('close', () => { window.__lenis?.start(); document.body.style.overflow = ''; cards[i].focus({ preventScroll: true }); });
    dlg.querySelectorAll('[data-passo]').forEach((b) => b.addEventListener('click', () => anima(null, () => enche(i + +b.dataset.passo))));
    dlg.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) anima(null, () => enche(i + d)); });
  }
})();
