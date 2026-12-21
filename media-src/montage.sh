set -e
O=/home/claude/media; T=$O/work/mt; mkdir -p $T; rm -f $T/*
L="hqdn3d=1.5:1.5:4:4,eq=contrast=1.03:saturation=1.04,unsharp=5:5:0.35"
M="hqdn3d=2.5:2.5:5:5,eq=gamma=1.10:contrast=1.02,unsharp=5:5:0.3"
D="hqdn3d=3.5:3.5:7:7,eq=gamma=1.28:saturation=0.95,unsharp=5:5:0.25"
i=0
while read n s crop f; do
  [ -z "$n" ] && continue; F=${!f}; i=$((i+1))
  ffmpeg -nostdin -v error -y -ss $s -t 2 -i $O/originals/$n.mp4 -an -vf "crop=$crop,scale=720:900:flags=lanczos,$F,fps=30,format=yuv420p,setsar=1" -c:v libx264 -preset veryfast -crf 18 $T/$(printf %02d $i).mp4
  echo "file '$T/$(printf %02d $i).mp4'" >> $T/list.txt
done <<LIST
bike 3.0 640:800:0:0 L
treino-funcional 4.5 720:900:0:300 L
hiit 0.5 720:900:0:100 D
hibrido 8.0 720:900:0:330 L
step 0.8 720:900:0:300 M
zumba 2.5 720:900:0:300 M
trx 2.0 464:580:0:150 M
gap 4.5 720:900:0:330 D
LIST
ffmpeg -nostdin -v error -y -f concat -safe 0 -i $T/list.txt -c:v libx264 -preset veryfast -crf 25 -profile:v high -movflags +faststart $O/web/video/montagem.mp4
ffmpeg -nostdin -v error -y -ss 0.5 -i $O/web/video/montagem.mp4 -frames:v 1 -c:v libwebp -quality 80 $O/web/video/montagem-poster.webp
ffprobe -v error -show_entries format=duration,size -of csv=p=0 $O/web/video/montagem.mp4
ffmpeg -nostdin -v error -y -i $O/web/video/montagem.mp4 -vf "fps=1,scale=180:-2,tile=8x2" -frames:v 1 $O/contact-sheets/montagem.jpg
