import cv2, numpy as np, subprocess, json, os, sys
O = "/home/claude/media"
sr = cv2.dnn_superres.DnnSuperResImpl_create()
sr.readModel(f"{O}/work/EDSR_x2.pb"); sr.setModel("edsr", 2)

# (vídeo, segundo, y do recorte 4:3 em px do original, x opcional, perfil)
# perfil: wb (0..1 força do equilíbrio de brancos), clahe (0 = sem), gamma (<1 aclara), dn (redução de ruído), sat
SEL = {
 "bike":             dict(t=3.30, y=230, wb=.3, clahe=0,   gamma=1.0,  dn=3, sat=1.05),
 "treino-funcional": dict(t=5.30, y=540, wb=.2, clahe=1.2, gamma=0.95, dn=3, sat=1.08),
 "hibrido":          dict(t=8.90, y=600, wb=.3, clahe=1.2, gamma=0.95, dn=3, sat=1.05),
 "step":             dict(t=1.10, y=560, wb=.25,clahe=1.6, gamma=0.9,  dn=4, sat=1.0),
 "zumba":            dict(t=3.30, y=500, wb=.3, clahe=1.8, gamma=0.85, dn=5, sat=1.0),
 "trx":              dict(t=2.99, y=220, wb=.2, clahe=1.6, gamma=0.85, dn=5, sat=1.0),
 "hiit":             dict(t=2.70, y=380, wb=.2, clahe=2.0, gamma=0.8,  dn=6, sat=1.0),
 "gap":              dict(t=5.50, y=560, wb=.15,clahe=2.0, gamma=0.8,  dn=7, sat=0.95),
 "burn":             dict(t=0.00, y=290, wb=.3, clahe=1.4, gamma=0.95, dn=5, sat=1.0),
 "gluteo-abs":       dict(t=2.90, y=330, wb=.25,clahe=1.4, gamma=0.95, dn=5, sat=1.0),
 "pump":             dict(t=1.90, y=280, wb=.1, clahe=2.2, gamma=0.75, dn=8, sat=0.9),
 "abs-bracos":       dict(t=9.90, y=480, wb=.1, clahe=2.2, gamma=0.75, dn=8, sat=0.95),
}

def frame(n, t):
    p = f"{O}/stills/{n}_orig.png"
    subprocess.run(["ffmpeg","-v","error","-y","-ss",str(t),"-i",f"{O}/originals/{n}.mp4","-frames:v","1",p], check=True)
    return cv2.imread(p)

def correct(im, c):
    im = cv2.fastNlMeansDenoisingColored(im, None, c["dn"], c["dn"], 5, 15) if c["dn"] else im
    f = im.astype(np.float32)
    if c["wb"]:
        m = f.reshape(-1,3).mean(0); g = m.mean(); f = f * (1 + c["wb"] * (g / m - 1))
    f = np.clip(f, 0, 255).astype(np.uint8)
    if c["clahe"]:
        lab = cv2.cvtColor(f, cv2.COLOR_BGR2LAB); l, a, b = cv2.split(lab)
        l = cv2.createCLAHE(clipLimit=c["clahe"], tileGridSize=(6,6)).apply(l)
        f = cv2.cvtColor(cv2.merge([l,a,b]), cv2.COLOR_LAB2BGR)
    if c["gamma"] != 1:
        lut = np.array([((i/255.0)**c["gamma"])*255 for i in range(256)]).astype(np.uint8); f = cv2.LUT(f, lut)
    if c["sat"] != 1:
        hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV).astype(np.float32); hsv[...,1] = np.clip(hsv[...,1]*c["sat"],0,255); f = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
    return f

def sharpen(im, amt=0.35):
    blur = cv2.GaussianBlur(im, (0,0), 1.2); return cv2.addWeighted(im, 1+amt, blur, -amt, 0)

report = {}
for n, c in SEL.items():
    im = frame(n, c["t"]); H, W = im.shape[:2]
    low = W < 700
    fixed = correct(im, c)
    # recorte 4:3 (largura total)
    ch = int(round(W*3/4)); y = min(max(0, int(c["y"]*W/720) if False else c["y"]), H-ch)
    crop_o = im[y:y+ch, 0:W]; crop = fixed[y:y+ch, 0:W]
    if low:
        up = sr.upsample(crop)                      # EDSR x2 (IA)
        bic = cv2.resize(crop, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
        cv2.imwrite(f"{O}/stills/{n}_C_bicubic.png", bic)
        crop = up
    crop = sharpen(crop, 0.25 if low else 0.35)
    cv2.imwrite(f"{O}/masters/{n}.png", crop)
    cv2.imwrite(f"{O}/stills/{n}_A_orig.png", crop_o)
    # comparação A | D
    a = cv2.resize(crop_o, (crop.shape[1], crop.shape[0]), interpolation=cv2.INTER_NEAREST if low else cv2.INTER_AREA)
    cmp = np.hstack([a, np.full((crop.shape[0], 8, 3), 255, np.uint8), crop])
    cmp = cv2.resize(cmp, (1200, int(cmp.shape[0]*1200/cmp.shape[1])), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{O}/contact-sheets/{n}_antes_depois.jpg", cmp, [cv2.IMWRITE_JPEG_QUALITY, 85])
    report[n] = dict(src=f"{W}x{H}", t=c["t"], crop=f"{W}x{ch}@y{y}", out=f"{crop.shape[1]}x{crop.shape[0]}", upscale="EDSR x2" if low else "não")
    print(n, report[n])
json.dump(report, open(f"{O}/work/stills_report.json","w"), indent=1)
