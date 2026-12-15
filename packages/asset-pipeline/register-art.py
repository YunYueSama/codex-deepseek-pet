"""Register whole drawings to a common floor and bake rigid pose transitions."""
from pathlib import Path
import cv2
import numpy as np
import json, subprocess
from rigid_motion import inbetween, alignment

root = Path(__file__).resolve().parents[2]
source = root / 'design/sources/work-v4'
# Raw sheets are intermediate inputs. Keep them out of the runtime tree until
# colour correction and shared entry/exit drawings have succeeded for every atlas.
target = root / 'artifacts/registered-art'
target.mkdir(parents=True, exist_ok=True)
art = {}
tracks = json.loads(subprocess.check_output(['node','-p',"JSON.stringify(require('./packages/core/motion.js').tracks)"],cwd=root))
for name, rows in [('transfer',4),('rolling',4),('react',4),('relax',4),('think',2),('walk',2),('greeting',4),('sway',4),('hop',4),('work',3),('stance',4),('physical',4),('perform',4),('food',4),('feed',2),('emotion',4),('rest',3),('recline',2),('meal',3),('turn-right',2),('pivot',2)]:
    image = cv2.imread(str(source / (name + '.png')), cv2.IMREAD_UNCHANGED)
    height, width = image.shape[:2]
    parts = []
    for row in range(rows):
        for column in range(4):
            # A lying pose extends a few pixels into its neighbour's empty margin.
            pad = 14 if name in ('rest','recline') else 0
            tile = image[max(0,round(row*height/rows)-pad):round((row+1)*height/rows)+pad,
                         max(0,round(column*width/4)-pad):round((column+1)*width/4)+pad].copy()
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
    if name in ('transfer','rolling','react','relax','greeting','sway','feed','work','meal','pivot','turn-right','think'):
        # Match the standing reference, not the height of the tallest motion.
        scale = min(scale, 404 / np.median([p.shape[0] for p in parts]))
    if name == 'recline':
        # Both sheets share a seated pose. A sitting-only sheet has no standing
        # figure to set its scale; enlarging it to standing height makes the head pop.
        _, _, _, seated_h = cv2.boundingRect(art['rest'][8][:,:,3])
        scale = min(seated_h / parts[0].shape[0], 474 / max(p.shape[1] for p in parts))
    frames = []
    for index, part in enumerate(parts):
        # Premultiplied resampling avoids pulling hidden background RGB into the line art.
        rgba = part.astype(np.float32)
        rgba[:,:,:3] *= rgba[:,:,3:4]/255
        rgba = cv2.resize(rgba, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
        rgba[:,:,:3] *= 255 / np.maximum(rgba[:,:,3:4],1)
        tile = np.clip(rgba,0,255).astype('uint8')
        h,w = tile.shape[:2]
        canvas = np.zeros((512,512,4),'uint8')
        x = (512-w)//2
        if name in ('react','relax','feed','perform','meal','work','greeting','hop','think') or (name=='sway' and index<=8) or (name=='food' and index in (2,4,6,7,12,13,14,15)):
            # Register the planted shoes, so a waving tail cannot pull the face sideways.
            _, shoe_x = np.where(tile[-7:, :, 3] > 160)
            x = round(246 - (int(shoe_x.min()) + int(shoe_x.max())) / 2)
        # Feet rise toward the skirt in flight. Keep the head on its arc while
        # the renderer adds the jump height to the entire drawing.
        bottom = 472
        if name == 'hop' and 6 <= index <= 9:
            bottom -= max(0,403-h)
        canvas[bottom-h:bottom,x:x+w] = tile
        frames.append(canvas)
    art[name] = frames

def save(name, frames, columns=4, cell=512):
    frames=[cv2.resize(f,(cell,cell),interpolation=cv2.INTER_AREA) if cell!=512 else f for f in frames]
    while len(frames)%columns: frames.append(np.zeros_like(frames[0]))
    sheet=np.vstack([np.hstack(frames[i:i+columns]) for i in range(0,len(frames),columns)])
    if not cv2.imwrite(str(target/(name+'.png')),sheet):
        raise RuntimeError(name)

from functools import lru_cache
@lru_cache(maxsize=32)
def pose_alignment(group,a,b):
    def lum(frame):
        opacity=frame[:,:,3:4].astype('float32')/255
        return cv2.cvtColor((frame[:,:,:3]*opacity+240*(1-opacity)).astype('uint8'),cv2.COLOR_BGR2GRAY)
    return alignment(lum(art[group][a]),lum(art[group][b]),group in ('bite','lunch','turn','turn-left','wave','gait','hum','tail','idle','sneak'))

def sequence(atlas,group,keys):
    track = tracks[atlas]
    slots, anchors = track['slots'], track['anchors']
    if len(keys) != len(anchors) - int(track['loop']):
        raise ValueError(f'{atlas}: drawing count does not match timing anchors')
    result = [art[group][keys[0]]] * (max(slots)+1)
    for index, slot in enumerate(slots):
        i = max(0,min(len(anchors)-2, np.searchsorted(anchors,index,side='right')-1))
        fraction = (index-anchors[i])/(anchors[i+1]-anchors[i])
        a,b = keys[i], keys[(i+1)%len(keys)]
        tile=art[group][b if fraction==1 else a]
        if 0<fraction<1 and a!=b:
            tile=inbetween(art[group][a],art[group][b],pose_alignment(group,a,b),fraction)
        result[slot]=tile
    return result

def face_x(frame):
    # Hair and the single tail change the bounding-box centre through a swivel.
    # Measure the cheek in the upper body to register the cels to the same camera.
    _, top, _, height = cv2.boundingRect(frame[:,:,3])
    band = frame[top + height//4:top + 3*height//5].astype('int16')
    b,g,r,a = cv2.split(band)
    _, xs = np.where((a>160) & (r>150) & (r-g>7) & (r-b>15))
    return np.median(xs)

def place_face(frame, target_x):
    dx = round(target_x - face_x(frame))
    return cv2.warpAffine(frame, np.float32([[1,0,dx],[0,1,0]]),
                          (512,512), flags=cv2.INTER_NEAREST)

def register_turn(poses, profile_at):
    start, end = face_x(poses[0]), face_x(poses[-1])
    for i in range(1,len(poses)-1):
        t = min(1,i/profile_at)
        poses[i] = place_face(poses[i], start + (end-start)*t*t*(3-2*t))

def register_gait(poses):
    # These sheets share a camera and a floor. Centre the face with whole-pixel
    # translation only. A second ECC resize softened the ink on alternate steps.
    return [place_face(frame, 294) for frame in poses]

neutral=art['stance'][8]
save('work-think',[neutral]+art['think'][1:]);save('work-feedback',art['work']+[neutral])
# Start at the passing pose, with the weight-bearing leg under the body.
# The opposite leg passes halfway through. Both are safe stopping points.
art['gait'] = register_gait([art[sheet][index] for sheet,index in tracks['inbetween-walk']['stride']])
save('inbetween-walk',art['gait'])
save('relax',[neutral]+art['relax'][1:7]+[neutral]+art['relax'][8:])
save('reactions',[neutral]+art['react'][1:])
save('idle-front',[neutral,art['stance'][10],art['stance'][9]],2)
# Both turns stay at three-quarter profile; a pure side view would snap
# back toward the camera on the first moving frame.
pivot = art['pivot']
art['turn']=[neutral]+pivot[1:8]+art['turn-right'][4:6]+[art['gait'][0]]
# The left-facing start is unique. Both profiles then take the same two
# closing poses, so the leading shoe never skips a step on one side.
art['turn-left']=[neutral]+art['stance'][1:3]+[cv2.flip(f,1) for f in art['turn'][3:]]
for atlas,group in [('motion-turn','turn'),('motion-turn-left','turn-left')]:
    poses = art[group]
    register_turn(poses,len(poses)-3)
    save(atlas,sequence(atlas,group,list(range(len(poses)))))

art['rest']=[neutral]+art['rest'][1:8]+art['recline']
art['hop'][0]=art['hop'][-1]=neutral
# All of these clips enter and exit through the same whole standing drawing.
def gesture(atlas,group,sheet,indices):
    art[group]=[neutral]+[art[sheet][i] for i in indices]+[neutral]
    save(atlas,sequence(atlas,group,list(range(len(art[group])))),cell=384 if atlas.startswith('story-') else 512)

gesture('dense-wave','wave','greeting',[1,2,3,4,7,5,7,6,2,1])
gesture('dense-dance','dance','sway',[8,9,10,11,10,12,13,14,15,14,8])
gesture('dense-sneak','sneak','food',[7,4,6,2,4,7])
gesture('dense-eat','bite','feed',range(8))
gesture('story-hum','hum','greeting',[8,9,10,11,12,11,10,13,14,15,14,9,8])
gesture('story-tail','tail','sway',range(1,7))
gesture('story-meal','lunch','meal',range(12))
gesture('story-token','puzzle','food',[12,13,14,15,12])
art['idle']=[neutral]+art['sway'][1:7]+[neutral]+art['stance'][13:16]+[neutral]
save('dense-idle',sequence('dense-idle','idle',list(range(12))))
for action,group in [('jump','hop'),('sleep','rest')]:
    save('inbetween-'+action,sequence('inbetween-'+action,group,list(range(len(art[group])))))
e=art['emotion'];w=art['work'];g=art['perform'];p=art['physical'];f=art['food'];n=art['stance']
save('actions',[n[8],n[13],w[8],w[9],e[4],e[15],e[12],e[14],e[6],e[9],g[2],p[15],cv2.flip(art['walk'][0],1),art['walk'][0],e[2],p[4]])
save('expressions',[e[0],e[1],e[2],e[1],f[4],f[5],f[6],f[7],w[9],e[3],e[5],e[10],g[4],g[6],n[14],p[15]])
