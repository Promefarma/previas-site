# Prévias do novo site da Promefarma

Prévias de design publicadas no GitHub Pages para a Promefarma avaliar. Só os arquivos prontos de cada versão,
sem código-fonte: o projeto fica no repositório privado `Promefarma/site-promefarma-designs`.

| Pasta | Versão | Endereço |
|---|---|---|
| `versao-a/` | Versão A (4º site, pasta `site-4/` do repositório de designs) | https://promefarma.github.io/previas-site/versao-a/ |
| `versao-b/` | Versão B (site 2, escolhido como base pela diretoria) | https://promefarma.github.io/previas-site/versao-b/ |

- O site é público para quem tem o link. Todas as páginas levam `noindex, nofollow` e há um `robots.txt` bloqueando buscadores.
- Para adicionar ou atualizar uma versão: copiar os arquivos prontos para a pasta da versão, incluir
  `<meta name="robots" content="noindex, nofollow">` no `<head>` de cada página e pôr o link no `index.html` da raiz.
- Os caminhos dentro de cada versão precisam ser relativos (o site roda dentro de `/previas-site/<pasta>/`).
- Quando o site oficial for ao ar, este repositório deve ser apagado.

Mantido pela Pilgrims Consulting.
