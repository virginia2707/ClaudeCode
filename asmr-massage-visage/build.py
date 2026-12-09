#!/usr/bin/env python3
"""Génère la vidéo-scénario ASMR « Massage du visage » (animation + piste audio de guidage).

Dépendances : numpy, Pillow, ffmpeg.   Usage : python3 build.py [sortie.mp4]
"""
import math, subprocess, sys, wave, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H, FPS, SR = 1280, 720, 30, 44100
OUT = sys.argv[1] if len(sys.argv) > 1 else "massage_visage_asmr_scenario.mp4"
HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.environ.get("TMPDIR_BUILD", HERE)
FD = "/usr/share/fonts/opentype/inter/Inter-%s.otf"
F = lambda w, s: ImageFont.truetype(FD % w, s)

CX, CY = 330, 330          # centre du visage à l'écran
STROKE_START = 1.2         # début des gestes dans chaque scène (s)

# ---------------------------------------------------------------- scénario
SCENES = [
    dict(kind="title", dur=6, title="Massage du visage",
         sub="Scénario ASMR · animation guide",
         info="8 gestes · environ 1 min 30"),
    dict(kind="rub", dur=8, title="Préparation",
         geste="Réchauffer l'huile entre les paumes, puis les poser doucement.",
         pression="Aucune", son="Frottement lent des paumes, huile qui crépite à peine.", period=3.0),
    dict(kind="front", dur=10, title="Le front",
         geste="Du centre du front vers les tempes, doigts bien à plat.",
         pression="Légère", son="Glissement long et régulier, souffle calme.", period=3.0),
    dict(kind="yeux", dur=10, title="Le contour des yeux",
         geste="Petits cercles de l'annulaire autour de l'orbite.",
         pression="Très douce", son="Frôlement fin, presque inaudible.", period=3.0),
    dict(kind="pommettes", dur=10, title="Les pommettes",
         geste="Du côté du nez vers les oreilles, en glissant.",
         pression="Moyenne", son="Glissements amples, balayage gauche / droite.", period=3.0),
    dict(kind="machoire", dur=10, title="La mâchoire",
         geste="Du menton vers l'oreille, avec les phalanges.",
         pression="Ferme", son="Friction ronde et grave.", period=3.0),
    dict(kind="taps", dur=10, title="Les tapotements",
         geste="Tapotements rapides du bout des doigts sur les joues.",
         pression="Légère", son="Pluie fine de tapotements, alternés gauche / droite.", period=0.5),
    dict(kind="cou", dur=10, title="Le cou",
         geste="Du bas du cou vers la mâchoire, mouvements ascendants.",
         pression="Moyenne", son="Longs glissements, respiration lente.", period=3.0),
    dict(kind="temples", dur=10, title="Final : les tempes",
         geste="Cercles lents sur les tempes, puis mains posées.",
         pression="Douce", son="Souffle, bourdonnement doux, fondu final.", period=4.0),
    dict(kind="outro", dur=6, title="Fin",
         sub="Ajoutez vos audios ASMR sur cette base", info="Les repères sonores sont des guides"),
]
starts, t = [], 0.0
for s in SCENES:
    s["t0"] = t; t += s["dur"]
TOTAL = t
NF = int(TOTAL * FPS)

# ---------------------------------------------------------------- utilitaires
clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
smooth = lambda x: (lambda c: c * c * (3 - 2 * c))(clamp(x))
ease = lambda x: 0.5 - 0.5 * math.cos(math.pi * clamp(x))

def lerp_path(pts, s):
    """Interpolation linéaire le long d'une polyligne, s dans [0,1]."""
    segs = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    tot = sum(segs); d = s * tot
    for i, l in enumerate(segs):
        if d <= l or i == len(segs) - 1:
            k = d / l if l else 0
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k,
                    pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k)
        d -= l

PATHS = {
    "front": [(8, -125), (60, -140), (125, -120), (146, -85)],
    "pommettes": [(22, 40), (80, 55), (125, 40), (150, 20)],
    "machoire": [(10, 185), (65, 165), (120, 110), (148, 45)],
    "cou": [(48, 300), (52, 255), (56, 215)],
}
TAP_POINTS = [(60, 50), (95, 90), (65, 125), (105, 30), (80, 70), (115, 105)]

def hands(scene, tl):
    """Retourne une liste de (x, y, alpha, pulse) pour les deux mains (coords relatives)."""
    kind = scene["kind"]; P = scene["period"] if "period" in scene else 3.0
    if tl < STROKE_START: return []
    a = tl - STROKE_START
    out = []
    for side in (-1, 1):
        if kind == "rub":
            u = (a % P) / P
            x = side * (34 + 6 * math.sin(2 * math.pi * u))
            y = 265 + side * 20 * math.sin(2 * math.pi * 4 * u)
            out.append((x, y, smooth(a / 0.6), 0))
        elif kind in PATHS:
            u = (a % P) / P
            s = clamp(u / 0.72)
            al = smooth(s / 0.12) * (1 - smooth((s - 0.85) / 0.15)) if u < 0.72 else 0
            x, y = lerp_path(PATHS[kind], ease(s))
            out.append((side * x, y, al, 0))
        elif kind == "yeux":
            u = (a % P) / P
            s = clamp(u / 0.8)
            ang = -math.pi / 2 - 2 * math.pi * ease(s) * 1.0
            x = 60 + 42 * math.cos(ang); y = -42 + 30 * math.sin(ang)
            al = smooth(s / 0.1) * (1 - smooth((s - 0.9) / 0.1)) if u < 0.8 else 0
            out.append((side * x, y, al, 0))
        elif kind == "taps":
            n = int(a / P); ph = (a % P) / P
            idx = (n + (0 if side < 0 else 3)) % len(TAP_POINTS)
            x, y = TAP_POINTS[idx]
            pulse = math.exp(-ph * 6)
            out.append((side * x, y - 10 * pulse, 1.0, pulse))
        elif kind == "temples":
            u = (a % P) / P
            ang = 2 * math.pi * u * (1 if side > 0 else -1) - math.pi / 2
            x = 138 + 20 * math.cos(ang); y = -70 + 20 * math.sin(ang)
            out.append((side * x, y, smooth(a / 0.8), 0.5 + 0.5 * math.sin(2 * math.pi * u)))
    return out

# ---------------------------------------------------------------- décor statique
def gradient():
    y = np.linspace(0, 1, H)[:, None, None]; x = np.linspace(0, 1, W)[None, :, None]
    c1 = np.array([38, 22, 46]); c2 = np.array([74, 40, 66]); c3 = np.array([22, 16, 36])
    g = c1 * (1 - y) + c3 * y
    g = g + (c2 - g) * np.exp(-(((x - 0.26) / 0.30) ** 2 + ((y - 0.45) / 0.55) ** 2))
    return g

def face_layer():
    S = 2
    im = Image.new("RGBA", (W * S, H * S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    line = (238, 200, 190, 235); soft = (238, 200, 190, 120)
    def P(x, y): return ((CX + x) * S, (CY + y) * S)
    # contour
    pts = []
    for i in range(0, 361, 2):
        a = math.radians(i); yy = 200 * math.sin(a)
        taper = 1 - 0.30 * max(0, yy / 200) ** 2.2
        pts.append(P(150 * math.cos(a) * taper, yy))
    d.line(pts + [pts[0]], fill=line, width=5 * S, joint="curve")
    # cou + épaules
    for sg in (-1, 1):
        d.line([P(sg * 78, 178), P(sg * 70, 265), P(sg * 66, 330)], fill=soft, width=4 * S)
        d.arc([*P(sg * 66 - 190 if sg < 0 else 66, 300), *P(sg * 66 + (0 if sg < 0 else 190), 480)],
              start=200 if sg < 0 else 270, end=270 if sg < 0 else 340, fill=soft, width=4 * S)
        # oreilles
        d.arc([*P(sg * 150 - 14, -30), *P(sg * 150 + 14, 60)],
              start=-90 if sg > 0 else 90, end=90 if sg > 0 else 270, fill=soft, width=4 * S)
        # sourcils
        d.arc([*P(sg * 60 - 38, -108), *P(sg * 60 + 38, -66)], start=200, end=340, fill=line, width=4 * S)
        # yeux fermés + cils
        d.arc([*P(sg * 60 - 30, -62), *P(sg * 60 + 30, -22)], start=20, end=160, fill=line, width=4 * S)
        for k in range(-2, 3):
            xx = sg * 60 + k * 11; d.line([P(xx, -36 + abs(k)), P(xx + k * 2, -26 + abs(k))], fill=soft, width=3 * S)
    # nez
    d.line([P(-4, -20), P(-8, 48), P(0, 56), P(12, 48)], fill=soft, width=4 * S, joint="curve")
    # bouche
    d.arc([*P(-34, 100), *P(0, 126)], start=180, end=360, fill=line, width=4 * S)
    d.arc([*P(0, 100), *P(34, 126)], start=180, end=360, fill=line, width=4 * S)
    d.arc([*P(-34, 108), *P(34, 148)], start=10, end=170, fill=line, width=4 * S)
    return im.resize((W, H), Image.LANCZOS)

def text_layers():
    """Pré-rend les textes de chaque scène : liste de (layer_rgba_np, x, y, retard_apparition)."""
    out = []
    for sc in SCENES:
        L = []
        def add(txt_lines, font, color, x, y, delay, spacing=8, center=False):
            hgt = sum(font.size + spacing for _ in txt_lines) + 10
            im = Image.new("RGBA", (1000 if center else 640, hgt), (0, 0, 0, 0)); dr = ImageDraw.Draw(im)
            yy = 0
            for ln in txt_lines:
                if center: dr.text((500, yy), ln, font=font, fill=color, anchor="ma")
                else: dr.text((0, yy), ln, font=font, fill=color)
                yy += font.size + spacing
            L.append((np.asarray(im).astype(np.float32), x, y, delay))
        def wrap(txt, font, width):
            words, lines, cur = txt.split(), [], ""
            tmp = ImageDraw.Draw(Image.new("RGB", (10, 10)))
            for w in words:
                t = (cur + " " + w).strip()
                if tmp.textlength(t, font=font) <= width: cur = t
                else: lines.append(cur); cur = w
            lines.append(cur); return lines
        gold = (244, 214, 170, 255); white = (248, 240, 238, 255); dim = (200, 175, 190, 255)
        if sc["kind"] in ("title", "outro"):
            f1, f2, f3 = F("Light", 72), F("Regular", 30), F("Regular", 22)
            add([sc["title"]], f1, white, 0, 0, 0.3, center=True)
            add(wrap(sc["sub"], f2, 900), f2, gold, 0, 0, 0.9, center=True)
            add([sc["info"]], f3, dim, 0, 0, 1.5, center=True)
        else:
            n = SCENES.index(sc)
            add([f"ÉTAPE {n} / 8"], F("Medium", 20), gold, 700, 140, 0.2)
            add(wrap(sc["title"], F("SemiBold", 46), 520), F("SemiBold", 46), white, 700, 176, 0.4)
            y = 270
            for lab, key, delay in (("GESTE", "geste", 0.9), ("PRESSION", "pression", 1.3),
                                    ("SON ASMR À AJOUTER", "son", 1.7)):
                add([lab], F("Medium", 16), gold, 700, y, delay)
                ls = wrap(sc[key], F("Light", 24), 520)
                add(ls, F("Light", 24), white, 700, y + 24, delay + 0.1, spacing=6)
                y += 24 + len(ls) * 30 + 26
        out.append(L)
    return out

# ---------------------------------------------------------------- rendu image
def blend(base, layer, x, y, alpha):
    h, w = layer.shape[:2]
    x0, y0 = int(x), int(y)
    x1, y1 = min(W, x0 + w), min(H, y0 + h)
    if x1 <= x0 or y1 <= y0: return
    lay = layer[:y1 - y0, :x1 - x0]
    a = (lay[..., 3:4] / 255.0) * alpha
    base[y0:y1, x0:x1] = base[y0:y1, x0:x1] * (1 - a) + lay[..., :3] * a

def render():
    bg = gradient()
    face = face_layer(); face_np = np.asarray(face).astype(np.float32)
    tl_all = text_layers()
    # particules lentes (poussière de lumière)
    rng = np.random.default_rng(7)
    parts = rng.random((60, 4))
    ff = subprocess.Popen(
        ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
         "-r", str(FPS), "-i", "-", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
         "-pix_fmt", "yuv420p", os.path.join(TMP, "video_only.mp4")], stdin=subprocess.PIPE)
    REG = (0, 0, 660, H)  # zone du visage (pour le flou)
    for fi in range(NF):
        t = fi / FPS
        si = max(i for i, s in enumerate(SCENES) if s["t0"] <= t)
        sc = SCENES[si]; tl = t - sc["t0"]
        fade = smooth(tl / 0.6) * (1 - smooth((tl - (sc["dur"] - 0.6)) / 0.6))
        frame = bg.copy()
        # particules
        pl = Image.new("RGBA", (W, H), (0, 0, 0, 0)); pd = ImageDraw.Draw(pl)
        for px, py, ps, pp in parts:
            x = (px * W + 12 * math.sin(t * 0.3 + pp * 6)) % W
            y = (py * H - t * (6 + ps * 10)) % H
            r = 1 + ps * 2.2
            pd.ellipse([x - r, y - r, x + r, y + r], fill=(255, 225, 205, int(50 + 60 * ps)))
        blend(frame, np.asarray(pl).astype(np.float32), 0, 0, 0.55)
        # visage
        if sc["kind"] not in ("title", "outro"):
            blend(frame, face_np, 0, 0, fade)
        else:
            blend(frame, face_np, 0, 0, 0.0)
        # mains
        if sc["kind"] not in ("title", "outro"):
            hs = hands(sc, tl)
            if hs:
                gl = Image.new("RGBA", (660, H), (0, 0, 0, 0)); gd = ImageDraw.Draw(gl)
                cr = Image.new("RGBA", (660, H), (0, 0, 0, 0)); cd = ImageDraw.Draw(cr)
                for (x, y, al, pulse) in hs:
                    if al <= 0.01: continue
                    # traînée
                    for k in range(14, -1, -1):
                        hh = hands(sc, tl - k * 0.035)
                        if not hh: continue
                        # même index de main
                        hx, hy, hal, _ = hh[hs.index((x, y, al, pulse))] if len(hh) == len(hs) else (x, y, al, 0)
                        rr = 22 - k * 0.8 + 10 * pulse
                        gd.ellipse([CX + hx - rr, CY + hy - rr, CX + hx + rr, CY + hy + rr],
                                   fill=(255, 190, 170, int(95 * (1 - k / 15) * min(al, hal))))
                    rr = 11 + 8 * pulse
                    cd.ellipse([CX + x - rr, CY + y - rr, CX + x + rr, CY + y + rr],
                               fill=(255, 238, 225, int(255 * al)))
                    if sc["kind"] == "taps":
                        for q in (1, 2):
                            rq = 14 + q * 30 * (1 - pulse)
                            cd.ellipse([CX + x - rq, CY + y + 10 - rq, CX + x + rq, CY + y + 10 + rq],
                                       outline=(255, 215, 195, int(150 * pulse * fade)), width=2)
                gl = gl.filter(ImageFilter.GaussianBlur(14))
                blend(frame, np.asarray(gl).astype(np.float32), 0, 0, fade)
                blend(frame, np.asarray(cr).astype(np.float32), 0, 0, fade)
        # textes
        if sc["kind"] in ("title", "outro"):
            ty = 250;
            for lay, x, y, dly in tl_all[si]:
                al = smooth((tl - dly) / 0.9) * (1 - smooth((tl - (sc["dur"] - 0.6)) / 0.6))
                blend(frame, lay, (W - 1000) // 2, ty, al)
                ty += lay.shape[0] + 14
        else:
            for lay, x, y, dly in tl_all[si]:
                al = smooth((tl - dly) / 0.7) * (1 - smooth((tl - (sc["dur"] - 0.5)) / 0.5))
                blend(frame, lay, x, y + 8 * (1 - smooth((tl - dly) / 0.7)), al)
        # barre de progression + chrono
        pr = t / TOTAL
        fi_img = Image.fromarray(np.clip(frame, 0, 255).astype(np.uint8))
        dr = ImageDraw.Draw(fi_img, "RGBA")
        dr.rounded_rectangle([60, 676, W - 60, 681], 3, fill=(255, 255, 255, 40))
        dr.rounded_rectangle([60, 676, 60 + (W - 120) * pr, 681], 3, fill=(244, 214, 170, 230))
        m, s_ = divmod(int(t), 60)
        dr.text((W - 60, 650), f"{m}:{s_:02d} / {int(TOTAL)//60}:{int(TOTAL)%60:02d}", font=F("Regular", 16),
                fill=(200, 175, 190, 230), anchor="rs")
        ff.stdin.write(fi_img.tobytes())
        if fi % 300 == 0: print(f"frame {fi}/{NF}", flush=True)
    ff.stdin.close(); ff.wait()

# ---------------------------------------------------------------- audio
def lowpass(x, n):
    k = np.ones(n) / n
    return np.convolve(x, k, mode="same")

def audio():
    n = int(TOTAL * SR); tt = np.arange(n) / SR
    rng = np.random.default_rng(3)
    L = np.zeros(n); R = np.zeros(n)
    # nappe : accord La mineur ouvert, très lent
    for f, g, ph in ((110, .5, 0), (164.81, .4, 1), (220, .35, 2), (277.18, .25, 3), (329.63, .18, 4)):
        for ch, det in ((L, 0.998), (R, 1.002)):
            ch += g * np.sin(2 * np.pi * f * det * tt + ph) * (0.7 + 0.3 * np.sin(2 * np.pi * (0.05 + 0.01 * ph) * tt))
    pad = 0.045
    L *= pad; R *= pad
    # souffle de pièce
    for ch in (L, R):
        nz = lowpass(rng.standard_normal(n), 60); nz /= np.abs(nz).max()
        ch += nz * 0.05 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.12 * tt))

    def noise(dur, lo, hi):
        m = int(dur * SR); x = rng.standard_normal(m)
        return (lowpass(x, lo) - lowpass(x, hi))
    def add(ch, sig, t0, gain):
        i = int(t0 * SR); j = min(n, i + len(sig))
        if i < n: ch[i:j] += sig[:j - i] * gain

    def chime(t0, f, gain=0.18):
        d = 3.2; x = np.arange(int(d * SR)) / SR
        s = sum(a * np.sin(2 * np.pi * f * m * x) * np.exp(-x * dec) for m, a, dec in ((1, 1, 1.3), (2.01, .3, 2.2), (3.02, .12, 3.5)))
        s *= np.minimum(1, x / 0.005)
        add(L, s, t0, gain); add(R, s, t0 + 0.012, gain)

    for i, sc in enumerate(SCENES):
        t0 = sc["t0"]
        chime(t0 + 0.15, 880 if i else 659.25)
        k = sc["kind"]
        if k in ("title", "outro"): continue
        P = sc["period"]; a0 = t0 + STROKE_START
        end = t0 + sc["dur"] - 0.6
        if k == "taps":
            tt_ = a0
            idx = 0
            while tt_ < end:
                x = np.arange(int(0.12 * SR)) / SR
                thump = np.sin(2 * np.pi * (150 - 250 * x) * x) * np.exp(-x * 45) + 0.25 * noise(0.12, 4, 40)[:len(x)] * np.exp(-x * 60)
                add(L if idx % 2 == 0 else R, thump, tt_, 0.35)
                tt_ += P / 1.0 / 1.0 * 0.5; idx += 1
        elif k == "rub":
            d = end - a0
            x = noise(d, 3, 18); x /= np.abs(x).max() + 1e-9
            tm = np.arange(len(x)) / SR
            am = (0.5 + 0.5 * np.sin(2 * np.pi * (4 / P) * tm)) ** 1.2
            env = np.minimum(1, tm / 0.6) * np.minimum(1, (d - tm) / 0.6)
            add(L, x * am * env, a0, 0.16)
            y = noise(d, 3, 18); y /= np.abs(y).max() + 1e-9
            add(R, y * (0.5 + 0.5 * np.sin(2 * np.pi * (4 / P) * tm + 1.6)) ** 1.2 * env, a0, 0.16)
        elif k == "temples":
            d = end - a0; tm = np.arange(int(d * SR)) / SR
            hum = (np.sin(2 * np.pi * 174.6 * tm) + 0.5 * np.sin(2 * np.pi * 261.6 * tm)) * 0.05
            sw = (0.5 - 0.5 * np.cos(2 * np.pi * tm / P)) * np.minimum(1, tm / 1.0) * np.minimum(1, (d - tm) / 1.5)
            add(L, hum * sw, a0, 1.0); add(R, hum * sw, a0, 1.0)
            for c in range(int(d // P)):
                for ch in (L, R):
                    x = noise(P * 0.9, 6, 40); x /= np.abs(x).max() + 1e-9
                    e = np.sin(np.pi * np.arange(len(x)) / len(x)) ** 2
                    add(ch, x * e, a0 + c * P, 0.07)
        else:
            c = 0
            while a0 + c * P + 0.72 * P < end:
                dur = 0.72 * P
                for ch, pan in ((L, 1 if k != "pommettes" else 1.0), (R, 1.0)):
                    x = noise(dur, 5 if k != "machoire" else 12, 40); x /= np.abs(x).max() + 1e-9
                    e = np.sin(np.pi * np.arange(len(x)) / len(x)) ** 2
                    lvl = {"front": .13, "yeux": .06, "pommettes": .15, "machoire": .17, "cou": .14}[k]
                    add(ch, x * e, a0 + c * P, lvl * pan)
                c += 1
    # fondus
    env = np.minimum(1, tt / 2.0) * np.minimum(1, (TOTAL - tt) / 3.0)
    L *= env; R *= env
    pk = max(np.abs(L).max(), np.abs(R).max()); g = 0.85 / pk
    st = (np.stack([L, R], 1) * g * 32767).astype(np.int16)
    p = os.path.join(TMP, "audio.wav")
    with wave.open(p, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(st.tobytes())

def timeline_md():
    lines = ["# Scénario ASMR · Massage du visage", "",
             f"Durée totale : {int(TOTAL)//60} min {int(TOTAL)%60:02d} s · {W}x{H} · {FPS} i/s", "",
             "| Début | Fin | Étape | Geste | Pression | Son ASMR à ajouter |", "|---|---|---|---|---|---|"]
    fmt = lambda x: f"{int(x)//60}:{int(x)%60:02d}"
    for s in SCENES:
        if s["kind"] in ("title", "outro"):
            lines.append(f"| {fmt(s['t0'])} | {fmt(s['t0']+s['dur'])} | {s['title']} | {s.get('sub','')} | – | – |")
        else:
            lines.append(f"| {fmt(s['t0'])} | {fmt(s['t0']+s['dur'])} | {s['title']} | {s['geste']} | {s['pression']} | {s['son']} |")
    open(os.path.join(HERE, "scenario_timecodes.md"), "w", encoding="utf-8").write("\n".join(lines) + "\n")

if __name__ == "__main__":
    audio(); timeline_md(); render()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", os.path.join(TMP, "video_only.mp4"),
                    "-i", os.path.join(TMP, "audio.wav"), "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                    "-shortest", "-movflags", "+faststart", OUT], check=True)
    print("OK", OUT)
