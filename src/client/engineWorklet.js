// Moteur du jeu (AudioWorklet). Deux façons de sonner :
// 1. banque : moteur simulé à l'avance (cylindres, soupapes, ondes dans l'échappement : tools/sfx/engine_bank.cpp), relu cycle
//    par cycle à la phase exacte du vilebrequin, en fondu entre les régimes voisins et entre gaz ouverts et gaz coupés ;
// 2. synthèse directe, ci-dessous : l'électrique, et les autres moteurs tant que leur banque n'est pas chargée.
// Synthèse « cylindre par cylindre » :
// Chaque explosion envoie une impulsion de pression dans la ligne d'échappement de sa rangée de cylindres
// (tubes résonants de longueurs différentes, comme un vrai collecteur), puis silencieux, caisse, admission,
// bruits mécaniques, turbo et soupape de décharge, pétarades au lever de pied, cliquetis du diesel.
// Le régime réel (tr/min) et la charge (gaz) arrivent du jeu à chaque image par port.postMessage.
/* global sampleRate, registerProcessor, AudioWorkletProcessor */
const TAU = Math.PI * 2;

class BQ {
  constructor() { this.b0 = 1; this.b1 = 0; this.b2 = 0; this.a1 = 0; this.a2 = 0; this.z1 = 0; this.z2 = 0; }
  set(type, f, q) {
    f = Math.max(10, Math.min(f, sampleRate * 0.45));
    const w = TAU * f / sampleRate, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), a0 = 1 + al;
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = -2 * c / a0; this.a2 = (1 - al) / a0;
    return this;
  }
  run(x) { const y = this.b0 * x + this.z1; this.z1 = this.b1 * x - this.a1 * y + this.z2; this.z2 = this.b2 * x - this.a2 * y; return y; }
}

/** Tube d'échappement : guide d'onde (retard + réflexion amortie à l'extrémité ouverte). */
class Pipe {
  constructor() { this.buf = new Float32Array(4096); this.w = 0; this.d = 100; this.r = -0.5; this.lp = 0; this.damp = 0.35; }
  run(x) {
    const b = this.buf, n = b.length, p = this.w - this.d, i = Math.floor(p), fr = p - i;
    const a = b[(i + n) & (n - 1)], c = b[(i + 1 + n) & (n - 1)];
    this.lp += (a + (c - a) * fr - this.lp) * this.damp; // l'extrémité absorbe les aigus
    const y = x + this.r * this.lp;
    b[this.w] = y; this.w = (this.w + 1) & (n - 1);
    return y;
  }
}

let seed = 22222;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const noise = () => rnd() * 2 - 1;

/** Banques reçues du jeu, communes à tous les moteurs : id -> { t: tables, n: régimes, pops, d: échantillons }. */
const BANKS = new Map();
const BANK_LEVEL = 0.19, POP_LEVEL = 0.75;
/** Lecture entre deux échantillons (cubique). */
function read(d, p) {
  const i = Math.floor(p), f = p - i, a = d[i > 0 ? i - 1 : 0], b = d[i], c = d[i + 1], e = d[i + 2];
  return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - e + f * (3 * (b - c) + e - a)));
}

class Engine extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.cfg = null; this.rpm = 800; this.rpmT = 800; this.load = 0; this.loadT = 0; this.gain = 0; this.gainT = 0;
    this.phase = 0; this.next = 0; this.cut = 0; this.spool = 0; this.bov = 0; this.prevLoad = 0; this.t = 0;
    this.pulses = [[], []]; this.pipes = [new Pipe(), new Pipe()]; this.ex = [0, 0];
    this.env = 0; this.mechE = 0; this.knockE = 0; this.popE = 0; this.motorPh = [0, 0, 0]; this.whPh = 0; this.trPh = 0;
    this.refl = new Float32Array(2048); this.rw = 0;
    this.f = { body: [], lp1: new BQ(), lp2: new BQ(), dc: new BQ().set('hp', 22, 0.7), intake: new BQ(), mech: new BQ().set('hp', 3500, 0.7),
      knock: new BQ().set('bp', 3300, 1.4), pop: new BQ().set('lp', 1800, 0.7), whoosh: new BQ().set('bp', 5200, 0.8), bov: new BQ().set('bp', 2600, 1.1), elec: new BQ() };
    this.bank = null; this.ph = 0; this.cutG = 1; this.lift = 9; this.wraps = 0; this.fade = 1; this.pops = []; this.lastPop = 0; this.warm = 1;
    this.port.onmessage = (e) => this.msg(e.data);
    if (options?.processorOptions) this.msg(options.processorOptions);
  }
  msg(m) {
    if (m.bank) { const { id, meta, data } = m.bank; BANKS.set(id, { t: meta.t, n: meta.t.length / 2, pops: meta.pops, d: data }); return; }
    if (m.cfg) {
      const c = m.cfg;
      this.cfg = c; this.bank = null;
      this.f.body = c.body.map(([f, q, g]) => ({ bq: new BQ().set('bp', f, q), g }));
      this.f.intake.set('bp', c.intakeF || 1700, 0.8);
      this.f.elec.set('lp', 9000, 0.7);
      c.pipes.forEach((ms, i) => { const p = this.pipes[i]; p.d = Math.max(8, Math.min(4000, ms * sampleRate / 1000)); p.r = c.refl; p.damp = c.damp ?? 0.35; });
      // déséquilibre propre à chaque cylindre : c'est lui qui donne le « grain » d'un moteur
      seed = c.seed || 1234; this.cylAmp = c.fire.map(() => 1 + (rnd() - 0.5) * 2 * (c.imbalance ?? 0.12));
      if (m.reset) { this.rpm = this.rpmT = c.idle; this.load = this.loadT = 0; this.spool = 0; this.next = 0; this.phase = 0; }
    }
    if (m.rpm != null) this.rpmT = m.rpm;
    if (m.load != null) this.loadT = m.load;
    if (m.gain != null) this.gainT = m.gain;
    if (m.pop) this.pop(m.pop);
    if (m.shift) { this.cut = 0.075; if (this.cfg && rnd() < this.cfg.crackle) this.pop(1.2); }
  }
  pop(a) {
    if (!this.bank) { this.popE = Math.max(this.popE, a); return; }
    if (this.pops.length >= 4 || this.t - this.lastPop < 0.03) return; // jamais deux claquements l'un sur l'autre
    const P = this.bank.pops; let k = Math.floor(rnd() * P.length); if (k === this.popK) k = (k + 1) % P.length;
    this.popK = k; this.lastPop = this.t;
    this.pops.push({ o: P[k][0], n: P[k][1], p: 0, v: 0.88 + rnd() * 0.24, a: a * (0.55 + 0.45 * rnd()) * POP_LEVEL });
  }
  useBank(B) {
    this.bank = B; this.warm = 0; this.ph = rnd(); this.fade = 1; this.pops = [];
    this.heads = B.t.map(() => ({ g: 0, on: false, c: 0, o: 0 })); // g = volume, c = cycle lu, o = cycle quitté (fondu)
  }
  /** Un bloc lu dans la banque : la phase du vilebrequin est commune à toutes les tables. */
  bankBlock(y, N) {
    const B = this.bank, H = this.heads, c = this.cfg, sr = sampleRate, d = B.d, n = B.n, pitch = c.pitch || 1;
    const x = Math.max(B.t[0][0], Math.min(B.t[n - 1][0], this.rpm / pitch));
    let i = 0; while (i < n - 2 && B.t[i + 1][0] < x) i++;
    const w = Math.max(0, Math.min(1, (x - B.t[i][0]) / (B.t[i + 1][0] - B.t[i][0])));
    const L = Math.sqrt(Math.max(0, this.cut > 0 ? 0 : this.load)); // le son s'ouvre dès le premier filet de gaz
    const act = [];
    for (let k = 0; k < H.length; k++) {
      const h = H[k], j = k % n, load = k >= n;
      const tg = (j === i ? 1 - w : j === i + 1 ? w : 0) * (load ? L : 1 - L);
      if (tg < 1e-4 && h.g < 1e-4) { h.on = false; h.g = 0; continue; }
      if (!h.on) { h.on = true; h.c = h.o = Math.floor(rnd() * B.t[k][3]); }
      h.dg = (tg - h.g) / N; act.push(k);
    }
    const kR = 1 - Math.exp(-1 / (sr * (this.rpmT < this.rpm ? 0.035 : 0.05))), kL = 1 - Math.exp(-1 / (sr * (this.cut > 0 ? 0.008 : 0.03)));
    const kC = 1 - Math.exp(-1 / (sr * 0.004)), df = 1 / (0.006 * sr);
    const rN = (this.rpm - c.idle) / (c.red - c.idle), lope = c.lope ? 1 + c.lope * Math.sin(TAU * 0.85 * this.t) * Math.max(0, 1 - rN * 3) * (1 - 0.7 * this.load) : 1;
    // pétarades au lever de pied : dans la seconde qui suit, à haut régime
    this.lift = this.loadT < 0.1 ? this.lift + N / sr : 0;
    if (this.lift > 0.06 && this.lift < 1.4 && rN > 0.35 && rnd() < c.crackle * 16 * rN * (1 - this.lift / 1.4) * N / sr) this.pop(0.35 + rnd() * 0.65);
    for (let s = 0; s < N; s++) {
      this.rpm += (this.rpmT - this.rpm) * kR; this.load += ((this.cut > 0 ? 0 : this.loadT) - this.load) * kL;
      if (this.cut > 0) this.cut -= 1 / sr;
      this.cutG += ((this.cut > 0 ? 0.45 : 1) - this.cutG) * kC;
      this.ph += this.rpm * lope / (120 * sr); // cycles de 2 tours
      if (this.ph >= 1) {
        // à chaque tour de cycle, on peut sauter à un autre cycle enregistré : le moteur ne se répète jamais
        this.ph -= 1; this.wraps++;
        const jump = this.wraps * 120 / this.rpm > 0.09; if (jump) this.wraps = 0;
        for (const k of act) {
          const h = H[k], K = B.t[k][3]; h.o = h.c + 1;
          h.c = jump || h.o >= K ? Math.floor(rnd() * K) : h.o;
        }
        this.fade = 0;
      }
      if (this.fade < 1) this.fade = Math.min(1, this.fade + df);
      let v = 0;
      for (const k of act) {
        const h = H[k], t = B.t[k]; h.g += h.dg;
        let a = read(d, t[4] + (h.c + this.ph) * t[2]);
        if (this.fade < 1 && h.o !== h.c && h.o <= t[3]) { const M = t[2], b = read(d, t[4] + Math.min((h.o + this.ph) * M, (t[3] + 1) * M - 3)); a = b + (a - b) * this.fade; }
        v += a * t[5] * h.g;
      }
      v *= BANK_LEVEL * this.cutG;
      for (let q = this.pops.length - 1; q >= 0; q--) {
        const p = this.pops[q], pos = p.p * p.v; p.p += 32000 / sr;
        if (pos >= p.n - 3) this.pops.splice(q, 1); else v += read(d, p.o + pos) * p.a;
      }
      if (this.warm < 1) { this.warm = Math.min(1, this.warm + 1 / (0.03 * sr)); v *= this.warm; }
      y[s] = v;
    }
  }
  fire(i) {
    const c = this.cfg, L = this.load, rpmN = (this.rpm - c.idle) / (c.red - c.idle);
    let A = (0.3 + 0.7 * L) * this.cylAmp[i] * (1 + (rnd() - 0.5) * c.rough * 0.5);
    if (this.cut > 0) A *= 0.12;
    // pétarades : gaz coupés à haut régime, du carburant brûle dans l'échappement
    if (L < 0.1 && rpmN > 0.35 && rnd() < c.crackle * 0.09 * rpmN) this.pop(0.6 + rnd() * 0.8);
    const W = Math.max(8, c.pulse * sampleRate / 1000 * Math.sqrt(Math.max(0.35, Math.min(2.2, 1500 / this.rpm))));
    const P = this.pulses[c.bank[i]];
    if (P.length < 6) P.push({ n: 0, W, A, nz: c.rough * (0.6 + 0.8 * (1 - L)) });
    this.mechE = Math.max(this.mechE, c.mech * (0.4 + rpmN));
    if (c.knock) this.knockE = Math.max(this.knockE, c.knock * (0.5 + 0.5 * L));
  }
  process(_in, outs) {
    const out = outs[0][0], N = out.length, c = this.cfg;
    if (!c) { out.fill(0); return true; }
    if (this.gainT === 0 && this.gain < 1e-4) { out.fill(0); this.rpm = this.rpmT; this.load = this.loadT; this.pops.length = 0; this.popE = 0; return true; } // muet : aucun calcul
    if (!this.bank && c.bankId && BANKS.has(c.bankId)) this.useBank(BANKS.get(c.bankId));
    const sr = sampleRate, kR = 1 - Math.exp(-1 / (sr * (this.rpmT < this.rpm ? 0.035 : 0.06)));
    const kL = 1 - Math.exp(-1 / (sr * 0.05)), kG = 1 - Math.exp(-1 / (sr * 0.08));
    const bank = !!this.bank;
    // filtres qui suivent la charge et le régime (mis à jour une fois par bloc)
    const rpmN0 = Math.max(0, Math.min(1.2, (this.rpm - c.idle) / (c.red - c.idle)));
    if (!bank) { const cut = c.cut * (0.45 + 0.85 * this.load) * (0.75 + 0.55 * rpmN0); this.f.lp1.set('lp', cut, 0.6); this.f.lp2.set('lp', cut * 1.6, 0.5); }
    // turbo : la pression monte avec la charge et le régime, avec du retard
    const spT = this.load * Math.max(0, Math.min(1, (rpmN0 - 0.1) / 0.55));
    this.spool += (spT - this.spool) * (spT > this.spool ? 0.0045 : 0.012) * (N / 128);
    if (c.turbo && this.prevLoad - this.loadT > 0.35 && this.spool > 0.4) this.bov = Math.min(1, this.spool * 1.2);
    this.prevLoad = this.loadT;
    const elec = !!c.elec, cyc = 720, degPerS = 6; // 360°/tr × 1/60 s
    if (bank) this.bankBlock(out, N);
    for (let s = 0; s < N; s++) {
      this.gain += (this.gainT - this.gain) * kG;
      if (!bank) { this.rpm += (this.rpmT - this.rpm) * kR; this.load += (this.loadT - this.load) * kL; if (this.cut > 0) this.cut -= 1 / sr; }
      const rpmN = (this.rpm - c.idle) / (c.red - c.idle);
      let y = 0;
      if (bank) y = out[s];
      else if (!elec) {
        // vilebrequin : on déclenche chaque cylindre à son angle d'allumage
        // ralenti « galopant » (arbre à cames pointu) : le régime ondule un peu tant qu'on ne charge pas
        const lope = c.lope ? 1 + c.lope * Math.sin(TAU * 0.85 * this.t) * Math.max(0, 1 - rpmN * 3) * (1 - 0.7 * this.load) : 1;
        const prev = this.phase, p1 = prev + this.rpm * lope * degPerS / sr;
        for (let g = 0; g < 24; g++) {
          let ang = c.fire[this.next]; if (ang <= prev) ang += cyc; // cet allumage appartient au cycle suivant
          if (ang > p1) break;
          this.fire(this.next); this.next = (this.next + 1) % c.fire.length;
          if (this.next === 0) break;
        }
        this.phase = p1 >= cyc ? p1 - cyc : p1;
        // impulsions dans chaque rangée -> tube d'échappement
        let exc = 0;
        for (let b = 0; b < 2; b++) {
          const P = this.pulses[b]; let x = 0;
          for (let k = P.length - 1; k >= 0; k--) {
            const p = P[k], n = p.n++;
            if (n < p.W) { const v = Math.sin(Math.PI * n / p.W); x += p.A * v * v; }
            x += p.A * p.nz * noise() * Math.exp(-n / (p.W * 1.4));
            if (n > p.W * 5) P.splice(k, 1);
          }
          exc += Math.abs(x);
          this.ex[b] = this.pipes[b].run(x);
        }
        let e = (this.ex[0] + this.ex[1]) * 0.5;
        // pétarade (explosion dans l'échappement)
        if (this.popE > 0.001) { e += this.f.pop.run(noise()) * this.popE * 2.2; this.popE *= 0.9975; }
        // silencieux et caisse : quelques résonances
        let body = e * 0.55; for (const r of this.f.body) body += r.bq.run(e) * r.g;
        y = this.f.lp2.run(this.f.lp1.run(body));
        // premières réflexions (caisse, sol) : le son devient moins « sec »
        const R = this.refl, M = 2047, d1 = Math.round(sr * 0.0063), d2 = Math.round(sr * 0.0117);
        const yr = y + 0.2 * R[(this.rw - d1) & M] + 0.12 * R[(this.rw - d2) & M]; R[this.rw] = y; this.rw = (this.rw + 1) & M; y = yr;
        y = Math.tanh(y * c.drive) / Math.tanh(c.drive);
        // admission : souffle modulé par les explosions
        this.env += (exc - this.env) * 0.01;
        y += this.f.intake.run(noise()) * this.env * c.intake * (0.25 + this.load) * (0.5 + rpmN);
        // mécanique (soupapes, distribution) et cliquetis du diesel
        if (this.mechE > 0.0005) { y += this.f.mech.run(noise()) * this.mechE * 0.25; this.mechE *= 0.993; }
        if (this.knockE > 0.0005) { y += this.f.knock.run(noise()) * this.knockE * 0.5; this.knockE *= 0.985; }
      } else {
        // électrique : sifflement du moteur (harmoniques du nombre de pôles) + onduleur + réducteur
        const f0 = this.rpm / 60 * 4, ph = this.motorPh;
        ph[0] = (ph[0] + f0 / sr) % 1; ph[1] = (ph[1] + f0 * 2.02 / sr) % 1; ph[2] = (ph[2] + f0 * 3 / sr) % 1;
        y = (Math.sin(TAU * ph[0]) * 0.5 + Math.sin(TAU * ph[1]) * 0.22 + Math.sin(TAU * ph[2]) * 0.08) * (0.25 + 0.75 * this.load);
        this.trPh = (this.trPh + (2400 + 900 * Math.sin(this.t * 0.7)) / sr) % 1;
        y += Math.sin(TAU * this.trPh) * 0.03 * this.load + this.f.elec.run(noise()) * 0.02 * (0.3 + rpmN);
        y *= 0.9;
      }
      // sifflement de boîte (boîte à crabots, monoplace / électrique)
      if (c.whine) { this.whPh = (this.whPh + this.rpm / 60 * (c.whineMul || 9) / sr) % 1; y += Math.sin(TAU * this.whPh) * c.whine * 0.05 * (0.3 + this.load) * Math.max(0, rpmN); }
      // turbo : sifflement qui monte avec la pression, souffle, et « pschitt » de la soupape au lever de pied
      if (c.turbo) {
        const sp = this.spool; this.trPh = (this.trPh + (1600 + 7400 * sp) / sr) % 1;
        y += (Math.sin(TAU * this.trPh) * 0.045 * sp * sp + this.f.whoosh.run(noise()) * 0.05 * sp) * c.turbo;
        if (this.bov > 0.001) { y += this.f.bov.run(noise()) * this.bov * 0.55 * c.turbo; this.bov *= 0.99985; if (this.bov < 0.02) this.bov = 0; }
      }
      y = this.f.dc.run(y);
      out[s] = y * this.gain * (bank ? c.bankGain : c.gain);
      this.t += 1 / sr;
    }
    return true;
  }
}
registerProcessor('rf-engine', Engine);
