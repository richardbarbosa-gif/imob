# Converte os quadros da Galeria dos Presidentes (enviados pelo cliente em 12/12/2026) para WebP nos tamanhos do site.
# Uso: python3 site/tools/presidentes.py PASTA_COM_OS_ORIGINAIS site/imagens/presidentes
#
# Originais (pasta "Sincor alterações" do Drive do Richard): 8 JPG de 3661x2362 (quadro creme com borda branca de 59 px)
# e 1 PDF de impressão do Afonso (Illustrator, com marcas de corte). O PDF é rasterizado antes com
#   pdftoppm -r 250 -png afonso.pdf afonso   (gera afonso-1.png)
# O quadro do Priess veio duplicado no Drive (mesmo arquivo, mesmo tamanho em bytes): usa-se um só.
#
# O que o script faz, sem mexer na arte: recorta só a área creme (tira a borda branca e as marcas de corte),
# deixa todos na mesma proporção dos 8 JPG (o PDF do Afonso perde 25 px de altura, 1,2%, metade em cima e metade embaixo),
# gera 400, 720 e 1440 px de largura e não copia metadados.
import os, sys
import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
QUADROS = {  # arquivo original -> nome no site (mesmo nome usado em tools/presidentes.json)
    'priess.jpg': 'carlos-fernando-priess',
    'krueger.jpg': 'jose-alberto-krueger',
    'neitzel.jpg': 'bertoldo-neitzel',
    'magnani.jpg': 'guido-magnani',
    'rausch.jpg': 'anisio-rausch',
    'simao.jpg': 'claudio-simao',
    'roders.jpg': 'odair-roders',
    'bertelli.jpg': 'auri-bertelli',
    'afonso-1.png': 'afonso-luiz-coelho-filho',
}
PROPORCAO = 3543 / 2244  # área creme dos 8 JPG
LARGURAS = [400, 720, 1440]
QUALIDADE = 80
TETO_KB = 150  # orçamento do projeto por imagem


def area_creme(im):
    a = np.asarray(im).astype(int)
    r, b = a[..., 0], a[..., 2]
    creme = (r > 190) & (r < 245) & (r - b > 12)
    fr, fc = creme.mean(axis=1), creme.mean(axis=0)
    # linha/coluna conta só se ela e as vizinhas tiverem creme (ignora o filete fino da sangria do PDF)
    linhas = [y for y in range(len(fr)) if fr[max(0, y - 3):y + 4].min() > 0.3]
    colunas = [x for x in range(len(fc)) if fc[max(0, x - 3):x + 4].min() > 0.3]
    return colunas[0], linhas[0], colunas[-1] + 1, linhas[-1] + 1


os.makedirs(OUT, exist_ok=True)
for arquivo, nome in QUADROS.items():
    im = Image.open(os.path.join(SRC, arquivo)).convert('RGB')
    x0, y0, x1, y1 = area_creme(im)
    w, h = x1 - x0, y1 - y0
    if w / h < PROPORCAO:  # mais alto que os outros: corta a sobra de altura, metade em cima e metade embaixo
        novo_h = round(w / PROPORCAO)
        y0 += (h - novo_h) // 2
        h = novo_h
    else:
        novo_w = round(h * PROPORCAO)
        x0 += (w - novo_w) // 2
        w = novo_w
    quadro = im.crop((x0, y0, x0 + w, y0 + h))
    print(f'{nome}: área creme {w}x{h} (proporção {w / h:.4f})')
    for largura in LARGURAS:
        r = quadro.resize((largura, round(largura / PROPORCAO)), Image.LANCZOS)
        out = os.path.join(OUT, f'{nome}-{largura}.webp')
        q = QUALIDADE
        while True:
            r.save(out, 'WEBP', quality=q, method=6)
            if os.path.getsize(out) <= TETO_KB * 1024 or q <= 60:
                break
            q -= 4
        print(f'  {os.path.basename(out)}: {r.width}x{r.height}, qualidade {q}, {os.path.getsize(out) / 1024:.1f} KB')
