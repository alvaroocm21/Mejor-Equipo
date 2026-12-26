"""Saca de un clon de Tuxemon SOLO las criaturas con autor y licencia escritos: nombre y dibujo de frente.
Uso: python3 -I tools/tuxemon.py /ruta/al/clon"""
import json, os, re, sys, glob
from PIL import Image

origen = sys.argv[1]
destino = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'main', 'assets')
mod = os.path.join(origen, 'mods', 'tuxemon')
norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower())

# Créditos: cada viñeta de la sección «Tuxemon», solo si declara licencia Creative Commons o dominio público.
texto = open(os.path.join(origen, 'ATTRIBUTIONS.md'), encoding='utf-8').read()
seccion = texto[texto.index('\n### Tuxemon'):texto.index('\n### Bubbles')]
creditos = {}
for bloque in re.split(r'\n\* ', seccion)[1:]:
    plano = ' '.join(re.sub(r'\]\((?:https?|mailto)[^)]*\)', ']', bloque).split())
    if re.search(r'\bNC\b|NonCommercial', plano, re.I):
        continue
    lic = re.search(r'CC[- ]BY[- ]SA[- ]?[34]\.0|CC[- ]BY[- ]?[34]\.0|Public Domain|CC0|Creative Commons Attribution', plano)
    if not lic:
        continue
    for nombre in re.findall(r'\["([^"]+)"\]', plano):
        autores = plano.split(' by ', 1)[-1] if ' by ' in plano else plano
        autores = re.split(r' (?:is|are|all)? ?(?:licensed|released)', autores)[0]
        if 'Catch Challenger' in plano and ' by ' not in plano[:60]:
            autores = 'Catch Challenger'
        creditos.setdefault(norm(nombre), (re.sub(r'[\[\]"]', '', autores).strip(' .,'), lic.group(0).replace('-BY', ' BY')))

po = open(os.path.join(mod, 'l18n', 'es_ES', 'LC_MESSAGES', 'base.po'), encoding='utf-8').read()
nombres = dict(re.findall(r'\nmsgid "([a-z0-9_]+)"\nmsgstr "([^"\n]+)"', po))

lista = []
for ruta in sorted(glob.glob(os.path.join(mod, 'db', 'monster', '*.yaml'))):
    slug = os.path.basename(ruta)[:-5]
    hoja = os.path.join(mod, 'gfx', 'sprites', 'battle', slug + '-sheet.png')
    if norm(slug) not in creditos or not os.path.exists(hoja):
        continue
    y = open(ruta, encoding='utf-8').read()
    bloque = lambda clave: re.findall(r'^- (\S+)', (re.search(r'^%s:\n((?:- .*\n)+)' % clave, y, re.M) or [None, ''])[1], re.M)
    propia = re.search(r'- slug: %s\n  stage: \w+\n  evolves_from:(.*?)\n  evolves_into:(.*?)(?=\n- slug|\n\S)' % slug, y, re.S)
    de, a = (re.findall(r'- (\w+)', x) for x in propia.groups()) if propia else ([], [])
    img = Image.open(hoja).convert('RGBA').crop((0, 0, 64, 64))
    img = img.crop(img.getbbox())
    lado = max(48, *img.size)
    cuadro = Image.new('RGBA', (lado, lado))
    cuadro.paste(img, ((lado - img.width) // 2, lado - img.height))
    cuadro.save(os.path.join(destino, 'tux', slug + '.png'), optimize=True)
    lista.append({'s': slug, 'n': nombres.get(slug, slug.replace('_', ' ').title()), 't': (bloque('types') or ['normal'])[0],
                  'de': de, 'a': a, 'autor': creditos[norm(slug)][0], 'lic': creditos[norm(slug)][1]})

with open(os.path.join(destino, 'tux.js'), 'w', encoding='utf-8') as f:
    f.write('/* Generado por tools/tuxemon.py. Nombres y dibujos del proyecto Tuxemon (tuxemon.org). */\n')
    f.write('(function (r) { const L = %s;\n  if (typeof module !== \'undefined\') module.exports = L; else r.Tux = L; })(this);\n'
            % json.dumps(lista, ensure_ascii=False, separators=(',', ':')))
with open(os.path.join(destino, 'tux', 'CREDITOS.md'), 'w', encoding='utf-8') as f:
    f.write('# Criaturas de Tuxemon\n\nDibujos y nombres del proyecto [Tuxemon](https://tuxemon.org). Cambios: recorte del dibujo de frente.\n'
            'Cada dibujo conserva su licencia: https://creativecommons.org/licenses/\n\n')
    f.writelines('- %s — %s (%s)\n' % (x['n'], x['autor'], x['lic']) for x in lista)
from collections import Counter
print(len(lista), Counter(x['t'] for x in lista))
