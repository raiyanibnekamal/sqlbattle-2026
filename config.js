/**
 * @fileoverview Central configuration for SQL Battle 2026 Registration Site.
 * Edit these constants to customize contest date, prizes, capacity, payment options,
 * admin credentials hash, and EmailJS integration without touching application logic.
 *
 * // DECISION: Attached to window.SQLBattle (classic script) instead of ES module `export`
 * // so index.html works identically when opened directly via file:// AND via python -m http.server
 * // without triggering browser CORS restrictions on file:// ES module imports.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONTEST_DATE = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
  DEFAULT_CONTEST_DATE.setHours(9, 0, 0, 0);

  /**
   * EmailJS configuration for client-side announcement emails.
   * Leave empty strings to automatically use Manual Mode (mailto: BCC + copy emails).
   * @type {{ serviceId: string, templateId: string, publicKey: string }}
   */
  const EMAILJS = {
    serviceId: '',
    templateId: '',
    publicKey: ''
  };

  /**
   * Master contest configuration object.
   */
  const CONFIG = {
    CONTEST_NAME: 'SQL Battle 2026',
    TAGLINE: 'Think in queries. Win in milliseconds.',
    /**
     * Contest start timestamp (ISO 8601). Defaults to 60 days from current date at 09:00 local time.
     * Replace with a fixed ISO string (e.g. '2026-12-15T09:00:00+06:00') for production.
     */
    CONTEST_DATE: DEFAULT_CONTEST_DATE.toISOString(),
    /**
     * SHA-256 hex digest of "raiyanibnekamal:raiyAn@123" (username:password).
     * Never store plaintext credentials here. See README.md for regeneration commands.
     */
    ADMIN_CREDS_HASH: '62c971efbfc3b51f535e31891131d2a947bbac8c827d04789a00bfc97cac165a',
    EMAILJS,
    MAX_TEAMS: 100,
    PRIZE_POOL_DISPLAY: 'BDT 65,000+',
    PAYMENT: {
      feeDisplay: 'BDT 300 / team',
      merchantNumber: '01711-000202 (Merchant)',
      methods: ['Pay at Venue', 'bKash', 'Nagad', 'Rocket']
    },
    PRIZES: [
      {
        place: '1st Place',
        tier: 'Champion',
        amount: 'BDT 30,000',
        extras: 'Champion Trophy, Gold Certificates, Mechanical Keyboards & Exclusive Swag Kit'
      },
      {
        place: '2nd Place',
        tier: '1st Runner-Up',
        amount: 'BDT 20,000',
        extras: 'Runner-Up Crest, Silver Certificates & Exclusive Swag Kit'
      },
      {
        place: '3rd Place',
        tier: '2nd Runner-Up',
        amount: 'BDT 10,000',
        extras: 'Honor Crest, Bronze Certificates & Exclusive Swag Kit'
      }
    ],
    FRESHER_PRIZE: {
      title: 'Best Fresher Team',
      amount: 'BDT 5,000',
      description: 'Awarded to the highest-ranked Beginner bracket (1st–2nd year) team across either track, plus Special Recognition Crest & Certificates.'
    },
    UNIVERSITIES: [
      'UFTB',
      'IUT',
      'BUET',
      'DU',
      'NSU',
      'BRAC',
      'AIUB',
      'JU',
      'RUET',
      'KUET',
      'CUET',
      'Others'
    ],
    DEPARTMENTS: [
      'IRE',
      'EDTE',
      'GED',
      'SE',
      'DSE',
      'CSE',
      'SWE',
      'EEE',
      'Data Science',
      'IT',
      'Others'
    ],
    SQL_DIALECTS: ['MySQL', 'PostgreSQL', 'SQL Server', 'Oracle', 'SQLite', 'No Preference'],
    TSHIRT_SIZES: ['S', 'M', 'L', 'XL', 'XXL'],
    TRACKS: ['Speed Query Battle', 'Database Design', 'Both'],
    BRACKETS: ['Beginner (1st–2nd yr)', 'Advanced (3rd–4th yr)'],
    STORAGE_KEYS: {
      TEAMS: 'sqlbattle_teams',
      ANNOUNCEMENTS: 'sqlbattle_announcements',
      THEME: 'sqlbattle_theme',
      FORM_DRAFT: 'sqlbattle_form_draft',
      JUDGE_SESSION: 'judge_logged_in'
    },
    CONTACT: {
      email: 'info@uftb.ac.bd',
      phone: '+880 9666-775534',
      venue: 'University of Frontier Technology, Bangladesh, Kaliakair, Gazipur-1750, Bangladesh',
      website: 'https://uftb.ac.bd/'
    }
  };

  global.SQLBattle = global.SQLBattle || {};
  global.SQLBattle.CONFIG = CONFIG;
  global.SQLBattle.EMAILJS = EMAILJS;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { CONFIG, EMAILJS };
  }
})(typeof window !== 'undefined' ? window : globalThis);
