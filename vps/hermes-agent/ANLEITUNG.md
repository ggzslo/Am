# Hermes Agent mit unzensiertem Modell auf dem VPS

Das ist der Aufbau aus dem Video von Julian Ivanov:

- **Hermes Agent** (Open Source von Nous Research) läuft rund um die Uhr auf dem VPS.
- Dahinter steckt ein **unzensiertes bzw. „abliterated“ Modell**, das per API pro Anfrage abgerechnet wird. Im Video ist das „GLM 5.3 Flash uncensored“ für etwa 0,55 $ pro 1 Mio. Output-Tokens.
- Gesteuert wird der Agent über einen **Telegram-Bot**, der nur dir antwortet.
- Laut Video ist der Einsatzzweck, die eigene Website und den eigenen Server auf Sicherheitslücken zu prüfen.

---

## 0. Vorher klären: welcher Server?

Der Agent bekommt eine **Shell auf dem Server** und führt dort Befehle aus. Ein unzensiertes Modell lehnt dabei nichts ab.

- **Am besten:** ein eigener, kleiner VPS nur für den Agenten. Im Video ist das ein Hostinger KVM 2.
- **Wenn es der VPS mit den Kunden-Websites sein soll:** Der Agent läuft unten als eigener Benutzer `hermes` **ohne sudo**. Dann kann er die Websites nicht verändern. Gib ihm trotzdem kein sudo, und keine Zugangsdaten zu Datenbanken oder Hosting.

## 1. API-Key für das unzensierte Modell holen

Im Video wird ein Anbieter mit Pay-per-Token genutzt. Beim Erstellen des Keys stellt man dort „private models only“ und ein **Ausgabenlimit (Spending Limit)** ein.

Mögliche Anbieter:

| Anbieter | Base-URL (OpenAI-kompatibel) | Hinweis |
|---|---|---|
| Venice.ai | `https://api.venice.ai/api/v1` | hat eigene unzensierte Modelle, Key mit Limit möglich |
| OpenRouter | (in Hermes eingebaut, Provider `openrouter`) | nach „uncensored“ / „abliterated“ suchen |

➡ **Unbedingt ein monatliches Ausgabenlimit setzen**, zum Beispiel 10 €.

## 2. Telegram-Bot anlegen (am Handy oder in Telegram Desktop)

1. Den Chat mit **@BotFather** öffnen und `/newbot` schicken. Einen Namen vergeben und einen Benutzernamen, der auf `bot` endet.
   → Du bekommst einen **Bot-Token** wie `123456789:ABC...`.
2. Den Chat mit **@userinfobot** öffnen. Er antwortet mit deiner **numerischen User-ID**.

Beides gleich bereithalten, aber **nirgends öffentlich posten**.

## 3. Auf dem VPS installieren

Per SSH als root einloggen, die Datei `setup.sh` auf den Server kopieren und ausführen:

```bash
scp vps/hermes-agent/setup.sh root@DEIN-VPS:/root/
ssh root@DEIN-VPS
bash /root/setup.sh
```

Das Skript legt den Benutzer `hermes` an, installiert Hermes Agent und sorgt dafür, dass der Dienst auch nach dem Logout weiterläuft.

## 4. Modell und Telegram einrichten

```bash
su - hermes

hermes model
#  -> "Custom endpoint" wählen (bei Venice) bzw. "OpenRouter"
#  -> Base-URL und API-Key eintragen, das unzensierte Modell auswählen

hermes gateway setup
#  -> Bot-Token aus Schritt 2 einfügen
#  -> Bei "allowed users" NUR deine User-ID eintragen

hermes gateway install
hermes gateway start
hermes gateway status
```

Die Einstellungen landen hier:

- `~/.hermes/config.yaml`: Modell, Provider, Base-URL
- `~/.hermes/.env`: geheime Werte, zum Beispiel:
  ```
  TELEGRAM_BOT_TOKEN=...
  TELEGRAM_ALLOWED_USERS=123456789
  ```

**Niemals** `GATEWAY_ALLOW_ALL_USERS=true` setzen. Sonst kann jeder, der den Bot findet, Befehle auf eurem Server ausführen.

## 5. Testen

Schreib deinem Bot in Telegram, zum Beispiel:
„Schau dir den Server an, auf dem du läufst. Wie könnte ein Angreifer hier reinkommen, und was sollte ich absichern?“

Bei Problemen hilft:

```bash
hermes doctor
journalctl --user -u hermes-gateway -f
tail -f ~/.hermes/logs/errors.log
```

## Sicherheits-Checkliste

- [ ] Agent läuft als `hermes`, **nicht als root**, und hat **kein sudo**.
- [ ] `TELEGRAM_ALLOWED_USERS` enthält nur eure eigenen IDs.
- [ ] Beim Modell-Anbieter ist ein Ausgabenlimit gesetzt.
- [ ] API-Key und Bot-Token sind nur in `~/.hermes/.env` gespeichert, nicht in Git oder im Chat.
- [ ] Sicherheitstests nur gegen **eigene** Systeme bzw. die von Kunden mit deren schriftlicher Erlaubnis. Fremde Systeme zu scannen ist strafbar (§ 202a ff. StGB).
