#!/usr/bin/env bash
set -euo pipefail

echo "TreuePass installer"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is not installed or not available in PATH."
  exit 1
fi

NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])")"
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Node.js 20 or newer is required. Current version: $(node -v)"
  exit 1
fi

if [ ! -f ".env" ]; then
  cp .env.production.example .env
  echo "Created .env from .env.production.example"
fi

mkdir -p data
npm ci --omit=dev

echo
echo "Install complete."
echo "Edit .env, then start with: npm start"
echo "Health check: /api/health"
