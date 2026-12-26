#!/usr/bin/env python3
"""Build a static cinematic montage from original scene images and original Moretta recording."""
import os, json, subprocess, math, sys
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
P=Path(__file__).resolve().parent
FPS=24; WIDTH=1920; HEIGHT=1080
# Cuts at the original score's phrase/verse starts.
TIMES=[0,11.79,25.95,37.01,49.43,59.75,66.46,79.37,90.55,100.65,121.29,132.05,149.904]
FRAMES=[round(t*FPS) for t in TIMES]
SCENES=[1,2,3,4,5,6,7,8,9,10,12,13]
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf'
FONT2='/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf'
SANS='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
V='scale=1920:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1920:1080,setsar=1,format=yuv420p'
def call(args): subprocess.run(args,check=True)
def segment(i):
 name=f'{SCENES[i]:02d}'
 prev=f'{SCENES[i-1]:02d}'
 inpath=P/'scenes'/f'{name}.webp'
 outfile=P/'segments'/f'{name}.mp4'
 if not inpath.exists():return False
 if outfile.exists():return True
 frames=FRAMES[i+1]-FRAMES[i]
 duration=frames/FPS
 # A soft 0.375 s dissolve where scenes change. Each still keeps its original composition.
 command=['ffmpeg','-hide_banner','-loglevel','error','-y','-filter_complex_threads','2']
 if i>0:
  prevpath=P/'scenes'/f'{prev}.webp'
  if not prevpath.exists():return False
  command+=['-loop','1','-framerate',str(FPS),'-t','0.5','-i',str(prevpath),
            '-loop','1','-framerate',str(FPS),'-i',str(inpath)]
  filt=f'[0:v]{V}[a];[1:v]{V}[b];[a][b]xfade=transition=fade:duration=0.375:offset=0,format=yuv420p'
 else:
  command+=['-loop','1','-framerate',str(FPS),'-i',str(inpath)]
  filt=f'[0:v]{V},fade=t=in:st=0:d=0.45'
  # Title and composer credit in original language; no lyrics are burned in.
  on="between(t,0.5,6.45)"
  alpha="if(lt(t,1.25),(t-0.5)/0.75,if(gt(t,5.7),(6.45-t)/0.75,1))"
  for text,font,sz,y,c in [('Moretta',FONT,92,154,'#fff0d7'),('Musica e testo di Luis Fader',FONT2,36,258,'#f1e4ce')]:
   filt+=f",drawtext=fontfile='{font}':text='{text}':fontsize={sz}:fontcolor={c}:x=w*0.785-tw/2:y={y}:enable='{on}':alpha='{alpha}':shadowcolor=black@0.9:shadowx=2:shadowy=4"
 if i==len(SCENES)-1:
  filt+=f',fade=t=out:st={duration-0.7:.6f}:d=0.7'
 filt+='[out]'
 command+=['-filter_complex',filt,'-map','[out]','-frames:v',str(frames),'-an','-c:v','libx264','-preset','medium','-crf','20','-threads','3','-g','192','-pix_fmt','yuv420p','-movflags','+faststart',str(outfile)]
 print('ENCODING',name,frames,flush=True)
 call(command)
 print('READY',name,outfile.stat().st_size,flush=True)
 return True
(P/'segments').mkdir(exist_ok=True)
if len(sys.argv)>1:
 indices=[SCENES.index(int(x)) for x in sys.argv[1:]]
else: indices=list(range(len(SCENES)))
with ThreadPoolExecutor(max_workers=2) as ex: results=list(ex.map(segment,indices))
if all((P/'segments'/f'{n:02d}.mp4').exists() for n in SCENES):
 # concat original scene files, mux original recording at t=0 (no intro offset).
 (P/'concat.txt').write_text(''.join(f"file 'segments/{n:02d}.mp4'\n" for n in SCENES))
 call(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(P/'concat.txt'),'-i',str(P/'moretta.mp3'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-af','aresample=48000:async=1:first_pts=0','-t','149.904','-movflags','+faststart','-metadata','title=Moretta','-metadata','artist=Luis Fader','-metadata','album=Maschera di Venezia',str(P/'Moretta - Luis Fader.mp4')])
 print('VIDEO READY', (P/'Moretta - Luis Fader.mp4').stat().st_size,flush=True)
