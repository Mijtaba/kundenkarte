#!/usr/bin/env bash
set -euo pipefail

export NODE_ENV="${NODE_ENV:-production}"
export APP_ENV="${APP_ENV:-production}"

node server.js
