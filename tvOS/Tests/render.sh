#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
echo "Output: $out"
cp Canvas.js ../rules.js ../view.js "$out"
xcrun swiftc -O Renderer.swift Tests/RenderTest.swift -o "$out/render"
node Tests/frames.mjs > "$out/frames"
"$out/render" "$out" "$out" < "$out/frames"
