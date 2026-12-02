#!/bin/bash
# Fortsetzbares Rendering in 8 Streifen (je 512 px + 32 px Ueberlappung)
S=/tmp/claude-0/-home-user-Am/a70e0e97-eed9-53b0-8dcf-8aa620c099ea/scratchpad
cd $S
for i in 0 1 2 3 4 5 6 7; do
  f=final/strips/strip_$i.png
  [ -s $f ] && { echo "strip $i vorhanden"; continue; }
  r0=$(( i*512 - 32 )); [ $r0 -lt 0 ] && r0=0
  r1=$(( (i+1)*512 + 32 )); [ $r1 -gt 4096 ] && r1=4096
  ymin=$(python3 -c "print(1-$r1/4096)"); ymax=$(python3 -c "print(1-$r0/4096)")
  ./venv/bin/python render_logo.py --res 4096x4096 --samples 128 --border 0,1,$ymin,$ymax --out final/strips/tmp_$i.png > final/strips/log_$i.txt 2>&1 \
    && mv final/strips/tmp_$i.png $f && echo "strip $i fertig $(date +%H:%M)" || { echo "strip $i FEHLER"; tail -5 final/strips/log_$i.txt; exit 1; }
done
echo ALLE_STREIFEN_FERTIG
