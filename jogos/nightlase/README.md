# Jogo do NightLase (laser no palato mole)

Mini jogo educativo, independente do restante do site (não altera nada fora de `jogos/nightlase/`).

- Abrir: `jogos/nightlase/index.html` (ou o arquivo único `Dr-Crysthian-jogo-nightlase.html`, que funciona offline, sem CDN).
- Como se joga:
  1. **O ronco** — à noite, corte sagital do paciente deitado: o palato mole flácido e a úvula vibram a cada inspiração, o ronco (sintetizado) acompanha a respiração, as ondas sonoras e o osciloscópio do painel mostram a intensidade, e quem dorme ao lado se incomoda. Toque no palato mole (círculo laranja).
  2. **Sessões de laser** — vista de frente da boca aberta. Arraste a peça de mão (Er:YAG estilizada) sobre toda a área tracejada (palato mole, úvula e pilares). Cada passada dispara pulsos ("tic" macio, brilho quente, mapa de calor). Parar num ponto esquenta: aviso, e se insistir o laser faz uma pausa de segurança. Com 90% da área coberta a sessão termina, o tecido se retrai na tela, o calendário avança algumas semanas e a noite volta com palato mais curto/firme, mais espaço para o ar e ronco mais baixo. São 3 sessões no jogo, uma versão resumida (no consultório o protocolo tem 4).
  3. **Noite tranquila** — depois da 3ª sessão a respiração calma toca sozinha (sem toque extra), aparece "Noite tranquila" com som suave de kalimba e brilhos discretos (sem fanfarra) e a tela final educativa com "Agendar avaliação" e "Jogar de novo".
- Alternativa sem arrastar (teclado/acessibilidade): o botão de ação faz cada passo; no consultório, "Aplicar automaticamente" varre a área sozinho.
- Parâmetros: `?tema=claro|escuro`; `?embed=1` (para iframe; envia `postMessage({tipo:"jogo-nightlase:altura", altura})`); `?movimento=reduzido`; `?ios=1` (simula o caminho de áudio do iPhone).
- Incorporar: `<iframe src="jogos/nightlase/index.html?embed=1" title="Jogo: laser no palato mole" style="width:100%;border:0;height:960px" loading="lazy"></iframe>`.
- Som no iPhone com a chave de silencioso: `navigator.audioSession.type = "playback"`, o Web Audio sai por um `<audio>` (MediaStreamAudioDestinationNode → `audio.srcObject`), desbloqueio no primeiro toque; botão de som (mudo fica salvo).
- Testes: servidor em `jogos/nightlase` (`python3 -m http.server 8762`), depois `node ferramentas/testar.cjs` (mobile, desktop, escuro, movimento reduzido, teclado; capturas em `capturas/`). `node ferramentas/testar.cjs --video` grava a partida no iPhone, renderiza os mesmos sons com OfflineAudioContext nos instantes registrados e junta com ffmpeg em `/workspace/site-crysthian/jogo-nightlase.mp4`.
- Arquivo único: `python3 ferramentas/gerar-arquivo-unico.py`.

## CFM
Sem promessas de resultado ("pode reduzir", "resultados variam"), sem antes/depois de pacientes, sem superlativos, sem preços. A tela final explica o que é o NightLase, que não serve para todos os casos, que apneia moderada/grave precisa de polissonografia e pode exigir outros tratamentos (CPAP), que o efeito pode diminuir e pedir manutenção, e que o jogo não substitui a consulta.

## Créditos
- Ilustrações (corte sagital, boca aberta, peça de mão, quarto): SVG original feito para este site; não é nenhuma pessoa real. Sem logotipos da Fotona; "Fotona NightLase" aparece só como texto, com a nota de marcas.
- Sons: gerados em tempo real com Web Audio API (nenhum arquivo de áudio de terceiros).
- Código próprio, sem bibliotecas nem CDN.
