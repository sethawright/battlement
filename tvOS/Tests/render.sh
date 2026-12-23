#!/bin/sh
# Render sample matches natively. Pass a game ID to check one game in games/.
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
echo "Output: $out"
sh Tests/resources.sh "$out"
xcrun swiftc -O Soundtrack.swift Renderer.swift Tests/RenderTest.swift -o "$out/render"
node Tests/frames.mjs "${1:-}" > "$out/frames"
"$out/render" "$out" "$out" "${1:-}" < "$out/frames"
