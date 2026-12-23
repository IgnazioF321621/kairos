#!/bin/bash
# Prima installazione di Kairos sul Mac: scarica l'ultima versione, la mette in Applicazioni
# e sostituisce Focus (il nome di prima). Attività e statistiche restano.
# Uso: installa.sh [Kairos.zip già scaricato]
set -euo pipefail
main() {
  local T DEST SAVE
  T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
  if [ -n "${1:-}" ]; then cp "$1" "$T/Kairos.zip"
  else echo "Scarico Kairos…"; curl -fsSL -o "$T/Kairos.zip" https://github.com/IgnazioF321621/kairos/releases/latest/download/Kairos.zip; fi
  ditto -x -k "$T/Kairos.zip" "$T"
  xattr -cr "$T/Kairos.app"
  codesign --verify --deep --strict "$T/Kairos.app"

  DEST=/Applications; [ -w "$DEST" ] || { DEST="$HOME/Applications"; mkdir -p "$DEST"; }
  pkill -x Focus || true; pkill -x Kairos || true; sleep 1
  # Copia di sicurezza dei dati, poi Kairos li riprende da sola al primo avvio.
  SAVE="$HOME/Library/Application Support/Kairos/prima-di-kairos"
  mkdir -p "$SAVE"
  if [ -f "$HOME/Library/Application Support/Focus/data.json" ] && [ ! -f "$SAVE/data.json" ]; then
    cp "$HOME/Library/Application Support/Focus/data.json" "$SAVE/"
  fi
  rm -rf "$DEST/Kairos.app"
  ditto "$T/Kairos.app" "$DEST/Kairos.app"
  # Solo ora che Kairos è al suo posto si toglie la vecchia Focus, conservandone una copia compressa.
  for d in /Applications "$HOME/Applications"; do
    if [ "$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$d/Focus.app/Contents/Info.plist" 2>/dev/null)" = local.ignazio.focus ]; then
      ditto -c -k --keepParent "$d/Focus.app" "$SAVE/Focus.app.zip" && rm -rf "$d/Focus.app"
    fi
  done
  osascript >/dev/null 2>&1 <<OSA || true
tell application "Finder"
  if exists alias file "Focus" of desktop then delete alias file "Focus" of desktop
  if not (exists alias file "Kairos" of desktop) then make alias file to POSIX file "$DEST/Kairos.app" at desktop with properties {name:"Kairos"}
end tell
OSA
  open "$DEST/Kairos.app"
  echo "Fatto: Kairos è in Applicazioni."
}
main "$@"
