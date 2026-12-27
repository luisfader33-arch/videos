from pathlib import Path
import math, subprocess, sys, os
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageOps
from concurrent.futures import ThreadPoolExecutor
P=Path(__file__).parent
W,H,FPS=1920,1080,24
SCENES=[1,2,3,4,5,6,7,8,9,10,12,13]
TIMES=[0,11.79,25.95,37.01,49.43,59.75,66.46,79.37,90.55,100.65,121.29,132.05,149.904]
FRAMES=np.rint(np.array(TIMES)*FPS).astype(int); N=int(FRAMES[-1])
OUT=P/'dynamic';OUT.mkdir(exist_ok=True)
FONT='/usr/share/fonts/truetype/artifacts/playfair-display/PlayfairDisplay_400Regular.ttf'
FONT2='/usr/share/fonts/truetype/artifacts/playfair-display/PlayfairDisplay_400Regular_Italic.ttf'
# Analyse the actual original song. All spectral animation is derived from these samples.
sr=24000
a=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(P/'moretta.mp3'),'-ac','1','-ar',str(sr),'-f','f32le','-']),dtype=np.float32)
win=np.hanning(2048); freq=np.fft.rfftfreq(len(win),1/sr)
edges=np.geomspace(55,10000,57)
raw=np.zeros((N,56)); vol=np.zeros(N)
for n in range(N):
 t=int(n*sr/FPS); v=a[max(0,t-1024):t+1024]
 if len(v)<2048:v=np.pad(v,(max(0,1024-t),max(0,2048-len(v)-max(0,1024-t))))
 vol[n]=np.sqrt(np.mean(v*v)); ft=np.abs(np.fft.rfft(v*win))
 for k in range(56):
  z=ft[(freq>=edges[k])&(freq<edges[k+1])]
  raw[n,k]=np.max(z) if len(z) else np.interp(np.sqrt(edges[k]*edges[k+1]),freq,ft)
q=np.maximum(np.percentile(raw,95,axis=0),.04)
spec=np.clip((raw/q)**.58,0,1.3); rms=np.clip(vol/max(np.percentile(vol,95),.02),0,1.3)
for n in range(1,N):
 spec[n]=np.maximum(spec[n],spec[n-1]*.70)
# Smooth deterministic, audio-derived light intensity.
bass=spec[:,:12].mean(axis=1)
onset=np.maximum(0,np.diff(rms,prepend=0.0))
images=[ImageOps.fit(Image.open(P/'scenes'/f'{i:02}.webp').convert('RGB'),(W,H),Image.Resampling.LANCZOS) for i in SCENES]
# Alternating camera paths, each with a restrained 4–12% crop; full figures remain legible.
paths=[(.015,.09,-.10,.10,.00,-.13),(.10,.025,.18,-.12,-.12,.03),(.02,.10,-.17,.18,.01,-.12),(.08,.02,.08,-.13,-.07,.03),(.018,.083,.05,-.08,-.20,-.10),(.035,.105,-.18,.10,.0,-.08),(.10,.025,.10,-.16,-.18,.05),(.025,.107,-.18,.15,.02,-.10),(.10,.025,.13,-.13,-.14,.02),(.02,.11,-.13,.14,-.01,-.10),(.04,.115,.04,-.04,-.17,-.13),(.10,.015,-.03,.03,-.12,.0)]
def camera(i,p):
 z0,z1,x0,x1,y0,y1=paths[i]; ep=.5-.5*math.cos(math.pi*max(0,min(1,p)))
 z=1+z0+(z1-z0)*ep; cw=W/z;ch=H/z
 x=(W-cw)*(.5+(x0+(x1-x0)*ep));y=(H-ch)*(.5+(y0+(y1-y0)*ep))
 return images[i].transform((W,H),Image.Transform.EXTENT,(x,y,x+cw,y+ch),Image.Resampling.BILINEAR)
# Dark blue optical veil at the base, and a narrow airy waveform band above the subtitle area.
bandH=210; band=np.zeros((bandH,W,4),dtype=np.uint8)
for y in range(bandH):
 u=y/(bandH-1); band[y,:,0]=5;band[y,:,1]=12;band[y,:,2]=31;band[y,:,3]=round(185*u**1.25)
band=Image.fromarray(band,'RGBA')
# The exact same font and credits as before.
f1=ImageFont.truetype(FONT,92);f2=ImageFont.truetype(FONT2,37)
title=Image.new('RGBA',(W,H));td=ImageDraw.Draw(title)
for y,txt,fnt,col in [(185,'Moretta',f1,(255,239,216,255)),(278,'Musica e testo di Luis Fader',f2,(244,231,211,255))]:
 td.text((1500+3,y+4),txt,font=fnt,anchor='mm',fill=(0,0,0,215),stroke_width=1)
 td.text((1500,y),txt,font=fnt,anchor='mm',fill=col,stroke_width=0)
# Fixed random seeds mean the particle trajectories remain coherent across scene cuts.
rng=np.random.default_rng(42); particles=rng.random((64,6))
X=np.linspace(82,W-82,220); u=np.linspace(0,1,len(X))
def effects(frame,n):
 t=n/FPS; b=float(bass[n]); v=float(rms[n])
 frame=frame.convert('RGBA')
 # Gentle, music-driven light bloom; no hard flashes. Keep the centre clear.
 lum=Image.new('RGBA',(480,270));ld=ImageDraw.Draw(lum)
 alpha=int(12+22*b)
 ld.ellipse((-100,-95,175,166),fill=(255,199,113,alpha))
 ld.ellipse((360,-64,590,160),fill=(105,160,255,int(alpha*.82)))
 lum=lum.filter(ImageFilter.GaussianBlur(40)).resize((W,H),Image.Resampling.BILINEAR)
 frame.alpha_composite(lum)
 # Floating dust and warm lantern-like glints, subtle enough not to cover faces.
 d=ImageDraw.Draw(frame,'RGBA')
 for i,(px,py,sp,sz,ph,hue) in enumerate(particles):
  yy=((py-t*(.012+sp*.018))%1)*H; xx=(px+.012*math.sin(t*.43+ph*6.28))*W
  if 0.30<xx/W<.72 and .14<yy/H<.72:continue
  alpha=int((14+46*(.5+.5*math.sin(t*(.7+sp)+ph*6.28)))*(.52+.48*b))
  radius=.8+sz*2.7
  color=(255,216,136,alpha) if hue>.32 else (160,208,255,alpha)
  d.ellipse((xx-radius*2,yy-radius*2,xx+radius*2,yy+radius*2),fill=(color[0],color[1],color[2],max(1,alpha//5)))
  d.ellipse((xx-radius,yy-radius,xx+radius,yy+radius),fill=color)
 frame.alpha_composite(band,(0,H-bandH))
 # ECG-inspired lightning: actual moving frequency spectrum, bass-linked pulse complexes.
 mid=956; strength=.16+.84*min(1.0,v)
 interp=np.interp(np.linspace(0,55,len(X)),np.arange(56),spec[n])
 lin=3.0+10.0*interp
 jag=np.sin(np.arange(len(X))*2.31+t*17.0)*lin*.46+np.sin(np.arange(len(X))*4.19+t*11.0)*lin*.23
 qrs=np.zeros_like(u)
 phase=(t*.57)%1
 # Broad luminous line with sharp Q, R and S complexes. Actual audio determines their height.
 for center in [((phase+k/3)%1) for k in range(3)]:
  du=u-center
  qrs+=(-.22*np.exp(-((du+.012)/.007)**2)+1.0*np.exp(-(du/.0047)**2)-.43*np.exp(-((du-.013)/.0075)**2)+.18*np.exp(-((du-.038)/.014)**2))
 envelope=np.sin(np.pi*u)**.38
 yy=mid-(qrs*(25+55*b)+jag*strength)*envelope
 pts=list(zip(X.tolist(),yy.tolist()))
 # Glow is confined to the lower band; it is saved permanently into the MP4.
 sh=Image.new('RGBA',(W,150));g=ImageDraw.Draw(sh);qpts=[(x,y-880) for x,y in pts]
 g.line(qpts,fill=(38,105,255,125),width=17,joint='curve');sh=sh.filter(ImageFilter.GaussianBlur(6))
 frame.alpha_composite(sh,(0,880))
 d=ImageDraw.Draw(frame,'RGBA')
 d.line([(82,mid),(W-82,mid)],fill=(114,169,244,51),width=1)
 d.line(pts,fill=(49,114,255,155),width=7,joint='curve')
 d.line(pts,fill=(137,212,255,244),width=3,joint='curve')
 d.line(pts,fill=(242,250,255,232),width=1,joint='curve')
 # Beat accents: tiny glints on the actual highest lightning peaks.
 for i in np.argsort(yy)[:2]:
  x,y=pts[i];r=2.2+3.0*b;d.ellipse((x-r,y-r,x+r,y+r),fill=(224,244,255,230))
 if 0.45<t<6.45:
  alpha=min(1,(t-.45)/.7,(6.45-t)/.8)
  layer=title.copy();layer.putalpha(title.getchannel('A').point(lambda x:round(x*max(0,alpha))));frame.alpha_composite(layer)
 fade=min(1,t/.42,(N/FPS-t)/.70)
 if fade<1:frame=Image.blend(Image.new('RGBA',(W,H),(0,0,0,255)),frame,max(0,fade))
 return frame.convert('RGB')
def frame_at(i,n):
 start,end=FRAMES[i:i+2]; p=(n-start)/max(1,end-start-1)
 frame=camera(i,p)
 if i and n-start<19:
  f=(n-start)/19;f=f*f*(3-2*f);frame=Image.blend(camera(i-1,1),frame,f)
  frame=Image.blend(frame,Image.new('RGB',(W,H),(235,215,185)),.045*math.sin(math.pi*f))
 return effects(frame,n)
def encode(i):
 start,end=FRAMES[i:i+2]; dest=OUT/f'{i+1:02}.mp4'
 if dest.exists() and dest.stat().st_size>10000:return
 print('Rendering',i+1,start,end,flush=True)
 cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-preset','veryfast','-crf','24','-threads','2','-g','240','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)]
 proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 for n in range(start,end):proc.stdin.write(frame_at(i,n).tobytes())
 proc.stdin.close()
 if proc.wait()!=0:raise RuntimeError('ffmpeg')
 print('Completed',i+1,dest.stat().st_size,flush=True)
if len(sys.argv)>1 and sys.argv[1]=='preview':
 for t in (3,32,55,78,89,109,125,141):
  n=round(t*FPS);i=int(np.searchsorted(FRAMES,n,side='right')-1)
  frame_at(i,n).resize((960,540)).save(OUT/f'preview-{t:03}.jpg',quality=92)
 sys.exit()
with ThreadPoolExecutor(max_workers=4) as ex:list(ex.map(encode,range(len(SCENES))))
(OUT/'concat.txt').write_text(''.join(f"file '{i+1:02}.mp4'\n" for i in range(len(SCENES))))
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(OUT/'concat.txt'),'-i',str(P/'moretta.mp3'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','256k','-af','aresample=48000:async=1:first_pts=0','-t','149.904','-movflags','+faststart','-metadata','title=Moretta','-metadata','artist=Luis Fader','-metadata','album=Maschera di Venezia',str(OUT/'moretta-dynamic.mp4')],check=True)
print('COMPLETE', (OUT/'moretta-dynamic.mp4').stat().st_size,flush=True)
