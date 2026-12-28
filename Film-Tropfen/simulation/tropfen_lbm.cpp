// TROPFEN - 3D-Stroemungssimulation eines Wassertropfens, der in ein Glas faellt.
//
// Lattice-Boltzmann (D3Q19, regularisierte Kollision, Smagorinsky-Wirbelmodell) mit
// freier Oberflaeche (Volume-of-Fluid) und Oberflaechenspannung ueber PLIC-Kruemmung.
//
// Aufruf: tropfen_lbm <zellen_pro_tropfendurchmesser> <t_ende_s> <ausgabe_ordner> [modus]
//   modus "film" (Standard) | "test" (schwingender Tropfen, Vergleich mit Rayleigh-Frequenz)
//         | "fall" (freier Fall aus der Ruhe, Kontrolle der Erdbeschleunigung)
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <immintrin.h>
#include <omp.h>
#include <sys/mman.h>
using namespace std;

// ---------- Geometrie und Physik (SI, Laengen in m) ----------
static const double D_DROP = 5.0e-3, V_IMPACT = 3.0, SIGMA = 0.0728, RHO = 998.0, NU = 1.0e-6, G = 9.81;
static const double R_GLASS = 28e-3, FILLET = 7e-3, DEPTH = 26e-3, RIM = 9e-3, AIR = 47e-3;
static const double OFF_X = 1.7e-3, OFF_Y = -1.1e-3;   // Tropfen trifft bewusst nicht exakt mittig
static const double U_LB = 0.13;                       // Aufprallgeschwindigkeit im Gitter

static const float SMAG = 0.25f;                          // Smagorinsky: 18*sqrt(2)*C^2, C = 0.1
static const int Q = 19, B = 16;
static constexpr int CX[Q] = {0, 1,-1, 0, 0, 0, 0, 1,-1, 1,-1, 0, 0, 1,-1, 1,-1, 0, 0};
static constexpr int CY[Q] = {0, 0, 0, 1,-1, 0, 0, 1,-1, 0, 0, 1,-1,-1, 1, 0, 0, 1,-1};
static constexpr int CZ[Q] = {0, 0, 0, 0, 0, 1,-1, 0, 0, 1,-1, 1,-1, 0, 0,-1, 1,-1, 1};
static constexpr int OP[Q] = {0, 2, 1, 4, 3, 6, 5, 8, 7,10, 9,12,11,14,13,16,15,18,17};
static constexpr float W0 = 1.f/3, W1 = 1.f/18, W2 = 1.f/36;
static constexpr float W[Q] = {W0,W1,W1,W1,W1,W1,W1,W2,W2,W2,W2,W2,W2,W2,W2,W2,W2,W2,W2};

enum : uint8_t { GAS = 0, IFACE = 1, FLUID = 2, SOLID = 3, WALLBIT = 4, TYPE = 3 };

static long nx, ny, nz, N, off[Q];
static float *fa, *fb, *phi, *mass;
static uint8_t *flag;
static float grav, tau0, sig6;
static inline long id(long x, long y, long z) { return x + nx * (y + ny * z); }

template <class T> T *alloc(size_t n) {
  void *p = mmap(0, n * sizeof(T), PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS | MAP_NORESERVE, -1, 0);
  if (p == MAP_FAILED) { perror("mmap"); exit(1); }
  madvise(p, n * sizeof(T), MADV_HUGEPAGE);
  return (T *)p;
}

// ---------- Kollision: ein Block aus n Zellen, h[q][j] enthaelt eingestroemte Verteilungen ----------
template <int n> static inline void collide(float h[Q][B], float *rhoOut) {
  float r[B], ux[B], uy[B], uz[B], pxx[B], pyy[B], pzz[B], pxy[B], pxz[B], pyz[B], om[B];
  for (int j = 0; j < n; j++) r[j] = ux[j] = uy[j] = uz[j] = 0;
#pragma GCC unroll 19
  for (int q = 0; q < Q; q++)
#pragma omp simd
    for (int j = 0; j < n; j++) {
      r[j] += h[q][j]; ux[j] += CX[q] * h[q][j]; uy[j] += CY[q] * h[q][j]; uz[j] += CZ[q] * h[q][j];
    }
#pragma omp simd
  for (int j = 0; j < n; j++) {
    float R = 1.f + r[j], i = 1.f / R;
    ux[j] *= i; uy[j] *= i; uz[j] = uz[j] * i - 0.5f * grav;
    float s = ux[j]*ux[j] + uy[j]*uy[j] + uz[j]*uz[j];
    float lim = s > 0.09f ? 0.3f / sqrtf(s) : 1.f;
    ux[j] *= lim; uy[j] *= lim; uz[j] *= lim;
    pxx[j] = pyy[j] = pzz[j] = pxy[j] = pxz[j] = pyz[j] = 0;
  }
  float e[Q][B];
#pragma GCC unroll 19
  for (int q = 0; q < Q; q++)
#pragma omp simd
    for (int j = 0; j < n; j++) {
      float cu = CX[q]*ux[j] + CY[q]*uy[j] + CZ[q]*uz[j];
      float uu = ux[j]*ux[j] + uy[j]*uy[j] + uz[j]*uz[j];
      float eq = W[q] * (r[j] + (1.f + r[j]) * (3.f*cu + 4.5f*cu*cu - 1.5f*uu));
      e[q][j] = eq;
      float d = h[q][j] - eq;
      pxx[j] += CX[q]*CX[q]*d; pyy[j] += CY[q]*CY[q]*d; pzz[j] += CZ[q]*CZ[q]*d;
      pxy[j] += CX[q]*CY[q]*d; pxz[j] += CX[q]*CZ[q]*d; pyz[j] += CY[q]*CZ[q]*d;
    }
#pragma omp simd
  for (int j = 0; j < n; j++) {
    float q2 = pxx[j]*pxx[j] + pyy[j]*pyy[j] + pzz[j]*pzz[j] + 2.f*(pxy[j]*pxy[j] + pxz[j]*pxz[j] + pyz[j]*pyz[j]);
    float tau = 0.5f * (tau0 + sqrtf(tau0*tau0 + SMAG * sqrtf(q2) / (1.f + r[j])));
    om[j] = 1.f / tau;
  }
#pragma GCC unroll 19
  for (int q = 0; q < Q; q++)
#pragma omp simd
    for (int j = 0; j < n; j++) {
      float tr = (pxx[j] + pyy[j] + pzz[j]) * (1.f/3);
      float qp = CX[q]*CX[q]*pxx[j] + CY[q]*CY[q]*pyy[j] + CZ[q]*CZ[q]*pzz[j]
               + 2.f*(CX[q]*CY[q]*pxy[j] + CX[q]*CZ[q]*pxz[j] + CY[q]*CZ[q]*pyz[j]) - tr;
      h[q][j] = e[q][j] + (1.f - om[j]) * W[q] * 4.5f * qp
              - 0.5f * W[q] * 3.f * CZ[q] * grav * (1.f + r[j]);   // andere Haelfte steckt in uz (regularisiert: kein 1-om/2)
    }
  for (int j = 0; j < n; j++) rhoOut[j] = 1.f + r[j];
}

static inline void equilibrium(float rho, float x, float y, float z, float *f /*[Q]*/) {
  float uu = x*x + y*y + z*z;
  for (int q = 0; q < Q; q++) {
    float cu = CX[q]*x + CY[q]*y + CZ[q]*z;
    f[q] = W[q] * ((rho - 1.f) + rho * (3.f*cu + 4.5f*cu*cu - 1.5f*uu));
  }
}

// ---------- PLIC: Abstand der Ebene vom Zellzentrum bei Fuellgrad V, Normale (Einheitsvektor) ----------
static inline float plic(float V, float a, float b, float c) {
  a = fabsf(a); b = fabsf(b); c = fabsf(c);
  float l1 = a + b + c; a /= l1; b /= l1; c /= l1;
  float m1 = min(a, min(b, c)), m3 = max(a, max(b, c)), m2 = max(0.f, 1.f - m1 - m3);
  float m12 = m1 + m2, pr = max(6.f*m1*m2*m3, 1e-20f), V1 = m1*m1*m1/pr, V2 = V1 + (m2 - m1)/(2.f*m3), V3, al;
  if (m3 < m12) V3 = (m3*m3*(3.f*m12 - m3) + m1*m1*(m1 - 3.f*m3) + m2*m2*(m2 - 3.f*m3)) / pr; else V3 = m12/(2.f*m3);
  float ch = min(V, 1.f - V); if (ch < 0) ch = 0;
  if (ch < V1) al = cbrtf(pr*ch);
  else if (ch < V2) al = 0.5f*(m1 + sqrtf(m1*m1 + 8.f*m2*m3*(ch - V1)));
  else if (ch < V3) {
    float p = 2.f*m1*m2, q = 1.5f*m1*m2*(m12 - 2.f*m3*ch), s = sqrtf(p);
    float cs = cosf(acosf(max(-1.f, min(1.f, q/(p*s))))/3.f);
    al = s*(sqrtf(max(0.f, 3.f*(1.f - cs*cs))) - cs) + m12;
  } else if (m12 < m3) al = m3*ch + 0.5f*m12;
  else {
    float p = m1*(m2 + m3) + m2*m3 - 0.25f, q = 1.5f*m1*m2*m3*(0.5f - ch), s = sqrtf(p);
    float cs = cosf(acosf(max(-1.f, min(1.f, q/(p*s))))/3.f);
    al = s*(sqrtf(max(0.f, 3.f*(1.f - cs*cs))) - cs) + 0.5f;
  }
  if (V > 0.5f) al = 1.f - al;
  return (al - 0.5f) * l1;
}

// Mittlere Kruemmung (positiv fuer konvexe Fluessigkeit) aus lokalem Paraboloid-Fit
static float curvature(long n) {
  float p[27]; const float p0 = phi[n]; int k = 0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++, k++) {
    long m = n + x + nx*(y + ny*z);
    p[k] = (flag[m] & TYPE) == SOLID ? p0 : phi[m];
  }
  float gx = 0, gy = 0, gz = 0; k = 0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++, k++) {
    float w = float((2 - abs(x))*(2 - abs(y))*(2 - abs(z)));
    gx -= w*x*p[k]; gy -= w*y*p[k]; gz -= w*z*p[k];
  }
  float l = sqrtf(gx*gx + gy*gy + gz*gz); if (l < 1e-6f) return 0;
  gx /= l; gy /= l; gz /= l;                                   // zeigt ins Gas
  float ax = fabsf(gx) < 0.6f ? 1.f : 0.f, ay = ax > 0 ? 0.f : 1.f;  // Tangentialbasis
  float tx = ay*gz, ty = -ax*gz, tz = ax*gy - ay*gx; l = 1.f/sqrtf(tx*tx + ty*ty + tz*tz); tx *= l; ty *= l; tz *= l;
  float bx = gy*tz - gz*ty, by = gz*tx - gx*tz, bz = gx*ty - gy*tx;
  float M[5][6] = {}; const float d0 = plic(p0, gx, gy, gz); int cnt = 0; k = 0;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++, k++) {
    if (k == 13 || p[k] <= 0.f || p[k] >= 1.f) continue;
    long m = n + x + nx*(y + ny*z); if ((flag[m] & TYPE) == SOLID) continue;
    float a = x*tx + y*ty + z*tz, b = x*bx + y*by + z*bz, c = x*gx + y*gy + z*gz + plic(p[k], gx, gy, gz) - d0;
    if (fabsf(c) > 1.6f) continue;                             // gegenueberliegende Seite eines Films
    float v[6] = {a*a, b*b, a*b, a, b, c};
    for (int i = 0; i < 5; i++) for (int j = i; j < 6; j++) M[i][j] += v[i]*v[j];
    cnt++;
  }
  if (cnt < 3) return 0;
  for (int i = 0; i < 5; i++) { M[i][i] += 1e-3f; for (int j = 0; j < i; j++) M[i][j] = M[j][i]; }
  for (int i = 0; i < 5; i++) for (int r = i + 1; r < 5; r++) {
    float f = M[r][i]/M[i][i]; for (int j = i; j < 6; j++) M[r][j] -= f*M[i][j];
  }
  float s[5]; for (int i = 4; i >= 0; i--) { float t = M[i][5]; for (int j = i+1; j < 5; j++) t -= M[i][j]*s[j]; s[i] = t/M[i][i]; }
  float A = s[0], Bq = s[1], C = s[2], H = s[3], I = s[4];
  float K = -(A*(I*I + 1) + Bq*(H*H + 1) - C*H*I) / powf(H*H + I*I + 1, 1.5f);
  return max(-1.f, min(1.f, K));
}

// ---------- Ausgabe: Bitmaske (Fluessigkeit) + Liste der Grenzflaechenzellen ----------
static void dump(const string &dir, int k, double t) {
  char fn[600]; snprintf(fn, 600, "%s/f%05d.bin", dir.c_str(), k); FILE *f = fopen(fn, "wb");
  vector<uint8_t> bits((N + 7)/8); vector<uint32_t> ix; vector<uint16_t> ph;
  for (long n = 0; n < N; n++) {
    int t = flag[n] & TYPE;
    if (t == FLUID) bits[n >> 3] |= 1 << (n & 7);
    else if (t == IFACE) { ix.push_back(n); ph.push_back((uint16_t)lrintf(65535.f*max(0.f, min(1.f, phi[n])))); }
  }
  int64_t hd[4] = {nx, ny, nz, (int64_t)ix.size()}; fwrite(hd, 8, 4, f); fwrite(&t, 8, 1, f);
  fwrite(bits.data(), 1, bits.size(), f); fwrite(ix.data(), 4, ix.size(), f); fwrite(ph.data(), 2, ph.size(), f); fclose(f);
}

int main(int argc, char **argv) {
  double cells = argc > 1 ? atof(argv[1]) : 12, tEnd = argc > 2 ? atof(argv[2]) : 0.05;
  string dir = argc > 3 ? argv[3] : "out"; bool fall = argc > 4 && string(argv[4]) == "fall", test = fall || (argc > 4 && string(argv[4]) == "test");
  double dx = D_DROP/cells, dt = U_LB*dx/V_IMPACT;
  double H = DEPTH + AIR;
  if (test) { ny = nz = lround(2.2*cells) + 4; nx = (ny + B - 1)/B*B; }
  else { nx = ny = 2*lround((R_GLASS/dx + 2)) + 2; nx = (nx + B - 1)/B*B; nz = lround(H/dx) + 4; }
  N = nx*ny*nz;
  tau0 = 0.5 + 3*NU*dt/(dx*dx); grav = test && !fall ? 0 : G*dt*dt/dx; double sigma = SIGMA/RHO*dt*dt/(dx*dx*dx); sig6 = 6*sigma;
  for (int q = 0; q < Q; q++) off[q] = CX[q] + nx*(CY[q] + ny*CZ[q]);
  fa = alloc<float>(N*Q); fb = alloc<float>(N*Q); phi = alloc<float>(N); mass = alloc<float>(N); flag = alloc<uint8_t>(N);
  printf("Gitter %ld x %ld x %ld = %.1f Mio, dx %.3f mm, dt %.2f us, tau-1/2 %.2e, sigma %.2e, g %.2e\n",
         nx, ny, nz, N/1e6, dx*1e3, dt*1e6, tau0 - .5, sigma, grav);
  printf("We %.0f  Fr %.0f  Re %.0f\n", RHO*V_IMPACT*V_IMPACT*D_DROP/SIGMA, V_IMPACT*V_IMPACT/(G*D_DROP), V_IMPACT*D_DROP/NU);
  const double c0x = (nx - 1)/2., c0y = (ny - 1)/2., z0 = 1.5;   // Glasboden liegt bei Zellindex 1.5
  const double surf = z0 + DEPTH/dx, Rg = R_GLASS/dx, fr = FILLET/dx, rimZ = surf + RIM/dx;
  const double Rd = cells/2, dcx = c0x + OFF_X/dx, dcy = c0y + OFF_Y/dx, dcz = surf + 1.5*Rd + 2;

  auto solidAt = [&](double x, double y, double z) {
    if (x < 0.5 || y < 0.5 || x > nx - 1.5 || y > ny - 1.5 || z < z0 - 0.0 || z > nz - 1.5) return true;
    if (test) return false;
    double r = hypot(x - c0x, y - c0y);
    if (z < rimZ && r > Rg) return true;
    if (z < z0 + fr && r > Rg - fr) { double a = r - (Rg - fr), b = z0 + fr - z; if (a*a + b*b > fr*fr) return true; }
    return false;
  };
  auto dropR = [&](double x, double y, double z) { // leicht gekippt-ovaler Tropfen (Restschwingung vom Abreissen)
    double a = test ? x - c0x : x - dcx, b = test ? y - c0y : y - dcy, c = test ? z - (nz - 1)/2. : z - dcz;
    double r = sqrt(a*a + b*b + c*c) + 1e-9, mu = (c*0.995 + a*0.1)/r;
    double e = test ? 0.06 : -0.045;
    return r - Rd*(1 + e*0.5*(3*mu*mu - 1));
  };
#pragma omp parallel for schedule(static)
  for (long z = 0; z < nz; z++) for (long y = 0; y < ny; y++) for (long x = 0; x < nx; x++) {
    long n = id(x, y, z);
    if (solidAt(x, y, z)) { flag[n] = SOLID; continue; }
    double r = dropR(x, y, z), v = 0; bool inDrop = false;
    if (r < 1.0) { int c = 0; for (int i = 0; i < 125; i++) c += dropR(x + (i%5 - 2)/5., y + (i/5%5 - 2)/5., z + (i/25 - 2)/5.) < 0; v = c/125.; inDrop = v > 0; }
    if (!test && !inDrop) v = max(0., min(1., surf - z + 0.5));
    phi[n] = v; flag[n] = v >= 1 ? FLUID : v > 0 ? IFACE : GAS;
    float rho = 1, uz = 0;
    if (!test && !inDrop) rho = 1 + 3*grav*max(0., surf - z);
    if (!test && inDrop) uz = -U_LB;
    if (inDrop) rho += sig6*2/Rd/2;
    mass[n] = v*rho;
    float f[Q]; equilibrium(rho, 0, 0, uz, f);
    for (int q = 0; q < Q; q++) fa[q*N + n] = fb[q*N + n] = f[q];
  }
  // Fluessigkeit darf nie direkt an Gas grenzen
#pragma omp parallel for schedule(static)
  for (long z = 1; z < nz - 1; z++) for (long y = 1; y < ny - 1; y++) for (long x = 1; x < nx - 1; x++) {
    long n = id(x, y, z); int t = flag[n] & TYPE; if (t == SOLID) continue;
    for (int q = 1; q < Q; q++) if ((flag[n + off[q]] & TYPE) == SOLID) flag[n] |= WALLBIT;
    if (t == FLUID) for (int q = 1; q < Q; q++) if ((flag[n + off[q]] & TYPE) == GAS) { flag[n] = (flag[n] & ~TYPE) | IFACE; break; }
  }

  long steps = lround(tEnd/dt); double dumpDt = 2e-4, nextDump = 0; int kd = 0;
  int T = omp_get_max_threads(); vector<vector<long>> toF(T), toG(T);
  if (!test) {
    FILE *m = fopen((dir + "/meta.txt").c_str(), "w");
    fprintf(m, "dx %.9g\nD %.9g\nV %.9g\nR %.9g\ndepth %.9g\nrim %.9g\nfillet %.9g\nc0x %.9g\nc0y %.9g\nz0 %.9g\nsurf %.9g\nrimZ %.9g\ndt_dump %.9g\ndcx %.9g\ndcy %.9g\ndcz %.9g\n", dx, D_DROP, V_IMPACT, R_GLASS, DEPTH, RIM, FILLET, c0x, c0y, z0, surf, rimZ, dumpDt, dcx, dcy, dcz); fclose(m);
  }
  auto w0 = chrono::steady_clock::now(); double lup = 0; double m0 = -1; double residual = 0; long nIface = 1;
  double lastAmp = 0; int crossings = 0; double tFirst = 0, tLast = 0;

  for (long s = 0; s <= steps; s++) {
    double tPhys = s*dt;
    if (!test && tPhys >= nextDump - 1e-12) { dump(dir, kd++, tPhys); nextDump += dumpDt; }
    double M = 0; long nF = 0, nI = 0; float umax = 0; float spread = float(residual/nIface); residual = 0;
#pragma omp parallel reduction(+ : M, nF, nI, residual)
    {
      auto &lf = toF[omp_get_thread_num()], &lg = toG[omp_get_thread_num()]; lf.clear(); lg.clear();
#pragma omp for schedule(dynamic, 2)
      for (long z = 1; z < nz - 1; z++) for (long y = 1; y < ny - 1; y++) {
        long row = id(0, y, z);
        for (long xb = 0; xb < nx; xb += B) {
          const uint8_t *fl = flag + row + xb; bool any = false, bulk = true;
          for (int j = 0; j < B; j++) { any |= (fl[j] & TYPE) == FLUID || (fl[j] & TYPE) == IFACE; bulk &= fl[j] == FLUID; }
          if (!any) continue;
          float h[Q][B], rho[B];
          if (bulk) {                                          // schneller Weg: reines Wasser
            long n = row + xb;
#pragma GCC unroll 19
            for (int q = 0; q < Q; q++) { const float *src = fa + q*N + n - off[q];
#pragma omp simd
              for (int j = 0; j < B; j++) h[q][j] = src[j]; }
            collide<B>(h, rho);
#pragma GCC unroll 19
            for (int q = 0; q < Q; q++) { _mm512_stream_ps(fb + q*N + n, _mm512_loadu_ps(h[q])); }
            for (int j = 0; j < B; j++) M += rho[j];
            nF += B; continue;
          }
          for (int j = 0; j < B; j++) {
            int t = fl[j] & TYPE; if (t != FLUID && t != IFACE) continue;
            long n = row + xb + j; float own[Q], g[Q][B];
            for (int q = 0; q < Q; q++) own[q] = fa[q*N + n];
            float feq[Q], dm = 0; bool hasG = false, hasF = false, eqDone = false; int nIf = 0;
            g[0][0] = own[0];
            for (int q = 1; q < Q; q++) {                      // q stroemt von n-off[q] = Nachbar in Richtung OP[q]
              long m = n - off[q]; int tm = flag[m] & TYPE; int o = OP[q];
              if (tm == SOLID) { g[q][0] = own[o]; continue; }
              if (tm == GAS) {
                hasG = true;
                if (!eqDone) {
                  float r = 0, x = 0, yy = 0, zz = 0;
                  for (int i = 0; i < Q; i++) { r += own[i]; x += CX[i]*own[i]; yy += CY[i]*own[i]; zz += CZ[i]*own[i]; }
                  r = 1.f/(1.f + r); x *= r; yy *= r; zz *= r;
                  float ss = x*x + yy*yy + zz*zz; if (ss > 0.09f) { ss = 0.3f/sqrtf(ss); x *= ss; yy *= ss; zz *= ss; }
                  equilibrium(1.f + sig6*curvature(n), x, yy, zz, feq); eqDone = true;
                }
                g[q][0] = feq[q] + feq[o] - own[o]; continue;
              }
              float in = fa[q*N + m]; g[q][0] = in;
              if (t == IFACE) {
                // Massenaustausch mit unverschobenen Verteilungen: Gewichte heben sich auf
                float d = in - own[o];
                if (tm == FLUID) { hasF = true; dm += d; } else nIf++, dm += 0.5f*(phi[n] + phi[m])*d;
              }
            }
            collide<1>(g, rho);
            for (int q = 0; q < Q; q++) fb[q*N + n] = g[q][0];
            if (t == FLUID) { M += rho[0]; nF++; continue; }
            float ms = mass[n] + dm + spread;
            if (!test && (z > nz - 5 || (z > rimZ + 1 && (xb + j < 4 || xb + j > nx - 5 || y < 4 || y > ny - 5)))) ms *= 0.8f; // Spritzer verlassen das Bild
            mass[n] = ms; M += ms; nI++;
            if (ms > rho[0]*1.001f || (!hasG && (ms > 0.9f*rho[0] || nIf < 3))) lf.push_back(n);
            else if (ms < -0.001f*rho[0] || (!hasF && (ms < 0.05f*rho[0] || nIf < 4))) lg.push_back(n);
          }
        }
      }
      _mm_sfence();
    }
    // phi erst nach dem Sweep aktualisieren (der Sweep liest Nachbar-phi)
    swap(fa, fb);
    auto rhoOf = [&](long n) { float r = 1; for (int q = 0; q < Q; q++) r += fa[q*N + n]; return r; };
#pragma omp parallel for schedule(dynamic, 2)
    for (long z = 1; z < nz - 1; z++) for (long n = id(0, 0, z); n < id(0, 0, z + 1); n++)
      if ((flag[n] & TYPE) == IFACE) phi[n] = max(0.f, min(1.f, mass[n]/rhoOf(n)));
    nIface = max(1L, nI);
    // ---- Zellumwandlungen ----
    auto setT = [&](long n, int t) { flag[n] = (flag[n] & ~TYPE) | t; };
    vector<pair<long,float>> excess;
    static vector<uint8_t> isF; if (isF.empty()) isF.assign(N, 0);
    for (auto &l : toF) for (long n : l) isF[n] = 1;
    for (auto &l : toG) for (long n : l) isF[n] = 2;
    for (auto &l : toF) for (long n : l) for (int q = 1; q < Q; q++) {
      long m = n + off[q]; int t = flag[m] & TYPE;
      if (isF[m] == 2) isF[m] = 0;
      if (t == GAS) {
        float r = 0, x = 0, y = 0, z = 0; int c = 0;
        for (int i = 1; i < Q; i++) { long k = m + off[i]; if (k < 0 || k >= N) continue; int tk = flag[k] & TYPE;
          if (tk != FLUID && !(tk == IFACE && isF[k] != 3)) continue;
          float R = 1, a = 0, b = 0, d = 0; for (int j = 0; j < Q; j++) { float v = fa[j*N + k]; R += v; a += CX[j]*v; b += CY[j]*v; d += CZ[j]*v; }
          r += R; x += a/R; y += b/R; z += d/R; c++; }
        if (c) { r /= c; x /= c; y /= c; z /= c; } else r = 1;
        float f[Q]; equilibrium(r, x, y, z, f); for (int j = 0; j < Q; j++) fa[j*N + m] = f[j];
        setT(m, IFACE); mass[m] = 0; phi[m] = 0; isF[m] = 3;   // 3 = frisch
      }
    }
    for (auto &l : toG) for (long n : l) if (isF[n] == 2) for (int q = 1; q < Q; q++) {
      long m = n + off[q];
      if ((flag[m] & TYPE) == FLUID) { setT(m, IFACE); mass[m] = rhoOf(m); phi[m] = 1; }
      else if (isF[m] == 1) { isF[m] = 0; }                    // bleibt Grenzflaeche
    }
    for (auto &l : toF) for (long n : l) if (isF[n] == 1) { float r = rhoOf(n); setT(n, FLUID); excess.push_back({n, mass[n] - r}); mass[n] = r; phi[n] = 1; }
    for (auto &l : toG) for (long n : l) if (isF[n] == 2) { setT(n, GAS); excess.push_back({n, mass[n]}); mass[n] = 0; phi[n] = 0; }
    for (auto &e : excess) {
      long nb[Q]; int c = 0; for (int q = 1; q < Q; q++) if ((flag[e.first + off[q]] & TYPE) == IFACE) nb[c++] = e.first + off[q];
      if (c) for (int i = 0; i < c; i++) mass[nb[i]] += e.second/c; else residual += e.second;
    }
    for (auto &l : toF) for (long n : l) { isF[n] = 0; for (int q = 1; q < Q; q++) isF[n + off[q]] = 0; }
    for (auto &l : toG) for (long n : l) isF[n] = 0;
    lup += nF + nI; if (m0 < 0) m0 = M;

    if (test) { // Achsenverhaeltnis verfolgen -> Schwingungsfrequenz
      double sz = 0, sx = 0, mm = 0;
      for (long n = 0; n < N; n++) { int t = flag[n] & TYPE; if (t == FLUID || t == IFACE) { double p = phi[n]; double x = n%nx - c0x, z = n/(nx*ny) - (nz - 1)/2.; sz += p*z*z; sx += p*x*x; mm += p; } }
      if (fall) { double c = 0, m = 0; for (long n = 0; n < N; n++) { int t = flag[n] & TYPE; if (t == FLUID || t == IFACE) { c += phi[n]*(n/(nx*ny)); m += phi[n]; } }
        static double c0 = c/m; if (s == steps) printf("Erdbeschleunigung gemessen %.3f m/s^2 (soll %.2f)\n", 2*(c0 - c/m)*dx/(tPhys*tPhys), G); }
      double a = sz/sx - 1; if (s && a*lastAmp < 0) { if (!crossings) tFirst = tPhys; tLast = tPhys; crossings++; } lastAmp = a;
    }
    if (s % 500 == 0 || s == steps) {
      double el = chrono::duration<double>(chrono::steady_clock::now() - w0).count();
      for (long n = 0; n < N; n += 7) if ((flag[n] & TYPE) == FLUID) { float x=0,y=0,z=0; for (int q=0;q<Q;q++){float v=fa[q*N+n];x+=CX[q]*v;y+=CY[q]*v;z+=CZ[q]*v;} umax = max(umax, x*x+y*y+z*z); }
      printf("s %6ld t %.2f ms  Masse %.5f  umax %.3f  Grenzfl. %ld  %.1f MLUPS  %.0f s\n", s, tPhys*1e3, M/m0, sqrt(umax), nI, lup/el/1e6, el); fflush(stdout);
      uint64_t mb; memcpy(&mb, &M, 8); if ((mb >> 52 & 2047) == 2047) { puts("NaN!"); return 1; }
    }
  }
  if (test && !fall) {
    double R = D_DROP/2, f = sqrt(8*SIGMA/(RHO*R*R*R))/(2*M_PI);
    printf("Eigenfrequenz gemessen %.2f Hz, Rayleigh-Theorie %.2f Hz\n", (crossings - 1)/2./(tLast - tFirst), f);
  }
}
