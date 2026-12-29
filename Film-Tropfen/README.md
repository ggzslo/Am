# TROPFEN

Fertiger Film: `Tropfen.mp4` (40 s, 2560 × 1072, 24 Bilder/s, Stereoton): Ein Wassertropfen fällt in ein Glas auf offener See. Strömung, Licht und Ton sind berechnet.

| Einstellung | Dauer | Was man sieht |
|---|---|---|
| `haengen` | 5,0 s | Tropfen wächst am Chromrohr, schnürt sich ein und reißt ab |
| `fall` | 2,6 s | Fall, Blick mit dem Tropfen ins Glas |
| `krone` | 8,0 s | Aufprall und Krone; die Zeit bleibt stehen, die Kamera kreist einmal um 360° |
| `quer` | 3,6 s | auf Höhe der Wasserlinie: Krone oben, Krater unten |
| `unterwasser` | 4,0 s | Krater von unten |
| `auge` | 3,8 s | senkrecht von oben, ein Tropfen steigt zur Kamera auf |
| `strahl` | 4,4 s | Strahl schießt aus dem Krater |
| `still` | 5,6 s | Rückfall der Tropfen, Titel |

| Schritt | Datei | Zweck |
|---|---|---|
| 1 | `simulation/abriss.py` | hängender Tropfen, Einschnürung, Abriss, Satellitentropfen |
| 2 | `simulation/tropfen_lbm.cpp` | 3D-Aufprall (Lattice-Boltzmann, freie Oberfläche, Oberflächenspannung) |
| 3 | `render/bilderliste.py` | welche Zeitpunkte der Simulation der Film braucht |
| 4 | `simulation/oberflaeche.py` | glatte Wasseroberfläche als Dreiecksnetz |
| 5 | `render/umgebung.py` | blaue Welt: Himmel, Meer und Flachwasser mit Lichtnetzen |
| 6 | `render/film.py` | Szene, Kamera, Pathtracing (Blender Cycles, `pip install bpy`) |
| 7 | `render/entrauschen.py` | beruhigt den unscharfen Hintergrund von `auge` |
| 8 | `ton/ton.py` | synthetische Tonspur, Zeitpunkte aus `film.py` |
| 9 | `render/schnitt.py` | Schnitt, Farbe, Titel, Export |

Löser übersetzen (benötigt AVX-512):
`g++ -O3 -march=native -mprefer-vector-width=512 -ffast-math -fopenmp tropfen_lbm.cpp -o lbm`

Umgebungsbild „Spruit Sunrise“: Poly Haven (CC0), nicht im Repository enthalten. Erwartet unter `assets/env.hdr`.

## Prüfwerte des Lösers (Filmauflösung, 24 Zellen je Tropfendurchmesser)

| Test | gemessen | Soll |
|---|---|---|
| freier Fall (`fall`) | 9,80 m/s² | 9,81 m/s² |
| schwingender Tropfen (`test`) | 30,80 Hz | 30,76 Hz |

## Bekannte Grenzen

- Simuliert sind Abriss, Fall und Aufprall. Meer, Himmel und Lichtnetze am Boden sind berechnete Bilder und reagieren nicht auf den Tropfen.
- Der Himmel stammt aus dem Umgebungsbild, ist aber geglättet und umgefärbt; Bäume und Masten sind entfernt.
- Das würfelförmige Gitter prägt dem Krater eine Vierer-Verformung auf (bis ca. 6 %). `oberflaeche.py` misst sie und rechnet sie heraus.
- Spritzer unter 0,15 µl sind nicht aufgelöst und werden ab 44 ms weggelassen.
- Luft wird nicht mitgerechnet (kein Luftwiderstand).
- Der Meniskus am Glas ist eine Formel, keine Simulation.
- `auge` ist in 1920 × 804 gerendert und hochskaliert, alles andere in 2560 × 1072.
