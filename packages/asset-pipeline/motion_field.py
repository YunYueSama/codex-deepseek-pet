"""Estimate broad pose motion without folding a silhouette or stretching ink strokes."""
import cv2
import numpy as np


def motion_field(first, second, grid):
    size = 256
    a, b = [cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA) for img in (first, second)]
    flow = cv2.calcOpticalFlowFarneback(a, b, None, .5, 4, 25, 7, 7, 1.5, 0)
    flow = cv2.resize(flow, (grid, grid), interpolation=cv2.INTER_AREA)
    # Hair curls, eyelids and fingers can move into occlusion. A dense field can
    # reverse the order of their pixels. Bound the spatial slope before inversion.
    flow = cv2.GaussianBlur(flow, (0, 0), 1.5)
    dx = np.abs(np.diff(flow, axis=1)).max(axis=(0, 1))
    dy = np.abs(np.diff(flow, axis=0)).max(axis=(0, 1))
    slope = float((dx + dy).max()) * grid / size
    return flow * min(1., 1.15 / max(slope, .001))


def inbetween(frame, flow, fraction, xx, yy):
    size = frame.shape[0]
    field = cv2.resize(flow, (size, size), interpolation=cv2.INTER_LINEAR) * (size / 256)
    sx, sy = xx, yy
    for _ in range(3):
        step = cv2.remap(field, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        sx, sy = xx - fraction * step[:, :, 0], yy - fraction * step[:, :, 1]
    # Interpolate premultiplied colours at a transparent edge.
    rgba = frame.astype(np.float32)
    rgba[:, :, :3] *= rgba[:, :, 3:4] / 255
    rgba = cv2.remap(rgba, sx, sy, cv2.INTER_LINEAR)
    rgba[:, :, :3] *= 255 / np.maximum(rgba[:, :, 3:4], 1.)
    return np.clip(np.rint(rgba), 0, 255).astype(np.uint8)
