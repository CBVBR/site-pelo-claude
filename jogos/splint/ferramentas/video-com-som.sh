#!/usr/bin/env bash
# Grava a partida no iPhone (430x932), renderiza os sons offline e junta tudo em MP4 com áudio.
# Uso: (servidor em jogos/splint na porta 8761) bash ferramentas/video-com-som.sh [saida.mp4]
set -euo pipefail
cd "$(dirname "$0")/.."
SAIDA="${1:-/workspace/site-crysthian/jogo-splint-som.mp4}"
node ferramentas/testar.cjs --video
V=$(ls -t /tmp/jogo-video/*.webm | head -1); A=/tmp/jogo-video/som.wav
# instante (no vídeo) em que a tela inicial some = toque em "Começar" = t0 do áudio
TV=$(ffmpeg -hide_banner -t 6 -i "$V" -vf "select='gt(scene,0.03)',showinfo" -f null - 2>&1 | grep -o "pts_time:[0-9.]*" | cut -d: -f2 | awk '$1>0.3{print; exit}')
echo "toque em Começar no vídeo: ${TV}s"
ffmpeg -v error -y -i "$V" -itsoffset "$TV" -i "$A" -ss 0.3 -t 26 -map 0:v -map 1:a \
  -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k -ar 48000 -movflags +faststart "$SAIDA"
ffprobe -v error -show_entries format=duration:stream=codec_name,width,height -of compact "$SAIDA"
