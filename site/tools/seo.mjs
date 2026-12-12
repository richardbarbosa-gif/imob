// SEO do site a partir de tools/seo.json (fonte única). Roda no `npm run publicar`.
//   1. Em cada página, o bloco entre <!-- seo:head --> e <!-- /seo:head -->: title, description, canonical,
//      Open Graph, Twitter, ícones, cor do tema e JSON-LD (WorkersUnion + WebSite na Home; BreadcrumbList nas internas).
//   2. sitemap.xml (só páginas indexáveis; lastmod = último commit do arquivo) e robots.txt.
//   3. O bloco de redirecionamentos do .htaccess (URLs do site antigo em WordPress e PDFs de wp-content).
// A prévia (*.hostingersite.com) não é indexada pelo cabeçalho X-Robots-Tag do .htaccess, não por meta tag:
// assim, no domínio oficial, o site já nasce indexável, sem nenhum passo manual na publicação.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const cfg = ler('tools/seo.json');
const { site, organizacao: org } = cfg;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (u) => site.dominio + (u.startsWith('/') ? u : '/' + u);
const json = (o) => JSON.stringify(o, null, 2).replace(/</g, '\\u003c').split('\n').map((l) => '  ' + l).join('\n');
const hoje = new Date().toISOString().slice(0, 10);

// ---------- conferências: nenhuma página sem SEO, nenhum texto fora do tamanho ----------
const arquivos = fs.readdirSync(root).filter((f) => f.endsWith('.html')).sort();
const porArquivo = new Map(cfg.paginas.map((p) => [p.arquivo, p]));
const faltam = arquivos.filter((f) => !porArquivo.has(f));
if (faltam.length) throw new Error(`Página sem entrada em tools/seo.json: ${faltam.join(', ')}`);
const porUrl = new Map(cfg.paginas.map((p) => [p.url, p]));
for (const p of cfg.paginas) {
  if (!fs.existsSync(path.join(root, p.arquivo))) throw new Error(`seo.json cita ${p.arquivo}, que não existe`);
  if (p.titulo.length > 62) console.warn(`aviso: título com ${p.titulo.length} caracteres em ${p.arquivo}`);
  if (p.descricao.length > 160) console.warn(`aviso: descrição com ${p.descricao.length} caracteres em ${p.arquivo}`);
}

// ---------- JSON-LD ----------
const ORG_ID = abs('/#organizacao');
function organizacao() {
  const e = org.endereco;
  return {
    '@type': 'WorkersUnion', '@id': ORG_ID, name: org.nome, legalName: org.nome_juridico, alternateName: org.outros_nomes,
    url: abs('/'), logo: { '@type': 'ImageObject', url: abs(org.logo), width: 600, height: 600 }, image: abs(site.imagem),
    foundingDate: org.fundacao, telephone: org.telefone, email: org.email,
    address: { '@type': 'PostalAddress', streetAddress: e.rua, addressLocality: e.cidade, addressRegion: e.uf, postalCode: e.cep, addressCountry: e.pais },
    areaServed: { '@type': 'State', name: org.area }, sameAs: org.redes,
  };
}
function trilha(p) {
  const itens = [];
  for (let atual = p; atual; atual = atual.pai ? porUrl.get(atual.pai) : null) itens.unshift(atual);
  if (p.url !== '/') itens.unshift(porUrl.get('/'));
  return {
    '@type': 'BreadcrumbList',
    itemListElement: itens.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.url === '/' ? 'Início' : x.nome, item: abs(x.url) })),
  };
}
function dadosEstruturados(p) {
  if (p.indexar === false) return null;
  const grafo = p.url === '/'
    ? [organizacao(), { '@type': 'WebSite', '@id': abs('/#site'), url: abs('/'), name: site.nome, inLanguage: 'pt-BR', publisher: { '@id': ORG_ID } }]
    : [{ '@type': p.tipo || 'WebPage', '@id': abs(p.url), url: abs(p.url), name: p.titulo, description: p.descricao, inLanguage: 'pt-BR', isPartOf: { '@id': abs('/#site') }, publisher: { '@id': ORG_ID } }, trilha(p)];
  return { '@context': 'https://schema.org', '@graph': grafo };
}

// ---------- bloco do <head> ----------
function cabecalho(p) {
  const url = abs(p.url);
  const img = abs(site.imagem);
  const linhas = [
    '<!-- seo:head (gerado por tools/seo.mjs a partir de tools/seo.json: não editar à mão) -->',
    `<title>${esc(p.titulo)}</title>`,
    `<meta name="description" content="${esc(p.descricao)}" />`,
  ];
  if (p.indexar === false) linhas.push('<meta name="robots" content="noindex, follow" />');
  else linhas.push(`<link rel="canonical" href="${url}" />`);
  linhas.push(
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:site_name" content="${esc(site.nome)}" />`,
    `<meta property="og:title" content="${esc(p.titulo)}" />`,
    `<meta property="og:description" content="${esc(p.descricao)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta property="og:image:width" content="${site.imagem_largura}" />`,
    `<meta property="og:image:height" content="${site.imagem_altura}" />`,
    `<meta property="og:image:alt" content="${esc(site.imagem_alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="theme-color" content="${site.cor_tema}" />`,
    `<link rel="icon" type="image/svg+xml" href="imagens/logo/favicon.svg" />`,
    `<link rel="apple-touch-icon" href="imagens/logo/apple-touch-icon.png" />`,
  );
  const ld = dadosEstruturados(p);
  if (ld) linhas.push(`<script type="application/ld+json">\n${json(ld)}\n  </script>`);
  linhas.push('<!-- /seo:head -->');
  return linhas.join('\n  ');
}

let alteradas = 0;
for (const p of cfg.paginas) {
  const file = path.join(root, p.arquivo);
  let html = fs.readFileSync(file, 'utf8');
  const bloco = cabecalho(p);
  if (html.includes('<!-- seo:head')) {
    html = html.replace(/<!-- seo:head[\s\S]*?<!-- \/seo:head -->/, bloco);
  } else {
    // 1ª vez: tira o que o bloco passa a gerar (title, description, robots, canonical, favicon, comentário da prévia, JSON-LD)
    html = html
      .replace(/\s*<!-- PRÉVIA: não indexar[^\n]*-->/, '')
      .replace(/\s*<meta name="robots"[^>]*>/, '')
      .replace(/\s*<meta name="description"[^>]*>/, '')
      .replace(/\s*<link rel="canonical"[^>]*>/, '')
      .replace(/\s*<link rel="icon"[^>]*>/, '')
      .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
      .replace(/<title>[\s\S]*?<\/title>/, bloco);
  }
  if (!html.includes('<!-- /seo:head -->')) throw new Error(`Não consegui montar o bloco de SEO em ${p.arquivo}`);
  if ((html.match(/<title>/g) || []).length !== 1 || (html.match(/name="description"/g) || []).length !== 1) throw new Error(`title/description duplicado em ${p.arquivo}`);
  if (html !== fs.readFileSync(file, 'utf8')) { fs.writeFileSync(file, html); alteradas++; }
}

// ---------- sitemap.xml e robots.txt ----------
function ultimaAlteracao(arquivo) {
  try {
    const d = execFileSync('git', ['log', '-1', '--format=%cs', '--', arquivo], { cwd: root, encoding: 'utf8' }).trim();
    return d || hoje;
  } catch { return hoje; }
}
const urls = cfg.paginas.filter((p) => p.indexar !== false).map((p) =>
  `  <url>\n    <loc>${abs(p.url)}</loc>\n    <lastmod>${ultimaAlteracao(p.arquivo)}</lastmod>\n    <priority>${p.prioridade || '0.7'}</priority>\n  </url>`);
fs.writeFileSync(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(root, 'robots.txt'), `# Sincor SC (gerado por tools/seo.mjs)\nUser-agent: *\nAllow: /\nDisallow: /inc/\n\nSitemap: ${abs('/sitemap.xml')}\n`);

// ---------- redirecionamentos do .htaccess ----------
const regex = (u) => u.replace(/^\//, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const regras = [];
for (const [de, para, codigo] of cfg.redirecionamentos) {
  // /pagina/ do WordPress com o mesmo nome da página nova: a regra geral "barra no fim" do .htaccess já resolve.
  // Uma regra aqui casaria também /pagina e redirecionaria a página para ela mesma (laço).
  if (de.replace(/\/$/, '') === para) continue;
  if (de === para) throw new Error(`Redirecionamento para si mesmo em tools/seo.json: ${de}`);
  const padrao = de.endsWith('/') ? `^${regex(de.slice(0, -1))}/?$` : `^${regex(de)}$`;
  regras.push(`RewriteRule ${padrao} ${para} [R=${codigo},L,NE]`);
}
// PDFs das convenções: a URL antiga do WordPress (campo "original") leva ao mesmo PDF hospedado aqui
const conv = ler('tools/convencoes.json');
for (const ano of conv.anos) for (const d of ano.documentos || []) {
  if (!d.arquivo || !d.original) continue;
  const de = new URL(d.original).pathname;
  regras.push(`RewriteRule ^${regex(de)}$ /${d.arquivo.replace(/^\//, '')} [R=301,L,NE]`);
}
const htFile = path.join(root, '.htaccess');
let ht = fs.readFileSync(htFile, 'utf8');
const blocoHt = `# seo:redirecionamentos (gerado por tools/seo.mjs: edite tools/seo.json)\n${regras.join('\n')}\n# /seo:redirecionamentos`;
if (!/# seo:redirecionamentos[\s\S]*?# \/seo:redirecionamentos/.test(ht)) throw new Error('.htaccess sem o bloco # seo:redirecionamentos');
ht = ht.replace(/# seo:redirecionamentos[\s\S]*?# \/seo:redirecionamentos/, blocoHt);
fs.writeFileSync(htFile, ht);

console.log(`seo: ${alteradas} página(s) atualizada(s), sitemap com ${urls.length} URLs, ${regras.length} redirecionamentos`);
