# ASC Lajen – Kursanmeldungen

Plattform für den Amateursportclub Lajen/Raiffeisen: Mitglieder registrieren sich, Admins legen Kurse und Sektionen an, Teilnehmer buchen Tennisplätze und zahlen über Stripe oder Banküberweisung.

Farben wie auf [asclajen.com](https://www.asclajen.com): Rot `#e40000`, Grün `#228212`, Türkis `#007c94`.

## Funktionen

- Registrierung mit Benutzername, Geburtsdatum und Passwort
- Mitgliederverwaltung: alle Personen, Haupt-Admin und Sektions-Admins
- Sektionen anlegen und Mitgliedern zuweisen
- Kurse pro Sektion – nur Sektions-Admins (oder Haupt-Admin) legen Kurse an
- Tennisplatz-Reservierung mit Kalenderübersicht
- Kursbuchung und Zahlung über Stripe Checkout oder Banküberweisung

## Repository auf GitHub anlegen

Render braucht **GitHub** (nicht Origin). So legst du das Repo an:

Repository: [github.com/ASCLAJEN/sportverein.lajen](https://github.com/ASCLAJEN/sportverein.lajen)

```bash
git clone https://github.com/ASCLAJEN/sportverein.lajen.git
cd sportverein.lajen
```

## Auf Render veröffentlichen

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/ASCLAJEN/sportverein.lajen)

1. Button klicken oder bei [Render](https://dashboard.render.com) → **New** → **Blueprint**.
2. GitHub-Account verbinden und Repo `ASCLAJEN/sportverein.lajen` wählen.
3. **Deploy Blueprint** – `render.yaml` legt Web-Service und Postgres in Frankfurt an.
4. Nach dem Deploy ist die App unter **https://app.asclajen.com** erreichbar.
5. **Einmalig** Demo-Daten laden (Render Shell oder lokal): `npm run db:seed`. Beim normalen Deploy wird der Seed **nicht** erneut ausgeführt – gelöschte Plätze/Fahrzeuge bleiben weg.

Für Zahlungen die sensiblen Stripe- und Bankdaten pro Sektion ausschließlich in
Render → Environment setzen (siehe unten). In der App-Datenbank wird nur ein
nicht-geheimer Env-Key pro Sektion gespeichert.

## Lokal starten

Voraussetzungen: Node.js 20.9 oder neuer und PostgreSQL.

```bash
cp .env.example .env
# AUTH_SECRET durch eine lange Zufallszeichenkette ersetzen

# Variante A: Docker
docker compose up -d

# Variante B: lokale PostgreSQL-Datenbank asclajen / User asclajen

npm install
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Die App läuft unter [http://127.0.0.1:4521](http://127.0.0.1:4521).

### Demo-Zugänge nach dem Seed

| Rolle | Benutzername | Passwort |
| --- | --- | --- |
| Haupt-Admin | admin | Admin1234 |
| Teilnehmer | max | User1234 |
| Sektions-Admin Tennis | tennis | Tennis1234 |

## Zahlungsdaten

Kartenzahlungen laufen über Stripe Connect: ein Express-Konto pro Sektion, angelegt unter Betreiber → Verein bei der jeweiligen Sektion. Die Auszahlung geht auf die IBAN dieser Sektion. Reicht das Guthaben dieses Kontos für eine Erstattung nicht, schlägt die Kartenerstattung fehl und der Betrag erscheint unter den Rücküberweisungen. Dafür in Render `STRIPE_CONNECT_SECRET_KEY` und `STRIPE_CONNECT_WEBHOOK_SECRET` setzen. Der Webhook `https://<plattform>/api/stripe/webhook` hört auf verbundene Konten (`account.updated`, `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `invoice.paid`). Pro Stripe-Konto dieselben Events aktivieren: `checkout.session.completed`, `checkout.session.expired`, `payment_intent.succeeded`, `invoice.paid`.

Solange eine Sektion kein Connect-Konto hat, gilt weiter ihr eigener Schlüssel (ohne Anführungszeichen, danach **Manual Deploy**). Den nicht-geheimen Key wie `TENNIS` unter Admin → Sektionen speichern:

```
PAYMENT_TENNIS_STRIPE_SECRET_KEY=sk_test_xxxxxxxx   # Secret (sk_…) oder Restricted Key (rk_…)
PAYMENT_TENNIS_STRIPE_WEBHOOK_SECRET=whsec_xxxxxxxx
PAYMENT_TENNIS_BANK_ACCOUNT_HOLDER=ASC Lajen Tennis
PAYMENT_TENNIS_BANK_IBAN=IT00X0000000000000000000000
NEXT_PUBLIC_APP_URL=https://app.asclajen.com
```

Platzhalter wie `sk_test_...` gelten nicht als Schlüssel. Erlaubt: `sk_test_` / `sk_live_` sowie Restricted Keys `rk_test_` / `rk_live_`.

Der Connect-Webhook liegt auf der Plattform-Domain. Ein Verein ohne Connect-Konto behält seinen bisherigen Endpunkt `POST https://<verein>/api/stripe/webhook`.

## Technik

Next.js, TypeScript, Tailwind, shadcn/ui, Prisma mit PostgreSQL, Stripe Checkout.

## Sicherheitschecks und Updates

Einmalig unter [Code security](https://github.com/gasserf97/wegaplan.sportverein/settings/security_analysis) einschalten: **Dependabot alerts**, **Dependabot security updates**, **Secret scanning** und **Push protection**. Die Dateien im Repo können diese Schalter nicht selbst setzen.

Danach läuft es ohne weiteren Handgriff, bis auf das Mergen:

- **Montag 07:00 (Europe/Rome).** Dependabot öffnet Pull Requests für npm, GitHub Actions und das Postgres-Image in `docker-compose.yml`. Next, React und Prisma bleiben jeweils in einer eigenen Gruppe, getrennt nach Patch/Minor und Major. Die übrigen Patch- und Minor-Updates kommen in einem Pull Request, andere Major-Updates einzeln. Ein neues Release wartet ein paar Tage (Patch zwei, Minor drei, Major sieben), damit fehlerhafte Veröffentlichungen nicht sofort ankommen. Bekannte Sicherheitslücken warten nicht auf den Montag, sobald Dependabot security updates an ist.
- **Bei jedem Pull Request, auf `main` und montags.** Die Aktion „Sicherheit“ führt `npm run security:audit` und den Typecheck aus. Der Audit bricht ab, wenn eine hohe oder kritische Lücke in den Produktionsabhängigkeiten einen Fix ohne Major-Sprung hat. Ein angebotener Downgrade zählt nicht als Fix. CodeQL prüft das TypeScript; Funde stehen im Security-Tab.
- **Merge bleibt manuell.** Grünen Update-PR mergen, Render baut `main` danach wie bisher.

Dieselbe Prüfung lokal: `npm run security:audit`.
