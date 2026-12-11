#!/usr/bin/env python3
"""Gera /workspace/site-crysthian/Dr-Crysthian-jogo-<nome>.html com CSS e JS embutidos (funciona offline, um arquivo só)."""
import pathlib, re
aqui = pathlib.Path(__file__).resolve().parent.parent
html = (aqui / "index.html").read_text(encoding="utf-8")
def css(m): return "<style>\n" + (aqui / m.group(1)).read_text(encoding="utf-8") + "\n</style>"
def js(m): return "<script>\n" + (aqui / m.group(1)).read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>"
html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">', css, html)
html = re.sub(r'<script src="(js/[^"]+)"></script>', js, html)
assert 'href="css/' not in html and 'src="js/' not in html
nome = {"tubo-ventilacao": "tubo"}.get(aqui.name, aqui.name)
destino = aqui.parents[2] / ("Dr-Crysthian-jogo-" + nome + ".html")
destino.write_text(html, encoding="utf-8")
print(destino, destino.stat().st_size, "bytes")
