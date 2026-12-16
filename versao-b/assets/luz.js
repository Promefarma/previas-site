// Abertura da página Sobre: a cena foi renderizada uma luz por vez (3d/hero-sobre) e aqui as luzes são misturadas ao vivo.
// O feixe abre como uma persiana e depois acompanha o mouse. Sem WebGL ou com movimento reduzido, fica a imagem pronta.
const sec = document.querySelector('.hero-sobre'), caixa = sec?.querySelector('.sb-cena');
const N = 8, PASTA = 'img/hero-sobre/';
const V = '#version 300 es\nout vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}';
const F = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D ${Array.from({ length: N }, (_, i) => 'c' + i).join(',')}; uniform float p[${N}]; uniform vec4 corte;
float L(sampler2D t,vec2 u){ float q=texture(t,u).r; q*=q; return q/max(.02,1.-q); }
void main(){ vec2 u=corte.xy+v*corte.zw; u.y=1.-u.y;
  float feixe=${[0, 1, 2, 3, 4, 5].map((i) => `L(c${i},u)*p[${i}]`).join('+')};
  vec3 c=vec3(1.,.972,.935)*feixe+vec3(.035,.30,.66)*L(c6,u)*p[6]+vec3(.95,.98,1.)*L(c7,u)*p[7];
  c=max(vec3(0),c*1.12-.0025); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
  o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.,1); }`;
const suave = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

async function acende() {
  const tela = document.createElement('canvas'), g = tela.getContext('webgl2', { alpha: false, antialias: false }); if (!g) throw new Error('sem WebGL2');
  tela.setAttribute('aria-hidden', 'true');
  const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); return x; };
  const P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, V)); g.attachShader(P, sh(g.FRAGMENT_SHADER, F)); g.linkProgram(P);
  if (!g.getProgramParameter(P, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(P));
  g.useProgram(P); g.bindVertexArray(g.createVertexArray()); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
  const tex = Array.from({ length: N }, (_, i) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); for (const [k, x] of [['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE'], ['MIN_FILTER', 'LINEAR'], ['MAG_FILTER', 'LINEAR']]) g.texParameteri(g.TEXTURE_2D, g['TEXTURE_' + k], g[x]); g.uniform1i(g.getUniformLocation(P, 'c' + i), i); return t; });
  const uP = g.getUniformLocation(P, 'p'), uC = g.getUniformLocation(P, 'corte');
  const retrato = matchMedia('(max-aspect-ratio: 4/5)'); let prop = 16 / 9, versao = 0;
  const carrega = async () => {
    const letra = retrato.matches ? 'm' : 'd', minha = ++versao;
    const ims = await Promise.all(tex.map(async (_, i) => { const im = new Image(); im.src = `${PASTA}${letra}${i}.webp?v=2`; await im.decode(); return im; }));
    if (minha !== versao) return; prop = ims[0].naturalWidth / ims[0].naturalHeight;
    ims.forEach((im, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, tex[i]); g.texImage2D(g.TEXTURE_2D, 0, g.R8, g.RED, g.UNSIGNED_BYTE, im); });
  };
  const mede = () => { const k = Math.min(devicePixelRatio, 1.5, 1920 / caixa.clientWidth); tela.width = Math.round(caixa.clientWidth * k); tela.height = Math.round(caixa.clientHeight * k); };
  await carrega(); caixa.append(tela); mede();
  let t = 0, ant = 0, ligado = false, alvo = 0, mx = 0;
  const pesos = new Float32Array(N);
  const desenha = (dt) => {
    t += dt; mx += (alvo - mx) * Math.min(1, dt * 2.6);
    // abre da frente (5) para o fundo (0); depois só o mouse mexe na luz
    for (let i = 0; i < 6; i++) { const abre = suave((t - 0.5 - (5 - i) * 0.3) / 1.5), lado = (i - 2.5) / 2.5; pesos[i] = abre * Math.max(0, 1 + lado * 0.5 * mx); }
    pesos[6] = 0.35 + 0.65 * suave(t / 2); pesos[7] = 1.25 * suave((t - 1.1) / 1.8);
    const zoom = 1 + 0.07 * (1 - Math.min(1, t / 7)) ** 3, A = tela.width / tela.height;
    let w = 1, h = 1; if (A > prop) h = prop / A; else w = A / prop; w /= zoom; h /= zoom;
    const fx = retrato.matches ? 0.5 : 0.8, fy = retrato.matches ? 0.9 : 0.42;
    g.viewport(0, 0, tela.width, tela.height); g.uniform4f(uC, (1 - w) * fx, (1 - h) * fy, w, h); g.uniform1fv(uP, pesos); g.drawArrays(g.TRIANGLES, 0, 3);
  };
  // terminada a abertura, só desenha quando o mouse muda a luz; parada, a cena não usa a placa de vídeo
  const laco = (a) => { const dt = Math.min(0.05, (a - (ant || a)) / 1000); ant = a; desenha(dt); if (ligado && (t < 7.2 || Math.abs(alvo - mx) > 0.003)) requestAnimationFrame(laco); else rodando = false; };
  let rodando = false; const acorda = () => { if (ligado && !rodando) { rodando = true; ant = 0; requestAnimationFrame(laco); } };
  desenha(0); sec.classList.add('acesa');
  new IntersectionObserver(([e]) => { ligado = e.isIntersecting; acorda(); }).observe(sec);
  new ResizeObserver(() => { mede(); desenha(0); }).observe(caixa);
  retrato.addEventListener('change', () => carrega().then(() => desenha(0)).catch(() => {}));
  if (matchMedia('(hover: hover)').matches) sec.addEventListener('pointermove', (e) => { alvo = (e.clientX / innerWidth) * 2 - 1; acorda(); });
  tela.addEventListener('webglcontextlost', () => { ligado = false; tela.remove(); sec.classList.remove('sb-viva'); });
}
if (sec?.classList.contains('sb-viva')) acende().catch((e) => { console.warn('[luz]', e); sec.classList.remove('sb-viva'); });
