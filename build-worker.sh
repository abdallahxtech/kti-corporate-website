#!/usr/bin/env sh
# Regenerates cloudflare/worker-enquiry.js from functions/api/enquiry.js
set -eu
python3 - <<'PY'
src=open('functions/api/enquiry.js').read()
body=src.replace('export async function onRequestPost','async function onRequestPost').replace('export async function onRequestOptions','async function onRequestOptions')
body=body[:body.index('export const onRequest =')]
old=open('cloudflare/worker-enquiry.js').read()
header=old[:old.index('*/')+3]
footer=old[old.index('\nexport default {'):]
open('cloudflare/worker-enquiry.js','w').write(header+body.split('*/',1)[1].lstrip('\n')+footer)
PY
echo "cloudflare/worker-enquiry.js regenerated"
