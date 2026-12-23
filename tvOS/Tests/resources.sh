#!/bin/sh
# Copy the scripts that the app bundles, for the macOS test tools.
set -eu
cp ../back-view.js ../crib-view.js ../chess-view.js ../sky-view.js ../crosscourt.js ../court-view.js Score.js ../audio.js Canvas.js Modules.js ../rules.js ../view.js ../games.js "$1"
cp -R ../games ../kit "$1"
