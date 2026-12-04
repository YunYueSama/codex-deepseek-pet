"""Register complete drawings to the same floor. Mid-steps use one warped drawing."""
from pathlib import Path
import cv2
import numpy as np

root = Path(__file__).resolve().parents[2]
source = root / 'design/sources/work-v4'
target = root / 'assets/whale'
art = {}
for name, rows in [('think',2),('walk',2),('work',3),('stance',4),('physical',4),('perform',4),('food',4),('emotion',4)]:
    image = cv2.imread(str(source / (name + '.png')), cv2.IMREAD_UNCHANGED)
    height, width = image.shape[:2]
    parts = []
    for row in range(rows):
        for column in range(4):
            tile = image[round(row*height/rows):round((row+1)*height/rows),
                         round(column*width/4):round((column+1)*width/4)].copy()
            alpha = tile[:, :, 3]
            # Keep the character, including internal transparent gaps, discard isolated border noise.
            count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 45).astype('uint8'))
            label = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
            keep = [label]
            if name=='food':
                keep += [i for i in range(1,count) if stats[i,cv2.CC_STAT_AREA]>220 and stats[i,cv2.CC_STAT_WIDTH]<tile.shape[1]//3 and stats[i,cv2.CC_STAT_TOP]>tile.shape[0]//2]
            mask = cv2.dilate(np.isin(labels,keep).astype('uint8'), np.ones((3,3), 'uint8'))
            alpha[:] = np.where((mask != 0) & (alpha > 12), alpha, 0)
            x, y, w, h = cv2.boundingRect(alpha)
            parts.append(tile[y:y+h,x:x+w].copy())
    scale = min(409 / max(p.shape[0] for p in parts), 474 / max(p.shape[1] for p in parts))
    frames = []
    for part in parts:
        # Premultiplied resampling avoids pulling hidden background RGB into the line art.
        rgba = part.astype(np.float32)
        rgba[:,:,:3] *= rgba[:,:,3:4]/255
        rgba = cv2.resize(rgba, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        rgba[:,:,:3] *= 255 / np.maximum(rgba[:,:,3:4],1)
        tile = np.clip(rgba,0,255).astype('uint8')
        h,w = tile.shape[:2]
        canvas = np.zeros((512,512,4),'uint8')
        x = (512-w)//2
        canvas[472-h:472,x:x+w] = tile
        frames.append(canvas)
    if name == 'walk':
        cycle = []
        yy,xx = np.indices((512,512),dtype=np.float32)
        def gray(frame):
            a = frame[:,:,3:4]/255
            return cv2.cvtColor((frame[:,:,:3]*a+240*(1-a)).astype('uint8'),cv2.COLOR_BGR2GRAY)
        for i,first in enumerate(frames):
            second = frames[(i+1)%len(frames)]
            backward = cv2.calcOpticalFlowFarneback(gray(second),gray(first),None,.5,4,25,5,7,1.5,0)
            mid = cv2.remap(first,xx+backward[:,:,0]*.5,yy+backward[:,:,1]*.5,cv2.INTER_NEAREST)
            cycle.extend([first,mid])
        frames = cycle
    art[name] = frames

def save(name, frames, columns=4, cell=512):
    frames=[cv2.resize(f,(cell,cell),interpolation=cv2.INTER_AREA) if cell!=512 else f for f in frames]
    while len(frames)%columns: frames.append(np.zeros_like(frames[0]))
    sheet=np.vstack([np.hstack(frames[i:i+columns]) for i in range(0,len(frames),columns)])
    tmp=target/(name+'.next.png')
    if not cv2.imwrite(str(tmp),sheet):raise RuntimeError(name)
    tmp.replace(target/(name+'.png'))

from functools import lru_cache
@lru_cache(maxsize=32)
def field(group,a,b):
    def lum(frame):
        opacity=frame[:,:,3:4].astype('float32')/255
        return cv2.cvtColor((frame[:,:,:3]*opacity+240*(1-opacity)).astype('uint8'),cv2.COLOR_BGR2GRAY)
    return cv2.calcOpticalFlowFarneback(lum(art[group][b]),lum(art[group][a]),None,.5,4,25,5,7,1.5,0)

yy,xx=np.indices((512,512),dtype=np.float32)
def sequence(group,keys,length):
    result=[]
    for t in np.linspace(0,len(keys)-1,length):
        i=int(t);fraction=float(t-i);a=keys[i];b=keys[min(i+1,len(keys)-1)]
        if fraction>.5:a,b,fraction=b,a,1-fraction
        tile=art[group][a]
        if fraction>.001 and a!=b:
            flow=field(group,a,b)
            tile=cv2.remap(tile,xx+flow[:,:,0]*fraction,yy+flow[:,:,1]*fraction,cv2.INTER_LINEAR)
        result.append(tile)
    return result

save('work-think',art['think']);save('work-feedback',art['work'])
save('inbetween-walk',art['walk'])
save('idle-front',[art['stance'][8],art['stance'][10]],2)
save('motion-turn',[cv2.flip(f,1) for f in art['stance'][:8]])
save('dense-idle',sequence('stance',[12,13,14,15],32))
for atlas,group,keys in [
    ('dense-wave','perform',[0,1,2,3,0]),('dense-dance','perform',[7,4,5,6,7]),
    ('dense-sneak','food',[4,5,6,7]),('dense-eat','food',[0,1,2,3]),
    ('story-hum','perform',[0,8,9,8,10,11,0]),('story-tail','perform',[12,13,14,15]),
    ('story-meal','food',[8,9,10,9,11]),('story-token','food',[12,13,14,15,12])]:
    save(atlas,sequence(group,keys,32),cell=384 if atlas.startswith('story-') else 512)
# Preserve the nonsequential authored timeline indices for takeoff, landing and waking.
import json,subprocess
clips=json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./packages/core/motion.js').clips)"],cwd=root))
for action,keys in [('jump',list(range(8))),('sleep',list(range(8,16)))]:
    clip=clips[action]; ids=clip['frames'];seq=sequence('physical',keys,len(ids))
    atlas=sequence('physical',keys,max(ids)+1)
    for frame,tile in zip(ids,seq):atlas[frame]=tile
    save(clip['atlas'],atlas)
e=art['emotion'];w=art['work'];g=art['perform'];p=art['physical'];f=art['food'];n=art['stance']
save('actions',[n[8],n[13],w[8],w[9],e[4],e[15],e[12],e[14],e[6],e[9],g[2],p[15],cv2.flip(art['walk'][0],1),art['walk'][0],e[2],p[4]])
save('expressions',[e[0],e[1],e[2],e[1],f[4],f[5],f[6],f[7],w[9],e[3],e[5],e[10],g[4],g[6],n[14],p[15]])
