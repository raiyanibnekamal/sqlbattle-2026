# SQL Battle 2026

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20Website-7c3aed?style=for-the-badge&logo=github-pages&logoColor=white)](https://raiyanibnekamal.github.io/sqlbattle-2026/)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)](https://developer.mozilla.org/docs/Web/HTML)
[![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)](https://developer.mozilla.org/docs/Web/CSS)
[![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/JavaScript)
[![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![MySQL](https://img.shields.io/badge/MySQL-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)

An interactive, responsive registration and judge-management platform for an inter-university SQL Query & Database Design contest.

- **Live Demo:** [raiyanibnekamal.github.io/sqlbattle-2026](https://raiyanibnekamal.github.io/sqlbattle-2026/)
- **Tech Stack:** HTML5, CSS3, Vanilla JavaScript, Node.js, Express, and MySQL.
- **Course/Organization:** University of Frontier Technology, Bangladesh.
- **Deployment:** GitHub Pages and local Express server.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
  - [Participant Features](#participant-features)
  - [Judge Panel Features](#judge-panel-features)
  - [Registration and Data Features](#registration-and-data-features)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Static Demo](#static-demo)
  - [Full Demo with MySQL](#full-demo-with-mysql)
- [How to Use](#how-to-use)
- [Technology](#technology)
- [Project Structure](#project-structure)
- [Available Scripts](#available-scripts)
- [Judge Panel](#judge-panel)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Database API](#database-api)
- [Security Notice](#security-notice)
- [Author](#author)

---

## Project Overview

**SQL Battle 2026** is a polished single-page contest platform where university teams can register for a database competition, choose a contest track and bracket, and reprint their team slip. It also includes a judge panel for participant management, venue check-in, announcements, and data export/import.

The project works as a static browser demo and can optionally connect to MySQL through a local Express API for persistent team records.

## Features

### Participant Features

- Responsive dark and light themes.
- Live countdown to the contest date.
- Team and member registration form with inline validation.
- Speed Query Battle, Database Design, and Both track options.
- Beginner and Advanced bracket selection.
- University, department, SQL dialect, and payment information.
- Public team status lookup and QR slip reprint.
- Payment method and transaction ID validation.
- Automatic live team and available-seat counters.
- Accessible navigation and mobile-friendly layout.

### Judge Panel Features

- Team search and management table.
- Approve, reject, and pending team statuses.
- One-click venue check-in tracking.
- Checked-in participant counter.
- Broadcast and announcement tools.
- Manual email and SMS modes when external services are not configured.
- CSV, JSON, and spreadsheet-style export.
- PapaParse-powered CSV import with a built-in fallback parser.

### Registration and Data Features

- Browser-local storage fallback for the static demo.
- Persistent MySQL storage through the Express API.
- Automatic team ID generation.
- Duplicate team name and email protection.
- Team member records stored separately from team records.
- QR slip generation with team ID and team name.
- Print-friendly participant slip.

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18 or newer
- npm
- MySQL 8 for persistent database storage

### Static Demo

The browser-only demo does not require Node.js or MySQL.

```bash
git clone https://github.com/raiyanibnekamal/sqlbattle-2026.git
cd sqlbattle-2026
python -m http.server 8080
```

Open `http://localhost:8080`.

> The static demo uses browser local storage. GitHub Pages also serves this demo mode.

### Full Demo with MySQL

```bash
git clone https://github.com/raiyanibnekamal/sqlbattle-2026.git
cd sqlbattle-2026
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

Open `http://localhost:8080`.

The server automatically creates the `teams` and `team_members` tables when it connects successfully.

## How to Use

1. Open the live demo or run the project locally.
2. Review the contest information and tracks on the About page.
3. Select **Register** and enter the team and leader details.
4. Add team members and choose the track, bracket, payment method, and shirt size.
5. Submit the form and save or print the generated QR slip.
6. Use **Check Status / Reprint Slip** to find the team later.
7. Open the judge panel to manage registrations and check in teams.

Judge panel shortcut:

```text
Windows/Linux: Ctrl + Shift + J
macOS: Cmd + Shift + J
```

## Technology

- HTML5
- CSS3
- Vanilla JavaScript ES2020+
- Node.js
- Express
- MySQL 8
- mysql2
- dotenv
- PapaParse
- Canvas Confetti
- EmailJS-compatible browser integration

## Project Structure

```text
.
├── index.html                 # Main single-page application
├── styles.css                 # Themes, layout, and responsive styles
├── app.js                     # Registration and public status logic
├── admin.js                   # Judge panel workflows
├── validators.js              # Reusable form validation helpers
├── config.js                  # Contest and site configuration
├── server.js                  # Express API and MySQL integration
├── assets/
│   └── logo.svg               # SQL Battle brand logo
├── scripts/
│   └── start-local-mysql.ps1  # Windows local MySQL helper
├── .github/workflows/
│   └── pages.yml              # GitHub Pages deployment workflow
├── package.json
├── package-lock.json
└── README.md
```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm start` | Start the Express server on port `8080` by default. |
| `npm run dev` | Start the project using the development script. |
| `npm run db:start` | Start the configured loopback-only local MySQL instance on Windows. |
| `python -m http.server 8080` | Serve the static browser demo. |

## Judge Panel

The admin credentials are:

```text
Username: raiyanibnekamal
Password: raiyAn@123
```

Open the panel using the keyboard shortcut or the browser panel control. Replace the demo hash and implement server-side authentication before using the application for a real public contest.

## Configuration

Edit `config.js` to customize:

- Contest date and countdown
- Maximum team capacity
- Prize categories
- University and department options
- SQL dialect options
- T-shirt sizes
- Contest tracks and brackets
- Payment methods and fee information
- Judge credentials hash
- EmailJS settings
- Contact details

## Deployment

GitHub Actions builds and publishes the static demo to GitHub Pages whenever changes are pushed to `main`. The workflow is defined in [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

The live static demo is:

**https://raiyanibnekamal.github.io/sqlbattle-2026/**

For persistent MySQL storage, deploy the Node.js server separately with a managed or private MySQL database. GitHub Pages only hosts static files and cannot run `server.js` or provide MySQL connectivity.

## Database API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Check server and database health. |
| `GET` | `/api/teams` | Fetch all registered teams and members. |
| `PUT` | `/api/teams` | Replace the team dataset. Intended for local development. |

## Security Notice

- The demo judge login is browser-side and uses a SHA-256 credential hash.
- The `/api/teams` endpoint has no authentication.
- Database credentials belong in `.env`, which is ignored by Git.
- `.env` and `node_modules` must not be committed.
- Before production use, add server-side authentication, authorization middleware, secure sessions, password hashing, input validation, rate limiting, HTTPS, and database least-privilege credentials.

## Author

**MD RAIYAN IBNE KAMAL** · [GitHub](https://github.com/raiyanibnekamal)

University of Frontier Technology, Bangladesh
