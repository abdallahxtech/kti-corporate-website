#!/usr/bin/env sh
# Build the public site for Cloudflare Pages into ./dist
# Only approved, public files are copied. pending-credentials/, docs and tests
# are never published.
set -eu
rm -rf dist
mkdir -p dist
cp index.html privacy.html terms.html 404.html styles.css config.js script.js dist/
cp -R assets dist/assets
cp cloudflare/_headers cloudflare/robots.txt cloudflare/sitemap.xml dist/
printf 'ok\n' > dist/healthz
echo "Built dist/ with $(find dist -type f | wc -l) files"
