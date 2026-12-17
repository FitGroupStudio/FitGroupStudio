#!/bin/sh
# Gera a pasta pages/ (ficheiros estáticos + _worker.js) para o Cloudflare Pages.
set -e
cd "$(dirname "$0")/.."
rm -rf dist pages
npx wrangler deploy --dry-run --outdir dist -c wrangler.workers.jsonc
mkdir -p pages
cp -R public/. pages/
cp dist/index.js pages/_worker.js
rm -rf dist
echo "pages/ pronto"
