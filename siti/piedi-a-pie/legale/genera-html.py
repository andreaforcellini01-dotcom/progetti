"""Crea, per ogni pagina legale .md, la versione *-shopify.html da incollare nell'editor di Shopify (pulsante <>).
Uso: python3 genera-html.py   (richiede: pip install markdown)"""
import glob, re, markdown
for md in sorted(glob.glob('*.md')):
    s = open(md, encoding='utf-8').read()
    s = re.sub(r'<!--.*?-->\s*', '', s, flags=re.S)
    s = re.sub(r'^# .*\n+', '', s)  # il titolo lo mostra già Shopify
    exts = ['tables', 'nl2br'] if md.startswith('informazioni') else ['tables']
    html = markdown.markdown(s, extensions=exts).encode('ascii', 'xmlcharrefreplace').decode()
    out = md[:-3] + '-shopify.html'
    open(out, 'w', encoding='ascii').write(html + '\n')
    print(out)
