// Notícias e blog: filtro por assunto e ano, 12 cartões por vez. Sem JavaScript, a lista aparece inteira.
(() => {
  const lista = document.getElementById('nb-cards'), form = document.querySelector('.nb-filtros'); if (!lista || !form) return;
  const itens = [...lista.children], mais = document.querySelector('.nb-mais button'), vazio = document.querySelector('.nb-vazio'), conta = document.getElementById('nb-conta'), PASSO = 12; let limite = PASSO;
  const u = new URLSearchParams(location.search); for (const k of ['area', 'ano']) if (u.has(k) && [...form[k].options].some((o) => o.value === u.get(k))) form[k].value = u.get(k);
  const mostra = (avisa) => {
    const { area, ano } = form, ok = itens.filter((i) => (!area.value || i.dataset.area === area.value) && (!ano.value || i.dataset.ano === ano.value)), ver = new Set(ok.slice(0, limite));
    itens.forEach((i) => { i.hidden = !ver.has(i); }); mais.hidden = ok.length <= limite; vazio.hidden = ok.length > 0;
    if (avisa) conta.textContent = ok.length === 1 ? '1 texto' : `${ok.length} textos`;
  };
  form.addEventListener('change', () => { limite = PASSO; mostra(true); const q = new URLSearchParams(); for (const k of ['area', 'ano']) if (form[k].value) q.set(k, form[k].value); else if (k === 'area' && /\/blog\//.test(location.pathname)) q.set(k, ''); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); });
  form.addEventListener('submit', (e) => e.preventDefault());
  mais.addEventListener('click', () => { const n = limite; limite += PASSO; mostra(true); itens.filter((i) => !i.hidden)[n]?.querySelector('a').focus({ preventScroll: true }); });
  vazio.querySelector('button').addEventListener('click', () => { form.area.value = form.ano.value = ''; form.dispatchEvent(new Event('change')); form.area.focus(); });
  mostra();
})();
