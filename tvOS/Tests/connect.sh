#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
cp ../back-view.js ../crib-view.js ../chess-view.js ../sky-view.js ../crosscourt.js ../court-view.js Score.js ../audio.js Canvas.js ../rules.js ../view.js "$out"
xcrun swiftc -O Soundtrack.swift Renderer.swift Room.swift Tests/ConnectTest.swift -o "$out/connect"
"$out/connect" "$1" "$out"
