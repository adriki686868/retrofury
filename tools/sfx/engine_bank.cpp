// Enregistre les moteurs de Firing Order (Meenic, licence MIT, https://github.com/Meenic/firing-order) en « banques » pour le jeu.
// Chaque moteur est simulé à régime fixe, gaz ouverts puis gaz coupés, et rangé cycle par cycle (720° de vilebrequin) :
// le jeu lit ensuite les tables à la phase exacte du moteur (src/client/engineWorklet.js), sans refaire la simulation.
//   git clone https://github.com/Meenic/firing-order /tmp/firing-order    (version utilisée : commit 1918b91)
//   g++ -O2 -std=c++17 -I/tmp/firing-order tools/sfx/engine_bank.cpp -o /tmp/engine_bank -pthread
//   /tmp/engine_bank v8 /tmp/banques     -> v8.s16 (32 kHz mono) et v8.json ; puis tools/sfx/pack_banks.sh
#include <algorithm>
#include <array>
#include <atomic>
#include <cctype>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#define FIRING_ORDER_NO_APP
#define private public // on pose nous-mêmes la chaleur, le turbo et les pétarades
#include "firing-order.cpp"
#undef private

constexpr double OUT_SR = 32000, STEP = 1.14; // écart de régime entre deux tables

struct Pick { const char* id; const char* name; };
static const Pick PICKS[] = {
    {"v8", "Muscle V8"}, {"v6", "Nissan 350Z"}, {"turbo4", "2.0 TSI EA888"}, {"v12", "Aventador SVJ V12"},
    {"flat6", "Air-cooled Flat-six"}, {"v10", "Exotic V10"}, {"diesel", "Semi-truck Diesel"}, {"f1", "Grand Prix V10"},
};

struct Table { double rpm; int load, M, K; std::vector<double> x; }; // M échantillons par cycle, K cycles + 1 de garde pour les fondus

// lecture à une position fractionnaire, sinus cardinal fenêtré (coupe ce qui dépasse 16 kHz)
static double sincAt(const std::vector<double>& s, double p) {
    const double fc = std::min(1.0, OUT_SR * 0.94 / RATE); const int H = 24, i0 = static_cast<int>(std::floor(p));
    double y = 0, w = 0;
    for (int i = i0 - H + 1; i <= i0 + H; ++i) {
        if (i < 0 || i >= static_cast<int>(s.size())) continue;
        const double d = p - i, h = (d == 0 ? fc : std::sin(PI * fc * d) / (PI * d)) * (0.5 + 0.5 * std::cos(PI * d / (H + 1)));
        y += s[i] * h; w += h;
    }
    return y / w;
}

static Table record(const Engine& calibrated, double rpm, int load) {
    Engine e = calibrated;
    e.warmStart(); e.heat = 1; e.turbo = load; e.hold(rpm, load);
    Studio st; st.volume = 0.5;
    const double cyc = 120.0 / rpm * RATE; // un cycle = 2 tours
    const double secs = load ? clampd(9 * 120 / rpm, 0.55, 1.3) : clampd(9 * 120 / rpm, 0.40, 1.3);
    Table t; t.rpm = rpm; t.load = load; t.K = std::max(4, static_cast<int>(secs * RATE / cyc)); t.M = static_cast<int>(std::ceil(cyc * OUT_SR / RATE));
    std::vector<float> b(2); std::vector<double> rec;
    // aucune pétarade dans les tables (elle reviendrait en boucle) : on retire l'essence imbrûlée au fur et à mesure
    const auto tick = [&] { for (auto& k : e.banks) k.fuel = 0; st.render(e, b.data(), 1); };
    for (int i = 0; i < RATE * 1.6; ++i) tick();
    double prev = e.thetaDeg; // on attend le début d'un cycle
    for (;;) { tick(); if (e.thetaDeg < prev) break; prev = e.thetaDeg; }
    const double start = 64 - e.thetaDeg / 720 * cyc;
    for (int i = 0; i < 64 ; ++i) rec.push_back(0);
    for (int i = 0; i < cyc * (t.K + 2) + 128; ++i) { rec.push_back(0.5 * (b[0] + b[1])); tick(); }
    // 2 cycles en plus : l'un sert au recalage de phase, l'autre de garde
    for (int j = 0; j < t.M * (t.K + 2); ++j) t.x.push_back(sincAt(rec, start + j * cyc / t.M));
    return t;
}

// cycle moyen, sur 512 points
static std::vector<double> mean(const Table& t) {
    std::vector<double> m(512);
    for (int i = 0; i < 512; ++i) { for (int k = 0; k < t.K; ++k) m[i] += t.x[static_cast<size_t>((k + i / 512.0) * t.M)]; m[i] /= t.K; }
    return m;
}
// recale la phase de t sur le voisin : les graves s'additionnent au lieu de s'annuler pendant le fondu entre deux tables
static void align(Table& t, const std::vector<double>& ref) {
    const auto m = mean(t); int best = 0; double bv = -1e30;
    for (int d = -40; d <= 40; ++d) { double v = 0; for (int i = 0; i < 512; ++i) v += ref[i] * m[(i + d + 1024) & 511]; if (v > bv) { bv = v; best = d; } }
    const int off = ((best % 512 + 512) % 512) * t.M / 512;
    t.x.erase(t.x.begin(), t.x.begin() + off); t.x.resize(static_cast<size_t>(t.M) * (t.K + 1));
}

int main(int argc, char** argv) {
    if (argc < 3) return std::fprintf(stderr, "engine_bank <moteur> <dossier>\n"), 1;
    flushDenormals();
    const Pick* pick = nullptr; for (const auto& p : PICKS) if (!std::strcmp(p.id, argv[1])) pick = &p;
    if (!pick) return 1;
    EngineSpec spec; for (const auto& s : makeEngines()) if (s.name == pick->name) spec = s;
    if (spec.cyl.empty()) return 1;
    // ajoutés en direct par le jeu, avec leur propre montée : sifflement du turbo, soupape, boîte, pétarades
    spec.whistle = 0; spec.turboHiss = 0; spec.gearWhine = 0; spec.bov = Valve::None; const double crackle = spec.crackle; spec.crackle = 0;
    Engine base(spec);

    std::vector<double> rpms; const double top = spec.redline * 1.02; const int n = static_cast<int>(std::ceil(std::log(top / spec.idle) / std::log(STEP)));
    for (int i = 0; i <= n; ++i) rpms.push_back(spec.idle * std::pow(top / spec.idle, static_cast<double>(i) / n));
    std::vector<Table> T[2]; 
    for (int load : {1, 0}) for (size_t i = 0; i < rpms.size(); ++i) {
        Table t = record(base, rpms[i], load);
        if (load && !i) t.x.resize(static_cast<size_t>(t.M) * (t.K + 1));
        else align(t, i ? mean(T[load].back()) : mean(T[1][0]));
        T[load].push_back(t);
    }
    // pétarades : le gaz s'allume dans l'échappement, moteur muet, on n'entend que la ligne d'échappement répondre
    std::vector<std::vector<double>> pops;
    for (int k = 0; k < 6; ++k) {
        Engine e = base; e.ignition = false; e.hold(0, 0, true, false); e.warm = 1; e.heat = 1; e.rng.s = 77 + 1234567u * k;
        Studio st; st.volume = 0.5; st.levelControl = 0; std::vector<float> b(2); std::vector<double> r;
        for (int i = 0; i < RATE / 2; ++i) st.render(e, b.data(), 1);
        auto& bank = e.banks[k % e.banks.size()];
        bank.popAmp = (1.2 + 0.5 * k) * 55000; bank.popEnv = bank.popTail = 1; bank.popRise = 0; bank.popTau = 0.0010 + 0.0004 * k;
        for (int i = 0; i < 64; ++i) r.push_back(0);
        for (int i = 0; i < RATE * 0.36; ++i) { st.render(e, b.data(), 1); r.push_back(0.5 * (b[0] + b[1])); }
        std::vector<double> p; for (int j = 0; j < OUT_SR * 0.34; ++j) p.push_back(sincAt(r, 64 + j * RATE / OUT_SR) * std::min(1.0, (OUT_SR * 0.34 - j) / 1600));
        double pk = 1e-9; for (double v : p) pk = std::max(pk, std::fabs(v)); for (double& v : p) v /= pk;
        pops.push_back(p);
    }
    std::vector<int16_t> pcm; std::string js = "{\"id\":\"" + std::string(pick->id) + "\",\"idle\":" + std::to_string(spec.idle) + ",\"red\":" + std::to_string(spec.redline) + ",\"crackle\":" + std::to_string(crackle) + ",\"t\":[";
    auto put = [&](const std::vector<double>& x, double g) { for (double v : x) pcm.push_back(static_cast<int16_t>(std::lround(clampd(v * g, -1, 1) * 32767))); };
    double loud = 0; { const Table& t = T[1][rpms.size() * 3 / 4]; for (double v : t.x) loud += v * v; loud = std::sqrt(loud / t.x.size()); }
    for (int load : {0, 1}) for (const auto& t : T[load]) {
        double pk = 1e-9, e = 0; for (double v : t.x) { pk = std::max(pk, std::fabs(v)); e += v * v; } e = std::sqrt(e / t.x.size());
        char buf[160]; std::snprintf(buf, sizeof buf, "%s[%.1f,%d,%d,%d,%zu,%.5f]", js.back() == '[' ? "" : ",", t.rpm, load, t.M, t.K, pcm.size(), pk / loud / 0.98); js += buf;
        std::fprintf(stderr, "%s charge %d  %6.0f tr/min  %3d cycles  niveau %5.1f dB  crête/moyenne %4.1f dB\n", pick->id, load, t.rpm, t.K, 20 * std::log10(e / loud), 20 * std::log10(pk / e));
        put(t.x, 0.98 / pk);
    }
    js += "],\"pops\":["; for (size_t i = 0; i < pops.size(); ++i) { js += (i ? "," : "") + std::string("[") + std::to_string(pcm.size()) + "," + std::to_string(pops[i].size()) + "]"; put(pops[i], 0.98); }
    js += "]}";
    std::filesystem::create_directories(argv[2]); const std::string f = std::string(argv[2]) + "/" + pick->id;
    FILE* o = std::fopen((f + ".s16").c_str(), "wb"); std::fwrite(pcm.data(), 2, pcm.size(), o); std::fclose(o);
    o = std::fopen((f + ".json").c_str(), "wb"); std::fwrite(js.data(), 1, js.size(), o); std::fclose(o);
}
