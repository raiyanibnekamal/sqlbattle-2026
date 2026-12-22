# SQL Battle 2026 — Registration & Judge Panel Site

A complete, zero-build, single-page registration website and client-side Judge Panel for an inter-university **SQL Query & Database Design Contest**, built with pure **HTML5, CSS3, and Vanilla JavaScript (ES2020+)**.

---

## Project Structure

```text
sqlbattle-2026/
├── index.html          # Single page — Hero, Tracks, Sample SQL, Prizes, Registration, FAQ, Sponsors, Footer, Judge Panel
├── styles.css          # Dark/light theme variables, glassmorphism cards, floating labels, responsive & print styles
├── app.js              # Registration logic, live validation, MySQL sync, localStorage cache, QR slip
├── admin.js            # Judge Panel SHA-256 gate, Teams CRUD & bulk ops, Broadcasts, CSV/JSON/XLS Export & PapaParse Import
├── validators.js       # Reusable Gmail/university email, BD phone (+880), team name, student ID, XSS escape, and SHA-256 helpers
├── config.js           # Editable constants (contest date, prizes, universities, MAX_TEAMS, admin hash, EmailJS keys)
├── assets/
│   └── logo.svg        # Custom geometric database + lightning SVG logo
└── README.md           # Setup, customization, EmailJS, SMS proxy, and limitations
```

---

## How to Run

The static demo can run without a backend. Persistent MySQL storage requires Node.js and MySQL Server.

### Option 1 — Open Directly (`file://`)
Double-click `index.html` in your file explorer, or drag it into Chrome, Firefox, Safari, or Edge.

### Option 2 — Local HTTP Server (Recommended for full browser security features)
```bash
cd sqlbattle-2026
npm install
# On the configured Windows workstation, start its loopback-only MySQL instance
npm run db:start
# Copy .env.example to .env and set the connection values
npm start
# Open http://localhost:8080
```

For another MySQL installation, create the database and a database-scoped application user before starting the server:

```sql
CREATE DATABASE sqlbattle2026 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'sqlbattle_app'@'127.0.0.1' IDENTIFIED BY 'use-a-unique-local-password';
GRANT ALL PRIVILEGES ON sqlbattle2026.* TO 'sqlbattle_app'@'127.0.0.1';
```

Set the matching values in `.env`. The server creates the `teams` and `team_members` tables in the configured database on startup. Keep `.env` local and never commit database credentials. The local `db:start` helper uses a separately initialized MySQL 8 data directory under `%LOCALAPPDATA%` and listens only on `127.0.0.1:3308`; for the static demo only, use `py -m http.server 8080`, where MySQL persistence is unavailable.

---

## Key Architectural Decisions

- **Classic `<script defer>` + `window.SQLBattle` namespace (instead of `<script type="module">`)**: Browsers block ES module imports over `file://` due to CORS policy. Using classic deferred scripts keeps the code cleanly split into `config.js`, `validators.js`, `app.js`, and `admin.js` while guaranteeing zero-error execution on both `file://` and `http://localhost`.
- **SHA-256 with Web Crypto + Pure-JS Fallback**: `validators.js` uses `crypto.subtle.digest('SHA-256', ...)` in secure contexts (`https://`, `http://localhost`) and falls back to an embedded pure-JS SHA-256 implementation when opened over `file://` in browsers that restrict `crypto.subtle`.
- **QR Code Generation**: Uses `https://api.qrserver.com/v1/create-qr-code/` encoding `{ "id": "SQLB-2026-XXXX", "teamName": "..." }` to keep the bundle zero-dependency.

---

## Customization Guide

Open `config.js` to customize:
- `CONTEST_DATE`: Set an ISO 8601 timestamp (e.g. `'2026-12-15T09:00:00+06:00'`). Defaults to 60 days from now.
- `MAX_TEAMS`: Registration seat cap (default `100`).
- `PRIZES` & `FRESHER_PRIZE`: Podium amounts, extras, and Best Fresher Team callout.
- `UNIVERSITIES`, `DEPARTMENTS`, `SQL_DIALECTS`, `TSHIRT_SIZES`: Dropdown & datalist options.

---

## Changing the Judge Panel Password

Default demo credentials: **`judge`** / **`sqlbattle2026`**

Only the SHA-256 hash of `username:password` is stored in `config.js` (`ADMIN_CREDS_HASH`). To change it:

### Using Python
```bash
python3 -c "import hashlib; print(hashlib.sha256(b'youruser:yourNewPassword').hexdigest())"
```

### Using Node.js
```bash
node -e "console.log(require('crypto').createHash('sha256').update('youruser:yourNewPassword').digest('hex'))"
```

### Using macOS / Linux Terminal
```bash
printf '%s' 'youruser:yourNewPassword' | shasum -a 256
```

Copy the resulting 64-character hex string into `ADMIN_CREDS_HASH` inside `config.js` and remove the demo hint text in `index.html` before production deployment.

---

## Configuring EmailJS (Broadcast Emails)

1. Create a free account at [EmailJS](https://www.emailjs.com/) and connect a Gmail/SMTP service.
2. Create an email template with variables: `{{subject}}`, `{{message}}`, and `{{bcc_emails}}`.
3. Paste your keys into `config.js`:
   ```js
   const EMAILJS = {
     serviceId: 'service_xxxxxxx',
     templateId: 'template_xxxxxxx',
     publicKey: 'your_public_key'
   };
   ```
4. When any of these strings are empty, the **Announcements** tab automatically switches to **Manual Mode** (`mailto:` BCC link + one-click **Copy all emails** button).

---

## SMS Proxy Setup (Google Apps Script Snippet)

Direct browser calls to SMS gateways (SSLWireless, BulkSMSBD, Twilio) fail due to CORS and exposed API keys. Use a lightweight **Google Apps Script Web App** as a free proxy:

```javascript
// Deploy as Web App (Execute as: Me, Who has access: Anyone)
function doPost(e) {
  const payload = JSON.parse(e.postData.contents);
  // Verify a shared secret before sending
  if (payload.secret !== 'REPLACE_WITH_SHARED_SECRET') {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: 'Unauthorized' }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const response = UrlFetchApp.fetch('https://smsplus.sslwireless.com/api/v3/send-sms/bulk', {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      api_token: PropertiesService.getScriptProperties().getProperty('SMS_API_TOKEN'),
      sid: 'SQLBATTLE',
      msisdn: payload.phones, // Array of +8801XXXXXXXXX strings
      sms: payload.message,
      batch_csms_id: 'SQLB_' + Date.now()
    })
  });

  return ContentService.createTextOutput(response.getContentText())
    .setMimeType(ContentService.MimeType.JSON);
}
```

Until a proxy is connected, use the built-in **Copy all phone numbers** and **Copy message + numbers** buttons in Tab 2 to paste directly into SSLWireless, BulkSMSBD, or Twilio.

---

## Known Limitations

- **Local-Only Admin State**: Registration records sync to MySQL when served by `server.js`; browser storage remains a cache. Announcements and judge-panel login state are still browser-local.
- **Client-Side Auth Gate**: The Judge Panel protects against casual visitors via SHA-256 hashing and `sessionStorage`, but true multi-user admin security requires server-side authentication.
- **Local Development Backend**: The `/api/teams` endpoint has no server-side authentication and is intended for local development, not public deployment.
- **Offline CDN Assets**: Confetti, Google Fonts, QR images (`api.qrserver.com`), PapaParse, and EmailJS load from public CDNs. The site degrades gracefully offline (including a built-in fallback CSV parser and system font fallbacks).

---

## Added Production Enhancements (Single-Page)

- **Payment Method & TrxID Validation**: Supports `Pay at Venue`, `bKash`, `Nagad`, and `Rocket` (configurable in `config.js`), enforcing alphanumeric TrxID validation for mobile banking.
- **Public Team Status & Slip Reprint Modal**: Registered teams can click **Check Status / Reprint Slip** and look up their approval/check-in status by Team ID (`SQLB-2026-XXXX`) or Leader Gmail to reprint their QR slip anytime.
- **Venue Check-In Tracker**: Judges can toggle one-click attendance check-in (`📍` / `🟢`) per team in Tab 1 with a live Checked-In counter.
- **Keyboard Shortcut**: Press `Ctrl+Shift+J` (or `Cmd+Shift+J` on macOS) anywhere on the page to open the Judge Panel.
