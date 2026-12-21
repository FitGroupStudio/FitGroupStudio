#!/bin/bash
# nome inicio duracao filtro
set -e
O=/home/claude/media
L="hqdn3d=1.5:1.5:4:4,eq=contrast=1.03:saturation=1.04,unsharp=5:5:0.35"        # bem iluminados
M="hqdn3d=2.5:2.5:5:5,eq=gamma=1.10:contrast=1.02,unsharp=5:5:0.3"               # luz média
D="hqdn3d=3.5:3.5:7:7,eq=gamma=1.28:contrast=1.0:saturation=0.95,unsharp=5:5:0.25" # escuros
while read n s d f; do
  [ -z "$n" ] && continue
  F=${!f}
  ffmpeg -nostdin -v error -y -ss $s -t $d -i $O/originals/$n.mp4 -an -vf "$F,format=yuv420p" -c:v libx264 -preset veryfast -crf 25 -profile:v high -movflags +faststart $O/web/video/$n.mp4
  ffmpeg -nostdin -v error -y -ss 0.3 -i $O/web/video/$n.mp4 -frames:v 1 -vf "scale=480:-2" -c:v libwebp -quality 78 $O/web/video/$n-poster.webp
  echo "$n $(du -k $O/web/video/$n.mp4 | cut -f1)KB"
done <<LIST
bike 2.0 6 L
treino-funcional 4.0 6 L
hibrido 6.5 6 L
step 0.5 6 M
zumba 0.0 6 M
trx 0.5 6 M
hiit 0.0 6 D
gap 3.0 6 D
burn 0.0 6 M
gluteo-abs 0.5 6 L
abs-bracos 6.0 6 D
LIST
