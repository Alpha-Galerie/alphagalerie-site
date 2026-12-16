import json, csv, re, sys
from collections import Counter, OrderedDict
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.table import Table, TableStyleInfo

base, out = sys.argv[1], sys.argv[2]
MODELO = sys.argv[3] if len(sys.argv) > 3 else None   # planilha-modelo baixada do Portal do Parceiro
TAXA = float(sys.argv[4]) if len(sys.argv) > 4 else 0.15  # comissão do iFood por venda (0.15 = 15%)
DEPS = [d.strip() for d in sys.argv[5].split(',')] if len(sys.argv) > 5 else None  # ex.: 'Mercearia,Bebidas' gera um arquivo só desses departamentos


def ean_interno(pid, vid=0):
    # EAN-13 de uso interno (prefixo 2xx é reservado pela GS1 para uso da loja, não colide com EAN de fábrica)
    b = f'200{pid:04d}{vid:05d}'
    d = sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(b))
    return b + str((10 - d % 10) % 10)
P = json.load(open(f'{base}/produtos.json'))
V = json.load(open(f'{base}/variacoes.json'))
vars_by = {}
for v in V:
    vars_by.setdefault(v[1], []).append(v)

# Departamento iFood (nome que aparece no app)
DEP = {
    'Headshop': 'Head Shop', 'Charutaria': 'Tabacaria e Charutos', 'Arguile': 'Narguilé',
    'Lifestyle': 'Lifestyle', 'Bebidas': 'Bebidas', 'Mercearia': 'Mercearia',
}
VAPE = re.compile(r'e-liquid|nic salt|^salt |coil|resist[eê]ncia|bateria|tanque vidro|cotn|kit diversos|vape|pod\b', re.I)

def fora(r):
    nome, dep, sub = r[3], r[5], r[6] or ''
    if dep == 'Lifestyle' and sub == 'Especial' and VAPE.search(nome):
        return 'Vape / cigarro eletrônico: venda proibida no Brasil (Anvisa RDC 855/2024). iFood não aceita.'
    if sub == 'Cbd':
        return 'Produto com CBD: iFood não aceita produtos à base de canabidiol.'
    if sub == 'Profissionais Da Saúde':
        return 'E-book (produto digital): não tem como entregar pelo iFood.'
    if r[11]:
        return 'Marcado "Só na loja" no retaguarda.'
    return None

def aviso(r, dep_ifood, sub):
    s = (sub or '').lower()
    if r[6] == 'Cigarros' or dep_ifood in ('Head Shop', 'Tabacaria e Charutos', 'Narguilé') or 'tabaco' in s or 'palheiro' in s or 'cigarrilha' in s:
        return '+18 · tabaco/fumo'
    if dep_ifood == 'Bebidas' and any(k in s for k in ('cerveja', 'destilad', 'vinho')) or 'destilad' in s:
        return '+18 · bebida alcoólica'
    return ''

def setor(r):
    if r[6] == 'Cigarros':
        return 'Cigarros'
    return DEP.get(r[5], r[5])

def subcat(r):
    s = (r[6] or '').strip()
    # subcategorias que na verdade são nome de produto viram a categoria-mãe
    if len(s) > 22 or s.isupper() and len(s.split()) > 2:
        return {'Arguile': 'Acessórios', 'Charutaria': 'Charutos', 'Bebidas': 'Energéticos'}.get(r[5], 'Diversos')
    fix = {'Lifesty': 'Diversos', 'Headshop': 'Acessórios', 'Arguile': 'Narguilé', 'Macarico': 'Maçarico',
           'Carvao': 'Carvão', 'Essencias': 'Essências', 'Acessorios': 'Acessórios', 'Bong Acrilico': 'Bong Acrílico',
           'Cbd': 'CBD', 'Alpha': 'Alpha Galerie'}
    return fix.get(s, s) or 'Diversos'

itens, fora_rows = [], []
for r in P:
    pid, cod, ean, nome, marca, dep, sub, preco, promo, est, sem, soloja, img, desc, pix = r
    motivo = fora(r)
    linhas = []
    vs = vars_by.get(pid)
    if vs:
        for v in vs:
            linhas.append(dict(sku=f'{cod or pid}-{v[0]}', ean='', ean_ifood=ean_interno(pid, v[0]), nome=f'{nome.strip()} - {v[2]}',
                               preco=v[3] if v[3] is not None else preco, promo=None if v[3] is not None else promo,
                               est=v[4] or 0, img=v[6] or (img if img not in ('BASE64',) else ''),
                               variacao=v[2]))
    else:
        linhas.append(dict(sku=str(cod or pid), ean=(ean or '').strip(), ean_ifood=(ean or '').strip() or ean_interno(pid), nome=nome.strip(), preco=preco, promo=promo,
                           est=est or 0, img=img if img != 'BASE64' else '', variacao=''))
    for l in linhas:
        row = OrderedDict()
        row['Código interno (SKU)'] = l['sku']
        row['Código de barras (EAN)'] = l['ean']
        row['Código de barras iFood'] = l['ean_ifood']
        row['Nome do produto'] = re.sub(r'\s+', ' ', l['nome'])[:150]
        row['Descrição'] = (desc or '').strip()
        row['Marca'] = (marca or '').strip() if marca and marca.strip().upper() != l['nome'].strip().upper() else ''
        row['Departamento'] = setor(r)
        row['Categoria'] = subcat(r)
        row['Preço loja (R$)'] = float(l['preco'] or 0)
        row['Preço promocional loja (R$)'] = float(l['promo']) if l['promo'] else None
        row['Estoque'] = 0 if sem else max(int(l['est']), 0)
        row['Ativo no iFood'] = 'Sim' if (not sem and (l['est'] or 0) > 0 and float(l['preco'] or 0) > 0) else 'Não'
        row['Restrição'] = aviso(r, setor(r), row['Categoria'])
        row['URL da imagem'] = l['img']
        row['Pendência'] = '; '.join(x for x in [
            ('foto só no sistema (subir manual)' if img == 'BASE64' else 'sem foto') if not l['img'] else '',
            'sem preço' if not l['preco'] else '',
            'sem estoque' if row['Estoque'] <= 0 else '',
        ] if x)
        row['ID sistema'] = pid
        if motivo:
            fora_rows.append((row, motivo))
        else:
            itens.append(row)

wb = Workbook()
HDR = PatternFill('solid', fgColor='EA1D2C')  # vermelho iFood
WHITE = Font(bold=True, color='FFFFFF')

# --- Config
cfg = wb.active
cfg.title = 'Config'
cfg['A1'] = 'Integração iFood · Alpha Galerie'; cfg['A1'].font = Font(bold=True, size=14)
cfg['A3'] = 'Comissão do iFood por venda (%)'; cfg['B3'] = TAXA
cfg['B3'].number_format = '0%'; cfg['B3'].fill = PatternFill('solid', fgColor='FFF2CC')
cfg['C3'] = 'Preço iFood = preço da loja ÷ (1 − comissão). Assim, depois do desconto do iFood, sobra o mesmo valor da loja. Ex.: cerveja de R$ 10 com 15% → R$ 11,76 → arredonda para R$ 11,90. Muda aqui e todo o catálogo recalcula.'
cfg['A4'] = 'Arredondar para terminar em ,90?'; cfg['B4'] = 'Sim'; cfg['B4'].fill = PatternFill('solid', fgColor='FFF2CC')
cfg['A6'] = 'Gerado do banco do site/retaguarda em 11/12/2026.'
cfg.column_dimensions['A'].width = 34; cfg.column_dimensions['C'].width = 90

# --- Catálogo
ws = wb.create_sheet('Catálogo iFood', 0)
cols = list(itens[0].keys())
cols.insert(cols.index('Preço promocional loja (R$)') + 1, 'Preço iFood (R$)')
cols.insert(cols.index('Preço iFood (R$)') + 1, 'Preço promocional iFood (R$)')
ws.append(cols)
ci = {c: i + 1 for i, c in enumerate(cols)}
L = lambda c: get_column_letter(ci[c])
for n, it in enumerate(itens, start=2):
    vals = []
    for c in cols:
        if c == 'Preço iFood (R$)':
            p = f'{L("Preço loja (R$)")}{n}/(1-Config!$B$3)'
            vals.append(f'=IF(Config!$B$4="Sim",IF(Config!$B$3=0,{L("Preço loja (R$)")}{n},CEILING({p}+0.1,1)-0.1),ROUND({p},2))')
        elif c == 'Preço promocional iFood (R$)':
            q = L('Preço promocional loja (R$)')
            p = f'{q}{n}/(1-Config!$B$3)'
            vals.append(f'=IF({q}{n}="","",IF(Config!$B$4="Sim",IF(Config!$B$3=0,{q}{n},CEILING({p}+0.1,1)-0.1),ROUND({p},2)))')
        else:
            vals.append(it[c])
    ws.append(vals)

def style(ws, widths, name):
    for c in ws[1]:
        c.fill = HDR; c.font = WHITE; c.alignment = Alignment(vertical='center', wrap_text=True)
    ws.row_dimensions[1].height = 32
    ws.freeze_panes = 'D2'
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row:
            h = ws.cell(1, c.column).value or ''
            if 'R$' in h: c.number_format = '"R$" #,##0.00'
            if h in ('Código interno (SKU)', 'Código de barras (EAN)', 'Código de barras iFood'): c.number_format = '@'
    t = Table(displayName=name, ref=ws.dimensions)
    t.tableStyleInfo = TableStyleInfo(name='TableStyleLight9', showRowStripes=True)
    ws.add_table(t)

style(ws, [14, 16, 16, 48, 40, 18, 20, 20, 12, 12, 12, 12, 9, 10, 20, 50, 34, 9], 'Catalogo')

# --- Fora do iFood
wf = wb.create_sheet('Fora do iFood')
fc = ['Motivo'] + list(itens[0].keys())
wf.append(fc)
for row, m in fora_rows:
    wf.append([m] + list(row.values()))
style(wf, [60, 14, 16, 16, 48, 30, 16, 18, 18, 12, 12, 9, 10, 20, 40, 30, 9], 'ForaIfood')

# --- Resumo
rs = wb.create_sheet('Resumo', 1)
rs.append(['Departamento', 'Itens (SKUs)', 'Ativos (com estoque)', 'Sem foto', 'Com EAN', '+18'])
cnt = OrderedDict()
for it in itens:
    d = cnt.setdefault(it['Departamento'], [0, 0, 0, 0, 0])
    d[0] += 1; d[1] += it['Ativo no iFood'] == 'Sim'; d[2] += not it['URL da imagem']
    d[3] += bool(it['Código de barras (EAN)']); d[4] += bool(it['Restrição'])
for k, d in cnt.items():
    rs.append([k] + d)
rs.append(['TOTAL'] + [sum(d[i] for d in cnt.values()) for i in range(5)])
rs.append([])
rs.append(['Fora do iFood', len(fora_rows)])
for c in rs[1]: c.fill = HDR; c.font = WHITE
for c in rs[rs.max_row - 2]: c.font = Font(bold=True)
for i, w in enumerate([24, 14, 20, 12, 12, 10], 1): rs.column_dimensions[get_column_letter(i)].width = w

wb.save(f'{out}/catalogo-ifood-alpha-galerie.xlsx')

# --- Planilha no modelo oficial do iFood (aba "produtos")
if MODELO:
    import math
    from openpyxl import load_workbook
    m = load_workbook(MODELO)
    mp = m['produtos']
    def pr(v):
        if not v: return None
        x = v / (1 - TAXA)
        return v if TAXA == 0 else math.ceil(round(x + 0.10, 6)) - 0.10
    sel = [it for it in itens if not DEPS or it['Departamento'] in DEPS]
    # itens com EAN de fábrica primeiro
    sel.sort(key=lambda it: (not it['Código de barras (EAN)'], it['Departamento'], it['Nome do produto']))
    for n, it in enumerate(sel, start=2):
        preco = pr(it['Preço loja (R$)'])
        promo = pr(it['Preço promocional loja (R$)'])
        if promo is not None and preco is not None and promo >= preco: promo = None
        vals = {
            'A': int(it['Código de barras iFood']),
            'B': it['Nome do produto'],
            'C': round(preco, 2) if preco else None,
            'D': it['Estoque'],
            'E': 1 if it['Ativo no iFood'] == 'Sim' else 0,
            'F': round(promo, 2) if promo else None,
            'H': str(it['Código interno (SKU)']),
        }
        for col, v in vals.items():
            c = mp[f'{col}{n}']
            c.value = v
        mp[f'A{n}'].number_format = '0'
        mp[f'D{n}'].number_format = '0'
    nome = 'ifood-importacao-produtos' + ('-' + '-'.join(d.lower() for d in DEPS) if DEPS else '')
    m.save(f'{out}/{nome}.xlsx')
    print('arquivo', nome, len(sel), 'linhas;', sum(1 for it in sel if it['Código de barras (EAN)']), 'com EAN de fábrica')
    print('modelo iFood:', len(itens), 'linhas', 'comissao', TAXA)

# CSV (separador ;, preço já calculado = preço loja) para importadores que pedem CSV
with open(f'{out}/catalogo-ifood-alpha-galerie.csv', 'w', newline='', encoding='utf-8-sig') as f:
    w = csv.writer(f, delimiter=';')
    w.writerow(list(itens[0].keys()))
    for it in itens:
        w.writerow([('' if v is None else (f'{v:.2f}'.replace('.', ',') if isinstance(v, float) else v)) for v in it.values()])

print('itens', len(itens), 'fora', len(fora_rows))
for k, d in cnt.items(): print(k, d)
print(Counter(m for _, m in fora_rows))
