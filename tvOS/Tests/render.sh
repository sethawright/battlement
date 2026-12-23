#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
echo "Output: $out"
cp ../back-view.js ../crib-view.js ../chess-view.js ../sky-view.js ../crosscourt.js ../court-view.js Score.js ../audio.js Canvas.js ../rules.js ../view.js "$out"
xcrun swiftc -O Soundtrack.swift Renderer.swift Tests/RenderTest.swift -o "$out/render"
node Tests/frames.mjs > "$out/frames"
"$out/render" "$out" "$out" < "$out/frames"
