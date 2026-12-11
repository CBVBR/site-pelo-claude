# Mini jogo: sangramento nasal (epistaxe)

Módulo independente da versão D. Abra `index.html` (ou o arquivo único `/workspace/site-crysthian/Dr-Crysthian-jogo-epistaxe.html`).
Parâmetros: `?tema=claro|escuro`, `?embed=1` (para iframe; avisa a altura com postMessage `jogo-epistaxe:altura`), `?movimento=reduzido`, `?ios=1` (força a rota de áudio do iPhone para teste).

**Como se joga:** 1) escolher onde apertar (osso do nariz = não funciona; parte mole = certo) → 2) inclinar a cabeça
(arrastando a cabeça ou pelos botões): para trás mostra o sangue indo para a garganta e o estômago, tosse, cuspe, enjoo e o cartão
"Cabeça para trás, não" → 3) para frente: apertar e arrastar em direção ao rosto até a faixa verde e segurar 10 min (12 s reais);
a mão "cansa" e é preciso compensar; soltar antes zera a contagem. Ao parar: alívio, som suave de sucesso e cartão de primeiros cuidados.

- Ilustração SVG original (não é o Dr. Crysthian nem pessoa real). Sangue estilizado.
- Sons sintetizados com Web Audio (`js/sons.js`): gota, toque no osso, aperto, batimento (desacelera), deglutição, tosse, cuspe, enjoo, aviso, soltou, coágulo, alívio, sucesso suave (sem fanfarra). Sem arquivos de áudio de terceiros.
- iPhone: `navigator.audioSession.type = "playback"` + Web Audio → MediaStreamAudioDestinationNode → `<audio>.srcObject` (toca com a chave de silencioso), desbloqueio no primeiro toque, botão de mudo.
- Sem CDN nem bibliotecas externas.

Ferramentas: `ferramentas/testar.cjs` (testes Playwright: mobile, desktop, escuro, movimento reduzido, rota de áudio iOS, teclado),
`ferramentas/video.cjs` (vídeo com áudio → `/workspace/site-crysthian/jogo-epistaxe.mp4`), `ferramentas/gerar-arquivo-unico.py`.
Servidor para os testes: `python3 -m http.server 8771 --bind 127.0.0.1` nesta pasta.
