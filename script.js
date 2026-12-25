(() => {
  'use strict';

  const SESSION_KEY = 'kgp_session_v4';
  const DATA_KEY_PREFIX = 'kgp_customer_data_';
  const AUTO_LOCK_MS = 15 * 60 * 1000;

  const html = document.documentElement;
  const themeSelect = document.getElementById('themeSelect');
  const loginThemeSelect = document.getElementById('loginThemeSelect');
  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');
  const toast = document.getElementById('toast');
  const yearNow = document.getElementById('yearNow');
  const scrollTopBtn = document.getElementById('scrollTopBtn');

  const loginGate = document.getElementById('loginGate');
  const siteShell = document.getElementById('siteShell');
  const secAccountSummary = document.getElementById('secAccountSummary');
  const lockNowBtn = document.getElementById('lockNowBtn');
  const googleSignInBtn = document.getElementById('googleSignInBtn');
  const googleStatusLine = document.getElementById('googleStatusLine');
  const cloudRegisterForm = document.getElementById('cloudRegisterForm');
  const cloudRegNameInput = document.getElementById('cloudRegName');
  const cloudRegEmailInput = document.getElementById('cloudRegEmail');
  const cloudRegPasswordInput = document.getElementById('cloudRegPassword');
  const cloudRegToggleBtn = document.getElementById('cloudRegToggleBtn');
  const cloudPwStrengthLabel = document.getElementById('cloudPwStrengthLabel');
  const cloudPwMeterFill = document.getElementById('cloudPwMeterFill');
  const cloudRuleLen = document.getElementById('cloudRuleLen');
  const cloudRuleUpper = document.getElementById('cloudRuleUpper');
  const cloudRuleNumber = document.getElementById('cloudRuleNumber');
  const cloudRuleSymbol = document.getElementById('cloudRuleSymbol');
  const cloudRegStatus = document.getElementById('cloudRegStatus');
  const cloudRegBtn = document.getElementById('cloudRegBtn');
  const cloudLoginForm = document.getElementById('cloudLoginForm');
  const cloudLoginEmailInput = document.getElementById('cloudLoginEmail');
  const cloudLoginPasswordInput = document.getElementById('cloudLoginPassword');
  const cloudLoginToggleBtn = document.getElementById('cloudLoginToggleBtn');
  const forgotPwBtn = document.getElementById('forgotPwBtn');
  const cloudLoginStatus = document.getElementById('cloudLoginStatus');
  const cloudLoginBtn = document.getElementById('cloudLoginBtn');
  const resendVerifyBtn = document.getElementById('resendVerifyBtn');
  const refreshVerifyBtn = document.getElementById('refreshVerifyBtn');
  const emailLinkForm = document.getElementById('emailLinkForm');
  const linkNameInput = document.getElementById('linkName');
  const linkEmailInput = document.getElementById('linkEmail');
  const emailLinkStatus = document.getElementById('emailLinkStatus');
  const emailLinkBtn = document.getElementById('emailLinkBtn');

  const emailOtpForm = document.getElementById('emailOtpForm');
  const otpNameInput = document.getElementById('otpName');
  const otpEmailInput = document.getElementById('otpEmail');
  const otpCodeRow = document.getElementById('otpCodeRow');
  const otpCodeInput = document.getElementById('otpCode');
  const otpResendBtn = document.getElementById('otpResendBtn');
  const otpTimerText = document.getElementById('otpTimerText');
  const otpStatus = document.getElementById('otpStatus');
  const otpPrimaryBtn = document.getElementById('otpPrimaryBtn');

  let pendingEmailLinkConfirm = false;
  let otpState = { sentTo: '', mode: '', expiresAt: 0, lastSentAt: 0, timer: null };

  const accountAvatar = document.getElementById('accountAvatar');
  const accountEmailText = document.getElementById('accountEmailText');
  const logoutBtn = document.getElementById('logoutBtn');
  const savedCountBadge = document.getElementById('savedCountBadge');
  const workspaceOwnerLine = document.getElementById('workspaceOwnerLine');
  const savedBookmarksList = document.getElementById('savedBookmarksList');
  const customProjectsList = document.getElementById('customProjectsList');
  const customProjectForm = document.getElementById('customProjectForm');
  const exportProjectsBtn = document.getElementById('exportProjectsBtn');

  if (yearNow) {
    yearNow.textContent = String(new Date().getFullYear());
  }

  // Safe localStorage helpers (sandboxes may restrict storage)
  function storageGet(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function storageSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  function storageRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore storage errors
    }
  }

  // 5-Theme handling (White Chocolate, Dark Chocolate, Blue & White, Midnight Indigo, Emerald Cream)
  const THEME_LABELS = {
    'white-chocolate': 'White Chocolate',
    'dark-chocolate': 'Dark Chocolate',
    'blue-white': 'Blue & White',
    'midnight-indigo': 'Midnight Indigo',
    'emerald-cream': 'Emerald Cream'
  };

  function normalizeThemeName(raw) {
    if (raw === 'light') return 'white-chocolate';
    if (raw === 'dark') return 'dark-chocolate';
    return THEME_LABELS[raw] ? raw : 'white-chocolate';
  }

  function applyTheme(rawTheme, notify = false) {
    const theme = normalizeThemeName(rawTheme);
    html.setAttribute('data-theme', theme);
    storageSet('kgp-chocolate-theme', theme);
    if (themeSelect) themeSelect.value = theme;
    if (loginThemeSelect) loginThemeSelect.value = theme;
    if (notify) showToast(`${THEME_LABELS[theme]} theme`);
  }

  applyTheme(storageGet('kgp-chocolate-theme'), false);

  themeSelect?.addEventListener('change', () => applyTheme(themeSelect.value, true));
  loginThemeSelect?.addEventListener('change', () => applyTheme(loginThemeSelect.value, true));

  // Website Display, Screen Size, iOS Liquid Glass & Night Eye Shield
  const webNightEyeOverlay = document.getElementById('webNightEyeOverlay');
  const displayMenuBtn = document.getElementById('displayMenuBtn');
  const loginDisplayBtn = document.getElementById('loginDisplayBtn');
  const displayModal = document.getElementById('displayModal');
  const displayModalClose = document.getElementById('displayModalClose');
  const webZoomSlider = document.getElementById('webZoomSlider');
  const webZoomVal = document.getElementById('webZoomVal');
  const webGlassToggle = document.getElementById('webGlassToggle');
  const webNightEyeToggle = document.getElementById('webNightEyeToggle');
  const webShareBtn = document.getElementById('webShareBtn');
  const webCopyLinkBtn = document.getElementById('webCopyLinkBtn');
  const webResetUiBtn = document.getElementById('webResetUiBtn');
  const zoomPresetBtns = document.querySelectorAll('[data-web-zoom]');

  const inAndroidApp = () => Boolean(document.getElementById('kgp-app-ui-style'));

  function applyGlassUi(enabled, notify = false) {
    const on = Boolean(enabled);
    html.setAttribute('data-glass', on ? 'on' : 'off');
    storageSet('kgp-glass-ui', on ? 'on' : 'off');
    if (webGlassToggle) webGlassToggle.checked = on;
    if (notify) showToast(on ? 'iOS Liquid Glass UI ON' : 'Classic UI ON');
  }

  function applyNightEye(enabled, notify = false) {
    const on = Boolean(enabled);
    if (webNightEyeOverlay) webNightEyeOverlay.hidden = !on;
    storageSet('kgp-night-eye', on ? 'on' : 'off');
    if (webNightEyeToggle) webNightEyeToggle.checked = on;
    if (notify) showToast(on ? 'Night Eye Shield ON' : 'Night Eye Shield OFF');
  }

  function applyWebZoom(rawPct, notify = false) {
    const pct = Math.max(70, Math.min(115, Number(rawPct) || 100));
    if (!inAndroidApp()) {
      html.style.zoom = String(pct / 100);
    }
    storageSet('kgp-zoom-pct', String(pct));
    if (webZoomSlider) webZoomSlider.value = String(pct);
    if (webZoomVal) webZoomVal.textContent = `${pct}%`;
    zoomPresetBtns.forEach((btn) => {
      const active = Number(btn.getAttribute('data-web-zoom')) === pct;
      btn.classList.toggle('btn-primary', active);
      btn.classList.toggle('btn-secondary', !active);
    });
    if (notify) showToast(`Screen Size: ${pct}%`);
  }

  applyGlassUi(storageGet('kgp-glass-ui') !== 'off', false);
  applyNightEye(storageGet('kgp-night-eye') === 'on', false);
  applyWebZoom(Number(storageGet('kgp-zoom-pct')) || 100, false);

  function openDisplayModal() {
    if (displayModal) displayModal.hidden = false;
  }

  function closeDisplayModal() {
    if (displayModal) displayModal.hidden = true;
  }

  displayMenuBtn?.addEventListener('click', openDisplayModal);
  loginDisplayBtn?.addEventListener('click', openDisplayModal);
  displayModalClose?.addEventListener('click', closeDisplayModal);
  displayModal?.addEventListener('click', (event) => {
    if (event.target === displayModal) closeDisplayModal();
  });

  webGlassToggle?.addEventListener('change', () => applyGlassUi(webGlassToggle.checked, true));
  webNightEyeToggle?.addEventListener('change', () => applyNightEye(webNightEyeToggle.checked, true));
  webZoomSlider?.addEventListener('input', () => applyWebZoom(webZoomSlider.value, false));
  zoomPresetBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyWebZoom(btn.getAttribute('data-web-zoom'), true));
  });

  webCopyLinkBtn?.addEventListener('click', async () => {
    try {
      await copyText(window.location.origin + window.location.pathname);
      showToast('Website link copied!');
    } catch {
      showToast('Copy failed');
    }
  });

  webShareBtn?.addEventListener('click', async () => {
    const shareUrl = window.location.origin + window.location.pathname;
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Krushna Narayan Gujar Patil — Portfolio & Apps',
          text: 'Check out Krushna Narayan Gujar Patil portfolio website and Android apps:',
          url: shareUrl
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    try {
      await copyText(shareUrl);
      showToast('Share link copied!');
    } catch {
      showToast('Could not share link');
    }
  });

  webResetUiBtn?.addEventListener('click', () => {
    applyTheme('white-chocolate', false);
    applyGlassUi(true, false);
    applyNightEye(false, false);
    applyWebZoom(100, false);
    showToast('Display & Liquid Glass reset');
  });

  // Mobile navigation toggle
  function setMenuOpen(open) {
    if (!navMenu || !menuToggle) return;
    navMenu.classList.toggle('open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  }

  menuToggle?.addEventListener('click', () => {
    const isOpen = navMenu?.classList.contains('open') ?? false;
    setMenuOpen(!isOpen);
  });

  navMenu?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => setMenuOpen(false));
  });

  // Toast helper
  let toastTimer = null;
  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  }

  // Copy to clipboard with fallback
  async function copyText(text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  }

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.getAttribute('data-copy');
      const label = btn.getAttribute('data-label') || 'Text';
      if (!value) return;
      try {
        await copyText(value);
        showToast(`${label} copied: ${value}`);
      } catch {
        showToast(`Copy unavailable — ${value}`);
      }
    });
  });

  // Generic filter helper for skills and projects
  function setupFilter(buttonAttr, itemSelector, itemAttr) {
    const buttons = document.querySelectorAll(`[${buttonAttr}]`);
    const items = document.querySelectorAll(itemSelector);

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute(buttonAttr);
        buttons.forEach((b) => b.classList.toggle('active', b === btn));
        items.forEach((item) => {
          const cat = item.getAttribute(itemAttr);
          const show = target === 'all' || cat === target;
          item.classList.toggle('is-hidden', !show);
        });
      });
    });
  }

  setupFilter('data-skill-filter', '#skillsGrid .skill-item', 'data-category');
  setupFilter('data-project-filter', '#projectsGrid .project-card', 'data-project-type');

  // Project details catalog
  const PROJECT_DETAILS = {
    smartshop: {
      type: 'Mobile App • Sample Showcase',
      category: 'Mobile App Development',
      title: 'SmartShop Commerce App',
      desc: 'A complete mobile shopping experience engineered for smooth browsing, fast checkout, and live order updates.',
      points: [
        'Product catalog with instant search and category filters',
        'Persistent shopping cart and order history synced via Firebase',
        'Clean Material UI screens optimized for Android devices'
      ]
    },
    portal: {
      type: 'Web App • Sample Showcase',
      category: 'Website / Web App',
      title: 'Business Portal & Dashboard',
      desc: 'A responsive web portal helping businesses manage leads, client records, and monthly KPIs from any device.',
      points: [
        'Interactive dashboard cards with clean responsive grid layout',
        'Role-ready REST API integration using Node.js',
        'Fast loading with mobile-first navigation'
      ]
    },
    tracker: {
      type: 'Mobile App • Sample Showcase',
      category: 'Mobile App Development',
      title: 'Daily Expense & Task Tracker',
      desc: 'An offline-first productivity and personal finance app designed for daily speed and zero clutter.',
      points: [
        'Offline SQLite local database for instant launch and privacy',
        'Category breakdown for daily, weekly, and monthly expenses',
        'Task reminders and quick-add shortcuts'
      ]
    },
    booking: {
      type: 'Website • Sample Showcase',
      category: 'Website / Web App',
      title: 'Modern Service & Booking Site',
      desc: 'High-conversion business website with transparent service tiers and direct customer contact.',
      points: [
        'SEO-friendly semantic HTML and fast Core Web Vitals',
        'Direct click-to-call (+919373531067 / +919673911067) and email inquiry options',
        'Light & dark theme support across desktop and mobile'
      ]
    },
    salon: {
      type: 'Customer Website • Live',
      category: 'Website / Web App',
      title: 'Glow & Grace Hair Studio — Salon Booking Website',
      desc: 'A complete salon website built for a Shirdi hair studio with services, gallery, WhatsApp booking and UPI advance payment flow.',
      points: [
        'Clean mobile-first design with service menu, pricing and gallery sections',
        'One-tap WhatsApp appointment booking and UPI advance payment instructions',
        'SEO-friendly pages hosted live at /salon/ with direct customer contact'
      ]
    },
    saidreams: {
      type: 'Customer Platform • Tours & Travels',
      category: 'Website / Web App',
      title: 'Sai Dreams World Tours & Travels — Booking Platform',
      desc: 'A travel booking platform with tour packages, customer enquiries, admin dashboard, PostgreSQL storage and a safe manual UPI payment flow.',
      points: [
        'Package listings with customer enquiry and booking flow',
        'Node.js backend with PostgreSQL database and admin dashboard',
        'Safe manual UPI payment verification without storing card details'
      ]
    },
    nirmaan: {
      type: 'Customer Business Website • Live',
      category: 'Website / Web App',
      title: 'Nirmaan Digital — Business Website',
      desc: 'A fast, responsive business website for a digital agency with services, client stories, SEO setup and a working inquiry section.',
      points: [
        'Mobile-first responsive layout with clear service pages',
        'SEO metadata, sitemap and PWA manifest setup',
        'Working contact/enquiry flow and deployment pipeline'
      ]
    }
  };

  const modal = document.getElementById('projectModal');
  const modalClose = document.getElementById('modalClose');
  const modalType = document.getElementById('modalType');
  const modalTitle = document.getElementById('modalTitle');
  const modalDesc = document.getElementById('modalDesc');
  const modalPoints = document.getElementById('modalPoints');
  const modalContactBtn = document.getElementById('modalContactBtn');

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
  }

  document.querySelectorAll('.project-detail-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.getAttribute('data-project');
      const info = key ? PROJECT_DETAILS[key] : null;
      if (!info || !modal || !modalType || !modalTitle || !modalDesc || !modalPoints) return;

      modalType.textContent = info.type;
      modalTitle.textContent = info.title;
      modalDesc.textContent = info.desc;
      modalPoints.replaceChildren(
        ...info.points.map((point) => {
          const li = document.createElement('li');
          li.textContent = point;
          return li;
        })
      );
      modal.hidden = false;
    });
  });

  modalClose?.addEventListener('click', closeModal);
  modalContactBtn?.addEventListener('click', closeModal);
  modal?.addEventListener('click', (event) => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      closeModal();
      setMenuOpen(false);
    }
  });

  // Contact form elements
  const contactForm = document.getElementById('contactForm');
  const formFeedback = document.getElementById('formFeedback');
  const senderNameInput = document.getElementById('senderName');
  const senderEmailInput = document.getElementById('senderEmail');
  const senderPhoneInput = document.getElementById('senderPhone');
  const projectTypeSelect = document.getElementById('projectType');
  const messageBodyInput = document.getElementById('messageBody');
  const otpModeBadge = document.getElementById('otpModeBadge');
  const submitContactBtn = document.getElementById('submitContactBtn');

  const SESSION_PERSIST_INTERVAL_MS = 15000;
  let currentSession = null;
  let idleCheckTimer = null;
  let lastSessionPersistAt = 0;
  let sessionDirty = false;

  function setHint(el, text, kind = '') {
    if (!el) return;
    el.textContent = text;
    el.className = kind ? `otp-hint ${kind}` : 'otp-hint';
  }

  function flushSessionActivity() {
    if (!currentSession || !sessionDirty) return;
    sessionDirty = false;
    lastSessionPersistAt = Date.now();
    storageSet(SESSION_KEY, JSON.stringify(currentSession));
  }

  function touchSessionActivity() {
    if (!currentSession) return;
    const now = Date.now();
    currentSession.expiresAt = now + AUTO_LOCK_MS;
    sessionDirty = true;
    if (now - lastSessionPersistAt >= SESSION_PERSIST_INTERVAL_MS) {
      flushSessionActivity();
    }
  }

  function stopIdleWatcher() {
    clearInterval(idleCheckTimer);
    idleCheckTimer = null;
  }

  function startIdleWatcher() {
    stopIdleWatcher();
    idleCheckTimer = setInterval(() => {
      if (currentSession && currentSession.expiresAt && Date.now() > Number(currentSession.expiresAt)) {
        lockWebsite('Session auto-locked after 15 minutes of inactivity for your security.');
        showToast('Session auto-locked for security');
      }
    }, 20000);
  }

  ['click', 'keydown', 'touchstart', 'scroll'].forEach((evt) => {
    window.addEventListener(evt, touchSessionActivity, { passive: true });
  });
  window.addEventListener('pagehide', flushSessionActivity);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSessionActivity();
  });

  function prefillContactInquiry(category, summaryText) {
    if (projectTypeSelect && category) {
      const matched = Array.from(projectTypeSelect.options).find((o) =>
        o.value.toLowerCase().includes(category.toLowerCase())
      );
      if (matched) projectTypeSelect.value = matched.value;
    }
    if (messageBodyInput && summaryText) {
      messageBodyInput.value = summaryText;
    }
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  }

  // Per-Customer Saved Projects Storage (keyed by verified Gmail)
  function getCustomerDataKey(email) {
    return `${DATA_KEY_PREFIX}${email}`;
  }

  function loadCustomerData(email) {
    if (!email) return { bookmarks: [], customProjects: [] };
    try {
      const raw = storageGet(getCustomerDataKey(email));
      if (!raw) return { bookmarks: [], customProjects: [] };
      const parsed = JSON.parse(raw);
      return {
        bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
        customProjects: Array.isArray(parsed.customProjects) ? parsed.customProjects : []
      };
    } catch {
      return { bookmarks: [], customProjects: [] };
    }
  }

  function saveCustomerData(email, data) {
    if (!email) return;
    storageSet(getCustomerDataKey(email), JSON.stringify(data));
  }

  function syncBookmarksToCloud(bookmarks) {
    const token = currentSession?.cfSessionToken;
    if (!token || !window.OtpVerifier?.saveCloudBookmarks) return;
    window.OtpVerifier.saveCloudBookmarks(token, bookmarks).catch(() => {});
  }

  function mergeWorkspaceData(localData, remoteData) {
    const bookmarks = [...new Set([...(remoteData.bookmarks || []), ...(localData.bookmarks || [])])];
    const projectMap = new Map();
    for (const p of remoteData.customProjects || []) {
      if (p?.id) projectMap.set(p.id, p);
    }
    const unsyncedProjects = [];
    for (const p of localData.customProjects || []) {
      if (p?.id && !projectMap.has(p.id)) {
        projectMap.set(p.id, p);
        unsyncedProjects.push(p);
      }
    }
    const customProjects = Array.from(projectMap.values()).sort((a, b) =>
      String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
    );
    return {
      merged: { bookmarks, customProjects },
      unsyncedBookmarks: bookmarks.length > (remoteData.bookmarks || []).length,
      unsyncedProjects
    };
  }

  async function syncWorkspaceWithCloud(sessionSnapshot) {
    const accountKey = getActiveAccountKey();
    if (!accountKey || !window.OtpVerifier?.syncCloudSession) return;
    try {
      let token = sessionSnapshot.cfSessionToken || '';
      if (!token) {
        const authRes = await window.OtpVerifier.syncCloudSession(sessionSnapshot);
        token = authRes?.cfSessionToken || '';
        if (token && currentSession && getActiveAccountKey() === accountKey) {
          currentSession.cfSessionToken = token;
          storageSet(SESSION_KEY, JSON.stringify(currentSession));
        }
      }
      if (!token || !window.OtpVerifier?.fetchCloudWorkspace) return;
      const remoteRes = await window.OtpVerifier.fetchCloudWorkspace(token);
      if (!remoteRes?.ok || !currentSession || getActiveAccountKey() !== accountKey) return;

      const localData = loadCustomerData(accountKey);
      const { merged, unsyncedBookmarks, unsyncedProjects } = mergeWorkspaceData(localData, remoteRes);
      saveCustomerData(accountKey, merged);
      renderWorkspace();

      if (unsyncedBookmarks) syncBookmarksToCloud(merged.bookmarks);
      for (const proj of unsyncedProjects) {
        window.OtpVerifier.createCloudProject?.(token, proj).catch(() => {});
      }
    } catch {
      // Offline / protected fallback safely uses localStorage cache
    }
  }

  function getActiveAccountKey() {
    return currentSession?.accountKey || currentSession?.email || currentSession?.phone || '';
  }

  function renderWorkspace() {
    const accountKey = getActiveAccountKey();
    if (!accountKey) return;
    const data = loadCustomerData(accountKey);
    const totalCount = data.bookmarks.length + data.customProjects.length;
    if (savedCountBadge) savedCountBadge.textContent = String(totalCount);

    if (workspaceOwnerLine) {
      workspaceOwnerLine.textContent = `Signed in as ${currentSession.name} (${accountKey}) — all saved projects stay linked to your account.`;
    }

    // Update bookmark buttons on showcase cards
    document.querySelectorAll('.save-project-btn').forEach((btn) => {
      const id = btn.getAttribute('data-save-project');
      const isSaved = Boolean(id && data.bookmarks.includes(id));
      btn.classList.toggle('is-saved', isSaved);
      btn.textContent = isSaved ? '★ Saved' : '☆ Save';
    });

    // Render bookmarked showcase items
    if (savedBookmarksList) {
      if (!data.bookmarks.length) {
        const empty = document.createElement('p');
        empty.className = 'empty-note';
        empty.textContent = 'No saved showcase projects yet. Tap ☆ Save on any project above.';
        savedBookmarksList.replaceChildren(empty);
      } else {
        const nodes = data.bookmarks
          .map((id) => ({ id, info: PROJECT_DETAILS[id] }))
          .filter((item) => Boolean(item.info))
          .map(({ id, info }) => {
            const card = document.createElement('div');
            card.className = 'saved-item';

            const top = document.createElement('div');
            top.className = 'saved-item-top';
            const title = document.createElement('strong');
            title.textContent = info.title;
            const meta = document.createElement('span');
            meta.className = 'saved-item-meta';
            meta.textContent = info.type;
            top.append(title, meta);

            const desc = document.createElement('p');
            desc.textContent = info.desc;

            const actions = document.createElement('div');
            actions.className = 'saved-item-actions';

            const reqBtn = document.createElement('button');
            reqBtn.type = 'button';
            reqBtn.className = 'btn btn-primary btn-sm';
            reqBtn.textContent = 'Request Similar';
            reqBtn.addEventListener('click', () => {
              prefillContactInquiry(
                info.category,
                `I would like a project similar to "${info.title}".`
              );
            });

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.className = 'btn btn-secondary btn-sm';
            removeBtn.textContent = 'Remove';
            removeBtn.addEventListener('click', () => {
              const latest = loadCustomerData(accountKey);
              latest.bookmarks = latest.bookmarks.filter((item) => item !== id);
              saveCustomerData(accountKey, latest);
              syncBookmarksToCloud(latest.bookmarks);
              renderWorkspace();
              showToast('Removed from saved projects');
            });

            actions.append(reqBtn, removeBtn);
            card.append(top, desc, actions);
            return card;
          });
        savedBookmarksList.replaceChildren(...nodes);
      }
    }

    // Render custom saved projects
    if (customProjectsList) {
      if (!data.customProjects.length) {
        const empty = document.createElement('p');
        empty.className = 'empty-note';
        empty.textContent = 'No custom project plans saved yet. Add your idea on the right!';
        customProjectsList.replaceChildren(empty);
      } else {
        const nodes = data.customProjects.map((proj) => {
          const card = document.createElement('div');
          card.className = 'saved-item';

          const top = document.createElement('div');
          top.className = 'saved-item-top';
          const title = document.createElement('strong');
          title.textContent = proj.title;
          const meta = document.createElement('span');
          meta.className = 'saved-item-meta';
          meta.textContent = proj.budget ? `${proj.category} • ${proj.budget}` : proj.category;
          top.append(title, meta);

          const notes = document.createElement('p');
          notes.textContent = proj.notes;

          const actions = document.createElement('div');
          actions.className = 'saved-item-actions';

          const sendBtn = document.createElement('button');
          sendBtn.type = 'button';
          sendBtn.className = 'btn btn-primary btn-sm';
          sendBtn.textContent = 'Send to Krushna';
          sendBtn.addEventListener('click', () => {
            prefillContactInquiry(
              proj.category,
              `Project: ${proj.title}\nBudget/Timeline: ${proj.budget || 'Flexible'}\nRequirements: ${proj.notes}`
            );
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'btn btn-secondary btn-sm';
          delBtn.textContent = 'Delete';
          delBtn.addEventListener('click', () => {
            const latest = loadCustomerData(accountKey);
            latest.customProjects = latest.customProjects.filter((item) => item.id !== proj.id);
            saveCustomerData(accountKey, latest);
            if (currentSession?.cfSessionToken && window.OtpVerifier?.deleteCloudProject) {
              window.OtpVerifier.deleteCloudProject(currentSession.cfSessionToken, proj.id).catch(() => {});
            }
            renderWorkspace();
            showToast('Project plan deleted');
          });

          actions.append(sendBtn, delBtn);
          card.append(top, notes, actions);
          return card;
        });
        customProjectsList.replaceChildren(...nodes);
      }
    }
  }

  document.querySelectorAll('.save-project-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const accountKey = getActiveAccountKey();
      if (!accountKey) return;
      const id = btn.getAttribute('data-save-project');
      if (!id) return;
      const data = loadCustomerData(accountKey);
      if (data.bookmarks.includes(id)) {
        data.bookmarks = data.bookmarks.filter((item) => item !== id);
        showToast('Removed from saved projects');
      } else {
        data.bookmarks.push(id);
        showToast('Project saved to your account!');
      }
      saveCustomerData(accountKey, data);
      syncBookmarksToCloud(data.bookmarks);
      renderWorkspace();
    });
  });

  function addCustomProject(title, category, budget, notes) {
    const accountKey = getActiveAccountKey();
    if (!accountKey) return;
    const data = loadCustomerData(accountKey);
    const created = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      title,
      category,
      budget,
      notes,
      createdAt: new Date().toISOString()
    };
    data.customProjects.unshift(created);
    saveCustomerData(accountKey, data);
    if (currentSession?.cfSessionToken && window.OtpVerifier?.createCloudProject) {
      window.OtpVerifier.createCloudProject(currentSession.cfSessionToken, created).catch(() => {});
    }
    renderWorkspace();
  }

  customProjectForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    const title = document.getElementById('customProjectTitle')?.value.trim() || '';
    const category = document.getElementById('customProjectCategory')?.value || 'Mobile App';
    const budget = document.getElementById('customProjectBudget')?.value.trim() || '';
    const notes = document.getElementById('customProjectNotes')?.value.trim() || '';

    if (!title || !notes) {
      showToast('Please enter project name and notes');
      return;
    }

    addCustomProject(title, category, budget, notes);
    customProjectForm.reset();
    showToast('Saved to My Custom Project Plans!');
  });

  exportProjectsBtn?.addEventListener('click', () => {
    const accountKey = getActiveAccountKey();
    if (!accountKey) return;
    const data = loadCustomerData(accountKey);
    const payload = {
      customer: currentSession,
      exportedAt: new Date().toISOString(),
      ...data
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = accountKey.replace(/[^a-z0-9]/gi, '_');
    link.download = `krushna-projects-${slug}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Downloaded saved projects JSON');
  });

  // App & Website Cost Estimator
  const estPlatform = document.getElementById('estPlatform');
  const estFeatures = document.getElementById('estFeatures');
  const estSpeed = document.getElementById('estSpeed');
  const estPriceRange = document.getElementById('estPriceRange');
  const estTimelineText = document.getElementById('estTimelineText');
  const estSummaryText = document.getElementById('estSummaryText');
  const saveEstimateBtn = document.getElementById('saveEstimateBtn');
  const sendEstimateBtn = document.getElementById('sendEstimateBtn');

  function computeEstimate() {
    const platOpt = estPlatform?.selectedOptions?.[0];
    const baseCost = Number(platOpt?.getAttribute('data-cost') || 8000);
    const baseDays = Number(platOpt?.getAttribute('data-days') || 7);
    const platLabel = platOpt?.textContent?.trim() || 'Website';

    const checked = Array.from(estFeatures?.querySelectorAll('input:checked') || []);
    const featCost = checked.reduce((sum, el) => sum + Number(el.getAttribute('data-cost') || 0), 0);
    const featDays = checked.reduce((sum, el) => sum + Number(el.getAttribute('data-days') || 0), 0);
    const featNames = checked.map((el) => el.value);

    const speedOpt = estSpeed?.selectedOptions?.[0];
    const mult = Number(speedOpt?.getAttribute('data-mult') || 1);

    const low = Math.round((baseCost + featCost) * mult);
    const high = Math.round(low * 1.25);
    const days = Math.max(4, Math.round((baseDays + featDays) / (mult > 1 ? 1.3 : 1)));

    const priceText = `₹${low.toLocaleString('en-IN')} – ₹${high.toLocaleString('en-IN')}`;
    const timelineText = `Estimated delivery: ~${days} days`;
    const summaryText = featNames.length ? `${platLabel} + ${featNames.join(', ')}` : platLabel;

    if (estPriceRange) estPriceRange.textContent = priceText;
    if (estTimelineText) estTimelineText.textContent = timelineText;
    if (estSummaryText) estSummaryText.textContent = summaryText;

    return { platLabel, priceText, timelineText, summaryText, days };
  }

  estPlatform?.addEventListener('change', computeEstimate);
  estSpeed?.addEventListener('change', computeEstimate);
  estFeatures?.addEventListener('change', computeEstimate);
  computeEstimate();

  saveEstimateBtn?.addEventListener('click', () => {
    const est = computeEstimate();
    addCustomProject(
      `${est.platLabel} (Estimate)`,
      est.platLabel.includes('App') ? 'Mobile App' : 'Website / Web App',
      `${est.priceText} • ~${est.days} days`,
      est.summaryText
    );
    window.OtpVerifier?.saveCloudEstimate?.(currentSession?.cfSessionToken || '', {
      platform: est.platLabel,
      features: est.summaryText,
      speed: estSpeed?.value || 'standard',
      priceRange: est.priceText,
      days: est.days
    }).catch(() => {});
    showToast('Estimate saved to My Projects!');
    document.getElementById('my-workspace')?.scrollIntoView({ behavior: 'smooth' });
  });

  sendEstimateBtn?.addEventListener('click', () => {
    const est = computeEstimate();
    prefillContactInquiry(
      est.platLabel.includes('App') ? 'Mobile App' : 'Website',
      `Estimate Request:\nScope: ${est.summaryText}\nEstimated Budget: ${est.priceText}\nTimeline: ~${est.days} days`
    );
  });

  function unlockWebsite(session) {
    const normalizedSession = {
      ...session,
      accountKey: session.accountKey || session.email || session.phone
    };
    currentSession = normalizedSession;
    lastSessionPersistAt = Date.now();
    sessionDirty = false;
    storageSet(SESSION_KEY, JSON.stringify(normalizedSession));

    if (loginGate) loginGate.hidden = true;
    if (siteShell) siteShell.hidden = false;

    const displayHandle = normalizedSession.email || normalizedSession.phone || normalizedSession.name;
    if (accountAvatar) accountAvatar.textContent = (normalizedSession.name || displayHandle || 'U')[0].toUpperCase();
    if (accountEmailText) accountEmailText.textContent = displayHandle;

    if (senderNameInput && !senderNameInput.value.trim()) senderNameInput.value = normalizedSession.name || '';
    if (senderEmailInput && normalizedSession.email && !senderEmailInput.value.trim()) {
      senderEmailInput.value = normalizedSession.email;
    }
    if (senderPhoneInput && normalizedSession.phone && !senderPhoneInput.value.trim()) {
      senderPhoneInput.value = normalizedSession.phone;
    }

    const isGoogle = normalizedSession.authMode === 'google-gmail';
    const isEmailLink = normalizedSession.authMode === 'firebase-email-link';
    const isEmailOtp = normalizedSession.authMode === 'email-otp';
    if (otpModeBadge) {
      if (isGoogle) otpModeBadge.textContent = '✓ Google Verified';
      else if (isEmailLink) otpModeBadge.textContent = '✓ Gmail Link Verified';
      else if (isEmailOtp) otpModeBadge.textContent = '✓ Gmail OTP Verified';
      else otpModeBadge.textContent = normalizedSession.emailVerified ? '✓ Cloud Gmail Verified' : '✓ Cloud Account';
      otpModeBadge.classList.add('verified');
    }
    if (submitContactBtn) {
      submitContactBtn.disabled = false;
      submitContactBtn.textContent = 'Send Verified Message';
    }

    if (isGoogle || isEmailLink || isEmailOtp) {
      const modeTitle = isGoogle
        ? 'Google Sign-In Verified'
        : (isEmailOtp ? 'Gmail OTP Verified' : 'Passwordless Gmail Link Verified');
      if (secAccountSummary) {
        secAccountSummary.textContent = `${modeTitle} (${normalizedSession.email}) • 15m Auto-Lock Active`;
      }
      if (resendVerifyBtn) resendVerifyBtn.hidden = true;
      if (refreshVerifyBtn) refreshVerifyBtn.hidden = true;
    } else {
      const verified = Boolean(normalizedSession.emailVerified);
      if (secAccountSummary) {
        secAccountSummary.textContent = `Firebase Cloud Account (${normalizedSession.email}) • Gmail Verification: ${verified ? 'Verified ✓' : 'Check Inbox / Spam'} • 15m Auto-Lock`;
      }
      if (resendVerifyBtn) resendVerifyBtn.hidden = verified;
      if (refreshVerifyBtn) refreshVerifyBtn.hidden = verified;
    }

    startIdleWatcher();
    renderWorkspace();
    triggerRevealObserver();
    syncWorkspaceWithCloud(normalizedSession);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const secTabBtns = document.querySelectorAll('[data-sec-tab]');

  function setSecurityTab(tab) {
    secTabBtns.forEach((btn) => {
      const active = btn.getAttribute('data-sec-tab') === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (emailOtpForm) emailOtpForm.hidden = tab !== 'email-otp';
    if (cloudRegisterForm) cloudRegisterForm.hidden = tab !== 'cloud-register';
    if (cloudLoginForm) cloudLoginForm.hidden = tab !== 'cloud-login';
    if (emailLinkForm) emailLinkForm.hidden = tab !== 'email-link';
  }

  secTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.getAttribute('data-sec-tab');
      if (tab) setSecurityTab(tab);
    });
  });

  function wirePasswordToggle(btn, input) {
    btn?.addEventListener('click', () => {
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.textContent = show ? 'Hide' : 'Show';
    });
  }

  wirePasswordToggle(cloudRegToggleBtn, cloudRegPasswordInput);
  wirePasswordToggle(cloudLoginToggleBtn, cloudLoginPasswordInput);

  function bindPasswordStrengthMeter(input, els) {
    const update = () => {
      if (!input || !window.OtpVerifier?.evaluatePasswordStrength) return;
      const res = window.OtpVerifier.evaluatePasswordStrength(input.value);
      if (els.len) els.len.classList.toggle('pass', res.checks.length);
      if (els.upper) els.upper.classList.toggle('pass', res.checks.upper && res.checks.lower);
      if (els.num) els.num.classList.toggle('pass', res.checks.number);
      if (els.sym) els.sym.classList.toggle('pass', res.checks.symbol);

      if (els.label) {
        els.label.textContent = res.label;
        els.label.className = res.valid
          ? 'pw-strength-label strong'
          : (res.score >= 3 ? 'pw-strength-label' : 'pw-strength-label warn');
      }
      if (els.fill) {
        const pct = Math.min(100, Math.round((res.score / 5) * 100));
        els.fill.style.width = `${pct}%`;
        els.fill.style.backgroundColor = res.valid
          ? 'var(--success)'
          : (res.score >= 3 ? 'var(--accent)' : 'var(--danger)');
      }
    };
    input?.addEventListener('input', update);
    update();
    return update;
  }

  const updateCloudStrengthUI = bindPasswordStrengthMeter(cloudRegPasswordInput, {
    len: cloudRuleLen,
    upper: cloudRuleUpper,
    num: cloudRuleNumber,
    sym: cloudRuleSymbol,
    label: cloudPwStrengthLabel,
    fill: cloudPwMeterFill
  });

  const OTP_TTL_MS = 5 * 60 * 1000;
  const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
  const OTP_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

  function paintOtpTimers() {
    if (!otpState.sentTo) return;
    const now = Date.now();
    const remainExpire = Math.max(0, otpState.expiresAt - now);
    const remainCooldown = Math.max(0, otpState.lastSentAt + OTP_RESEND_COOLDOWN_MS - now);
    const mm = String(Math.floor(remainExpire / 60000)).padStart(2, '0');
    const ss = String(Math.floor((remainExpire % 60000) / 1000)).padStart(2, '0');
    const waitSec = Math.ceil(remainCooldown / 1000);

    if (otpTimerText) {
      if (remainExpire > 0) {
        otpTimerText.textContent = `Code expires in ${mm}:${ss}` + (waitSec > 0 ? ` • Resend in ${waitSec}s` : ' • You can resend now');
      } else {
        otpTimerText.textContent = 'OTP expired — tap Resend OTP to get a fresh code.';
      }
    }
    if (otpResendBtn) {
      otpResendBtn.disabled = waitSec > 0;
      otpResendBtn.textContent = waitSec > 0 ? `Resend (${waitSec}s)` : 'Resend OTP';
    }
  }

  function resetOtpFlow(message = '') {
    if (otpState.timer) {
      clearInterval(otpState.timer);
      otpState.timer = null;
    }
    otpState = { sentTo: '', mode: '', expiresAt: 0, lastSentAt: 0, timer: null };
    if (otpCodeRow) otpCodeRow.hidden = true;
    if (otpCodeInput) otpCodeInput.value = '';
    if (otpPrimaryBtn) {
      otpPrimaryBtn.disabled = false;
      otpPrimaryBtn.textContent = 'Send Gmail OTP →';
    }
    if (otpResendBtn) {
      otpResendBtn.disabled = true;
      otpResendBtn.textContent = 'Resend OTP';
    }
    if (otpTimerText) otpTimerText.textContent = '';
    setHint(otpStatus, message || 'We will email a 6-digit OTP to your Gmail. It is valid for 5 minutes.');
  }

  function startOtpTimer() {
    if (otpState.timer) clearInterval(otpState.timer);
    paintOtpTimers();
    otpState.timer = setInterval(paintOtpTimers, 1000);
  }

  async function sendOtpCode(rawName, rawEmail) {
    if (!window.OtpVerifier?.sendEmailOtp) {
      setHint(otpStatus, 'Gmail OTP service is not loaded yet. Please refresh and try again.', 'err');
      return false;
    }
    if (otpPrimaryBtn) {
      otpPrimaryBtn.disabled = true;
      otpPrimaryBtn.textContent = 'Sending OTP...';
    }
    if (otpResendBtn) otpResendBtn.disabled = true;
    setHint(otpStatus, `Sending 6-digit OTP to ${rawEmail}...`);

    try {
      const res = await window.OtpVerifier.sendEmailOtp(rawEmail, rawName);
      otpState.sentTo = rawEmail.toLowerCase();
      otpState.mode = res.mode || '';
      otpState.expiresAt = Date.now() + OTP_TTL_MS;
      otpState.lastSentAt = Date.now();
      if (otpCodeRow) otpCodeRow.hidden = false;
      if (otpCodeInput) {
        otpCodeInput.value = '';
        otpCodeInput.focus();
      }
      setHint(otpStatus, res.message || `6-digit OTP sent to ${rawEmail}. Check Inbox or Spam.`, 'ok');
      showToast('OTP sent to Gmail!');
      startOtpTimer();
      if (otpPrimaryBtn) otpPrimaryBtn.textContent = 'Verify OTP & Login →';
      return true;
    } catch (err) {
      setHint(otpStatus, err?.message || 'Could not send OTP. Please try again.', 'err');
      showToast(err?.message || 'OTP send failed');
      return false;
    } finally {
      if (otpPrimaryBtn) {
        otpPrimaryBtn.disabled = false;
        otpPrimaryBtn.textContent = otpState.sentTo ? 'Verify OTP & Login →' : 'Send Gmail OTP →';
      }
      paintOtpTimers();
    }
  }

  emailOtpForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!otpNameInput || !otpEmailInput || !window.OtpVerifier) return;
    const name = otpNameInput.value.trim();
    const rawEmail = otpEmailInput.value.trim();
    const email = rawEmail.toLowerCase();

    if (!name) {
      setHint(otpStatus, 'Please enter your full name.', 'err');
      otpNameInput.focus();
      return;
    }
    if (!OTP_EMAIL_RE.test(rawEmail) || rawEmail.length > 254) {
      setHint(otpStatus, 'Please enter a valid Gmail or email address.', 'err');
      otpEmailInput.focus();
      return;
    }

    const needsFreshCode =
      !otpState.sentTo ||
      otpState.sentTo !== email ||
      Date.now() > otpState.expiresAt;

    if (needsFreshCode) {
      const cooldownLeft = otpState.lastSentAt + OTP_RESEND_COOLDOWN_MS - Date.now();
      if (otpState.sentTo === email && cooldownLeft > 0) {
        setHint(otpStatus, `Please wait ${Math.ceil(cooldownLeft / 1000)}s before requesting a new OTP.`, 'err');
        return;
      }
      await sendOtpCode(name, rawEmail);
      return;
    }

    const code = (otpCodeInput?.value || '').replace(/\D/g, '');
    if (!/^\d{6}$/.test(code)) {
      setHint(otpStatus, 'Please enter the 6-digit OTP sent to your Gmail.', 'err');
      otpCodeInput?.focus();
      return;
    }

    if (otpPrimaryBtn) {
      otpPrimaryBtn.disabled = true;
      otpPrimaryBtn.textContent = 'Verifying OTP...';
    }
    setHint(otpStatus, 'Verifying your Gmail OTP...');

    try {
      const res = await window.OtpVerifier.verifyEmailOtp(email, code, otpState.mode);
      if (!res?.ok) throw new Error('Incorrect or expired OTP. Please try again.');
      resetOtpFlow();
      showToast(`Verified ${email}!`);
      unlockWebsite({
        name,
        email,
        uid: res.uid || null,
        firebaseIdToken: res.firebaseIdToken || null,
        emailVerified: true,
        authMode: 'email-otp',
        verificationToken: res.verificationToken || null,
        expiresAt: Date.now() + AUTO_LOCK_MS,
        loggedInAt: new Date().toISOString()
      });
    } catch (err) {
      setHint(otpStatus, err?.message || 'OTP verification failed. Please try again.', 'err');
      showToast(err?.message || 'OTP verification failed');
      if (otpPrimaryBtn) {
        otpPrimaryBtn.disabled = false;
        otpPrimaryBtn.textContent = 'Verify OTP & Login →';
      }
    }
  });

  otpResendBtn?.addEventListener('click', async () => {
    if (!otpNameInput || !otpEmailInput || !otpState.sentTo) return;
    const waitMs = otpState.lastSentAt + OTP_RESEND_COOLDOWN_MS - Date.now();
    if (waitMs > 0) {
      setHint(otpStatus, `Please wait ${Math.ceil(waitMs / 1000)}s before resending OTP.`, 'err');
      return;
    }
    await sendOtpCode(otpNameInput.value.trim(), otpEmailInput.value.trim());
  });

  otpCodeInput?.addEventListener('input', () => {
    otpCodeInput.value = otpCodeInput.value.replace(/\D/g, '').slice(0, 6);
  });

  otpEmailInput?.addEventListener('input', () => {
    if (!otpState.sentTo) return;
    const current = otpEmailInput.value.trim().toLowerCase();
    if (current !== otpState.sentTo) resetOtpFlow();
  });

  function lockWebsite(customMsg = '') {
    currentSession = null;
    stopIdleWatcher();
    storageRemove(SESSION_KEY);
    window.OtpVerifier?.signOutGmail?.();
    if (siteShell) siteShell.hidden = true;
    if (loginGate) loginGate.hidden = false;
    if (googleStatusLine) {
      googleStatusLine.hidden = true;
      googleStatusLine.textContent = '';
    }
    if (cloudRegPasswordInput) cloudRegPasswordInput.value = '';
    if (cloudLoginPasswordInput) cloudLoginPasswordInput.value = '';
    if (senderNameInput) senderNameInput.value = '';
    if (senderEmailInput) senderEmailInput.value = '';
    if (senderPhoneInput) senderPhoneInput.value = '';
    updateCloudStrengthUI();
    resetOtpFlow(customMsg || '');
    setHint(cloudRegStatus, 'Creates a Firebase Cloud account and sends a Gmail verification link.');
    setHint(emailLinkStatus, 'Sends a 1-tap passwordless sign-in link to your Gmail (free Firebase Auth).');
    setHint(
      cloudLoginStatus,
      customMsg || 'Verified on Google Firebase Auth servers with JWT session protection.',
      customMsg ? 'err' : ''
    );
    setSecurityTab('email-otp');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // Option A3: Passwordless Firebase Gmail Link
  emailLinkForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!linkNameInput || !linkEmailInput || !window.OtpVerifier) return;
    const name = linkNameInput.value.trim();
    const rawEmail = linkEmailInput.value.trim();

    if (emailLinkBtn) {
      emailLinkBtn.disabled = true;
      emailLinkBtn.textContent = pendingEmailLinkConfirm ? 'Completing Login...' : 'Sending Link...';
    }

    try {
      if (pendingEmailLinkConfirm) {
        const res = await window.OtpVerifier.completeFirebaseEmailLink(rawEmail, name);
        if (res?.ok && res.email) {
          pendingEmailLinkConfirm = false;
          showToast(`Verified ${res.email}!`);
          unlockWebsite({
            name: res.name,
            email: res.email,
            uid: res.uid,
            firebaseIdToken: res.firebaseIdToken,
            emailVerified: true,
            authMode: 'firebase-email-link',
            expiresAt: Date.now() + AUTO_LOCK_MS,
            loggedInAt: new Date().toISOString()
          });
          return;
        }
        throw new Error(res?.error || 'Could not complete email link login.');
      }

      const res = await window.OtpVerifier.sendFirebaseEmailLink(name, rawEmail);
      setHint(emailLinkStatus, res.message, 'ok');
      showToast('Login link sent to Gmail!');
    } catch (err) {
      setHint(emailLinkStatus, err.message || 'Could not send Gmail login link.', 'err');
      showToast(err.message || 'Link failed');
    } finally {
      if (emailLinkBtn) {
        emailLinkBtn.disabled = false;
        emailLinkBtn.textContent = pendingEmailLinkConfirm ? 'Complete Gmail Link Login →' : 'Send Gmail Login Link →';
      }
    }
  });

  // Firebase Cloud Email Sign Up (with Gmail Verification Link)
  cloudRegisterForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!window.OtpVerifier?.signUpFirebaseEmail || !cloudRegNameInput || !cloudRegEmailInput || !cloudRegPasswordInput) return;

    const name = cloudRegNameInput.value.trim();
    const rawEmail = cloudRegEmailInput.value.trim();
    const password = cloudRegPasswordInput.value;

    if (cloudRegBtn) {
      cloudRegBtn.disabled = true;
      cloudRegBtn.textContent = 'Creating Cloud Account...';
    }

    try {
      const result = await window.OtpVerifier.signUpFirebaseEmail(name, rawEmail, password);
      showToast(result.verificationSent ? 'Account created! Verification link sent to Gmail.' : 'Cloud account created!');
      unlockWebsite({
        name: result.name,
        email: result.email,
        uid: result.uid,
        firebaseIdToken: result.firebaseIdToken || null,
        emailVerified: result.emailVerified,
        authMode: 'firebase-email',
        expiresAt: Date.now() + AUTO_LOCK_MS,
        loggedInAt: new Date().toISOString()
      });
    } catch (err) {
      setHint(cloudRegStatus, err.message || 'Cloud sign up failed.', 'err');
      showToast(err.message || 'Sign up failed');
    } finally {
      if (cloudRegBtn) {
        cloudRegBtn.disabled = false;
        cloudRegBtn.textContent = 'Create Cloud Account →';
      }
    }
  });

  // Firebase Cloud Email Login + Reset Password
  cloudLoginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!window.OtpVerifier?.signInFirebaseEmail || !cloudLoginEmailInput || !cloudLoginPasswordInput) return;

    const rawEmail = cloudLoginEmailInput.value.trim();
    const password = cloudLoginPasswordInput.value;

    if (cloudLoginBtn) {
      cloudLoginBtn.disabled = true;
      cloudLoginBtn.textContent = 'Signing in...';
    }

    try {
      const result = await window.OtpVerifier.signInFirebaseEmail(rawEmail, password);
      showToast(`Welcome back, ${result.name}!`);
      unlockWebsite({
        name: result.name,
        email: result.email,
        uid: result.uid,
        firebaseIdToken: result.firebaseIdToken || null,
        emailVerified: result.emailVerified,
        authMode: 'firebase-email',
        expiresAt: Date.now() + AUTO_LOCK_MS,
        loggedInAt: new Date().toISOString()
      });
    } catch (err) {
      setHint(cloudLoginStatus, err.message || 'Cloud login failed.', 'err');
      showToast(err.message || 'Login failed');
    } finally {
      if (cloudLoginBtn) {
        cloudLoginBtn.disabled = false;
        cloudLoginBtn.textContent = 'Login to Cloud Portal →';
      }
    }
  });

  forgotPwBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier?.resetFirebasePassword || !cloudLoginEmailInput) return;
    const rawEmail = cloudLoginEmailInput.value.trim();
    setHint(cloudLoginStatus, 'Sending password reset link...');
    try {
      const res = await window.OtpVerifier.resetFirebasePassword(rawEmail);
      setHint(cloudLoginStatus, `Password reset link sent to ${res.email}. Check Inbox or Spam.`, 'ok');
      showToast('Reset link sent to Gmail!');
    } catch (err) {
      setHint(cloudLoginStatus, err.message || 'Could not send reset email.', 'err');
      showToast(err.message || 'Reset failed');
    }
  });

  resendVerifyBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier?.sendFirebaseVerificationEmail) return;
    resendVerifyBtn.disabled = true;
    try {
      const res = await window.OtpVerifier.sendFirebaseVerificationEmail();
      if (res.alreadyVerified) {
        currentSession.emailVerified = true;
        storageSet(SESSION_KEY, JSON.stringify(currentSession));
        unlockWebsite(currentSession);
        showToast('Your Gmail is already verified!');
      } else {
        showToast(`Verification link sent to ${res.email} (check Inbox/Spam)`);
      }
    } catch (err) {
      showToast(err.message || 'Could not send verification email');
    } finally {
      resendVerifyBtn.disabled = false;
    }
  });

  refreshVerifyBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier?.reloadFirebaseVerification) return;
    refreshVerifyBtn.disabled = true;
    try {
      const res = await window.OtpVerifier.reloadFirebaseVerification();
      if (res.emailVerified && currentSession) {
        currentSession.emailVerified = true;
        storageSet(SESSION_KEY, JSON.stringify(currentSession));
        unlockWebsite(currentSession);
        showToast('Gmail verified ✓');
      } else {
        showToast('Not verified yet — tap the link in your Gmail Inbox/Spam first.');
      }
    } catch {
      showToast('Could not check verification status');
    } finally {
      refreshVerifyBtn.disabled = false;
    }
  });

  // Firebase Google Sign-In
  googleSignInBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier?.signInWithGmail) return;
    googleSignInBtn.disabled = true;
    if (googleStatusLine) {
      googleStatusLine.hidden = false;
      setHint(googleStatusLine, 'Connecting to Google Sign-In...');
    }

    try {
      const result = await window.OtpVerifier.signInWithGmail();
      if (result?.redirected) return;
      showToast(`Signed in as ${result.email}`);
      unlockWebsite({
        name: result.name || result.email.split('@')[0],
        email: result.email,
        uid: result.uid,
        firebaseIdToken: result.firebaseIdToken || null,
        authMode: 'google-gmail',
        expiresAt: Date.now() + AUTO_LOCK_MS,
        loggedInAt: new Date().toISOString()
      });
    } catch (err) {
      const code = err?.code || '';
      let msg = err?.message || 'Google Sign-In failed.';
      if (code === 'auth/unauthorized-domain') {
        msg = `Add "${window.location.hostname}" to Firebase Console -> Authentication -> Settings -> Authorized domains.`;
      } else if (code === 'auth/popup-closed-by-user') {
        msg = 'Google Sign-In popup was closed. Please try again.';
      }
      if (googleStatusLine) {
        googleStatusLine.hidden = false;
        setHint(googleStatusLine, msg, 'err');
      }
      showToast('Google Sign-In unavailable');
    } finally {
      googleSignInBtn.disabled = false;
    }
  });

  logoutBtn?.addEventListener('click', () => {
    lockWebsite('Portal locked cleanly.');
    showToast('Portal locked & logged out');
  });

  lockNowBtn?.addEventListener('click', () => {
    lockWebsite('Portal locked cleanly.');
    showToast('Portal locked & logged out');
  });

  contactForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!formFeedback) return;

    const name = senderNameInput?.value.trim() || '';
    const phone = senderPhoneInput?.value.trim() || currentSession?.phone || '';
    const email = senderEmailInput?.value.trim() || currentSession?.email || '';
    const type = projectTypeSelect?.value || 'Project Inquiry';
    const message = messageBodyInput?.value.trim() || '';

    formFeedback.replaceChildren();
    formFeedback.className = 'form-feedback';

    if (!name || (!phone && !email) || !message) {
      formFeedback.classList.add('err');
      formFeedback.textContent = 'Please enter your name, phone or email, and project details.';
      return;
    }

    const subject = encodeURIComponent(`[Portfolio - Verified Inquiry] ${type} — ${name}`);
    const body = encodeURIComponent(
      `Hi Krushna,\n\nName: ${name}\nPhone: ${phone || 'Not provided'}\nEmail: ${email || 'Not provided'}\nProject Type: ${type}\n\nDetails:\n${message}`
    );
    const mailtoHref = `mailto:krushnagujar55@gmail.com?subject=${subject}&body=${body}`;

    formFeedback.classList.add('ok');
    const summary = document.createElement('p');
    summary.textContent = `Thanks, ${name}! Tap below to send your inquiry directly on WhatsApp (+919673911067), Email, or Call.`;

    const box = document.createElement('div');
    box.className = 'mailto-box';

    const contactHandle = phone || email;
    const waText = encodeURIComponent(
      `Hi Krushna, I'm ${name} (${contactHandle}). Project: ${type}. ${message}`
    );
    const waLink = document.createElement('a');
    waLink.href = `https://wa.me/919673911067?text=${waText}`;
    waLink.className = 'btn btn-primary btn-sm';
    waLink.textContent = 'Send on WhatsApp';

    const emailLink = document.createElement('a');
    emailLink.href = mailtoHref;
    emailLink.className = 'btn btn-secondary btn-sm';
    emailLink.textContent = 'Open Email App';

    const callLink = document.createElement('a');
    callLink.href = 'tel:+919373531067';
    callLink.className = 'btn btn-secondary btn-sm';
    callLink.textContent = 'Call +919373531067';

    box.append(waLink, emailLink, callLink);
    formFeedback.append(summary, box);

    if (
      window.OtpVerifier?.getServerBaseUrl?.() &&
      window.OtpVerifier?.submitContactToServer &&
      (email || phone)
    ) {
      window.OtpVerifier.submitContactToServer({
        name,
        phone,
        email,
        type,
        message,
        cfSessionToken: currentSession?.cfSessionToken || undefined,
        verificationToken: currentSession?.verificationToken || undefined,
        firebaseIdToken: currentSession?.firebaseIdToken || undefined
      }).then((srvRes) => {
        if (srvRes?.ok) {
          summary.textContent = `Thanks, ${name}! Your inquiry is saved in our Cloudflare D1 database — you can also ping directly via WhatsApp, Email, or Call below.`;
        }
      }).catch(() => {});
    }

    showToast('Inquiry ready to send!');
  });

  // Scroll-to-top button (rAF-throttled to avoid DOM/layout churn while scrolling)
  let scrollRafPending = false;
  let lastScrollBtnHidden = scrollTopBtn ? scrollTopBtn.hidden : true;
  window.addEventListener('scroll', () => {
    if (!scrollTopBtn || scrollRafPending) return;
    scrollRafPending = true;
    requestAnimationFrame(() => {
      scrollRafPending = false;
      const shouldHide = window.scrollY < 320;
      if (shouldHide !== lastScrollBtnHidden) {
        lastScrollBtnHidden = shouldHide;
        scrollTopBtn.hidden = shouldHide;
      }
    });
  }, { passive: true });

  scrollTopBtn?.addEventListener('click', () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Scroll reveal animations
  function triggerRevealObserver() {
    const revealEls = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 }
      );
      revealEls.forEach((el) => observer.observe(el));
    } else {
      revealEls.forEach((el) => el.classList.add('is-visible'));
    }
  }

  // Boot: restore local session immediately so returning visitors never wait on network SDKs
  (async () => {
    const searchParams = new URLSearchParams(window.location.search);
    const hasEmailLinkCallback = searchParams.has('oobCode');
    let hasPendingGoogleRedirect = false;
    try {
      hasPendingGoogleRedirect = sessionStorage.getItem('kgp_google_redirect_pending') === '1';
    } catch {
      hasPendingGoogleRedirect = false;
    }

    if (hasPendingGoogleRedirect) {
      try {
        const redirectResult = await window.OtpVerifier?.checkGmailRedirectResult?.();
        if (redirectResult?.ok && redirectResult.email) {
          unlockWebsite({
            name: redirectResult.name || redirectResult.email.split('@')[0],
            email: redirectResult.email,
            uid: redirectResult.uid,
            authMode: 'google-gmail',
            expiresAt: Date.now() + AUTO_LOCK_MS,
            loggedInAt: new Date().toISOString()
          });
          return;
        }
      } catch {
        // Fall back to session check
      }
    }

    if (hasEmailLinkCallback) {
      try {
        const linkResult = await window.OtpVerifier?.completeFirebaseEmailLink?.();
        if (linkResult?.ok && linkResult.email) {
          unlockWebsite({
            name: linkResult.name,
            email: linkResult.email,
            uid: linkResult.uid,
            firebaseIdToken: linkResult.firebaseIdToken,
            emailVerified: true,
            authMode: 'firebase-email-link',
            expiresAt: Date.now() + AUTO_LOCK_MS,
            loggedInAt: new Date().toISOString()
          });
          return;
        }
        if (linkResult?.needsEmailConfirm) {
          lockWebsite();
          pendingEmailLinkConfirm = true;
          setSecurityTab('email-link');
          if (emailLinkBtn) emailLinkBtn.textContent = 'Complete Gmail Link Login →';
          setHint(emailLinkStatus, linkResult.error, 'err');
          return;
        }
        if (linkResult && !linkResult.ok && linkResult.error) {
          lockWebsite();
          setSecurityTab('email-link');
          setHint(emailLinkStatus, linkResult.error, 'err');
          return;
        }
      } catch {
        // Ignore link callback check failure
      }
    }

    try {
      const rawSession = storageGet(SESSION_KEY);
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        const notExpired = !parsed.expiresAt || Date.now() < Number(parsed.expiresAt);
        if (parsed && (parsed.email || parsed.phone) && parsed.name && notExpired) {
          parsed.expiresAt = Date.now() + AUTO_LOCK_MS;
          unlockWebsite(parsed);
          return;
        }
      }
    } catch {
      storageRemove(SESSION_KEY);
    }
    lockWebsite();
  })();
})();
