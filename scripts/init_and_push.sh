#!/usr/bin/env bash
set -euo pipefail
: "${REPO_NAME:=mcp-registry-mirror}"
: "${GITHUB_USER:=cbwinslow}"
: "${GIT_EMAIL:=blaine.winslow@gmail.com}"
: "${GIT_NAME:=CBW}"
: "${REMOTE:=git@github.com:${GITHUB_USER}/${REPO_NAME}.git}"
git init -b main
git config user.email "$GIT_EMAIL"
git config user.name "$GIT_NAME"
git add .
git commit -m "feat: initial MCP registry mirror with diff/scores/search"
git remote add origin "$REMOTE"
git push -u origin main
echo "Pushed to $REMOTE"
