#!/bin/bash
# Installa Kairos su un dispositivo simulato, le dà qualche attività e fotografa le schede: prova.sh "iPhone 17" iphone
set -euo pipefail
cd "$(dirname "$0")/.."
ID=local.ignazio.kairos
U=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
print([d['udid'] for r,l in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS-26' in r for d in l if d['name']==sys.argv[1]][-1])" "$1")
xcrun simctl boot "$U"
xcrun simctl bootstatus "$U" >/dev/null
xcrun simctl install "$U" ios/build/dd/Build/Products/Debug-iphonesimulator/Kairos.app
xcrun simctl privacy "$U" grant calendar "$ID"
xcrun simctl privacy "$U" grant reminders "$ID"
DATI="$(xcrun simctl get_app_container "$U" "$ID" data)/Library/Application Support"
mkdir -p "$DATI"
python3 - "$DATI/data.json" <<'P'
import json,sys,time
t=lambda i,n,e,**x:dict(id=i,name=n,est=e,done=0,completed=False,**x)
json.dump({"day":time.strftime("%Y-%m-%d"),"currentTask":"a","tasks":[t("a","Preparare la relazione",2),t("b","Rispondere alla posta",1,prio=3)]},open(sys.argv[1],"w"))
P
for scheda in oggi attivita riepilogo altro; do
  xcrun simctl launch --terminate-running-process "$U" "$ID" -prova YES -scheda "$scheda" -AppleLanguages "(it)" -AppleLocale it_IT
  sleep 12
  xcrun simctl io "$U" screenshot "foto/$2-$scheda.png"
  [ "$2" = ipad ] && break
done
# La lettura di Calendario e Promemoria è arrivata fino ai dati salvati?
python3 - "$DATI/data.json" <<'P'
import json,sys
p=json.load(open(sys.argv[1]))["plan"]
print("fonti:",p["sources"],"errori:",p["err"])
assert p["last"]>0 and p["sources"] and p["err"]=={"cal":False,"rem":False}
P
xcrun simctl shutdown "$U"
