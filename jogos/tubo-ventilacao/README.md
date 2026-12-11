# Jogo do tubo de ventilação (otite média secretora)

Mini jogo educativo, independente do restante do site (não altera `index.html`, `css/`, `js/` da versão D nem os outros jogos).

- Abrir: `jogos/tubo-ventilacao/index.html` ou o arquivo único `Dr-Crysthian-jogo-tubo.html` (funciona offline, sem CDN).
- Passos:
  1. **Entender**: corte do ouvido (pavilhão, conduto, tímpano, ossículos, cóclea, tuba auditiva fechada, adenoide). O ouvido médio enche de líquido e a música do quarto fica abafada (filtro passa-baixa ligado ao medidor “Audição do menino”). O botão “Segure: ouvir sem líquido” compara.
  2. **Examinar**: zoom para a otoscopia. Tímpano âmbar com nível de líquido e bolhas, martelo saliente e sem reflexo de luz. O jogador toca nos 3 sinais.
  3. **Incisão**: miringótomo deslizando sobre a linha guia no quadrante anteroinferior.
  4. **Aspirar**: segurar o aspirador parado na incisão. O líquido baixa, as bolhas são puxadas e o som borbulha; ao final, um “shlurp” e o reflexo de luz volta.
  5. **Tubo**: arrastar o tubinho até a incisão e empurrar na direção da seta contra a resistência (treme, barra de força, volta se soltar cedo) até o “clic”.
  - Depois do clique, a audição volta **sozinha** em cerca de 2 s: o ar entra pelo tubo, o filtro abre, o menino sorri e aparece “Que alívio!” com som suave (expiração + kalimba, sem fanfarra). Em seguida vem a tela final educativa, com “Agendar avaliação” e “Jogar de novo”.
- Toque: a ponta do instrumento fica 40 unidades acima do dedo para não ficar escondida. A página não rola enquanto se joga.
- Som no iPhone com a chave de silencioso ligada: `navigator.audioSession.type="playback"` + saída do Web Audio por `MediaStreamAudioDestinationNode` → `<audio>.srcObject`, desbloqueado no primeiro toque (com plano B automático). Botão de mudo, que fica salvo.
- Parâmetros: `?tema=claro|escuro`, `?embed=1` (para iframe; envia `postMessage({tipo:"jogo-tubo:altura", altura})`), `?movimento=reduzido`, `?ios=1`.
- Incorporar: `<iframe src="jogos/tubo-ventilacao/index.html?embed=1" title="Jogo: tubo de ventilação" style="width:100%;border:0;height:980px" loading="lazy"></iframe>`.
- Testes: servidor em `jogos/tubo-ventilacao` (`python3 -m http.server 8794 --bind 127.0.0.1`), depois `node ferramentas/testar.cjs` (capturas em `capturas/`). `--video` grava a partida no iPhone e renderiza o áudio offline com os mesmos eventos (OfflineAudioContext + ffmpeg) em `/workspace/site-crysthian/jogo-tubo.mp4`.
- Arquivo único: `python3 ferramentas/gerar-arquivo-unico.py`.

Créditos: ilustrações vetoriais (SVG) e sons (Web Audio) originais, criados para este site. Nenhuma pessoa real retratada e nenhum material de terceiros.
