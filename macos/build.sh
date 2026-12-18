#!/bin/sh
# Build a local, ad-hoc signed development app. No developer account needed.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist
out=$(mktemp -d "$PWD/dist/local.XXXXXX")
app="$out/BiliMute.app"
ext="$app/Contents/PlugIns/BiliMuteExtension.appex"
version=$(plutil -extract version raw extension/manifest.json)

bundle() {
  mkdir -p "$1/Contents/MacOS" "$1/Contents/Resources"
  plist="$1/Contents/Info.plist"
  plutil -create xml1 "$plist"
  plutil -insert CFBundleIdentifier -string "io.github.xdnyb.BiliMuteDev$2" "$plist"
  plutil -insert CFBundleName -string "$3" "$plist"
  plutil -insert CFBundleExecutable -string "$3" "$plist"
  plutil -insert CFBundlePackageType -string "$4" "$plist"
  plutil -insert CFBundleVersion -string "$version" "$plist"
  plutil -insert CFBundleShortVersionString -string "$version" "$plist"
  plutil -insert CFBundleInfoDictionaryVersion -string 6.0 "$plist"
}
bundle "$app" "" BiliMute APPL
plutil -insert NSPrincipalClass -string NSApplication "$plist"
plutil -insert CFBundleIconFile -string BiliMute.icns "$plist"
icons="$out/BiliMute.iconset"
mkdir "$icons"
for n in 16 32 128 256 512; do
  for factor in 1 2; do
    size=$((n * factor))
    suffix=""
    if [ "$factor" = 2 ]; then suffix="@2x"; fi
    sips -z "$size" "$size" extension/icon512.png --out "$icons/icon_${n}x${n}$suffix.png" >/dev/null
  done
done
iconutil -c icns "$icons" -o "$app/Contents/Resources/BiliMute.icns"
bundle "$ext" .Extension BiliMuteExtension XPC!
plutil -insert CFBundleDisplayName -string '测试版 · BiliMute 全局静音' "$plist"
plutil -insert NSExtension -dictionary "$plist"
plutil -insert NSExtension.NSExtensionPointIdentifier -string com.apple.Safari.web-extension "$plist"
plutil -insert NSExtension.NSExtensionPrincipalClass -string BiliMuteHandler "$plist"
sh build.sh
unzip -q dist/BiliMute-BETA.zip -d "$ext/Contents/Resources"
xcrun clang -fobjc-arc -fblocks -framework AppKit -framework SafariServices macos/host.m -o "$app/Contents/MacOS/BiliMute"
xcrun clang -fobjc-arc -fapplication-extension -framework Foundation -Wl,-e,_NSExtensionMain macos/handler.m -o "$ext/Contents/MacOS/BiliMuteExtension"
for target in "$ext" "$app"; do
  plutil -lint "$target/Contents/Info.plist"
  codesign --force -s - --entitlements macos/sandbox.plist "$target"
done
codesign --verify --deep --strict --verbose=2 "$app"
echo "$app"
