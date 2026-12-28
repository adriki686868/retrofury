"""Fabrique les sons d'effets du jeu (assets/sfx/) à partir d'enregistrements libres (CC0 / CC-BY).
Usage : python3 -I tools/sfx/build_sfx.py <dossier des fichiers bruts> <dossier de sortie>
Sources : voir SFX_CREDITS dans src/shared/credits.js."""
import sys, os, glob, numpy as np, scipy.io.wavfile as wf, scipy.signal as ss
RAW, OUT = sys.argv[1], sys.argv[2]
SR = 32000
os.makedirs(OUT, exist_ok=True)

def load(pat):
    p = glob.glob(os.path.join(RAW, '**', pat), recursive=True)
    assert p, pat
    p = p[0]
    if not p.endswith('.wav'):
        tmp = '/tmp/_sfx_tmp.wav'; os.system(f'ffmpeg -v 0 -y -i "{p}" -ac 1 -ar {SR} {tmp}'); p = tmp
    sr, x = wf.read(p); x = x.astype(np.float64)
    if x.ndim > 1: x = x.mean(1)
    x /= 32768 if np.abs(x).max() > 2 else 1
    if sr != SR: x = ss.resample_poly(x, SR, sr)
    return x
def seg(x, a, b): return x[int(a * SR):int(b * SR)].copy()
def hp(x, f, o=2): return ss.sosfiltfilt(ss.butter(o, f, 'high', fs=SR, output='sos'), x)
def lp(x, f, o=2): return ss.sosfiltfilt(ss.butter(o, f, 'low', fs=SR, output='sos'), x)
def rms(x): return np.sqrt(np.mean(x ** 2) + 1e-12)
def norm_rms(x, db): return x * (10 ** (db / 20) / rms(x))
def norm_peak(x, db=-1): return x * (10 ** (db / 20) / (np.abs(x).max() + 1e-12))
def fade(x, a=0.003, b=0.02):
    x = x.copy(); na, nb = int(a * SR), int(b * SR)
    if na: x[:na] *= np.linspace(0, 1, na)
    if nb: x[-nb:] *= np.linspace(1, 0, nb) ** 2
    return x
def save(name, x):
    x = np.clip(x, -1, 1); wf.write(os.path.join(OUT, name + '.wav'), SR, (x * 32767).astype(np.int16))
    print(f'{name:14s} {len(x)/SR:5.2f}s  rms {20*np.log10(rms(x)):6.1f} dB  peak {20*np.log10(np.abs(x).max()):5.1f} dB')

def loopify(x, xf=0.12):
    """Boucle sans clic : la fin se fond dans le début."""
    n = int(xf * SR); a, b = x[:n], x[-n:]; w = np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    y = x[n:].copy(); y[-n:] = b * (1 - w) + a * w
    return y

# ---------- Crissements de pneus (boucle) ----------
s1 = hp(load('*Screeching tires 1*'), 300); s2 = hp(load('*Screeching tires 2*'), 300)
a, b = seg(s1, 0.25, 1.65), seg(s2, 0.35, 1.75)
a, b = norm_rms(a, -18), norm_rms(b, -18); n = int(0.1 * SR); w = np.linspace(0, 1, n)
sk = np.concatenate([a[:-n], a[-n:] * (1 - w) + b[:n] * w, b[n:]])
save('skid', norm_rms(loopify(sk, 0.15), -16))

# ---------- Chocs (assemblages de couches Kenney + pack métal) ----------
K = lambda n: load(f'{n}.ogg')
rng = np.random.default_rng(7)
def stack(layers, length):
    out = np.zeros(int(length * SR))
    for x, g, d in layers:
        i = int(d * SR); x = x[:len(out) - i]; out[i:i + len(x)] += x * g
    return fade(norm_peak(out, -1.5), 0.001, 0.08)
for i in range(4):
    save(f'crash_heavy{i}', stack([(lp(K(f'impactPunch_heavy_00{i}'), 900), 0.9, 0), (K(f'impactPlate_heavy_00{i}'), 0.8, 0.004),
        (K(f'impactMetal_heavy_00{(i + 2) % 5}'), 0.7, 0.012), (K(f'metal_hit_0{i + 1}'), 0.35, 0.03), (K(f'impactMetal_light_00{(i + 1) % 5}'), 0.3, 0.09 + 0.03 * i)], 0.9))
    save(f'crash_med{i}', stack([(lp(K(f'impactPunch_medium_00{i}'), 1200), 0.7, 0), (K(f'impactPlate_medium_00{i}'), 0.75, 0.003),
        (K(f'impactMetal_medium_00{i}'), 0.6, 0.008)], 0.7))
    save(f'crash_light{i}', stack([(K(f'impactMetal_light_00{i}'), 0.8, 0), (K(f'impactTin_medium_00{i}'), 0.5, 0.004),
        (lp(K(f'impactSoft_medium_00{i % 3}'), 800), 0.5, 0)], 0.5))
# Grains de tôle qui frotte (joués en rafale pendant un frottement)
gr = []
for nm in ['impactMetal_light_000', 'impactMetal_light_002', 'impactTin_medium_001', 'impactTin_medium_003', 'metal_sheet_01', 'metal_sheet_03', 'metal_sheet_05', 'impactPlate_light_002']:
    g = fade(hp(K(nm)[:int(0.14 * SR)], 400), 0.001, 0.06); gr.append(norm_peak(g, -3))
slot = int(0.15 * SR); sprite = np.zeros(slot * len(gr))
for i, g in enumerate(gr): sprite[i * slot:i * slot + len(g)] = g
save('scrape_grains', sprite)
