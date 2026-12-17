#!/usr/bin/env bash
set -euo pipefail

rm -rf dist
mkdir -p dist

STATIC_FILES=(
  index.html
  login.html
  signup.html
  dashboard.html
  style.css
  auth.css
  script.js
  assistant.js
  auth.js
  otp-auth.js
  firebase-config.js
  logo.jpg
  logo-512.png
  favicon.ico
  favicon-48x48.png
  favicon-96x96.png
  favicon-192x192.png
  apple-touch-icon.png
  site.webmanifest
  robots.txt
  sitemap.xml
  llms.txt
  google49f4a1402275d8ad.html
  _headers
)

cp "${STATIC_FILES[@]}" dist/
cp -R krushna-tools dist/
cp -R salon dist/
