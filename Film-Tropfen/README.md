# TROPFEN

Kurzfilm (ca. 31 s): Ein Wassertropfen fällt in ein Glas. Strömung, Licht und Ton sind berechnet.

| Schritt | Datei | Zweck |
|---|---|---|
| 1 | `simulation/abriss.py` | hängender Tropfen, Einschnürung, Abriss, Satellitentropfen |
| 2 | `simulation/tropfen_lbm.cpp` | 3D-Aufprall (Lattice-Boltzmann, freie Oberfläche, Oberflächenspannung) |
| 3 | `simulation/oberflaeche.py` | glatte Wasseroberfläche als Dreiecksnetz |
| 4 | `render/film.py` | Szene, Kamera, Pathtracing (Blender Cycles, `pip install bpy`) |
| 5 | `ton/ton.py` | synthetische Tonspur |
| 6 | `render/schnitt.py` | Schnitt, Farbe, Titel, Export |

Löser übersetzen (benötigt AVX-512):
`g++ -O3 -march=native -mprefer-vector-width=512 -ffast-math -fopenmp tropfen_lbm.cpp -o lbm`

Umgebungsbild „Spruit Sunrise“ und Holztextur „Dark Wood“: Poly Haven (CC0), nicht im Repository enthalten.
Erwartet unter `assets/env.hdr` und `assets/dark_wood_{Diffuse,Rough,nor_gl}.jpg`.
