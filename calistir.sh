#!/usr/bin/env bash
# İki agent'ı (org_asistani + calisan_asistani) ADK sunucusuyla başlatır.
#   ./calistir.sh        -> api_server (React arayüzü için, port 8000)
#   ./calistir.sh web    -> ADK'nın kendi geliştirici arayüzü (adk web, port 8000)
set -euo pipefail
cd "$(dirname "$0")"

if [ -z "${PYTHON:-}" ]; then
  PYTHON=python3
  [ -x .venv/bin/python ] && PYTHON=.venv/bin/python
fi
KOMUT=api_server
if [ "${1:-}" = "web" ]; then
  KOMUT=web
fi
exec "$PYTHON" -m google.adk.cli "$KOMUT" --allow_origins=http://localhost:5173 --port 8000 .
