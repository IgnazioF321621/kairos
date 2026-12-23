#!/bin/bash
# Compila Kairos e crea build/Kairos.app e build/Kairos.zip (lo esegue GitHub Actions su un Mac).
set -euo pipefail
cd "$(dirname "$0")/.."
APP=build/Kairos.app
rm -rf build
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" build/AppIcon.iconset
for a in arm64 x86_64; do
  swiftc -O -swift-version 5 -target "$a-apple-macos13.0" Sources/*.swift -o "build/Kairos-$a"
done
lipo -create build/Kairos-arm64 build/Kairos-x86_64 -output "$APP/Contents/MacOS/Kairos"
cp Support/Info.plist "$APP/Contents/"
cp Sources/Kairos.html "$APP/Contents/Resources/"
for s in 16 32 128 256 512; do
  sips -z $s $s Support/icon.png --out "build/AppIcon.iconset/icon_${s}x${s}.png" >/dev/null
  sips -z $((s*2)) $((s*2)) Support/icon.png --out "build/AppIcon.iconset/icon_${s}x${s}@2x.png" >/dev/null
done
iconutil -c icns build/AppIcon.iconset -o "$APP/Contents/Resources/AppIcon.icns"
xattr -cr "$APP"
# Firma locale con un'identità sempre uguale, così macOS ricorda i permessi tra una versione e l'altra.
ID=$(/usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" Support/Info.plist)
codesign --force -s - --identifier "$ID" -r="designated => identifier \"$ID\"" "$APP"
codesign --verify --deep --strict "$APP"
(cd build && ditto -c -k --keepParent Kairos.app Kairos.zip)
echo "Creato build/Kairos.zip"
