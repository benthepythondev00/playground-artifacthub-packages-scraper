#!/usr/bin/env bash
set -eu
: "${APIFY_TOKEN:?Set APIFY_TOKEN first}"
curl --disable --fail-with-body --silent --show-error --max-time 320 \
  'https://api.apify.com/v2/acts/benthepythondev~artifacthub-packages-scraper/run-sync-get-dataset-items?memory=512&maxTotalChargeUsd=0.00605' \
  -H "Authorization: Bearer $APIFY_TOKEN" \
  -H 'Content-Type: application/json' \
  --data-binary @- <<'JSON'
{
  "query": "nginx",
  "maxResults": 3
}
JSON
