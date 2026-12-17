#!/usr/bin/env bash
# Renders each part to stl/<name>.stl. Usage: ./build.sh [part ...]
set -euo pipefail
cd "$(dirname "$0")"
parts=("$@")
[ ${#parts[@]} -eq 0 ] && parts=(fittest frame button notch_plug cover mount_skadis mount_keyhole mount_stand)
mkdir -p stl
for p in "${parts[@]}"; do
  [ -f "$p.scad" ] || { echo "skip $p (no file yet)"; continue; }
  log=$(openscad -o "stl/$p.stl" "$p.scad" 2>&1) || { echo "$log"; exit 1; }
  if echo "$log" | grep -qE "WARNING|ERROR"; then echo "$log" | grep -E "WARNING|ERROR"; exit 1; fi
  echo "built $p"
done
