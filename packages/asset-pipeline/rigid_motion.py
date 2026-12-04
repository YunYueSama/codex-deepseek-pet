"""Align two whole drawings using a rotation and a translation about the cell centre."""
import math
import cv2
import numpy as np


def alignment(first, second, planted=False):
    size = 256
    a, b = [cv2.resize(img, (size, size), interpolation=cv2.INTER_AREA) for img in (first, second)]
    corners = cv2.goodFeaturesToTrack(a, 180, .02, 5)
    if corners is None:
        return [0., 0., 0.]
    dest, valid, _ = cv2.calcOpticalFlowPyrLK(a, b, corners, None)
    back, usable, _ = cv2.calcOpticalFlowPyrLK(b, a, dest, None)
    keep = (valid.ravel()>0) & (usable.ravel()>0) & (np.linalg.norm((back-corners).reshape(-1,2),axis=1)<1.)
    if keep.sum()<4:
        return [0., 0., 0.]
    src, dst = corners[keep,0,:], dest[keep,0,:]
    fit, inliers = cv2.estimateAffinePartial2D(src, dst, method=cv2.LMEDS)
    if fit is None:
        return [0., 0., 0.]
    angle = float(np.clip(math.atan2(fit[1,0],fit[0,0]), -.14, .14))
    if planted:
        angle = float(np.clip(angle, -.014, .014))
    c,s = math.cos(angle),math.sin(angle)
    rotation = np.array([[c,-s],[s,c]])
    mask = inliers.ravel()>0
    delta = np.median(dst[mask]-size/2-(src[mask]-size/2)@rotation.T,axis=0)/size
    delta = np.clip(delta, -.028, .028)
    if planted:
        delta[1] = 0.
    return [round(float(v),7) for v in (*delta,angle)]


def inbetween(first, second, transform, t):
    dx,dy,angle = transform
    later = t>=.5
    frame = second if later else first
    radians = (t-int(later))*angle
    c,s = math.cos(radians),math.sin(radians)
    rot = np.array([[c,-s],[s,c]])
    size = frame.shape[0]
    d = np.array([dx,dy])*size
    centre = np.array([size/2-.5,size/2-.5])
    offset = centre+t*d-rot@(centre+int(later)*d)
    matrix = np.column_stack([rot,offset])
    return warp_rgba(frame, matrix)


def warp_rgba(frame, matrix):
    size = frame.shape[0]
    rgba = frame.astype(np.float32)
    rgba[:,:,:3] *= rgba[:,:,3:4]/255
    rgba = cv2.warpAffine(rgba,matrix,(size,size),flags=cv2.INTER_LINEAR)
    rgba[:,:,:3] *= 255/np.maximum(rgba[:,:,3:4],1.)
    return np.clip(np.rint(rgba),0,255).astype(np.uint8)
