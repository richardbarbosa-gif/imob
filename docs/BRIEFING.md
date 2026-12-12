# Briefing do projeto — Sincor SC

> Registro vivo dos requisitos. Toda decisão de arquitetura deve rastrear até aqui.
> Última atualização: 2026-12-08

## 1. Contexto

- **Cliente**: Sincor SC — Sindicato dos Corretores de Seguros de Santa Catarina.
- **Site atual**: https://sincor-sc.com.br/ — pesado, escuro, aparência amadora.
- **Benchmark**: Sincor SP — https://sincor.org.br/ (usabilidade e design limpo).
- **Objetivo**: ficar no nível do Sincor SP **e superá-lo** em estética, UX, performance e SEO.
- **Ordem de execução**: começar pela Home (protótipo para aprovação). As demais páginas vêm depois.
- **Textos**: usar os do site atual do Sincor SC.

### Dados reais levantados (prints de 14/10/2026)

- **Sede**: R. Dr. Luiz de Freitas Melro, 395, salas 902 a 904, Centro, **Blumenau/SC**, 89010-921.
- **Contato**: (47) 3326-8894 · administrativo@sincor-sc.com.br.
- **Nome jurídico**: Sindicato dos Corretores de Seguros e de Resseguros e das Empresas Corretoras de Seguros e de Resseguros no Estado de Santa Catarina.
- **Paleta**: azul-marinho + dourado (HEX estimados: `#13264a` / `#c6a15b`, a confirmar no manual da marca).
- **Evento em destaque**: Melhores do Ano 2026, jantar de 65 anos do Sincor-SC, 05/11/26, 19:30, Teatro Carlos Gomes, traje esporte fino.
- **Site atual**: desenvolvido pela Guerra Comunicação; banner é imagem com texto embutido (ilegível no celular, invisível ao Google);
  a seção "Últimas Notícias" está vazia e repete o subtítulo de Benefícios; botão dourado com texto branco reprova em contraste.
- **Sincor SP (benchmark)**: destaques em carrossel, faixa "seja associado", agenda com evento principal, revista, notícias,
  TV, cursos, depoimentos, app do associado, newsletter e rodapé completo.

## 2. Páginas (10 listadas)

1. Home — destaques, notícias, eventos, CTA
2. Sobre Nós
3. Seja Corretor Associado — tabela de benefícios PF vs PJ + formulário de adesão
4. Diretoria e Delegados — mapa interativo por região de SC
5. Comissões — filtro por especialidade (oculta na Home desde 12/12/2026: "ainda não temos essas comissões definidas")
6. Calendário de Eventos — inscrição integrada
7. Notícias do Mercado — blog dinâmico
8. Seguradoras Parceiras
9. Seguro de Vida (em Convênios e benefícios, `site/beneficios.html`)
10. Revistas — acervo com download

Certificado Digital saiu do escopo em 08/12/2026: o Sincor SC não trabalha com certificado digital (documento HOME.docx do cliente).
Convênios e benefícios (`site/beneficios.html`) entrou com o conteúdo das três páginas de convênios do site original.
Em 12/12/2026 (documento home extras2 do cliente) a página perdeu as regiões e ficou só com 10 convênios; os outros 18
estão guardados em `site/tools/convenios.json` (`_removidos_em_12_12_2026`). Entrou a página Fale Conosco (`site/contato.html`).

## 3. Funcionalidades

### Área do associado
- Login próprio, base única de cadastro, painel do associado
- Votação "Melhores do Ano" com código único por associado (anti-fraude)
- Inscrição em eventos com confirmação por e-mail
- Conteúdo privado (circulares, documentos). O cliente pediu (12/12/2026) o Estatuto Social e o Regimento interno só
  para associados logados. Como ainda não existe login real, os 2 PDFs **continuam públicos** (decisão do Richard em
  12/12) e passam a ser privados quando a área do associado entrar: PDFs fora da parte pública do servidor, entregues
  só após o login, por link temporário.

### CMS / Admin
- Publicação de notícias sem desenvolvedor, categorias, busca
- Home alimentada automaticamente
- Painel admin para atualizações simples (notícias, eventos, revistas, associados)

### Carteira digital
- **Em espera** (12/12/2026, cliente: "por enquanto não teremos esse Digital Mobile"); a linha saiu da tabela PF × PJ
- Identidade visual Sincor, dados preenchidos do cadastro
- Otimizada para celular (uso como identificação)

## 4. Requisitos técnicos obrigatórios

- Responsivo (desktop, tablet, mobile)
- SEO on-page: meta tags, URLs amigáveis, schema markup
  (feito em 08/12 no `site/`: URLs limpas, title/description/OG/JSON-LD por página a partir de `site/tools/seo.json`,
  sitemap.xml, robots.txt, 404 e 301 das URLs e PDFs do WordPress antigo; falta só o que depende do domínio oficial:
  Search Console, Perfil da Empresa no Google e GA4 com consentimento)
- Google Analytics com eventos de conversão (com consentimento LGPD)
- Login de membros, formulário de adesão, calendário com inscrição
- Votação autenticada por código
- CMS para blog, painel admin

## 5. Decisões

**Fase atual (protótipo da Home)**: HTML5 + CSS + JavaScript puro, entregue como arquivo único que abre com dois cliques.
Código em `prototipo/` (ver `prototipo/README.md`).

**Duas propostas de layout para o cliente comparar (mesmo texto, mesma paleta, mesmas abas):**

- **Clássica** (`prototipo/src/`): clara, institucional, inspirada no Sincor SP.
- **Telão** (`prototipo/src-telao/`, pedido de 15/10/2026): escura, com preto somado ao azul e ao branco; parede curva de
  telas com maquetes 3D de imobiliária e escritório (inspiração: onovomercado, sem copiar); canhões de luz; barra superior
  só com Dólar e Selic, em verde. As maquetes 3D foram criadas para o projeto e são ilustrativas (código em
  `prototipo/tools/3d/`).
  Ajuste de 16/10/2026: fundo branco intercalado com azul (o preto saiu), título do telão em serifada, banners com setas
  laterais (inclui Brasesul 2027), mapa do Google na seção Visite e telão sempre em movimento, com botão de pausa.

**Ticker de mercado (versão Clássica):** Ibovespa, moedas, Selic, CDI e IPCA. No protótipo o navegador chama APIs públicas
(AwesomeAPI, Banco Central e brapi). Em produção, um processo no servidor (n8n ou Edge Function) publica um JSON próprio a cada
minuto e o site lê só esse arquivo: protege o token da brapi, respeita os limites das APIs e evita depender delas ao vivo.
Dados com atraso e sinalizados como informativos (tempo real da B3 é licenciado).
Na versão Telão, só Dólar (AwesomeAPI) e Selic (Banco Central, com a BrasilAPI de reserva); mesmo contrato de JSON.

**Home escolhida pelo cliente (21/10/2026):** `site/index.html` (layout portal, HTML + Tailwind). O presidente pediu a barra
de cotações correndo no topo, com dados reais: Ibovespa, dólar, Selic e bitcoin (mais Euro, Libra, CDI e IPCA), verde quando
sobe e vermelho quando cai. Ibovespa depende de token da brapi (grátis); em produção, o JSON próprio via `data-feed`.

**Decisão de 13/11/2026 (Richard):** por enquanto o site fica na **Hostinger com PHP**, sem Vercel, Supabase ou banco de
dados, do mesmo jeito do site original. O conteúdo entra aos poucos, conforme o cliente envia. A proposta abaixo continua
valendo para quando entrarem login, votação, carteira e CMS.

**Fase do sistema (propostas, dependem da conversa com o cliente sobre banco de dados e hospedagem):**

| Tema | Proposta | Motivo |
|------|----------|--------|
| Front-end | Astro (HTML estático por padrão, componentes interativos só onde necessário); o protótipo migra sem retrabalho | Performance e SEO máximos; páginas públicas saem como HTML puro |
| Back-end | Supabase (PostgreSQL + Auth + Storage + RLS) | Login, votação, inscrições e cadastro único sem servidor próprio |
| Hospedagem | Vercel ou Cloudflare Pages (domínio do cliente mantido) | Preview por versão, CDN global, HTTPS; hospedagem compartilhada não roda o sistema |
| Votação | Login + código único, 1 voto por categoria garantido no banco, trilha de auditoria | Anti-fraude verificável |
| Carteira | PWA com QR Code assinado + página pública de validação | Impede falsificação por print |
| Migração | Redirecionamentos 301 de todas as URLs antigas | Preservar ranqueamento atual no Google |

## 6. Pendências do cliente

1. Confirmar os HEX da paleta e enviar o logo em vetor (SVG)
2. Imagens (fotos de diretoria, eventos, sede)
3. Acesso ao painel da hospedagem atual e ao DNS do domínio (hoje com a Guerra Comunicação)
4. URLs oficiais das redes sociais (Facebook, Instagram, LinkedIn)
5. Conteúdo textual das páginas (ou autorização para reaproveitar o atual)
6. Lista de delegados por região, comissões, seguradoras parceiras
7. Regras da votação (categorias, período, quem vota, quem apura)
8. Base atual de associados (formato, campos) para importação
