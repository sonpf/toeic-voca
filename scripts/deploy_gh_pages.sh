#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
DEPLOY_GH=1 npm run build
touch dist/.nojekyll
TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT
cp -R dist/. "$TMP_DIR/"
REMOTE_URL=$(git remote get-url origin)
(
  cd "$TMP_DIR"
  git init -q -b gh-pages
  git add -A
  git commit -q -m "Deploy TOEIC VOCA 30 PWA"
  git push -f "$REMOTE_URL" gh-pages:gh-pages
)
echo "Deployed dist/ to gh-pages -> $REMOTE_URL"
