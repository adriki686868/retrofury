#!/bin/sh
# Compresse les banques de moteurs (FLAC sans perte, au sample près) et écrit leurs tables : sh tools/sfx/pack_banks.sh <dossier de engine_bank>
set -e
cd "$(dirname "$0")/../.."
mkdir -p assets/sfx/engines
{
  echo "// Tables des banques de moteurs (assets/sfx/engines/*.flac), écrites par tools/sfx/pack_banks.sh : ne pas modifier à la main."
  echo "// t = [régime, charge 0/1, échantillons par cycle, cycles, position, niveau] ; pops = [position, longueur] des pétarades."
  echo "export const ENGINE_BANKS = {"
  for j in "$1"/*.json; do
    id=$(basename "$j" .json)
    ffmpeg -v error -y -f s16le -ar 32000 -ac 1 -i "$1/$id.s16" -compression_level 12 -map_metadata -1 -fflags +bitexact -flags:a +bitexact "assets/sfx/engines/$id.flac"
    echo "  $id: $(sed 's/"\([a-z0-9]*\)":/\1: /g; s/id: "[a-z0-9]*",//; s/\.0*\([],]\)/\1/g; s/\(\.[0-9]*[1-9]\)0*\([],]\)/\1\2/g' "$j"),"
  done
  echo "};"
} > src/client/engineBanks.js
