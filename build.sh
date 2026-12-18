#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p dist
cd extension
zip -q -X -FS ../dist/BiliMute-BETA.zip manifest.json *.js *.css icon*.png mute*.png popup.html
unzip -t ../dist/BiliMute-BETA.zip
