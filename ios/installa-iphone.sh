#!/bin/bash
# Compila Kairos sul Mac e la installa su iPhone e iPad collegati, con l'account Apple gratuito di Xcode.
# L'installazione vale 7 giorni: rilanciarla la rinnova, e attività e statistiche restano.
set -euo pipefail
stop() { echo; echo "✗ $1"; exit 1; }
trap 'echo; echo "✗ Qualcosa non ha funzionato. Mandami le ultime righe qui sopra."' ERR

export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
[ -d "$DEVELOPER_DIR" ] || stop "Non trovo Xcode nella cartella Applicazioni."
xcodebuild -version >/dev/null 2>&1 || stop "Apri Xcode una volta, accetta le condizioni e riprova."

DIR="$HOME/Library/Caches/Kairos-iPhone"
mkdir -p "$DIR"
cd "$DIR"

echo "1/4 Cerco il tuo account Apple in Xcode…"
TEAM=$(python3 - <<'P'
import plistlib,subprocess
try: d=plistlib.loads(subprocess.run(["defaults","export","com.apple.dt.Xcode","-"],capture_output=True).stdout)
except Exception: d={}
teams=[]
for k in ("IDEProvisioningTeamByIdentifier","IDEProvisioningTeams"):
    for v in (d.get(k) or {}).values():
        teams+=[t for t in (v if isinstance(v,list) else [v]) if isinstance(t,dict) and t.get("teamID")]
teams.sort(key=lambda t:not t.get("isFreeProvisioningTeam"))
print(teams[0]["teamID"] if teams else "")
P
)
[ -n "$TEAM" ] || stop "In Xcode non c'è ancora il tuo account Apple: aggiungilo da Xcode, Settings, Accounts."

echo "2/4 Cerco iPhone e iPad collegati…"
xcrun devicectl list devices --json-output devices.json >/dev/null
DEVICES=$(python3 - <<'P'
import json
for d in json.load(open("devices.json"))["result"]["devices"]:
    h=d.get("hardwareProperties",{}); c=d.get("connectionProperties",{})
    if h.get("platform") in ("iOS","iPadOS") and h.get("reality","physical")=="physical" and c.get("pairingState")=="paired" and c.get("tunnelState")!="unavailable":
        print(d["identifier"]+"\t"+h.get("udid","")+"\t"+d.get("deviceProperties",{}).get("name","dispositivo"))
P
)
[ -n "$DEVICES" ] || stop "Non vedo nessun iPhone o iPad. Collegalo con il cavo, sbloccalo e tocca Autorizza."

echo "3/4 Preparo l'ultima versione di Kairos (qualche minuto la prima volta)…"
rm -rf codice && mkdir codice
curl -fsSL "https://codeload.github.com/IgnazioF321621/kairos/tar.gz/${KAIROS_RAMO:-main}" | tar xz -C codice --strip-components 1
if [ ! -x xcodegen/bin/xcodegen ]; then
  curl -fsSL -o xcodegen.zip https://github.com/yonaskolb/XcodeGen/releases/download/2.44.1/xcodegen.zip
  rm -rf xcodegen && unzip -q xcodegen.zip && rm xcodegen.zip
fi
(cd codice/ios && ../../xcodegen/bin/xcodegen generate --quiet)
# Compilare per il dispositivo collegato lo registra anche nell'account gratuito.
while IFS=$'\t' read -r ID UDID NAME; do
  echo "    $NAME"
  xcodebuild -project codice/ios/Kairos.xcodeproj -scheme Kairos -configuration Release -destination "id=$UDID" \
    -derivedDataPath compilata -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
    DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Automatic -quiet build </dev/null
  echo "4/4 Installo su $NAME…"
  xcrun devicectl device install app --device "$ID" compilata/Build/Products/Release-iphoneos/Kairos.app </dev/null >/dev/null
  echo "✓ Kairos è su $NAME, valida fino al $(date -v+7d '+%d/%m/%Y')."
done <<< "$DEVICES"
