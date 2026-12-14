#!/bin/bash
c=$1; extra=""
case $c in laurier|fulgur) extra="--noglass";; esac
node process.mjs /home/user/retrofury/assets/cars/hd/$c.glb g1/$c.glb --iters=10 >/dev/null && node rebake.mjs g1/$c.glb final/hd/$c.glb final/$c.glb $extra 2>&1 | grep -v prune | sed "s/^/$c: /"
