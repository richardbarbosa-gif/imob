// Galeria dos presidentes (Quem somos).
// 1) As luzes dos quadros (luminária de latão sobre cada moldura) "acendem" em sequência quando a galeria
//    entra na tela (só opacidade; sem JS ou com "reduzir movimento", as luzes já ficam acesas).
// 2) Clique no quadro abre a versão grande num <dialog> nativo, com anterior/próximo (setas do teclado e
//    deslizar no celular). Sem JS, ou em navegador sem <dialog>, o link abre a imagem grande.
// Só lê texto do próprio HTML e escreve com textContent.
(() => {
  const lista = document.querySelector('[data-galeria]');
  if (!lista) return;
  const itens = Array.from(lista.querySelectorAll('.quadro'));
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Luzes ----------
  if (!reduz && 'IntersectionObserver' in window) {
    let primeira = true;
    const io = new IntersectionObserver((entradas) => {
      const visivel = entradas[0].isIntersecting;
      if (primeira) {
        primeira = false;
        if (visivel) { io.disconnect(); return; } // já está na tela (ex.: link para #presidentes): fica acesa
        lista.classList.add('is-apagada');
        return;
      }
      if (visivel) {
        // acende em sequência; o atraso de cada quadro só vale enquanto acende (depois o hover responde na hora)
        lista.classList.add('is-acendendo');
        lista.classList.remove('is-apagada');
        io.disconnect();
        setTimeout(() => lista.classList.remove('is-acendendo'), 3000);
      }
    }, { rootMargin: '0px 0px -18% 0px' });
    io.observe(lista);
  }

  // ---------- Quadro ampliado ----------
  const dlg = document.getElementById('galeria-zoom');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const img = dlg.querySelector('.galeria-zoom__img');
  const nome = dlg.querySelector('.galeria-zoom__nome');
  const periodo = dlg.querySelector('.galeria-zoom__periodo');
  const selo = dlg.querySelector('.galeria-zoom__selo');
  const contador = dlg.querySelector('.galeria-zoom__contador');

  const texto = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const dados = itens.map((li) => {
    const per = li.querySelector('.quadro__periodo');
    return {
      link: li.querySelector('.quadro__moldura'),
      href: li.querySelector('.quadro__moldura').getAttribute('href'),
      nome: texto(li.querySelector('.quadro__nome')),
      periodo: per ? texto(per.lastChild) : '',
      selo: texto(li.querySelector('.quadro__selo')),
    };
  });
  const total = dados.length;
  const carregadas = new Set();
  const precarregar = (i) => {
    const href = dados[(i + total) % total].href;
    if (carregadas.has(href)) return;
    carregadas.add(href);
    const im = new Image();
    im.decoding = 'async';
    im.src = href;
  };

  let atual = 0;
  let origem = null;
  const mostrar = (i) => {
    atual = (i + total) % total;
    const d = dados[atual];
    img.src = d.href;
    img.alt = `Quadro de homenagem a ${d.nome}`;
    nome.textContent = d.nome;
    periodo.textContent = d.periodo;
    selo.textContent = d.selo;
    selo.hidden = !d.selo;
    contador.textContent = `${atual + 1} de ${total}`;
    precarregar(atual + 1);
    precarregar(atual - 1);
  };

  dados.forEach((d, i) => {
    d.link.addEventListener('click', (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // nova aba continua funcionando
      e.preventDefault();
      origem = d.link;
      mostrar(i);
      document.documentElement.classList.add('galeria-zoom-aberta');
      dlg.showModal();
    });
    d.link.addEventListener('pointerenter', () => precarregar(i), { once: true });
  });

  dlg.addEventListener('close', () => {
    document.documentElement.classList.remove('galeria-zoom-aberta');
    if (origem) origem.focus();
  });

  dlg.addEventListener('click', (e) => {
    const acao = e.target.closest('[data-zoom]');
    if (acao) {
      const a = acao.getAttribute('data-zoom');
      if (a === 'fechar') dlg.close();
      else mostrar(atual + (a === 'proximo' ? 1 : -1));
      return;
    }
    // clique fora do quadro (no fundo escuro) fecha
    if (!e.target.closest('.galeria-zoom__fig')) dlg.close();
  });

  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); mostrar(atual + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); mostrar(atual - 1); }
  });

  // deslizar para o lado no celular
  let x0 = null;
  dlg.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') x0 = e.clientX; });
  dlg.addEventListener('pointerup', (e) => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) mostrar(atual + (dx < 0 ? 1 : -1));
  });
  dlg.addEventListener('pointercancel', () => { x0 = null; });
})();
