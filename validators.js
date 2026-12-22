/**
 * @fileoverview Reusable validation, normalization, formatting, and XSS-escaping utilities
 * for SQL Battle 2026 Registration Site.
 *
 * // DECISION: Exposed on window.SQLBattle.Validators (plus CommonJS fallback for Node tests)
 * // so index.html runs cleanly over file:// without ES module CORS errors.
 */
(function (global) {
  'use strict';

  const BLOCKED_GMAIL_LOCALS = ['test', 'abc', 'aaa', 'admin', 'user', 'demo'];

  /**
   * Validates Gmail and university email addresses.
   * Rejects personal providers, disposable domains, and placeholder addresses.
   *
   * @param {string} email - Raw email string.
   * @returns {{ ok: boolean, msg?: string, normalized?: string }} Validation result.
   */
  function validateEmail(email) {
    const trimmed = String(email || '').trim();
    if (!trimmed) {
      return { ok: false, msg: 'Email address is required' };
    }
    const emailRe = /^(?=.{3,}@)(?!.*\.\.)(?!^\.)(?!.*\.$)[a-zA-Z0-9._+]+@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;
    if (!emailRe.test(trimmed)) {
      return { ok: false, msg: 'Enter a valid Gmail or university email address' };
    }

    const [localAddress, domain] = trimmed.toLowerCase().split('@');
    const universityDomain =
      domain === 'gmail.com' ||
      domain === 'ac.bd' ||
      domain.endsWith('.ac.bd') ||
      domain === 'edu.bd' ||
      domain.endsWith('.edu.bd') ||
      domain === 'edu' ||
      domain.endsWith('.edu') ||
      domain.endsWith('.ac.in') ||
      domain.endsWith('.ac.uk');

    if (!universityDomain) {
      return { ok: false, msg: 'Use Gmail or a valid university email address (.ac.bd, .edu.bd, etc.)' };
    }

    const local = trimmed.split('@')[0].toLowerCase();
    if (domain === 'gmail.com' && BLOCKED_GMAIL_LOCALS.includes(localAddress)) {
      return { ok: false, msg: 'Please use your real Gmail address' };
    }
    return { ok: true, normalized: trimmed.toLowerCase() };
  }

  /**
   * Validates and normalizes a Bangladesh mobile phone number to +8801XXXXXXXXX.
   * Accepts +8801..., 8801..., 01..., or 1... with spaces, hyphens, or parentheses.
   *
   * @param {string} phone - Raw phone input.
   * @returns {{ ok: boolean, msg?: string, normalized?: string }} Validation result with E.164 BD number.
   */
  function validatePhone(phone) {
    const cleaned = String(phone || '').replace(/[\s\-()]/g, '');
    if (!cleaned) {
      return { ok: false, msg: 'Phone number is required' };
    }
    const re = /^(\+880|880|0)?1[3-9]\d{8}$/;
    if (!re.test(cleaned)) {
      return { ok: false, msg: 'Invalid BD number (e.g. +8801712345678 or 01712345678)' };
    }
    const digits = cleaned.replace(/^(\+880|880|0)/, '');
    return { ok: true, normalized: '+880' + digits };
  }

  /**
   * Auto-formats a Bangladesh phone number as the user types into "+880 1XXX-XXXXXX".
   * Allows clean backspacing to empty string without trapping at "+880 ".
   *
   * @param {string} raw - Current input value.
   * @returns {string} Formatted phone string.
   */
  function formatPhoneInput(raw) {
    const str = String(raw || '');
    const digitsOnly = str.replace(/\D/g, '');
    if (!digitsOnly) return '';

    let local = digitsOnly;
    if (local.startsWith('880')) {
      local = local.slice(3);
    } else if (local.startsWith('0')) {
      local = local.slice(1);
    }

    local = local.slice(0, 10);
    if (local.length === 0) {
      return '';
    }
    if (local.length <= 4) {
      return '+880 ' + local;
    }
    return '+880 ' + local.slice(0, 4) + '-' + local.slice(4);
  }

  /**
   * Validates a mobile banking Transaction ID (bKash/Nagad/Rocket) when online payment is selected.
   *
   * @param {string} trxId - Transaction ID string.
   * @returns {{ ok: boolean, msg?: string, normalized?: string }} Validation result.
   */
  function validateTrxId(trxId) {
    const trimmed = String(trxId || '').trim().toUpperCase();
    if (!trimmed) {
      return { ok: false, msg: 'Transaction ID is required for mobile banking payment' };
    }
    if (!/^[A-Z0-9]{6,20}$/.test(trimmed)) {
      return { ok: false, msg: 'Transaction ID must be 6–20 alphanumeric characters' };
    }
    return { ok: true, normalized: trimmed };
  }

  /**
   * Validates a team name (3–30 chars, letters/numbers/spaces/hyphens, no duplicates).
   *
   * @param {string} name - Proposed team name.
   * @param {Array<Object>} [existingTeams=[]] - Existing teams to check duplicates against.
   * @param {string} [excludeId=''] - Optional team ID to exclude during edits.
   * @returns {{ ok: boolean, msg?: string, normalized?: string }} Validation result.
   */
  function validateTeamName(name, existingTeams, excludeId) {
    const trimmed = String(name || '').trim().replace(/\s+/g, ' ');
    if (trimmed.length < 3 || trimmed.length > 30) {
      return { ok: false, msg: 'Team name must be 3–30 characters' };
    }
    if (!/^[a-zA-Z0-9\s-]+$/.test(trimmed)) {
      return { ok: false, msg: 'Only letters, numbers, spaces, and hyphens allowed' };
    }
    const list = Array.isArray(existingTeams) ? existingTeams : [];
    const lower = trimmed.toLowerCase();
    const duplicate = list.some(
      (t) => t && t.id !== excludeId && String(t.teamName || '').trim().toLowerCase() === lower
    );
    if (duplicate) {
      return { ok: false, msg: 'This team name is already registered' };
    }
    return { ok: true, normalized: trimmed };
  }

  /**
   * Validates a person's full name.
   *
   * @param {string} name - Full name string.
   * @param {string} [label='Full name'] - Field label for error messages.
   * @returns {{ ok: boolean, msg?: string, normalized?: string }} Validation result.
   */
  function validateFullName(name, label) {
    const trimmed = String(name || '').trim().replace(/\s+/g, ' ');
    const fieldLabel = label || 'Full name';
    if (trimmed.length < 2 || trimmed.length > 60) {
      return { ok: false, msg: `${fieldLabel} must be 2–60 characters` };
    }
    if (!/^[a-zA-Z.\s'-]+$/.test(trimmed)) {
      return { ok: false, msg: `${fieldLabel} contains invalid characters` };
    }
    return { ok: true, normalized: trimmed };
  }

  /**
   * Validates a university student ID.
   *
   * @param {string} studentId - Raw student ID.
   * @returns {{ ok: boolean, msg?: string, normalized?: string }} Validation result.
   */
  function validateStudentId(studentId) {
    const trimmed = String(studentId || '').trim();
    if (trimmed.length < 3 || trimmed.length > 25) {
      return { ok: false, msg: 'Student ID must be 3–25 characters' };
    }
    if (!/^[a-zA-Z0-9\-/_]+$/.test(trimmed)) {
      return { ok: false, msg: 'Student ID may only contain letters, numbers, -, /, or _' };
    }
    return { ok: true, normalized: trimmed };
  }

  /**
   * Checks whether an email already exists across any registered team (leader or members).
   *
   * @param {string} email - Normalized or raw email.
   * @param {Array<Object>} existingTeams - Stored teams array.
   * @param {string} [excludeId=''] - Optional team ID to skip.
   * @returns {{ duplicate: boolean, teamName?: string }} Duplicate check result.
   */
  function findDuplicateEmailAcrossTeams(email, existingTeams, excludeId) {
    const target = String(email || '').trim().toLowerCase();
    if (!target || !Array.isArray(existingTeams)) {
      return { duplicate: false };
    }
    for (const team of existingTeams) {
      if (!team || team.id === excludeId) continue;
      const emails = [];
      if (team.leader && team.leader.email) emails.push(team.leader.email);
      if (Array.isArray(team.members)) {
        for (const m of team.members) {
          if (m && m.email) emails.push(m.email);
        }
      }
      if (emails.some((e) => String(e).trim().toLowerCase() === target)) {
        return { duplicate: true, teamName: team.teamName || team.id };
      }
    }
    return { duplicate: false };
  }

  /**
   * Escapes HTML special characters to prevent XSS when rendering user-supplied strings.
   *
   * @param {*} value - Any value to render safely inside HTML.
   * @returns {string} HTML-escaped string.
   */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Computes a SHA-256 hex digest using Web Crypto API when available,
   * with a pure-JS fallback so authentication also works over non-secure file:// origins.
   *
   * @param {string} message - Input string to hash.
   * @returns {Promise<string>} Lowercase 64-char SHA-256 hex digest.
   */
  async function sha256Hex(message) {
    const str = String(message || '');
    if (
      typeof crypto !== 'undefined' &&
      crypto.subtle &&
      typeof crypto.subtle.digest === 'function' &&
      typeof TextEncoder !== 'undefined'
    ) {
      const data = new TextEncoder().encode(str);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    // DECISION: Pure-JS SHA-256 fallback ensures Judge Panel login still works when
    // opened directly via file:// in browsers where crypto.subtle is restricted to secure contexts.
    return sha256Fallback(str);
  }

  /**
   * Pure-JS SHA-256 implementation (UTF-8) used only when crypto.subtle is unavailable.
   * @param {string} asciiInput
   * @returns {string}
   */
  function sha256Fallback(asciiInput) {
    const utf8 = unescape(encodeURIComponent(asciiInput));
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    let H = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const bytes = [];
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    for (let i = 3; i >= 0; i--) bytes.push((highBits >>> (i * 8)) & 0xff);
    for (let i = 3; i >= 0; i--) bytes.push((lowBits >>> (i * 8)) & 0xff);

    const w = new Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));

    for (let offset = 0; offset < bytes.length; offset += 64) {
      for (let i = 0; i < 16; i++) {
        w[i] =
          (bytes[offset + i * 4] << 24) |
          (bytes[offset + i * 4 + 1] << 16) |
          (bytes[offset + i * 4 + 2] << 8) |
          bytes[offset + i * 4 + 3];
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + w[i]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H = [
        (H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0,
        (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0
      ];
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  const Validators = {
    validateEmail,
    validatePhone,
    formatPhoneInput,
    validateTrxId,
    validateTeamName,
    validateFullName,
    validateStudentId,
    findDuplicateEmailAcrossTeams,
    escapeHtml,
    sha256Hex
  };

  global.SQLBattle = global.SQLBattle || {};
  global.SQLBattle.Validators = Validators;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Validators;
  }
})(typeof window !== 'undefined' ? window : globalThis);
