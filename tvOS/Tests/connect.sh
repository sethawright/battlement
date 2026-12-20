#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
cp Canvas.js ../rules.js ../view.js "$out"
xcrun swiftc -O Renderer.swift Room.swift Tests/ConnectTest.swift -o "$out/connect"
"$out/connect" "$1" "$out"
