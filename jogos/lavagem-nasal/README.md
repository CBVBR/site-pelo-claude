# Mini jogo: lavagem-nasal (draft for approval)

- Open `index.html` (no CDN, no external requests). Single-file version: `/workspace/site-crysthian/Dr-Crysthian-jogo-lavagem-nasal.html`.
- Shared core (`js/sons-base.js`, `js/nucleo.js`, `css/nucleo.css`) is a copy of `/workspace/site-crysthian/jogos-extras-dev/comum` (sync with `sincroniza.sh`).
- Tests: `node ferramentas/testar.cjs` (mobile 430x932, desktop, dark, reduced motion, keyboard). Screenshots go in `capturas/`.
- Single-file build: `python3 ferramentas/gerar-arquivo-unico.py`.
- Illustrations and sounds are original (SVG and Web Audio synthesis). There are no third-party assets.
