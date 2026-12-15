"""Measure one rigid alignment per adjacent pair of original poses."""
import json
import hashlib
import sys
from functools import lru_cache
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'packages/asset-pipeline'))
from rigid_motion import alignment
manifest = json.loads((ROOT / 'artifacts/flow-input.json').read_text(encoding='utf-8'))
size = 256
cache, entries = {}, {}

@lru_cache(maxsize=1)
def sheet(atlas):
    return cv2.imread(str(ROOT / 'assets/whale' / (atlas + '.png')), cv2.IMREAD_UNCHANGED)

def frame(atlas, number):
    key = (atlas, number)
    if key not in cache:
        img = sheet(atlas)
        cell = img.shape[1] // 4
        x, y = number % 4 * cell, number // 4 * cell
        tile = cv2.resize(img[y:y+cell, x:x+cell], (size, size), interpolation=cv2.INTER_AREA)
        alpha = tile[:, :, 3:4].astype(np.float32) / 255
        color = tile[:, :, :3] * alpha + np.array([248, 241, 237]) * (1-alpha)
        cache[key] = cv2.cvtColor(color.astype(np.uint8), cv2.COLOR_BGR2GRAY)
    return cache[key]

for group in sorted(manifest, key=lambda group: group['atlas']):
    frames = group['frames']
    for i, a in enumerate(frames):
        if i == len(frames)-1 and not group['loop']:
            continue
        b = frames[(i+1) % len(frames)]
        key = f"{group['atlas']}:{a}:{b}"
        if a == b or key in entries:
            continue
        if 'travel' in group:
            entries[key] = [-group['travel'], 0., 0.]
            continue
        first, second = frame(group['atlas'], a), frame(group['atlas'], b)
        entries[key] = alignment(first, second, group['atlas'] in ('reactions','relax','dense-eat','story-meal','motion-turn','motion-turn-left','dense-wave','dense-idle','dense-sneak','story-hum','story-tail'))

data = {'entries': entries, 'sourceHashes': {
    name: hashlib.sha256((ROOT/'assets/whale'/f'{name}.png').read_bytes()).hexdigest()
    for name in sorted({g['atlas'] for g in manifest})}}
(ROOT/'assets/whale/pose-alignment.js').write_bytes(('globalThis.PetPoseAlignment='+json.dumps(data,separators=(',', ':'))+';\n').encode('utf-8'))
print(f'Registered {len(entries)} whole-drawing alignments')
