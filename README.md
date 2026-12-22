# SQL Battle 2026

<div align="center">

**An inter-university SQL Query & Database Design contest platform**

[![Live Demo](https://img.shields.io/badge/Live-Demo-7C3AED?style=for-the-badge&logo=github-pages&logoColor=white)](https://raiyanibnekamal.github.io/sqlbattle-2026/)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)](https://developer.mozilla.org/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=flat-square&logo=mysql&logoColor=white)](https://www.mysql.com/)

<br />

**[Live Website](https://raiyanibnekamal.github.io/sqlbattle-2026/)** ·
**[Report a Bug](https://github.com/raiyanibnekamal/sqlbattle-2026/issues)** ·
**[Request a Feature](https://github.com/raiyanibnekamal/sqlbattle-2026/issues/new)**

</div>

---

## About

**SQL Battle 2026** is a polished, responsive registration and judge-management platform for an inter-university database contest. Participants can register teams, choose tracks and brackets, complete team details, check registration status, and reprint their QR slip.

The judge panel provides team management, check-in tracking, status updates, announcements, and CSV/JSON import/export tools.

## Features

- Responsive dark and light themes
- Team registration with live, accessible validation
- Speed Query and Database Design competition tracks
- Beginner and Advanced brackets
- Public team status lookup and QR slip reprint
- Judge panel with team search and venue check-in
- Team approval, rejection, and attendance workflows
- CSV, JSON, and spreadsheet-style exports
- MySQL-backed API with browser-local fallback storage
- Automatic countdown and live registration statistics
- Keyboard shortcut: `Ctrl/Cmd + Shift + J`

## Live Demo

The static GitHub Pages demo is available at:

**https://raiyanibnekamal.github.io/sqlbattle-2026/**

> GitHub Pages hosts the browser-only demo. Persistent MySQL registration requires the Node.js server and a local MySQL instance described below.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js, Express |
| Database | MySQL 8 |
| Deployment | GitHub Pages / Local Node.js |
| Export tools | PapaParse |
| Notifications | Canvas Confetti, EmailJS-compatible integration |

## Project Structure

```text
sqlbattle-2026/
├── index.html                 # Main single-page website
├── styles.css                 # Themes and responsive design
├── app.js                     # Registration and public status logic
├── admin.js                   # Judge panel workflows
├── validators.js              # Reusable form validation helpers
├── config.js                  # Contest and site configuration
├── server.js                  # Express API and MySQL integration
├── assets/logo.svg            # Brand logo
├── scripts/start-local-mysql.ps1
├── package.json
└── .github/workflows/pages.yml
```

## Run Locally

### Static demo

```bash
python -m http.server 8080
```

Open `http://localhost:8080`.

### Full demo with MySQL

Requirements: Node.js and MySQL 8.

```bash
npm install
npm run db:start
copy .env.example .env
npm start
```

Update `.env` with your local database credentials:

```env
DB_HOST=127.0.0.1
DB_PORT=3308
DB_NAME=sqlbattle2026
DB_USER=sqlbattle_app
DB_PASSWORD=replace_with_a_local_database_password
PORT=8080
```

Then open `http://localhost:8080`.

## Judge Panel

The demo credentials are:

```text
Username: judge
Password: sqlbattle2026
```

Open the panel with the navigation shortcut or press `Ctrl/Cmd + Shift + J`.

## Configuration

Edit `config.js` to change:

- Contest date and countdown
- Team capacity
- Prize categories
- Universities and departments
- SQL dialect options
- T-shirt sizes
- Payment methods
- Judge credentials hash
- EmailJS settings

## Security Notice

The judge login and `/api/teams` endpoint are intended for local demonstration use. Before public deployment, replace client-side authentication with server-side sessions, authorization middleware, password hashing, and environment-managed secrets.

## License

Add an appropriate open-source license before using this repository publicly in production.
