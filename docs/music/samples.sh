#!/bin/sh
# Fetches the instrument recordings that band.mjs plays, about 230 MB. They are all public domain (CC0). Run: sh docs/music/samples.sh
# They stay out of the repo. Only the finished track is part of the game.
set -e
mkdir -p "$(dirname "$0")/samples"
cd "$(dirname "$0")/samples"
get() {
  name=$1 url=$2; shift 2
  [ -d "$name" ] || git clone -q --filter=blob:none --no-checkout --depth 1 "$url" "$name"
  git -C "$name" config core.longpaths true
  printf '%s\n' "$@" | git -C "$name" sparse-checkout set --no-cone --stdin
  git -C "$name" checkout -q
}
get vcsl https://github.com/sgossner/VCSL.git /LICENSE \
  '/Chordophones/Zithers/Dan Tranh/Normal/*_f_*' '/Chordophones/Zithers/Upright Piano, Yamaha/Sustains/*_vl2_rr1.wav' \
  '/Idiophones/Struck Idiophones/Vibraphone/Soft Mallets/*_v2_*' '/Idiophones/Struck Idiophones/Claves/Claves1*' \
  '/Idiophones/Struck Idiophones/Woodblock/*' '/Membranophones/Struck Membranophones/Conga/*'
get vsco https://github.com/sgossner/VSCO-2-CE.git /LICENSE \
  '/Strings/Solo Contrabass/Pizz/*_v1_*' '/Strings/Violin Section/susVib/*_v1*' '/Strings/Viola Section/susvib/*_v1_*' \
  '/Strings/Cello Section/susvib/*_v1_1.wav' '/Woodwinds/Flute/susvib/*_1.wav'
get guitar https://github.com/sfzinstruments/karoryfer.shinyguitar.git /LICENSE '/Samples/acoustic/*_vl2_rr1_1.wav' '/Samples/acoustic/*_vl2_rr2_1.wav'
