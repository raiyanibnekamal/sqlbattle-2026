/**
 * @fileoverview Judge Panel & Admin Dashboard for SQL Battle 2026.
 * Handles SHA-256 authentication gate, Teams CRUD & bulk actions,
 * Announcements broadcast (EmailJS + Manual mailto/SMS fallback + history),
 * and Export (CSV/JSON/XLS/Filtered) + Import (PapaParse with row validation).
 */
(function (global) {
  'use strict';

  const SQLBattle = global.SQLBattle || {};
  const CONFIG = SQLBattle.CONFIG;
  const V = SQLBattle.Validators;

  const CSV_HEADERS = [
    'Team ID',
    'Team Name',
    'Track',
    'Bracket',
    'University',
    'Department',
    'Leader Name',
    'Leader Email',
    'Leader Phone',
    'Leader StudentID',
    'Member2 Name',
    'Member2 Email',
    'Member2 StudentID',
    'Member3 Name',
    'Member3 Email',
    'Member3 StudentID',
    'SQL Dialect',
    'T-shirt Size',
    'Status',
    'Emergency Contact',
    'Payment Method',
    'Payment TrxID',
    'Checked In',
    'Registered At'
  ];

  let selectedIds = new Set();
  let parsedImportRows = [];

  function App() {
    return global.SQLBattle.App;
  }

  function isLoggedIn() {
    return sessionStorage.getItem(CONFIG.STORAGE_KEYS.JUDGE_SESSION) === 'true';
  }

  function getAnnouncements() {
    try {
      const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.ANNOUNCEMENTS);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveAnnouncements(list) {
    localStorage.setItem(CONFIG.STORAGE_KEYS.ANNOUNCEMENTS, JSON.stringify(list));
  }

  /* ========================================================================
     1. Admin Gate & Modal Management
     ======================================================================== */
  function openDashboard() {
    const dash = document.getElementById('admin-dashboard');
    dash.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    refreshDashboard();
  }

  function closeDashboard() {
    const dash = document.getElementById('admin-dashboard');
    dash.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function openLoginModal() {
    const modal = document.getElementById('admin-login-modal');
    const errEl = document.getElementById('admin-login-error');
    const form = document.getElementById('admin-login-form');
    if (form) form.reset();
    if (errEl) errEl.textContent = '';
    modal.classList.remove('hidden');
    const userInput = document.getElementById('admin-username');
    if (userInput) userInput.focus();
  }

  function closeModalById(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  }

  function initGateAndNavigation() {
    const pill = document.getElementById('judge-pill-btn');
    if (pill) {
      pill.addEventListener('click', () => {
        if (isLoggedIn()) {
          openDashboard();
        } else {
          openLoginModal();
        }
      });
    }

    // Login form submit
    const loginForm = document.getElementById('admin-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('admin-username').value.trim();
        const password = document.getElementById('admin-password').value;
        const errEl = document.getElementById('admin-login-error');

        if (!username || !password) {
          errEl.textContent = 'Please enter both username and password.';
          return;
        }

        const hash = await V.sha256Hex(`${username}:${password}`);
        if (hash === CONFIG.ADMIN_CREDS_HASH) {
          sessionStorage.setItem(CONFIG.STORAGE_KEYS.JUDGE_SESSION, 'true');
          closeModalById('admin-login-modal');
          openDashboard();
          App().showToast('Welcome to the Judge Panel!', 'success');
        } else {
          errEl.textContent = 'Invalid credentials. Please try again.';
        }
      });
    }

    // Close modal buttons
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeModalById(btn.getAttribute('data-close-modal'));
      });
    });

    // Dashboard close & logout
    document.getElementById('admin-close-btn').addEventListener('click', closeDashboard);
    document.getElementById('admin-logout-btn').addEventListener('click', () => {
      sessionStorage.removeItem(CONFIG.STORAGE_KEYS.JUDGE_SESSION);
      closeDashboard();
      App().showToast('Logged out of Judge Panel', 'warning');
    });

    // Ctrl+Shift+J shortcut opens Judge Panel
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (isLoggedIn()) openDashboard();
        else openLoginModal();
        return;
      }
      if (e.key !== 'Escape') return;
      const lookupModal = document.getElementById('status-lookup-modal');
      if (lookupModal && !lookupModal.classList.contains('hidden')) {
        closeModalById('status-lookup-modal');
        return;
      }
      const confirmModal = document.getElementById('confirm-modal');
      if (confirmModal && !confirmModal.classList.contains('hidden')) return; // handled by confirm modal
      const detailModal = document.getElementById('team-detail-modal');
      if (detailModal && !detailModal.classList.contains('hidden')) {
        closeModalById('team-detail-modal');
        return;
      }
      const loginModal = document.getElementById('admin-login-modal');
      if (loginModal && !loginModal.classList.contains('hidden')) {
        closeModalById('admin-login-modal');
        return;
      }
      const dash = document.getElementById('admin-dashboard');
      if (dash && !dash.classList.contains('hidden')) {
        closeDashboard();
      }
    });

    // Tabs
    document.querySelectorAll('.admin-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        const target = tabBtn.getAttribute('data-tab');
        document.querySelectorAll('.admin-tab').forEach((b) => {
          const active = b === tabBtn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        document.querySelectorAll('.admin-tab-panel').forEach((panel) => {
          const match = panel.id === `tab-${target}`;
          panel.classList.toggle('hidden', !match);
          panel.classList.toggle('active', match);
        });
        if (target === 'announcements') {
          updateBroadcastPreview();
          renderAnnouncementHistory();
        } else if (target === 'export-import') {
          updateExportSummary();
        }
      });
    });
  }

  /* ========================================================================
     2. Tab 1 — Teams Management
     ======================================================================== */
  function getFilteredTeams() {
    const teams = App().getTeams();
    const query = (document.getElementById('admin-search').value || '').trim().toLowerCase();
    const track = document.getElementById('filter-track').value;
    const bracket = document.getElementById('filter-bracket').value;
    const uni = document.getElementById('filter-university').value;
    const status = document.getElementById('filter-status').value;

    return teams.filter((t) => {
      if (track && t.track !== track) return false;
      if (bracket && t.bracket !== bracket) return false;
      if (uni && t.university !== uni) return false;
      if (status && t.status !== status) return false;
      if (query) {
        const haystack = [
          t.id,
          t.teamName,
          t.university,
          t.department,
          t.leader && t.leader.name,
          t.leader && t.leader.email,
          t.leader && t.leader.phone,
          ...(Array.isArray(t.members) ? t.members.flatMap((m) => [m.name, m.email]) : [])
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }

  function renderStatsBar(teams) {
    const statsBar = document.getElementById('admin-stats-bar');
    const breakdownBar = document.getElementById('admin-breakdown-bar');
    if (!statsBar) return;

    const total = teams.length;
    const approved = teams.filter((t) => t.status === 'approved').length;
    const pending = teams.filter((t) => t.status === 'pending').length;
    const rejected = teams.filter((t) => t.status === 'rejected').length;

    statsBar.innerHTML = `
      <div class="admin-stat-card"><span>Total Teams</span><strong>${total}</strong></div>
      <div class="admin-stat-card"><span>Approved</span><strong class="accent-text">${approved}</strong></div>
      <div class="admin-stat-card"><span>Pending</span><strong style="color:var(--warning)">${pending}</strong></div>
      <div class="admin-stat-card"><span>Rejected</span><strong class="error-text">${rejected}</strong></div>
    `;

    // By Track & By University chips
    const byTrack = {};
    const byUni = {};
    for (const t of teams) {
      byTrack[t.track] = (byTrack[t.track] || 0) + 1;
      byUni[t.university] = (byUni[t.university] || 0) + 1;
    }

    const checkedInCount = teams.filter((t) => t.checkedIn).length;
    const chips = [`<span class="breakdown-chip mono">📍 Checked In: <strong>${checkedInCount}/${total}</strong></span>`];
    Object.entries(byTrack).forEach(([k, v]) => {
      chips.push(`<span class="breakdown-chip mono">Track: <strong>${V.escapeHtml(k)}</strong> (${v})</span>`);
    });
    Object.entries(byUni)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .forEach(([k, v]) => {
        chips.push(`<span class="breakdown-chip mono">Uni: <strong>${V.escapeHtml(k)}</strong> (${v})</span>`);
      });

    breakdownBar.innerHTML = chips.join('');
  }

  function populateUniversityFilter(teams) {
    const sel = document.getElementById('filter-university');
    if (!sel) return;
    const prev = sel.value;
    const unis = Array.from(new Set(teams.map((t) => t.university).filter(Boolean))).sort();
    sel.innerHTML = '<option value="">All Universities</option>' +
      unis.map((u) => `<option value="${V.escapeHtml(u)}">${V.escapeHtml(u)}</option>`).join('');
    if (unis.includes(prev)) sel.value = prev;
  }

  function updateBulkCount() {
    const el = document.getElementById('bulk-selected-count');
    if (el) el.textContent = `${selectedIds.size} selected`;
  }

  function renderTeamsTable() {
    const allTeams = App().getTeams();
    renderStatsBar(allTeams);
    populateUniversityFilter(allTeams);

    // Prune stale selections
    const validIdSet = new Set(allTeams.map((t) => t.id));
    selectedIds.forEach((id) => {
      if (!validIdSet.has(id)) selectedIds.delete(id);
    });

    const filtered = getFilteredTeams();
    const tbody = document.getElementById('admin-teams-tbody');
    if (!tbody) return;

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align:center; padding:28px; color:var(--text-dim);">
            No teams match the current filters.
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = filtered.map((t) => {
        const memberCount = 1 + (Array.isArray(t.members) ? t.members.length : 0);
        const checked = selectedIds.has(t.id) ? 'checked' : '';
        const safeId = V.escapeHtml(t.id);
        return `
          <tr>
            <td class="col-check">
              <input type="checkbox" class="row-select-cb" data-id="${safeId}" ${checked} aria-label="Select ${V.escapeHtml(t.teamName)}">
            </td>
            <td class="mono">${safeId}</td>
            <td><strong>${V.escapeHtml(t.teamName)}</strong></td>
            <td>${V.escapeHtml(t.track)}</td>
            <td>${V.escapeHtml(t.university)}</td>
            <td>${V.escapeHtml(t.leader ? t.leader.name : '')} <span class="mono" style="color:var(--text-dim)">(${memberCount})</span></td>
            <td class="mono">${V.escapeHtml(t.leader ? t.leader.email : '')}</td>
            <td class="mono">${V.escapeHtml(t.leader ? t.leader.phone : '')}</td>
            <td><span class="status-badge status-${V.escapeHtml(t.status)}">${V.escapeHtml(t.status)}</span></td>
            <td>
              <div class="row-actions">
                <button type="button" class="action-icon-btn" data-action="view" data-id="${safeId}" title="View details" aria-label="View ${V.escapeHtml(t.teamName)}">👁</button>
                <button type="button" class="action-icon-btn" data-action="checkin" data-id="${safeId}" title="${t.checkedIn ? 'Undo check-in' : 'Mark checked in'}" aria-label="Toggle check-in for ${V.escapeHtml(t.teamName)}">${t.checkedIn ? '🟢' : '📍'}</button>
                <button type="button" class="action-icon-btn" data-action="approve" data-id="${safeId}" title="Approve team" aria-label="Approve ${V.escapeHtml(t.teamName)}">✅</button>
                <button type="button" class="action-icon-btn" data-action="reject" data-id="${safeId}" title="Reject team" aria-label="Reject ${V.escapeHtml(t.teamName)}">❌</button>
                <button type="button" class="action-icon-btn" data-action="delete" data-id="${safeId}" title="Delete team" aria-label="Delete ${V.escapeHtml(t.teamName)}">🗑</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }

    const selectAllCb = document.getElementById('select-all-teams');
    if (selectAllCb) {
      selectAllCb.checked = filtered.length > 0 && filtered.every((t) => selectedIds.has(t.id));
    }
    updateBulkCount();
    updateExportSummary();
  }

  function updateTeamStatus(id, status) {
    const teams = App().getTeams();
    const team = teams.find((t) => t.id === id);
    if (!team) return;
    team.status = status;
    App().saveTeams(teams);
    renderTeamsTable();
    updateBroadcastPreview();
    App().showToast(`Team "${team.teamName}" marked as ${status}`, 'success');
  }

  function toggleTeamCheckIn(id) {
    const teams = App().getTeams();
    const team = teams.find((t) => t.id === id);
    if (!team) return;
    team.checkedIn = !team.checkedIn;
    App().saveTeams(teams);
    renderTeamsTable();
    App().showToast(`Team "${team.teamName}" ${team.checkedIn ? 'checked in' : 'check-in removed'}`, 'success');
  }

  async function deleteTeamById(id) {
    const teams = App().getTeams();
    const team = teams.find((t) => t.id === id);
    if (!team) return;

    const ok = await App().openConfirmModal({
      title: 'Delete Team',
      message: `Permanently delete team "${team.teamName}" (${team.id})? This cannot be undone.`,
      okLabel: 'Delete',
      danger: true
    });
    if (!ok) return;

    const next = teams.filter((t) => t.id !== id);
    selectedIds.delete(id);
    App().saveTeams(next);
    renderTeamsTable();
    updateBroadcastPreview();
    App().showToast(`Deleted team "${team.teamName}"`, 'warning');
  }

  function openTeamDetailModal(id) {
    const team = App().getTeams().find((t) => t.id === id);
    if (!team) return;

    const modal = document.getElementById('team-detail-modal');
    const titleEl = document.getElementById('team-detail-title');
    const bodyEl = document.getElementById('team-detail-body');
    const footerEl = document.getElementById('team-detail-footer');

    titleEl.textContent = `${team.teamName} (${team.id})`;

    const membersHtml = (Array.isArray(team.members) ? team.members : [])
      .map(
        (m, i) => `
          <div class="detail-item">
            <span>Member ${i + 2}</span>
            <strong>${V.escapeHtml(m.name)}</strong>
            <div class="mono" style="font-size:0.78rem;color:var(--text-dim)">${V.escapeHtml(m.email)} &bull; ID: ${V.escapeHtml(m.studentId)}</div>
          </div>
        `
      )
      .join('');

    bodyEl.innerHTML = `
      <div class="detail-grid">
        <div class="detail-item"><span>Team ID</span><strong class="mono">${V.escapeHtml(team.id)}</strong></div>
        <div class="detail-item"><span>Status</span><span class="status-badge status-${V.escapeHtml(team.status)}">${V.escapeHtml(team.status)}</span></div>
        <div class="detail-item"><span>Track</span><strong>${V.escapeHtml(team.track)}</strong></div>
        <div class="detail-item"><span>Bracket</span><strong>${V.escapeHtml(team.bracket)}</strong></div>
        <div class="detail-item"><span>University &amp; Dept</span><strong>${V.escapeHtml(team.university)} — ${V.escapeHtml(team.department)}</strong></div>
        <div class="detail-item"><span>SQL Dialect &amp; T-Shirt</span><strong>${V.escapeHtml(team.sqlDialect)} &bull; Size ${V.escapeHtml(team.tshirtSize)}</strong></div>
        <div class="detail-item">
          <span>Team Leader</span>
          <strong>${V.escapeHtml(team.leader.name)}</strong>
          <div class="mono" style="font-size:0.78rem;color:var(--text-dim)">${V.escapeHtml(team.leader.email)} &bull; ${V.escapeHtml(team.leader.phone)} &bull; ID: ${V.escapeHtml(team.leader.studentId)}</div>
        </div>
        <div class="detail-item"><span>Emergency Contact</span><strong class="mono">${V.escapeHtml(team.emergencyContact || 'Not provided')}</strong></div>
        <div class="detail-item"><span>Payment &amp; Check-In</span><strong>${V.escapeHtml(team.paymentMethod || 'Pay at Venue')}${team.paymentTrxId ? ' (' + V.escapeHtml(team.paymentTrxId) + ')' : ''} &bull; ${team.checkedIn ? '📍 Checked In' : 'Not Checked In'}</strong></div>
        ${membersHtml}
        <div class="detail-item"><span>Registered At</span><strong class="mono">${V.escapeHtml(new Date(team.registeredAt).toLocaleString())}</strong></div>
      </div>
    `;

    footerEl.innerHTML = `
      <button type="button" class="btn btn-ghost btn-sm" id="detail-close-btn">Close</button>
      <button type="button" class="btn btn-danger btn-sm" id="detail-reject-btn">❌ Reject</button>
      <button type="button" class="btn btn-primary btn-sm" id="detail-approve-btn">✅ Approve</button>
    `;

    document.getElementById('detail-close-btn').addEventListener('click', () => closeModalById('team-detail-modal'));
    document.getElementById('detail-approve-btn').addEventListener('click', () => {
      updateTeamStatus(team.id, 'approved');
      closeModalById('team-detail-modal');
    });
    document.getElementById('detail-reject-btn').addEventListener('click', () => {
      updateTeamStatus(team.id, 'rejected');
      closeModalById('team-detail-modal');
    });

    modal.classList.remove('hidden');
  }

  function initTeamsTab() {
    ['admin-search', 'filter-track', 'filter-bracket', 'filter-university', 'filter-status'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', renderTeamsTable);
      el.addEventListener('change', renderTeamsTable);
    });

    // Event delegation for table checkboxes & row actions
    const tbody = document.getElementById('admin-teams-tbody');
    if (tbody) {
      tbody.addEventListener('change', (e) => {
        if (e.target.classList.contains('row-select-cb')) {
          const id = e.target.getAttribute('data-id');
          if (e.target.checked) selectedIds.add(id);
          else selectedIds.delete(id);
          const visible = getFilteredTeams();
          const selectAllCb = document.getElementById('select-all-teams');
          if (selectAllCb) {
            selectAllCb.checked = visible.length > 0 && visible.every((t) => selectedIds.has(t.id));
          }
          updateBulkCount();
        }
      });

      tbody.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-action]');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        const id = btn.getAttribute('data-id');
        if (action === 'view') openTeamDetailModal(id);
        else if (action === 'checkin') toggleTeamCheckIn(id);
        else if (action === 'approve') updateTeamStatus(id, 'approved');
        else if (action === 'reject') updateTeamStatus(id, 'rejected');
        else if (action === 'delete') deleteTeamById(id);
      });
    }

    // Select all visible
    document.getElementById('select-all-teams').addEventListener('change', (e) => {
      const visible = getFilteredTeams();
      if (e.target.checked) {
        visible.forEach((t) => selectedIds.add(t.id));
      } else {
        visible.forEach((t) => selectedIds.delete(t.id));
      }
      renderTeamsTable();
    });

    // Bulk: Approve All Pending
    document.getElementById('bulk-approve-pending-btn').addEventListener('click', async () => {
      const teams = App().getTeams();
      const pendingCount = teams.filter((t) => t.status === 'pending').length;
      if (pendingCount === 0) {
        App().showToast('No pending teams to approve.', 'warning');
        return;
      }
      const ok = await App().openConfirmModal({
        title: 'Approve All Pending Teams',
        message: `Approve all ${pendingCount} pending team(s)?`,
        okLabel: `Approve ${pendingCount}`
      });
      if (!ok) return;
      teams.forEach((t) => {
        if (t.status === 'pending') t.status = 'approved';
      });
      App().saveTeams(teams);
      renderTeamsTable();
      updateBroadcastPreview();
      App().showToast(`Approved ${pendingCount} pending team(s)!`, 'success');
    });

    // Bulk: Delete Selected
    document.getElementById('bulk-delete-selected-btn').addEventListener('click', async () => {
      if (selectedIds.size === 0) {
        App().showToast('Select at least one team first.', 'warning');
        return;
      }
      const count = selectedIds.size;
      const ok = await App().openConfirmModal({
        title: 'Delete Selected Teams',
        message: `Delete ${count} selected team(s) permanently?`,
        okLabel: `Delete ${count}`,
        danger: true
      });
      if (!ok) return;
      const next = App().getTeams().filter((t) => !selectedIds.has(t.id));
      selectedIds.clear();
      App().saveTeams(next);
      renderTeamsTable();
      updateBroadcastPreview();
      App().showToast(`Deleted ${count} team(s)`, 'warning');
    });

    // Bulk: Clear All (must type "DELETE")
    document.getElementById('bulk-clear-all-btn').addEventListener('click', async () => {
      const teams = App().getTeams();
      if (teams.length === 0) {
        App().showToast('Team list is already empty.', 'warning');
        return;
      }
      const ok = await App().openConfirmModal({
        title: 'Clear All Registered Teams',
        message: `This will permanently erase all ${teams.length} registered teams from localStorage.`,
        okLabel: 'Erase All Teams',
        danger: true,
        requireWord: 'DELETE'
      });
      if (!ok) return;
      selectedIds.clear();
      App().saveTeams([]);
      renderTeamsTable();
      updateBroadcastPreview();
      App().showToast('All registered teams cleared.', 'warning');
    });
  }

  /* ========================================================================
     3. Tab 2 — Announcements (Broadcast)
     ======================================================================== */
  function isEmailJsConfigured() {
    const cfg = CONFIG.EMAILJS || {};
    return Boolean(cfg.serviceId && cfg.templateId && cfg.publicKey);
  }

  function resolveBroadcastRecipients() {
    const teams = App().getTeams();
    const scopeInput = document.querySelector('input[name="bcRecipient"]:checked');
    const scope = scopeInput ? scopeInput.value : 'all';
    const subVal = document.getElementById('bc-subfilter').value;
    const customRaw = document.getElementById('bc-custom-input').value || '';

    const emails = new Set();
    const phones = new Set();

    const addTeam = (t, leadersOnly) => {
      if (t.leader) {
        if (t.leader.email) emails.add(t.leader.email.toLowerCase());
        if (t.leader.phone) phones.add(t.leader.phone);
      }
      if (!leadersOnly && Array.isArray(t.members)) {
        t.members.forEach((m) => {
          if (m && m.email) emails.add(m.email.toLowerCase());
        });
      }
    };

    if (scope === 'custom') {
      const tokens = customRaw
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const tok of tokens) {
        if (tok.includes('@')) {
          emails.add(tok.toLowerCase());
        } else {
          const match = teams.find((t) => t.id.toLowerCase() === tok.toLowerCase());
          if (match) addTeam(match, false);
        }
      }
    } else {
      for (const t of teams) {
        if (scope === 'all') addTeam(t, false);
        else if (scope === 'leaders') addTeam(t, true);
        else if (scope === 'approved' && t.status === 'approved') addTeam(t, false);
        else if (scope === 'pending' && t.status === 'pending') addTeam(t, false);
        else if (scope === 'track' && (!subVal || t.track === subVal)) addTeam(t, false);
        else if (scope === 'university' && (!subVal || t.university === subVal)) addTeam(t, false);
      }
    }

    return {
      scope,
      emails: Array.from(emails),
      phones: Array.from(phones)
    };
  }

  function updateBroadcastSubfilters() {
    const scopeInput = document.querySelector('input[name="bcRecipient"]:checked');
    const scope = scopeInput ? scopeInput.value : 'all';
    const subWrap = document.getElementById('bc-subfilter-wrap');
    const subLabel = document.getElementById('bc-subfilter-label');
    const subSel = document.getElementById('bc-subfilter');
    const customWrap = document.getElementById('bc-custom-wrap');

    subWrap.classList.add('hidden');
    customWrap.classList.add('hidden');

    if (scope === 'track') {
      subLabel.textContent = 'Select Track';
      subSel.innerHTML = CONFIG.TRACKS.map(
        (tr) => `<option value="${V.escapeHtml(tr)}">${V.escapeHtml(tr)}</option>`
      ).join('');
      subWrap.classList.remove('hidden');
    } else if (scope === 'university') {
      const unis = Array.from(new Set(App().getTeams().map((t) => t.university).filter(Boolean))).sort();
      subLabel.textContent = 'Select University';
      subSel.innerHTML = unis.length
        ? unis.map((u) => `<option value="${V.escapeHtml(u)}">${V.escapeHtml(u)}</option>`).join('')
        : '<option value="">No universities registered yet</option>';
      subWrap.classList.remove('hidden');
    } else if (scope === 'custom') {
      customWrap.classList.remove('hidden');
    }

    updateBroadcastPreview();
  }

  function updateBroadcastPreview() {
    const banner = document.getElementById('emailjs-manual-banner');
    if (banner) banner.classList.toggle('hidden', isEmailJsConfigured());

    const { emails, phones } = resolveBroadcastRecipients();
    const chEmail = document.getElementById('bc-ch-email').checked;
    const chSms = document.getElementById('bc-ch-sms').checked;
    const preview = document.getElementById('bc-live-preview');
    if (preview) {
      preview.textContent = `Will send to ${chEmail ? emails.length : 0} emails, ${chSms ? phones.length : 0} phones`;
    }
  }

  function renderAnnouncementHistory() {
    const listEl = document.getElementById('bc-history-list');
    if (!listEl) return;
    const history = getAnnouncements();
    if (history.length === 0) {
      listEl.innerHTML = '<p style="color:var(--text-dim);font-size:0.86rem;margin:0;">No announcements sent yet.</p>';
      return;
    }
    listEl.innerHTML = history
      .map(
        (h) => `
          <div class="history-item">
            <div class="history-item-head">
              <strong>${V.escapeHtml(h.title)}</strong>
              <span class="status-badge status-approved">${V.escapeHtml(h.status)}</span>
            </div>
            <div class="history-meta mono">
              ${V.escapeHtml(h.channel)} &bull; ${V.escapeHtml(String(h.count))} recipients &bull; ${V.escapeHtml(new Date(h.timestamp).toLocaleString())}
            </div>
          </div>
        `
      )
      .join('');
  }

  function openMailtoLink(emails, title, message) {
    const bcc = encodeURIComponent(emails.join(','));
    const subject = encodeURIComponent(`[SQL Battle 2026] ${title}`);
    const body = encodeURIComponent(message);
    const a = document.createElement('a');
    a.href = `mailto:?bcc=${bcc}&subject=${subject}&body=${body}`;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function initAnnouncementsTab() {
    document.querySelectorAll('input[name="bcRecipient"]').forEach((r) => {
      r.addEventListener('change', updateBroadcastSubfilters);
    });
    ['bc-subfilter', 'bc-custom-input', 'bc-ch-email', 'bc-ch-sms'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', updateBroadcastPreview);
      el.addEventListener('change', updateBroadcastPreview);
    });

    // Copy all emails
    document.getElementById('bc-copy-emails-btn').addEventListener('click', async () => {
      const { emails } = resolveBroadcastRecipients();
      if (emails.length === 0) {
        App().showToast('No recipient emails matched.', 'warning');
        return;
      }
      const ok = await App().copyToClipboard(emails.join(', '));
      if (ok) App().showToast(`Copied ${emails.length} email(s) to clipboard`, 'success');
    });

    // Open mailto BCC
    document.getElementById('bc-mailto-btn').addEventListener('click', () => {
      const { emails } = resolveBroadcastRecipients();
      const title = document.getElementById('bc-title').value.trim() || 'Contest Update';
      const message = document.getElementById('bc-message').value.trim();
      if (emails.length === 0) {
        App().showToast('No recipient emails matched.', 'warning');
        return;
      }
      openMailtoLink(emails, title, message);
    });

    // Copy phone numbers
    document.getElementById('bc-copy-phones-btn').addEventListener('click', async () => {
      const { phones } = resolveBroadcastRecipients();
      if (phones.length === 0) {
        App().showToast('No recipient phone numbers matched.', 'warning');
        return;
      }
      const ok = await App().copyToClipboard(phones.join('\n'));
      if (ok) App().showToast(`Copied ${phones.length} phone number(s)`, 'success');
    });

    // Copy SMS bundle
    document.getElementById('bc-copy-sms-bundle-btn').addEventListener('click', async () => {
      const { phones } = resolveBroadcastRecipients();
      const title = document.getElementById('bc-title').value.trim();
      const message = document.getElementById('bc-message').value.trim();
      if (phones.length === 0) {
        App().showToast('No recipient phone numbers matched.', 'warning');
        return;
      }
      const bundle = `NUMBERS (${phones.length}):\n${phones.join(', ')}\n\nMESSAGE:\n[SQL Battle 2026] ${title ? title + ' — ' : ''}${message}`;
      const ok = await App().copyToClipboard(bundle);
      if (ok) App().showToast('Copied bulk SMS numbers + message!', 'success');
    });

    // Send Now
    document.getElementById('bc-send-btn').addEventListener('click', async () => {
      const title = document.getElementById('bc-title').value.trim();
      const message = document.getElementById('bc-message').value.trim();
      const chEmail = document.getElementById('bc-ch-email').checked;
      const chSms = document.getElementById('bc-ch-sms').checked;

      if (!title || !message) {
        App().showToast('Please enter both an announcement title and message.', 'error');
        return;
      }
      if (!chEmail && !chSms) {
        App().showToast('Select at least one delivery channel (Email or SMS).', 'error');
        return;
      }

      const { scope, emails, phones } = resolveBroadcastRecipients();
      const targetEmailCount = chEmail ? emails.length : 0;
      const targetPhoneCount = chSms ? phones.length : 0;

      const ok = await App().openConfirmModal({
        title: 'Confirm Broadcast',
        message: `Proceed with sending "${title}" to ${targetEmailCount} email(s) and ${targetPhoneCount} phone(s)?`,
        okLabel: 'Send Now'
      });
      if (!ok) return;

      let statusLabel = 'logged (manual)';
      const channelsUsed = [];
      if (chEmail) channelsUsed.push(isEmailJsConfigured() ? 'EmailJS' : 'Email (mailto/copy)');
      if (chSms) channelsUsed.push('SMS (Manual Copy)');

      if (chEmail && emails.length > 0) {
        if (isEmailJsConfigured() && global.emailjs && typeof global.emailjs.send === 'function') {
          try {
            global.emailjs.init(CONFIG.EMAILJS.publicKey);
            await global.emailjs.send(CONFIG.EMAILJS.serviceId, CONFIG.EMAILJS.templateId, {
              subject: title,
              message,
              bcc_emails: emails.join(',')
            });
            statusLabel = 'sent via EmailJS';
          } catch (_) {
            statusLabel = 'EmailJS error (fallback copied)';
            await App().copyToClipboard(emails.join(', '));
          }
        } else {
          await App().copyToClipboard(emails.join(', '));
          openMailtoLink(emails, title, message);
          statusLabel = 'manual mailto + copied';
        }
      }

      const history = getAnnouncements();
      history.unshift({
        id: 'ANN-' + Date.now(),
        title,
        message,
        scope,
        count: Math.max(targetEmailCount, targetPhoneCount),
        channel: channelsUsed.join(' + '),
        status: statusLabel,
        timestamp: new Date().toISOString()
      });
      saveAnnouncements(history);
      renderAnnouncementHistory();
      App().showToast(`Announcement "${title}" processed (${statusLabel})`, 'success');
    });

    // Clear History
    document.getElementById('clear-history-btn').addEventListener('click', async () => {
      const history = getAnnouncements();
      if (history.length === 0) return;
      const ok = await App().openConfirmModal({
        title: 'Clear Announcement History',
        message: 'Remove all past broadcast logs from localStorage?',
        okLabel: 'Clear History',
        danger: true
      });
      if (!ok) return;
      saveAnnouncements([]);
      renderAnnouncementHistory();
      App().showToast('Broadcast history cleared', 'warning');
    });
  }

  /* ========================================================================
     4. Tab 3 — Export / Import
     ======================================================================== */
  function formatExportTimestamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  }

  function teamToRowArray(t) {
    const m2 = (t.members && t.members[0]) || {};
    const m3 = (t.members && t.members[1]) || {};
    return [
      t.id || '',
      t.teamName || '',
      t.track || '',
      t.bracket || '',
      t.university || '',
      t.department || '',
      (t.leader && t.leader.name) || '',
      (t.leader && t.leader.email) || '',
      (t.leader && t.leader.phone) || '',
      (t.leader && t.leader.studentId) || '',
      m2.name || '',
      m2.email || '',
      m2.studentId || '',
      m3.name || '',
      m3.email || '',
      m3.studentId || '',
      t.sqlDialect || '',
      t.tshirtSize || '',
      t.status || 'pending',
      t.emergencyContact || '',
      t.paymentMethod || 'Pay at Venue',
      t.paymentTrxId || '',
      t.checkedIn ? 'Yes' : 'No',
      t.registeredAt || ''
    ];
  }

  function csvEscape(val) {
    const s = String(val == null ? '' : val);
    if (/[",\r\n]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  function triggerBlobDownload(content, mimeType, filename) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function buildCsvString(teams) {
    const lines = [CSV_HEADERS.map(csvEscape).join(',')];
    for (const t of teams) {
      lines.push(teamToRowArray(t).map(csvEscape).join(','));
    }
    return lines.join('\r\n');
  }

  function buildExcelHtml(teams) {
    const ths = CSV_HEADERS.map((h) => `<th>${V.escapeHtml(h)}</th>`).join('');
    const rows = teams
      .map((t) => {
        const tds = teamToRowArray(t)
          .map((cell) => `<td style="mso-number-format:'\\@';">${V.escapeHtml(cell)}</td>`)
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body><table border="1"><thead><tr>${ths}</tr></thead><tbody>${rows}</tbody></table></body></html>`;
  }

  function updateExportSummary() {
    const note = document.getElementById('export-summary-note');
    if (!note) return;
    const allCount = App().getTeams().length;
    const filteredCount = getFilteredTeams().length;
    note.textContent = `Total teams: ${allCount} | Currently filtered view: ${filteredCount}`;
  }

  /**
   * Lightweight CSV fallback parser if PapaParse CDN is unavailable offline.
   * @param {string} text
   * @returns {Array<Object>}
   */
  function fallbackParseCsv(text) {
    const rows = [];
    let row = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cur += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cur);
        cur = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cur);
        if (row.some((c) => c.trim() !== '')) rows.push(row);
        row = [];
        cur = '';
      } else {
        cur += ch;
      }
    }
    if (cur.length > 0 || row.length > 0) {
      row.push(cur);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => h.trim());
    return rows.slice(1).map((r) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = (r[idx] || '').trim();
      });
      return obj;
    });
  }

  function normalizeImportedRecord(raw) {
    // Support both flat CSV headers and structured JSON objects
    const isStructured = raw && typeof raw.leader === 'object' && raw.leader !== null;
    if (isStructured) {
      return {
        teamName: String(raw.teamName || '').trim(),
        track: String(raw.track || 'Speed Query Battle').trim(),
        bracket: String(raw.bracket || 'Beginner (1st–2nd yr)').trim(),
        university: String(raw.university || '').trim(),
        department: String(raw.department || 'CSE').trim(),
        sqlDialect: String(raw.sqlDialect || 'PostgreSQL').trim(),
        tshirtSize: String(raw.tshirtSize || 'L').trim(),
        emergencyContact: String(raw.emergencyContact || '').trim(),
        leader: {
          name: String(raw.leader.name || '').trim(),
          email: String(raw.leader.email || '').trim(),
          phone: String(raw.leader.phone || '').trim(),
          studentId: String(raw.leader.studentId || '').trim()
        },
        members: Array.isArray(raw.members) ? raw.members : []
      };
    }

    const members = [];
    if (raw['Member2 Name'] || raw['Member2 Email']) {
      members.push({
        name: String(raw['Member2 Name'] || '').trim(),
        email: String(raw['Member2 Email'] || '').trim(),
        studentId: String(raw['Member2 StudentID'] || '').trim()
      });
    }
    if (raw['Member3 Name'] || raw['Member3 Email']) {
      members.push({
        name: String(raw['Member3 Name'] || '').trim(),
        email: String(raw['Member3 Email'] || '').trim(),
        studentId: String(raw['Member3 StudentID'] || '').trim()
      });
    }

    return {
      teamName: String(raw['Team Name'] || raw.teamName || '').trim(),
      track: String(raw['Track'] || raw.track || 'Speed Query Battle').trim(),
      bracket: String(raw['Bracket'] || raw.bracket || 'Beginner (1st–2nd yr)').trim(),
      university: String(raw['University'] || raw.university || '').trim(),
      department: String(raw['Department'] || raw.department || 'CSE').trim(),
      sqlDialect: String(raw['SQL Dialect'] || raw.sqlDialect || 'PostgreSQL').trim(),
      tshirtSize: String(raw['T-shirt Size'] || raw.tshirtSize || 'L').trim(),
      emergencyContact: String(raw['Emergency Contact'] || raw.emergencyContact || '').trim(),
      leader: {
        name: String(raw['Leader Name'] || '').trim(),
        email: String(raw['Leader Email'] || '').trim(),
        phone: String(raw['Leader Phone'] || '').trim(),
        studentId: String(raw['Leader StudentID'] || '').trim()
      },
      members
    };
  }

  function validateImportBatch(rawRecords) {
    const existing = App().getTeams();
    const seenTeamNames = new Set(existing.map((t) => String(t.teamName || '').trim().toLowerCase()));
    const seenEmails = new Set();
    existing.forEach((t) => {
      if (t.leader && t.leader.email) seenEmails.add(t.leader.email.toLowerCase());
      if (Array.isArray(t.members)) {
        t.members.forEach((m) => m && m.email && seenEmails.add(m.email.toLowerCase()));
      }
    });

    return rawRecords.map((raw, idx) => {
      const rec = normalizeImportedRecord(raw);
      const errors = [];

      const nameRes = V.validateTeamName(rec.teamName, []);
      if (!nameRes.ok) {
        errors.push(nameRes.msg);
      } else if (seenTeamNames.has(nameRes.normalized.toLowerCase())) {
        errors.push('Duplicate team name');
      }

      if (!rec.university) errors.push('Missing university');

      const lEmailRes = V.validateEmail(rec.leader.email);
      if (!lEmailRes.ok) {
        errors.push(`Leader email: ${lEmailRes.msg}`);
      } else if (seenEmails.has(lEmailRes.normalized)) {
        errors.push('Duplicate leader email');
      }

      const lPhoneRes = V.validatePhone(rec.leader.phone);
      if (!lPhoneRes.ok) {
        errors.push(`Phone: ${lPhoneRes.msg}`);
      }

      if (!rec.leader.name) errors.push('Missing leader name');

      // Validate members if provided (also catch duplicates within the same row)
      const cleanMembers = [];
      const rowEmails = new Set();
      if (lEmailRes.ok) rowEmails.add(lEmailRes.normalized);
      for (let mIdx = 0; mIdx < rec.members.length; mIdx++) {
        const m = rec.members[mIdx];
        const mEmailRes = V.validateEmail(m.email);
        if (!mEmailRes.ok) {
          errors.push(`Member ${mIdx + 2} email invalid`);
        } else if (seenEmails.has(mEmailRes.normalized) || rowEmails.has(mEmailRes.normalized)) {
          errors.push(`Duplicate Member ${mIdx + 2} email`);
        } else {
          rowEmails.add(mEmailRes.normalized);
          cleanMembers.push({
            name: m.name || `Member ${mIdx + 2}`,
            email: mEmailRes.normalized,
            studentId: m.studentId || 'N/A'
          });
        }
      }

      const valid = errors.length === 0;
      if (valid) {
        seenTeamNames.add(nameRes.normalized.toLowerCase());
        seenEmails.add(lEmailRes.normalized);
        cleanMembers.forEach((m) => seenEmails.add(m.email));
        rec.teamName = nameRes.normalized;
        rec.leader.email = lEmailRes.normalized;
        rec.leader.phone = lPhoneRes.normalized;
        rec.members = cleanMembers;
      }

      return { rowNum: idx + 1, record: rec, valid, errors };
    });
  }

  function renderImportPreview(validatedRows) {
    parsedImportRows = validatedRows;
    const wrap = document.getElementById('import-preview-wrap');
    const tbody = document.getElementById('import-preview-tbody');
    const statsEl = document.getElementById('import-preview-stats');
    const confirmBtn = document.getElementById('confirm-import-btn');

    const validCount = validatedRows.filter((r) => r.valid).length;
    const skippedCount = validatedRows.length - validCount;

    statsEl.textContent = `${validCount} valid, ${skippedCount} invalid`;
    confirmBtn.textContent = `Import ${validCount} valid teams (${skippedCount} skipped)`;
    confirmBtn.disabled = validCount === 0;

    tbody.innerHTML = validatedRows
      .map(
        (r) => `
          <tr class="${r.valid ? '' : 'row-invalid'}">
            <td class="mono">${r.rowNum}</td>
            <td><strong>${V.escapeHtml(r.record.teamName || '(empty)')}</strong></td>
            <td>${V.escapeHtml(r.record.university || '—')}</td>
            <td class="mono">${V.escapeHtml(r.record.leader.email || '—')}</td>
            <td class="mono">${V.escapeHtml(r.record.leader.phone || '—')}</td>
            <td>${
              r.valid
                ? '<span class="status-badge status-approved">Valid</span>'
                : `<span class="error-text">${V.escapeHtml(r.errors.join('; '))}</span>`
            }</td>
          </tr>
        `
      )
      .join('');

    wrap.classList.remove('hidden');
  }

  function handleImportFile(file) {
    if (!file) return;
    const name = file.name.toLowerCase();
    const reader = new FileReader();

    reader.onload = () => {
      const content = String(reader.result || '');
      try {
        if (name.endsWith('.json')) {
          const parsed = JSON.parse(content);
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          renderImportPreview(validateImportBatch(arr));
        } else if (name.endsWith('.csv')) {
          let rows = [];
          if (global.Papa && typeof global.Papa.parse === 'function') {
            const result = global.Papa.parse(content, { header: true, skipEmptyLines: true });
            rows = result.data || [];
          } else {
            rows = fallbackParseCsv(content);
          }
          renderImportPreview(validateImportBatch(rows));
        } else {
          App().showToast('Unsupported file type. Please upload .csv or .json.', 'error');
        }
      } catch (err) {
        App().showToast(`Failed to parse file: ${err.message}`, 'error');
      }
    };
    reader.readAsText(file);
  }

  function initExportImportTab() {
    // Export button
    document.getElementById('run-export-btn').addEventListener('click', () => {
      const fmt = document.getElementById('export-format-select').value;
      const teams = fmt === 'filtered-csv' ? getFilteredTeams() : App().getTeams();
      if (teams.length === 0) {
        App().showToast('No teams available to export.', 'warning');
        return;
      }

      const stamp = formatExportTimestamp();
      if (fmt === 'csv' || fmt === 'filtered-csv') {
        triggerBlobDownload(buildCsvString(teams), 'text/csv;charset=utf-8;', `sqlbattle-teams-${stamp}.csv`);
      } else if (fmt === 'json') {
        triggerBlobDownload(JSON.stringify(teams, null, 2), 'application/json;charset=utf-8;', `sqlbattle-teams-${stamp}.json`);
      } else if (fmt === 'xls') {
        triggerBlobDownload(buildExcelHtml(teams), 'application/vnd.ms-excel;charset=utf-8;', `sqlbattle-teams-${stamp}.xls`);
      }
      App().showToast(`Exported ${teams.length} team(s) as ${fmt.toUpperCase()}`, 'success');
    });

    // Download CSV Template
    document.getElementById('download-csv-template-btn').addEventListener('click', () => {
      const sampleRow = [
        '',
        'Query Wizards',
        'Speed Query Battle',
        'Beginner (1st–2nd yr)',
        'IUT',
        'CSE',
        'Arafat Hossain',
        'arafat.hossain@gmail.com',
        '+8801712345678',
        '210041101',
        'Nusrat Jahan',
        'nusrat.jahan@gmail.com',
        '210041102',
        '',
        '',
        '',
        'PostgreSQL',
        'L',
        'approved',
        '+8801812345678',
        'bKash',
        'BK26XYZ901',
        'No',
        ''
      ];
      const csv = [CSV_HEADERS.map(csvEscape).join(','), sampleRow.map(csvEscape).join(',')].join('\r\n');
      triggerBlobDownload(csv, 'text/csv;charset=utf-8;', 'sqlbattle-import-template.csv');
      App().showToast('Downloaded CSV import template', 'success');
    });

    // Default import status toggle
    const statusToggle = document.getElementById('import-default-approved');
    const statusLabel = document.getElementById('import-status-label');
    statusToggle.addEventListener('change', () => {
      statusLabel.textContent = statusToggle.checked ? 'approved' : 'pending';
    });

    // Drag-drop & file input
    const dropzone = document.getElementById('import-dropzone');
    const fileInput = document.getElementById('import-file-input');

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag-over');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleImportFile(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files && fileInput.files[0]) {
        handleImportFile(fileInput.files[0]);
        fileInput.value = '';
      }
    });

    // Cancel import
    document.getElementById('cancel-import-btn').addEventListener('click', () => {
      parsedImportRows = [];
      document.getElementById('import-preview-wrap').classList.add('hidden');
    });

    // Confirm import
    document.getElementById('confirm-import-btn').addEventListener('click', () => {
      const validRows = parsedImportRows.filter((r) => r.valid);
      if (validRows.length === 0) return;

      const defaultStatus = statusToggle.checked ? 'approved' : 'pending';
      const teams = App().getTeams();
      let imported = 0;

      for (const item of validRows) {
        const rec = item.record;
        teams.push({
          id: App().generateUniqueTeamId(teams),
          teamName: rec.teamName,
          track: rec.track || 'Speed Query Battle',
          bracket: rec.bracket || 'Beginner (1st–2nd yr)',
          university: rec.university,
          department: rec.department || 'CSE',
          sqlDialect: rec.sqlDialect || 'PostgreSQL',
          tshirtSize: rec.tshirtSize || 'L',
          emergencyContact: rec.emergencyContact || '',
          leader: rec.leader,
          members: rec.members || [],
          status: defaultStatus,
          registeredAt: new Date().toISOString()
        });
        imported++;
      }

      App().saveTeams(teams);
      parsedImportRows = [];
      document.getElementById('import-preview-wrap').classList.add('hidden');
      refreshDashboard();
      App().showToast(`Imported ${imported} team(s) successfully!`, 'success');
    });
  }

  /**
   * Refreshes all admin views (Teams table, Broadcast preview & history, Export summary).
   */
  function refreshDashboard() {
    renderTeamsTable();
    updateBroadcastSubfilters();
    renderAnnouncementHistory();
    updateExportSummary();
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initGateAndNavigation();
    initTeamsTab();
    initAnnouncementsTab();
    initExportImportTab();
  });

  global.SQLBattle = global.SQLBattle || {};
  global.SQLBattle.Admin = {
    refresh: refreshDashboard,
    openDashboard
  };
})(window);
