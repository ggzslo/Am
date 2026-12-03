#!/usr/bin/env bash
# Hermes Agent auf dem VPS einrichten (Teil 1: Benutzer + Installation).
# Als root auf dem VPS ausführen:  bash setup.sh
# Danach geht es mit ANLEITUNG.md, Schritt 3, weiter.
set -euo pipefail

AGENT_USER="hermes"

if [[ $EUID -ne 0 ]]; then
  echo "Bitte als root ausführen (sudo bash setup.sh)." >&2
  exit 1
fi

echo "==> Pakete installieren"
apt-get update -y
apt-get install -y curl git ca-certificates

echo "==> Eigenen Benutzer '$AGENT_USER' anlegen (ohne sudo-Rechte)"
if ! id "$AGENT_USER" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$AGENT_USER"
fi

echo "==> Hermes Agent als '$AGENT_USER' installieren"
su - "$AGENT_USER" -c 'curl -fsSL https://hermes-agent.nousresearch.com/install.sh | bash'

echo "==> Dienst nach Logout weiterlaufen lassen"
loginctl enable-linger "$AGENT_USER"

cat <<EOF

Fertig mit Teil 1.
Weiter mit:   su - $AGENT_USER
dann:         hermes model           (Custom endpoint: https://api.venice.ai/api/v1 + Venice-Key + Modell)
              hermes gateway setup   (Telegram-Bot-Token + deine User-ID)
              hermes gateway install && hermes gateway start
EOF
