set -e; cd /home/claude/game/film
for s in sky walker hrym unweaver suitS suitT avenue blast fins titan dome overcharge after poster; do echo "file '$PWD/$s.mp4'"; done > list.txt
ffmpeg -y -loglevel error -f concat -safe 0 -i list.txt -c copy pic.mp4
I(){ echo "-loop 1 -framerate 30 -t $2 -i $1.png"; }
ffmpeg -y -loglevel error -i pic.mp4 $(I t_ss 49) $(I t_ta 49) $(I t_two 49) $(I end1 49) $(I end2 49) -i ../audio/final.wav -filter_complex "
[1]format=rgba,fade=in:st=14.0:d=0.15:alpha=1,fade=out:st=15.75:d=0.25:alpha=1[a];[2]format=rgba,fade=in:st=18.1:d=0.15:alpha=1,fade=out:st=19.75:d=0.25:alpha=1[b];[3]format=rgba,fade=in:st=20.35:d=0.15:alpha=1,fade=out:st=22.7:d=0.25:alpha=1[c];[4]format=rgba,fade=in:st=45.05:d=0.3:alpha=1[d];[5]format=rgba,fade=in:st=46.2:d=0.3:alpha=1[e];
[0][a]overlay=x='-90*exp(-(t-14)*9)':y=0:enable='between(t,14,16)'[v1];[v1][b]overlay=x='90*exp(-(t-18.1)*9)':y=0:enable='between(t,18.1,20)'[v2];[v2][c]overlay=x='-90*exp(-(t-20.35)*9)':y=0:enable='between(t,20.35,23)'[v3];[v3][d]overlay=enable='gte(t,45)'[v4];[v4][e]overlay=y='40*exp(-(t-46.2)*9)':enable='gte(t,46.2)'[v5];[v5]fade=in:st=0:d=0.7,fade=out:st=48.4:d=0.6,format=yuv420p[v]" -map "[v]" -map 6:a -c:v libx264 -preset medium -crf 19 -maxrate 9M -bufsize 18M -profile:v high -c:a aac -b:a 224k -movflags +faststart -t 49 trailer.part.mp4
mv trailer.part.mp4 speed-shocker-talos-trailer.mp4; ffprobe -v error -show_entries format=duration,size -of csv=p=0 speed-shocker-talos-trailer.mp4
