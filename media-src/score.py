import cv2, sys, json, numpy as np
res={}
for n in "burn bike abs-bracos gap gluteo-abs hibrido hiit pump step treino-funcional trx zumba".split():
    cap=cv2.VideoCapture(f"/home/claude/media/originals/{n}.mp4"); fps=cap.get(5); i=0; sc=[]
    prev=None
    while True:
        ok,f=cap.read()
        if not ok: break
        if i%3==0:
            g=cv2.cvtColor(f,cv2.COLOR_BGR2GRAY); h=g.shape[0]
            roi=g[int(h*.22):int(h*.95)]
            sharp=cv2.Laplacian(roi,cv2.CV_64F).var(); bright=roi.mean()
            motion=0 if prev is None else float(np.abs(roi.astype(int)-prev.astype(int)).mean())
            prev=roi
            sc.append((i/fps, sharp, bright, motion))
        i+=1
    a=np.array(sc); s=a[:,1]/a[:,1].max()
    # penalise very dark frames and big motion (blur)
    score=s*np.clip(a[:,2]/70,0.3,1)*(1/(1+a[:,3]/15))
    order=np.argsort(-score); picks=[]
    for k in order:
        t=a[k,0]
        if all(abs(t-p)>max(1.0,a[-1,0]/8) for p in picks): picks.append(t)
        if len(picks)==6: break
    res[n]=sorted(round(p,2) for p in picks)
    print(n, res[n], "brilho médio %.0f"%a[:,2].mean())
json.dump(res,open("/home/claude/media/work/picks.json","w"))
