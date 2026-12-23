#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
out=$(mktemp -d)
sh Tests/resources.sh "$out"
xcrun swiftc -O Soundtrack.swift Renderer.swift Room.swift Tests/ConnectTest.swift -o "$out/connect"
"$out/connect" "$1" "$out"
