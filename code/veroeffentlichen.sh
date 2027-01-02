#!/bin/bash
# Exportiert die Version und lädt Code + Update in den Zweig "vom-sofa-zum-chef". Aufruf: ./veroeffentlichen.sh "Was ist neu"
set -e
cd "$(dirname "$0")"
G=${GODOT:-/home/claude/tools/Godot_v4.3-stable_linux.x86_64}
Z=${ZWEIG:-/home/claude/game-update}
V=$(grep -oP 'const VERSION := \K[0-9]+' daten/daten.gd)
timeout 400 "$G" --headless --path . --export-release Windows build/VomSofaZumChef.exe >/tmp/export.log 2>&1 || true
[ "$(stat -c %s build/VomSofaZumChef.pck)" -gt 5000000 ]
if [ ! -d "$Z/.git" ]; then
	git init -q "$Z"; git -C "$Z" remote add origin https://github.com/vbmuc/game
fi
git -C "$Z" checkout -q --orphan neu$V-$RANDOM 2>/dev/null
rm -rf "$Z/code"; mkdir -p "$Z/code"; tar cf - --exclude=./.godot --exclude=./build --exclude="./Vorschau*" --exclude="./*.zip" . | tar xf - -C "$Z/code"
rm -rf "$Z/updates"; mkdir -p "$Z/updates"
cp build/VomSofaZumChef.pck "$Z/updates/spiel-$V.pck"
cp build/LIESMICH.txt "$Z/LIESMICH.txt"
python3 - "$V" "$Z" "$1" <<'P'
import sys,json,hashlib
v,z,neu=sys.argv[1:4]
h=hashlib.sha256(open(f'{z}/updates/spiel-{v}.pck','rb').read()).hexdigest()
json.dump({"version":int(v),"datei":f"spiel-{v}.pck","sha256":h,"neu":neu},open(f'{z}/updates/version.json','w'),ensure_ascii=False,indent=1)
P
cd "$Z"; git add -A
git commit -q -m "Vom Sofa zum Chef, Version $V: $1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01S7xqvnY5i8Qpy4jd78mcm1"
git push -q -f origin HEAD:refs/heads/vom-sofa-zum-chef
echo "Version $V veröffentlicht: $(git rev-parse --short HEAD)"
