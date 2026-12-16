#!/bin/sh
# Prépare un morceau pour le jeu : MP3 192 kb/s stéréo 44,1 kHz, ramené à -14 LUFS (même niveau que les autres).
# Usage : tools/music/prep.sh <fichier source> <nom_sortie_sans_extension>
# Résultat : assets/music/<nom>.mp3 ; puis l'ajouter dans MUSIC_FILES et dans la radio voulue (src/shared/music.js).
set -e
[ $# -eq 2 ] || { echo "usage : $0 <source> <nom>"; exit 1; }
ffmpeg -hide_banner -loglevel error -y -i "$1" -vn -af loudnorm=I=-14:TP=-1.5:LRA=11 -ar 44100 -ac 2 -b:a 192k "assets/music/$2.mp3"
echo "assets/music/$2.mp3 ($(du -h "assets/music/$2.mp3" | cut -f1))"
