# Jogo do splint nasal

Mini jogo educativo, independente do restante do site (não altera `index.html`, `css/` nem `js/` da versão D).

- Abrir: `jogos/splint/index.html` (ou o arquivo único `Dr-Crysthian-jogo-splint.html`, que funciona offline).
- Passos: 1) tesoura → cortar o ponto; 2) pinça → puxar os dois splints (barra de força, solta com "plop"); 3) o paciente respira sozinho (~2 s depois) → ar passando, rosto aliviado, "Alívio!", tela final educativa com "Agendar avaliação".
- Parâmetros: `?tema=claro|escuro` força o tema; `?embed=1` remove margens e fundo (para iframe); `?movimento=reduzido` simula movimento reduzido.
- Incorporar no site: `<iframe src="jogos/splint/index.html?embed=1" title="Jogo: retirada do splint nasal" style="width:100%;border:0;height:960px" loading="lazy"></iframe>`. O jogo envia `postMessage({tipo:"jogo-splint:altura", altura})` para a página ajustar a altura.
- Sons: `js/sons.js` (sintetizados com Web Audio, sem arquivos). No iPhone, para tocar mesmo com a chave de silencioso: `navigator.audioSession.type = "playback"` (Safari 17+) e um `<audio>` silencioso em loop iniciado no primeiro toque. Som ligado por padrão; botão de mudo no topo (lembrado no aparelho).
- Vibração: `navigator.vibrate` (Android); no iPhone com iOS 18+, toque háptico leve via `<input type="checkbox" switch>`.
- Legendas: botão "Legendas" na cena mostra septo (cartilagem/osso), cornetos, palato duro, adenoide, tuba auditiva e splints.
- Vídeo com som: `bash ferramentas/video-com-som.sh` (grava a partida, renderiza a trilha com OfflineAudioContext e junta com ffmpeg).
- Testes: com um servidor em `jogos/splint` (`python3 -m http.server 8761`), rodar `node ferramentas/testar.cjs` (capturas em `jogos/capturas/`) e `--video` para gravar a partida.
- Arquivo único: `python3 ferramentas/gerar-arquivo-unico.py`.
