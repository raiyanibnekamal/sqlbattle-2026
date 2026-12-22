/**
 * @fileoverview Public registration site logic for SQL Battle 2026.
 * Handles theme persistence, countdown timer, dynamic config hydration,
 * registration form validation, sessionStorage draft auto-save, localStorage persistence,
 * QR team slip generation, toasts, and custom confirmation modals.
 */
(function (global) {
  'use strict';

  const SQLBattle = global.SQLBattle || {};
  const CONFIG = SQLBattle.CONFIG;
  const V = SQLBattle.Validators;

  const FIELD_IDS = [
    'teamName',
    'university',
    'department',
    'sqlDialect',
    'tshirtSize',
    'emergencyContact',
    'paymentMethod',
    'paymentTrxId',
    'leaderName',
    'leaderEmail',
    'leaderPhone',
    'leaderStudentId',
    'member2Name',
    'member2Email',
    'member2StudentId',
    'member3Name',
    'member3Email',
    'member3StudentId'
  ];

  /**
   * Reads registered teams array from localStorage safely.
   * @returns {Array<Object>}
   */
  function getTeams() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.TEAMS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  /**
   * Persists teams array to localStorage and refreshes hero counters.
   * @param {Array<Object>} teams
   */
  function saveTeams(teams) {
    localStorage.setItem(CONFIG.STORAGE_KEYS.TEAMS, JSON.stringify(teams));
    updateHeroStats();
    fetch('/api/teams', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(teams)
    })
      .then((response) => response.ok ? response.json() : Promise.reject(new Error('Database save failed')))
      .then((dbTeams) => {
        localStorage.setItem(CONFIG.STORAGE_KEYS.TEAMS, JSON.stringify(dbTeams));
        updateHeroStats();
      })
      .catch((error) => showToast(error.message || 'Could not save to MySQL', 'error'));
  }

  /**
   * Generates a unique Team ID in format SQLB-2026-XXXX.
   * @param {Array<Object>} [existingTeams]
   * @returns {string}
   */
  function generateUniqueTeamId(existingTeams) {
    const list = existingTeams || getTeams();
    const used = new Set(list.map((t) => t && t.id));
    for (let attempt = 0; attempt < 500; attempt++) {
      const num = Math.floor(1000 + Math.random() * 9000);
      const candidate = `SQLB-2026-${num}`;
      if (!used.has(candidate)) return candidate;
    }
    return `SQLB-2026-${String(Date.now()).slice(-4)}`;
  }

  /**
   * Displays a non-blocking toast notification (top-right, auto-dismisses after 4s).
   * @param {string} message - Toast text.
   * @param {'success'|'error'|'warning'} [type='success'] - Visual style.
   */
  function showToast(message, type) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    const kind = type || 'success';
    toast.className = `toast toast-${kind}`;
    toast.setAttribute('role', 'status');

    const textSpan = document.createElement('span');
    textSpan.textContent = message;

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.style.width = '26px';
    closeBtn.style.height = '26px';
    closeBtn.style.fontSize = '0.9rem';
    closeBtn.setAttribute('aria-label', 'Dismiss notification');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => toast.remove());

    toast.appendChild(textSpan);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentNode) toast.remove();
    }, 4000);
  }

  /**
   * Copies text to clipboard with graceful fallback for file:// contexts.
   * @param {string} text
   * @returns {Promise<boolean>}
   */
  async function copyToClipboard(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  /**
   * Opens the custom confirmation modal (replaces native confirm/prompt).
   * @param {{ title: string, message: string, okLabel?: string, danger?: boolean, requireWord?: string }} opts
   * @returns {Promise<boolean>}
   */
  function openConfirmModal(opts) {
    return new Promise((resolve) => {
      const modal = document.getElementById('confirm-modal');
      const titleEl = document.getElementById('confirm-modal-title');
      const msgEl = document.getElementById('confirm-modal-message');
      const typeWrap = document.getElementById('confirm-type-wrap');
      const typeInput = document.getElementById('confirm-type-input');
      const wordEl = document.getElementById('confirm-required-word');
      const okBtn = document.getElementById('confirm-ok-btn');
      const cancelBtn = document.getElementById('confirm-cancel-btn');
      const closeBtn = modal.querySelector('.modal-close');

      titleEl.textContent = opts.title || 'Confirm Action';
      msgEl.textContent = opts.message || 'Are you sure?';
      okBtn.textContent = opts.okLabel || 'Confirm';
      okBtn.className = opts.danger ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';

      const reqWord = opts.requireWord || '';
      if (reqWord) {
        typeWrap.classList.remove('hidden');
        wordEl.textContent = reqWord;
        typeInput.value = '';
        okBtn.disabled = true;
      } else {
        typeWrap.classList.add('hidden');
        okBtn.disabled = false;
      }

      function onType() {
        okBtn.disabled = typeInput.value.trim() !== reqWord;
      }

      function cleanup(result) {
        modal.classList.add('hidden');
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        closeBtn.removeEventListener('click', onCancel);
        typeInput.removeEventListener('input', onType);
        document.removeEventListener('keydown', onKey);
        resolve(result);
      }

      function onOk() {
        if (reqWord && typeInput.value.trim() !== reqWord) return;
        cleanup(true);
      }
      function onCancel() {
        cleanup(false);
      }
      function onKey(e) {
        if (e.key === 'Escape') cleanup(false);
      }

      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      closeBtn.addEventListener('click', onCancel);
      if (reqWord) typeInput.addEventListener('input', onType);
      document.addEventListener('keydown', onKey);

      modal.classList.remove('hidden');
      if (reqWord) {
        typeInput.focus();
      } else {
        okBtn.focus();
      }
    });
  }

  /* ========================================================================
     Theme Persistence
     ======================================================================== */
  function initTheme() {
    const saved = localStorage.getItem(CONFIG.STORAGE_KEYS.THEME) || 'dark';
    applyTheme(saved);

    const toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        localStorage.setItem(CONFIG.STORAGE_KEYS.THEME, next);
      });
    }
  }

  function applyTheme(theme) {
    const valid = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', valid);
    const toggleBtn = document.getElementById('theme-toggle');
    if (toggleBtn) {
      const icon = toggleBtn.querySelector('.theme-icon');
      if (icon) icon.textContent = valid === 'dark' ? '☀️' : '🌙';
      toggleBtn.setAttribute(
        'aria-label',
        valid === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
      );
    }
  }

  /* ========================================================================
     Hydrate Config Content & Countdown
     ======================================================================== */
  function hydrateFromConfig() {
    const taglineEl = document.getElementById('hero-tagline');
    if (taglineEl) taglineEl.textContent = CONFIG.TAGLINE;

    const prizePoolEl = document.getElementById('stat-prize-pool');
    if (prizePoolEl) prizePoolEl.textContent = CONFIG.PRIZE_POOL_DISPLAY;

    // Prizes Grid
    const prizesGrid = document.getElementById('prizes-grid');
    if (prizesGrid && Array.isArray(CONFIG.PRIZES)) {
      const medals = ['🥇', '🥈', '🥉'];
      prizesGrid.innerHTML = CONFIG.PRIZES.map((p, idx) => `
        <article class="prize-card glass-card reveal ${idx === 0 ? 'prize-first' : ''}">
          <div class="prize-medal" aria-hidden="true">${medals[idx] || '🏆'}</div>
          <div class="prize-place mono">${V.escapeHtml(p.place)} &bull; ${V.escapeHtml(p.tier || '')}</div>
          <div class="prize-amount mono ${idx === 0 ? 'gradient-text' : ''}">${V.escapeHtml(p.amount)}</div>
          <p class="prize-extras">${V.escapeHtml(p.extras)}</p>
        </article>
      `).join('');
    }

    // Fresher callout
    if (CONFIG.FRESHER_PRIZE) {
      const fAmount = document.getElementById('fresher-amount');
      const fDesc = document.getElementById('fresher-desc');
      if (fAmount) fAmount.textContent = CONFIG.FRESHER_PRIZE.amount;
      if (fDesc) fDesc.textContent = CONFIG.FRESHER_PRIZE.description;
    }

    // University datalist
    const uniList = document.getElementById('university-list');
    if (uniList) {
      uniList.innerHTML = CONFIG.UNIVERSITIES.map(
        (u) => `<option value="${V.escapeHtml(u)}"></option>`
      ).join('');
    }

    // Populate selects
    populateSelect('department', CONFIG.DEPARTMENTS);
    populateSelect('sqlDialect', CONFIG.SQL_DIALECTS);
    populateSelect('tshirtSize', CONFIG.TSHIRT_SIZES);
    if (CONFIG.PAYMENT && Array.isArray(CONFIG.PAYMENT.methods)) {
      const pm = document.getElementById('paymentMethod');
      if (pm) {
        pm.innerHTML = CONFIG.PAYMENT.methods.map((m) => `<option value="${V.escapeHtml(m)}">${V.escapeHtml(m)}</option>`).join('');
      }
    }

    updateHeroStats();
  }

  function populateSelect(id, options) {
    const sel = document.getElementById(id);
    if (!sel || !Array.isArray(options)) return;
    const firstOpt = sel.querySelector('option');
    sel.innerHTML = '';
    if (firstOpt) sel.appendChild(firstOpt);
    for (const opt of options) {
      const el = document.createElement('option');
      el.value = opt;
      el.textContent = opt;
      sel.appendChild(el);
    }
  }

  /**
   * Updates the Hero Teams Registered and Seats Left counters.
   */
  function updateHeroStats() {
    const teams = getTeams();
    const count = teams.length;
    const seatsLeft = Math.max(0, CONFIG.MAX_TEAMS - count);
    const regEl = document.getElementById('stat-registered');
    const seatsEl = document.getElementById('stat-seats-left');
    if (regEl) regEl.textContent = String(count);
    if (seatsEl) seatsEl.textContent = String(seatsLeft);
  }

  function initCountdown() {
    const targetMs = new Date(CONFIG.CONTEST_DATE).getTime();
    const daysEl = document.getElementById('cd-days');
    const hoursEl = document.getElementById('cd-hours');
    const minsEl = document.getElementById('cd-mins');
    const secsEl = document.getElementById('cd-secs');
    if (!daysEl) return;

    function tick() {
      const diff = Math.max(0, targetMs - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const mins = Math.floor((diff / (1000 * 60)) % 60);
      const secs = Math.floor((diff / 1000) % 60);

      daysEl.textContent = String(days).padStart(2, '0');
      hoursEl.textContent = String(hours).padStart(2, '0');
      minsEl.textContent = String(mins).padStart(2, '0');
      secsEl.textContent = String(secs).padStart(2, '0');
    }
    tick();
    setInterval(tick, 1000);
  }

  /* ========================================================================
     Navigation, Scroll Reveal, FAQ & Sample SQL Copy
     ======================================================================== */
  function initUIHelpers() {
    // Mobile nav toggle
    const menuBtn = document.getElementById('mobile-menu-btn');
    const nav = document.getElementById('main-nav');
    if (menuBtn && nav) {
      menuBtn.addEventListener('click', () => {
        const isOpen = nav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });
      nav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          nav.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // Copy sample SQL
    const copySqlBtn = document.getElementById('copy-sql-btn');
    const sampleCode = document.getElementById('sample-sql-code');
    if (copySqlBtn && sampleCode) {
      copySqlBtn.addEventListener('click', async () => {
        const ok = await copyToClipboard(sampleCode.textContent || '');
        if (ok) {
          showToast('Sample SQL copied to clipboard!', 'success');
          copySqlBtn.textContent = 'Copied ✓';
          setTimeout(() => { copySqlBtn.textContent = 'Copy SQL'; }, 1800);
        } else {
          showToast('Could not copy automatically. Please select and copy manually.', 'warning');
        }
      });
    }

    // FAQ Accordion
    document.querySelectorAll('.faq-trigger').forEach((btn) => {
      btn.addEventListener('click', () => {
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        const panel = btn.nextElementSibling;
        btn.setAttribute('aria-expanded', String(!expanded));
        if (panel) panel.hidden = expanded;
      });
    });

    // Scroll reveal
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in global) {
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              io.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.01 }
      );
      revealEls.forEach((el) => io.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }
  }

  /* ========================================================================
     Registration Form Validation, Auto-Save & Submission
     ======================================================================== */
  function setFieldError(fieldId, message) {
    const input = document.getElementById(fieldId);
    const errEl = document.getElementById(`err-${fieldId}`);
    if (errEl) errEl.textContent = message || '';
    if (input) {
      if (message) {
        input.setAttribute('aria-invalid', 'true');
      } else {
        input.removeAttribute('aria-invalid');
      }
    }
  }

  function clearAllErrors() {
    document.querySelectorAll('#registration-form .error-msg').forEach((el) => {
      el.textContent = '';
    });
    document.querySelectorAll('#registration-form [aria-invalid]').forEach((el) => {
      el.removeAttribute('aria-invalid');
    });
  }

  function validateSingleField(fieldId, existingTeams) {
    const teams = existingTeams || getTeams();
    const el = document.getElementById(fieldId);
    if (!el) return true;
    const val = el.value;
    const includeM3 = document.getElementById('includeMember3').checked;

    switch (fieldId) {
      case 'teamName': {
        const res = V.validateTeamName(val, teams);
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'university': {
        const ok = val.trim().length >= 2;
        setFieldError(fieldId, ok ? '' : 'Please enter or select your university');
        return ok;
      }
      case 'department':
      case 'sqlDialect':
      case 'tshirtSize': {
        const ok = Boolean(val);
        setFieldError(fieldId, ok ? '' : 'Please select an option');
        return ok;
      }
      case 'emergencyContact': {
        if (!val.trim()) {
          setFieldError(fieldId, '');
          return true;
        }
        const res = V.validatePhone(val);
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'paymentMethod': {
        setFieldError(fieldId, '');
        return true;
      }
      case 'paymentTrxId': {
        const pmEl = document.getElementById('paymentMethod');
        const method = pmEl ? pmEl.value : 'Pay at Venue';
        if (method === 'Pay at Venue') {
          setFieldError(fieldId, '');
          return true;
        }
        const res = V.validateTrxId(val);
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'leaderName':
      case 'member2Name': {
        const res = V.validateFullName(val, 'Full name');
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'member3Name': {
        if (!includeM3) { setFieldError(fieldId, ''); return true; }
        const res = V.validateFullName(val, 'Member 3 name');
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'leaderStudentId':
      case 'member2StudentId': {
        const res = V.validateStudentId(val);
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'member3StudentId': {
        if (!includeM3) { setFieldError(fieldId, ''); return true; }
        const res = V.validateStudentId(val);
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'leaderPhone': {
        const res = V.validatePhone(val);
        setFieldError(fieldId, res.ok ? '' : res.msg);
        return res.ok;
      }
      case 'leaderEmail':
      case 'member2Email':
      case 'member3Email': {
        if (fieldId === 'member3Email' && !includeM3) {
          setFieldError(fieldId, '');
          return true;
        }
        const res = V.validateEmail(val);
        if (!res.ok) {
          setFieldError(fieldId, res.msg);
          return false;
        }
        const dup = V.findDuplicateEmailAcrossTeams(res.normalized, teams);
        if (dup.duplicate) {
          setFieldError(fieldId, `This email is already registered under team "${dup.teamName}"`);
          return false;
        }
        // Check duplicates within current form
        const otherEmailIds = ['leaderEmail', 'member2Email', includeM3 ? 'member3Email' : null]
          .filter((id) => id && id !== fieldId);
        for (const otherId of otherEmailIds) {
          const otherVal = (document.getElementById(otherId).value || '').trim().toLowerCase();
          if (otherVal && otherVal === res.normalized) {
            setFieldError(fieldId, 'Each team member must use a unique email address');
            return false;
          }
        }
        setFieldError(fieldId, '');
        return true;
      }
      default:
        return true;
    }
  }

  function validateEntireForm() {
    const form = document.getElementById('registration-form');
    const teams = getTeams();
    let isValid = true;
    let firstErrorEl = null;

    const recordInvalid = (id) => {
      isValid = false;
      if (!firstErrorEl) firstErrorEl = document.getElementById(id);
    };

    for (const id of FIELD_IDS) {
      if (!validateSingleField(id, teams)) {
        recordInvalid(id);
      }
    }

    // Radios: track & bracket
    const trackChecked = form.querySelector('input[name="track"]:checked');
    if (!trackChecked) {
      setFieldError('track', 'Please select a competition track');
      isValid = false;
    } else {
      setFieldError('track', '');
    }

    const bracketChecked = form.querySelector('input[name="bracket"]:checked');
    if (!bracketChecked) {
      setFieldError('bracket', 'Please select a contest bracket');
      isValid = false;
    } else {
      setFieldError('bracket', '');
    }

    // Checkboxes
    const agreeRules = document.getElementById('agreeRules');
    if (!agreeRules.checked) {
      setFieldError('agreeRules', 'You must agree to the contest rules and code of conduct');
      recordInvalid('agreeRules');
    } else {
      setFieldError('agreeRules', '');
    }

    const agreeEnrolled = document.getElementById('agreeEnrolled');
    if (!agreeEnrolled.checked) {
      setFieldError('agreeEnrolled', 'You must confirm all members are currently enrolled students');
      recordInvalid('agreeEnrolled');
    } else {
      setFieldError('agreeEnrolled', '');
    }

    if (!isValid && firstErrorEl && typeof firstErrorEl.focus === 'function') {
      firstErrorEl.focus();
    }
    return isValid;
  }

  function saveDraft() {
    const form = document.getElementById('registration-form');
    if (!form) return;
    const draft = {};
    for (const id of FIELD_IDS) {
      const el = document.getElementById(id);
      if (el) draft[id] = el.value;
    }
    const track = form.querySelector('input[name="track"]:checked');
    const bracket = form.querySelector('input[name="bracket"]:checked');
    draft.track = track ? track.value : '';
    draft.bracket = bracket ? bracket.value : '';
    draft.includeMember3 = document.getElementById('includeMember3').checked;
    draft.agreeRules = document.getElementById('agreeRules').checked;
    draft.agreeEnrolled = document.getElementById('agreeEnrolled').checked;

    try {
      sessionStorage.setItem(CONFIG.STORAGE_KEYS.FORM_DRAFT, JSON.stringify(draft));
      const status = document.getElementById('draft-status');
      if (status) {
        const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        status.textContent = `Draft auto-saved at ${now}`;
      }
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  function restoreDraft() {
    const form = document.getElementById('registration-form');
    if (!form) return;
    try {
      const raw = sessionStorage.getItem(CONFIG.STORAGE_KEYS.FORM_DRAFT);
      if (!raw) return;
      const draft = JSON.parse(raw);
      for (const id of FIELD_IDS) {
        const el = document.getElementById(id);
        if (el && typeof draft[id] === 'string') {
          el.value = draft[id];
        }
      }
      if (draft.track) {
        const r = form.querySelector(`input[name="track"][value="${CSS.escape(draft.track)}"]`);
        if (r) r.checked = true;
      }
      if (draft.bracket) {
        const r = form.querySelector(`input[name="bracket"][value="${CSS.escape(draft.bracket)}"]`);
        if (r) r.checked = true;
      }
      const m3Toggle = document.getElementById('includeMember3');
      if (m3Toggle && draft.includeMember3) {
        m3Toggle.checked = true;
        toggleMember3Visibility(true);
      }
      if (draft.agreeRules) document.getElementById('agreeRules').checked = true;
      if (draft.agreeEnrolled) document.getElementById('agreeEnrolled').checked = true;

      const status = document.getElementById('draft-status');
      if (status) status.textContent = 'Restored unsaved draft from this session';
    } catch (_) {
      // Ignore malformed draft
    }
  }

  function toggleMember3Visibility(show) {
    const wrap = document.getElementById('member3-fields');
    if (!wrap) return;
    wrap.classList.toggle('hidden', !show);
    wrap.setAttribute('aria-hidden', String(!show));
    ['member3Name', 'member3Email', 'member3StudentId'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.required = show;
      if (!show) setFieldError(id, '');
    });
  }

  function showSuccessScreen(team) {
    const form = document.getElementById('registration-form');
    const card = document.getElementById('registration-success');
    const idEl = document.getElementById('success-team-id');
    const metaList = document.getElementById('success-meta-list');
    const qrImg = document.getElementById('success-qr-img');

    idEl.textContent = team.id;

    // DECISION: Using api.qrserver.com for lightweight zero-bundle QR generation encoding { id, teamName }
    const qrPayload = encodeURIComponent(JSON.stringify({ id: team.id, teamName: team.teamName }));
    qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${qrPayload}`;
    qrImg.alt = `QR Code for ${team.teamName} (${team.id})`;

    const memberNames = [team.leader.name].concat(team.members.map((m) => m.name)).join(', ');
    metaList.innerHTML = `
      <div><dt>Team Name</dt><dd>${V.escapeHtml(team.teamName)}</dd></div>
      <div><dt>University</dt><dd>${V.escapeHtml(team.university)} (${V.escapeHtml(team.department)})</dd></div>
      <div><dt>Track</dt><dd>${V.escapeHtml(team.track)}</dd></div>
      <div><dt>Bracket</dt><dd>${V.escapeHtml(team.bracket)}</dd></div>
      <div><dt>Leader</dt><dd>${V.escapeHtml(team.leader.name)} (${V.escapeHtml(team.leader.phone)})</dd></div>
      <div><dt>Members (${team.members.length + 1})</dt><dd>${V.escapeHtml(memberNames)}</dd></div>
      <div><dt>SQL Dialect</dt><dd>${V.escapeHtml(team.sqlDialect)}</dd></div>
      <div><dt>T-Shirt Size</dt><dd>${V.escapeHtml(team.tshirtSize)}</dd></div>
      <div><dt>Payment</dt><dd>${V.escapeHtml(team.paymentMethod || 'Pay at Venue')}${team.paymentTrxId ? ' (' + V.escapeHtml(team.paymentTrxId) + ')' : ''}</dd></div>
    `;

    form.classList.add('hidden');
    card.classList.remove('hidden');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // Trigger confetti if CDN loaded
    if (typeof global.confetti === 'function') {
      global.confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.65 },
        colors: ['#00ff9d', '#00d4ff', '#ffffff']
      });
    }
  }

  function initRegistrationForm() {
    const form = document.getElementById('registration-form');
    if (!form) return;

    // Phone auto-formatting
    ['leaderPhone', 'emergencyContact'].forEach((id) => {
      const input = document.getElementById(id);
      if (!input) return;
      input.addEventListener('input', () => {
        const formatted = V.formatPhoneInput(input.value);
        input.value = formatted;
      });
    });

    // Member 3 toggle
    const m3Toggle = document.getElementById('includeMember3');
    if (m3Toggle) {
      m3Toggle.addEventListener('change', () => {
        toggleMember3Visibility(m3Toggle.checked);
        saveDraft();
      });
    }

    // Blur validation
    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('blur', () => validateSingleField(id));
    });

    // Clear radio / checkbox errors on change
    form.querySelectorAll('input[name="track"]').forEach((r) =>
      r.addEventListener('change', () => setFieldError('track', ''))
    );
    form.querySelectorAll('input[name="bracket"]').forEach((r) =>
      r.addEventListener('change', () => setFieldError('bracket', ''))
    );
    document.getElementById('agreeRules').addEventListener('change', () => setFieldError('agreeRules', ''));
    document.getElementById('agreeEnrolled').addEventListener('change', () => setFieldError('agreeEnrolled', ''));

    // Auto-save draft
    form.addEventListener('input', saveDraft);
    form.addEventListener('change', saveDraft);

    // Clear draft button
    const resetBtn = document.getElementById('reset-form-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        form.reset();
        toggleMember3Visibility(false);
        clearAllErrors();
        sessionStorage.removeItem(CONFIG.STORAGE_KEYS.FORM_DRAFT);
        const status = document.getElementById('draft-status');
        if (status) status.textContent = 'Draft cleared';
        showToast('Registration form cleared', 'warning');
      });
    }

    // Copy Team ID button
    const copyIdBtn = document.getElementById('copy-team-id-btn');
    if (copyIdBtn) {
      copyIdBtn.addEventListener('click', async () => {
        const idText = document.getElementById('success-team-id').textContent || '';
        const ok = await copyToClipboard(idText);
        if (ok) showToast(`Copied ${idText} to clipboard`, 'success');
      });
    }

    // Download Team Slip (print)
    const slipBtn = document.getElementById('download-slip-btn');
    if (slipBtn) {
      slipBtn.addEventListener('click', () => global.print());
    }

    // Register Another Team
    const anotherBtn = document.getElementById('register-another-btn');
    if (anotherBtn) {
      anotherBtn.addEventListener('click', () => {
        document.getElementById('registration-success').classList.add('hidden');
        form.classList.remove('hidden');
        form.reset();
        toggleMember3Visibility(false);
        clearAllErrors();
        form.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    // Form Submit (800ms loading spinner)
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!validateEntireForm()) {
        showToast('Please fix the highlighted fields before submitting.', 'error');
        return;
      }

      const currentTeams = getTeams();
      if (currentTeams.length >= CONFIG.MAX_TEAMS) {
        showToast('Registration capacity reached. Contact organizers for waitlist.', 'error');
        return;
      }

      const submitBtn = document.getElementById('submit-reg-btn');
      const btnText = submitBtn.querySelector('.btn-text');
      const spinner = submitBtn.querySelector('.spinner');
      submitBtn.disabled = true;
      if (btnText) btnText.textContent = 'Registering...';
      if (spinner) spinner.classList.remove('hidden');

      setTimeout(() => {
        const teamsNow = getTeams();
        const includeM3 = document.getElementById('includeMember3').checked;
        const leaderPhoneRes = V.validatePhone(document.getElementById('leaderPhone').value);
        const emergencyRaw = document.getElementById('emergencyContact').value.trim();
        const emergencyRes = emergencyRaw ? V.validatePhone(emergencyRaw) : { ok: true, normalized: '' };

        const members = [
          {
            name: document.getElementById('member2Name').value.trim(),
            email: document.getElementById('member2Email').value.trim().toLowerCase(),
            studentId: document.getElementById('member2StudentId').value.trim()
          }
        ];

        if (includeM3) {
          members.push({
            name: document.getElementById('member3Name').value.trim(),
            email: document.getElementById('member3Email').value.trim().toLowerCase(),
            studentId: document.getElementById('member3StudentId').value.trim()
          });
        }

        const newTeam = {
          id: generateUniqueTeamId(teamsNow),
          teamName: document.getElementById('teamName').value.trim().replace(/\s+/g, ' '),
          track: form.querySelector('input[name="track"]:checked').value,
          bracket: form.querySelector('input[name="bracket"]:checked').value,
          university: document.getElementById('university').value.trim(),
          department: document.getElementById('department').value,
          sqlDialect: document.getElementById('sqlDialect').value,
          tshirtSize: document.getElementById('tshirtSize').value,
          emergencyContact: emergencyRes.normalized || '',
          paymentMethod: (document.getElementById('paymentMethod') && document.getElementById('paymentMethod').value) || 'Pay at Venue',
          paymentTrxId: (document.getElementById('paymentTrxId') && document.getElementById('paymentTrxId').value.trim().toUpperCase()) || '',
          checkedIn: false,
          leader: {
            name: document.getElementById('leaderName').value.trim(),
            email: document.getElementById('leaderEmail').value.trim().toLowerCase(),
            phone: leaderPhoneRes.normalized,
            studentId: document.getElementById('leaderStudentId').value.trim()
          },
          members,
          status: 'pending',
          registeredAt: new Date().toISOString()
        };

        teamsNow.push(newTeam);
        saveTeams(teamsNow);
        sessionStorage.removeItem(CONFIG.STORAGE_KEYS.FORM_DRAFT);

        submitBtn.disabled = false;
        if (btnText) btnText.textContent = 'Submit Registration';
        if (spinner) spinner.classList.add('hidden');

        showSuccessScreen(newTeam);
        showToast(`Team "${newTeam.teamName}" registered (${newTeam.id})!`, 'success');

        // Notify admin dashboard if open/initialized
        if (global.SQLBattle && global.SQLBattle.Admin && typeof global.SQLBattle.Admin.refresh === 'function') {
          global.SQLBattle.Admin.refresh();
        }
      }, 800);
    });

    restoreDraft();
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  function initStatusLookup() {
    const openBtn = document.getElementById('open-status-lookup-btn');
    const modal = document.getElementById('status-lookup-modal');
    const form = document.getElementById('status-lookup-form');
    const queryEl = document.getElementById('status-lookup-query');
    const resultEl = document.getElementById('status-lookup-result');
    if (!openBtn || !modal || !form) return;

    openBtn.addEventListener('click', () => {
      form.reset();
      resultEl.classList.add('hidden');
      resultEl.innerHTML = '';
      modal.classList.remove('hidden');
      queryEl.focus();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = (queryEl.value || '').trim().toLowerCase();
      if (!q) return;
      const teams = getTeams();
      const match = teams.find(
        (t) =>
          (t.id && t.id.toLowerCase() === q) ||
          (t.leader && t.leader.email && t.leader.email.toLowerCase() === q)
      );
      resultEl.classList.remove('hidden');
      if (!match) {
        resultEl.innerHTML = '<p class="error-text" style="margin:6px 0 0;font-size:0.86rem;">No registration found matching that Team ID or Leader Email.</p>';
        return;
      }
      resultEl.innerHTML = `
        <div class="detail-item" style="margin-top:6px;">
          <span>${V.escapeHtml(match.id)} &bull; ${V.escapeHtml(match.university)}</span>
          <strong>${V.escapeHtml(match.teamName)}</strong>
          <div style="margin-top:6px;display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="status-badge status-${V.escapeHtml(match.status)}">${V.escapeHtml(match.status)}</span>
            <span class="mono" style="font-size:0.75rem;color:var(--text-dim);">${match.checkedIn ? '📍 Checked In' : 'Not checked in yet'}</span>
          </div>
          <div style="margin-top:10px;">
            <button type="button" id="lookup-open-slip-btn" class="btn btn-ghost btn-xs mono">🖨️ View / Print Team Slip</button>
          </div>
        </div>
      `;
      const slipBtn = document.getElementById('lookup-open-slip-btn');
      if (slipBtn) {
        slipBtn.addEventListener('click', () => {
          modal.classList.add('hidden');
          showSuccessScreen(match);
        });
      }
    });

    // Clear TrxID error when switching back to Pay at Venue
    const pm = document.getElementById('paymentMethod');
    if (pm) {
      pm.addEventListener('change', () => validateSingleField('paymentTrxId'));
    }
  }

  async function syncTeamsFromDatabase() {
    try {
      const response = await fetch('/api/teams');
      if (!response.ok) throw new Error('Could not load MySQL teams');
      let teams = await response.json();
      const localTeams = getTeams();

      // One-time migration: if MySQL is empty, promote existing browser/admin
      // records to the database before making MySQL the source of truth.
      if (teams.length === 0 && localTeams.length > 0) {
        const migrationResponse = await fetch('/api/teams', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(localTeams)
        });
        if (!migrationResponse.ok) {
          throw new Error('Could not migrate browser data to MySQL');
        }
        teams = await migrationResponse.json();
      }

      localStorage.setItem(CONFIG.STORAGE_KEYS.TEAMS, JSON.stringify(teams));
      updateHeroStats();
      if (global.SQLBattle && global.SQLBattle.Admin && typeof global.SQLBattle.Admin.refresh === 'function') {
        global.SQLBattle.Admin.refresh();
      }
    } catch (error) {
      showToast(error.message || 'MySQL connection unavailable', 'error');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    hydrateFromConfig();
    initCountdown();
    initUIHelpers();
    initRegistrationForm();
    initStatusLookup();
    syncTeamsFromDatabase();
  });

  // Expose shared helpers for admin.js
  global.SQLBattle = global.SQLBattle || {};
  global.SQLBattle.App = {
    getTeams,
    saveTeams,
    generateUniqueTeamId,
    updateHeroStats,
    showToast,
    copyToClipboard,
    openConfirmModal
  };
})(window);
