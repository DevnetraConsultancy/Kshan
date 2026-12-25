#!/bin/sh
# Copies the files the browser needs to dist/Kshan and zips them. Run: sh tools/package.sh
set -e
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' manifest.json)
rm -rf dist && mkdir -p dist/Kshan
cp -r manifest.json ./*.js ./*.html ./*.css icons LICENSE.txt dist/Kshan/
(cd dist && zip -qr "Kshan-v$version.zip" Kshan)
echo "dist/Kshan and dist/Kshan-v$version.zip are ready"
