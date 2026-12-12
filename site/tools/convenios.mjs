// Monta a lista de beneficios.html a partir de tools/convenios.json (texto do site original, só a ortografia corrigida).
// Marcadores: <!-- conv:nav --> (atalhos por região, só quando há mais de um grupo) e <!-- conv:lista --> (grupos,
// categorias e cartões). Desde 12/12/2026 a página tem um grupo só (o cliente pediu para tirar as regiões).
// Uso: node tools/convenios.mjs   (depois: cd tools && npm run publicar)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dados = JSON.parse(fs.readFileSync(path.join(root, 'tools/convenios.json'), 'utf8'));
const esc = (s) => String(s).replace(/\s+/g, ' ').trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Texto visível: sem quebra em "Sincor-SC" nem entre "R$" e o valor
const txt = (s) => esc(s).replace(/R\$ /g, () => 'R$&nbsp;').replace(/Sincor-SC/g, '<span class="whitespace-nowrap">Sincor-SC</span>');
const digitos = (s) => String(s).replace(/\D/g, '');
const NOVA_ABA = '<span class="sr-only"> (abre em nova aba)</span>';
const EXT = 'target="_blank" rel="noopener noreferrer"';

const ICONE = {
  check: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>',
  tel: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.95.68l1.5 4.49a1 1 0 01-.5 1.21l-2.26 1.13a11.04 11.04 0 005.52 5.52l1.13-2.26a1 1 0 011.21-.5l4.49 1.5a1 1 0 01.68.95V19a2 2 0 01-2 2h-1C9.72 21 3 14.28 3 6V5z"/></svg>',
  whats: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1112 20.2z"/></svg>',
  email: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>',
  site: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path stroke-linecap="round" d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/></svg>',
  info: '<svg fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M17.66 16.66L13.41 20.9a2 2 0 01-2.83 0l-4.24-4.24a8 8 0 1111.32 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>',
};

// ---------- contatos ----------
function contato(c) {
  const rotulo = esc(c.rotulo || c.valor);
  if (c.tipo === 'tel') {
    const d = digitos(c.valor);
    const href = d.startsWith('0800') ? `tel:${d}` : `tel:+55${d}`;
    return `<li><a class="chip-link" href="${href}">${ICONE.tel}${rotulo}</a></li>`;
  }
  if (c.tipo === 'whats') {
    return `<li><a class="chip-link chip-link--whats" href="https://wa.me/55${digitos(c.valor)}" ${EXT}>${ICONE.whats}WhatsApp ${rotulo}${NOVA_ABA}</a></li>`;
  }
  if (c.tipo === 'email') return `<li><a class="chip-link" href="mailto:${esc(c.valor)}">${ICONE.email}${rotulo}</a></li>`;
  if (c.tipo === 'site') return `<li><a class="chip-link" href="${esc(c.valor)}" ${EXT}>${ICONE.site}${rotulo}${NOVA_ABA}</a></li>`;
  throw new Error(`Tipo de contato desconhecido: ${c.tipo}`);
}

// ---------- blocos de "Mais informações" ----------
function detalhe(b, id, n) {
  const partes = [];
  if (b.titulo) partes.push(`<h5 class="conv__subt">${txt(b.titulo)}</h5>`);
  if (b.p) partes.push(`<p>${txt(b.p)}</p>`);
  if (b.lista) partes.push(`<ul class="conv__lista">\n${b.lista.map((i) => `                    <li>${txt(i)}</li>`).join('\n')}\n                  </ul>`);
  if (b.tabela) {
    const t = b.tabela;
    const nome = esc(b.titulo || 'Tabela de valores');
    partes.push(`<div class="conv__tabela" role="region" aria-label="${nome}" tabindex="0">
                    <table>
                      <thead><tr>${t.cab.map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
                      <tbody>
${t.linhas.map((l) => `                        <tr>${l.map((v, i) => (i === 0 ? `<th scope="row">${esc(v)}</th>` : `<td>${esc(v)}</td>`)).join('')}</tr>`).join('\n')}
                      </tbody>
                    </table>
                  </div>`);
  }
  if (b.nota) partes.push(`<p class="conv__nota">${txt(b.nota)}</p>`);
  return `                  ${partes.join('\n                  ')}`;
}

// ---------- cartão de um convênio ----------
function cartao(p) {
  if (!/^[a-z0-9-]+$/.test(p.id)) throw new Error(`id inválido: ${p.id}`);
  const classe = p.destaque ? 'conv conv--destaque' : 'conv';
  const linhas = [];
  linhas.push(`<p class="conv__rotulo">${txt(p.rotulo)}</p>`);
  linhas.push(`<h4 class="conv__nome" id="${p.id}-t">${txt(p.nome)}</h4>`);
  if (p.resumo) linhas.push(`<p class="conv__resumo">${txt(p.resumo)}</p>`);
  if (p.destaques) {
    linhas.push(`<ul class="checklist conv__destaques">\n${p.destaques.map((d) => `                <li>${ICONE.check}<span>${txt(d)}</span></li>`).join('\n')}\n              </ul>`);
  }
  if (p.detalhes) {
    linhas.push(`<details class="conv__mais">
                <summary>Mais informações<span class="sr-only"> sobre ${esc(p.nome)}</span></summary>
                <div class="conv__detalhes">
${p.detalhes.map((b, i) => detalhe(b, p.id, i)).join('\n')}
                </div>
              </details>`);
  }
  const infos = (p.contatos || []).filter((c) => c.tipo === 'texto');
  const links = (p.contatos || []).filter((c) => c.tipo !== 'texto');
  const rodape = [];
  if (infos.length) rodape.push(infos.map((c) => `<p class="conv__info">${ICONE[c.icone || 'info']}<span>${txt(c.valor)}</span></p>`).join('\n                '));
  if (links.length) rodape.push(`<ul class="conv__contatos" aria-label="Contatos: ${esc(p.nome)}">\n                  ${links.map(contato).join('\n                  ')}\n                </ul>`);
  if (p.cta) {
    const ext = p.cta.externo || /^https?:/.test(p.cta.href);
    const pdf = /\.pdf$/i.test(p.cta.href);
    rodape.push(`<a class="btn-gold conv__cta" href="${esc(p.cta.href)}"${ext || pdf ? ` ${EXT}` : ''}>${esc(p.cta.texto)}${ext || pdf ? NOVA_ABA : ''}</a>`);
  }
  if (rodape.length) linhas.push(`<div class="conv__rodape">\n                ${rodape.join('\n                ')}\n              </div>`);
  return `            <article class="${classe}" id="${p.id}" aria-labelledby="${p.id}-t">
              ${linhas.join('\n              ')}
            </article>`;
}

const contar = (g) => g.categorias.reduce((n, c) => n + c.parceiros.length, 0);

function nav() {
  if (dados.grupos.length < 2) return '\n        ';
  return `
        <nav class="conv-nav" aria-label="Convênios por região">
          <ul>
${dados.grupos.map((g) => `            <li><a href="#${g.id}">${esc(g.titulo.replace(/^Convênios (regionais: )?/i, '').replace(/^./, (c) => c.toUpperCase()))}<span class="conv-nav__qtd">${contar(g)}</span></a></li>`).join('\n')}
          </ul>
        </nav>
        `;
}

function lista() {
  const ids = new Set();
  const grupos = dados.grupos.map((g) => {
    const cats = g.categorias.map((c) => {
      for (const p of c.parceiros) {
        if (ids.has(p.id)) throw new Error(`id repetido: ${p.id}`);
        ids.add(p.id);
      }
      const titulo = g.categorias.length > 1 || c.titulo ? `<h3 class="conv-cat__titulo" id="cat-${c.id}">${esc(c.titulo)}</h3>` : '';
      return `
        <section class="conv-cat" aria-labelledby="cat-${c.id}">
          ${titulo}
          <div class="conv-grade">
${c.parceiros.map(cartao).join('\n')}
          </div>
        </section>`;
    }).join('\n');
    return `
      <section class="conv-grupo" id="${g.id}" aria-labelledby="${g.id}-t">
        <div class="sec-title"><span class="sec-title__bar" aria-hidden="true"></span><h2 id="${g.id}-t">${esc(g.titulo)}</h2><span class="sec-title__eyebrow">${contar(g)} convênios</span></div>
        <p class="conv-grupo__desc">${txt(g.descricao)}</p>
${cats}
      </section>`;
  });
  return grupos.join('\n') + '\n      ';
}

const arquivo = path.join(root, 'beneficios.html');
let html = fs.readFileSync(arquivo, 'utf8');
for (const [nome, conteudo] of Object.entries({ nav: nav(), lista: lista() })) {
  const re = new RegExp(`(<!-- conv:${nome} -->)[\\s\\S]*?(<!-- /conv:${nome} -->)`);
  if (!re.test(html)) throw new Error(`Marcador conv:${nome} não encontrado em beneficios.html`);
  html = html.replace(re, (_, a, b) => `${a}${conteudo}${b}`);
}
fs.writeFileSync(arquivo, html);
console.log(`beneficios.html: ${dados.grupos.map((g) => `${g.id} (${contar(g)})`).join(', ')}`);
