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
  const gmailOtpForm = document.getElementById('gmailOtpForm');
  const otpNameInput = document.getElementById('otpName');
  const otpEmailInput = document.getElementById('otpEmail');
  const sendOtpBtn = document.getElementById('sendOtpBtn');
  const otpStatusLine = document.getElementById('otpStatusLine');
  const otpCodeRow = document.getElementById('otpCodeRow');
  const otpCodeInput = document.getElementById('otpCode');
  const verifyOtpBtn = document.getElementById('verifyOtpBtn');

  let activeOtpMode = null;
  let activeOtpEmail = '';
  let otpCooldownTimer = null;
  let pendingEmailLinkConfirm = false;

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
        'Direct click-to-call (9373531067 / 9673911067) and email inquiry options',
        'Light & dark theme support across desktop and mobile'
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

  let currentSession = null;
  let idleCheckTimer = null;

  function setHint(el, text, kind = '') {
    if (!el) return;
    el.textContent = text;
    el.className = kind ? `otp-hint ${kind}` : 'otp-hint';
  }

  function touchSessionActivity() {
    if (!currentSession) return;
    currentSession.expiresAt = Date.now() + AUTO_LOCK_MS;
    storageSet(SESSION_KEY, JSON.stringify(currentSession));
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
      renderWorkspace();
    });
  });

  function addCustomProject(title, category, budget, notes) {
    const accountKey = getActiveAccountKey();
    if (!accountKey) return;
    const data = loadCustomerData(accountKey);
    data.customProjects.unshift({
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
      title,
      category,
      budget,
      notes,
      createdAt: new Date().toISOString()
    });
    saveCustomerData(accountKey, data);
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
    const isGmailOtp = normalizedSession.authMode === 'gmail-otp';
    if (otpModeBadge) {
      if (isGoogle) otpModeBadge.textContent = '✓ Google Verified';
      else if (isEmailLink) otpModeBadge.textContent = '✓ Gmail Link Verified';
      else if (isGmailOtp) otpModeBadge.textContent = '✓ 6-Digit OTP Verified';
      else otpModeBadge.textContent = normalizedSession.emailVerified ? '✓ Cloud Gmail Verified' : '✓ Cloud Account';
      otpModeBadge.classList.add('verified');
    }
    if (submitContactBtn) {
      submitContactBtn.disabled = false;
      submitContactBtn.textContent = 'Send Verified Message';
    }

    if (isGoogle || isEmailLink || isGmailOtp) {
      const modeTitle = isGoogle
        ? 'Google Sign-In Verified'
        : (isEmailLink ? 'Passwordless Gmail Link Verified' : '6-Digit Gmail OTP Verified');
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
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const secTabBtns = document.querySelectorAll('[data-sec-tab]');

  function setSecurityTab(tab) {
    secTabBtns.forEach((btn) => {
      const active = btn.getAttribute('data-sec-tab') === tab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    if (cloudRegisterForm) cloudRegisterForm.hidden = tab !== 'cloud-register';
    if (cloudLoginForm) cloudLoginForm.hidden = tab !== 'cloud-login';
    if (emailLinkForm) emailLinkForm.hidden = tab !== 'email-link';
    if (gmailOtpForm) gmailOtpForm.hidden = tab !== 'gmail-otp';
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
    if (otpCodeInput) otpCodeInput.value = '';
    if (otpCodeRow) otpCodeRow.hidden = true;
    if (verifyOtpBtn) verifyOtpBtn.disabled = true;
    activeOtpMode = null;
    activeOtpEmail = '';
    if (otpCooldownTimer) {
      clearInterval(otpCooldownTimer);
      otpCooldownTimer = null;
    }
    if (sendOtpBtn) {
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = 'Send OTP';
    }
    if (senderNameInput) senderNameInput.value = '';
    if (senderEmailInput) senderEmailInput.value = '';
    if (senderPhoneInput) senderPhoneInput.value = '';
    updateCloudStrengthUI();
    setHint(cloudRegStatus, 'Creates a Firebase Cloud account and sends a Gmail verification link.');
    setHint(emailLinkStatus, 'Sends a 1-tap passwordless sign-in link to your Gmail (free Firebase Auth).');
    setHint(otpStatusLine, 'Sends a 6-digit OTP straight to your Gmail via free Render Node OTP Server.');
    setHint(
      cloudLoginStatus,
      customMsg || 'Verified on Google Firebase Auth servers with JWT session protection.',
      customMsg ? 'err' : ''
    );
    setSecurityTab(customMsg ? 'cloud-login' : 'cloud-register');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function startOtpCooldown(seconds = 30) {
    if (!sendOtpBtn) return;
    if (otpCooldownTimer) clearInterval(otpCooldownTimer);
    let rem = seconds;
    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = `Wait ${rem}s`;
    otpCooldownTimer = setInterval(() => {
      rem -= 1;
      if (rem <= 0) {
        clearInterval(otpCooldownTimer);
        otpCooldownTimer = null;
        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = 'Resend OTP';
      } else {
        sendOtpBtn.textContent = `Wait ${rem}s`;
      }
    }, 1000);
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

  // Option B: 6-Digit Gmail OTP Server (Render / Node / Fallback)
  sendOtpBtn?.addEventListener('click', async () => {
    if (!otpEmailInput || !window.OtpVerifier?.sendEmailOtp) return;
    const rawEmail = otpEmailInput.value.trim();
    const cleanEmail = window.OtpVerifier.normalizeEmail(rawEmail);
    if (!cleanEmail) {
      setHint(otpStatusLine, 'Please enter a valid Gmail or email address first.', 'err');
      otpEmailInput.focus();
      return;
    }

    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = 'Sending...';
    setHint(otpStatusLine, 'Connecting to OTP server...');

    try {
      const res = await window.OtpVerifier.sendEmailOtp(cleanEmail);
      activeOtpMode = res.mode;
      activeOtpEmail = res.email || cleanEmail;
      if (otpCodeRow) otpCodeRow.hidden = false;
      if (verifyOtpBtn) verifyOtpBtn.disabled = false;
      if (res.devOtp && otpCodeInput) {
        otpCodeInput.value = res.devOtp;
      }
      setHint(otpStatusLine, res.message || `6-digit OTP sent to ${activeOtpEmail}.`, 'ok');
      showToast('6-digit OTP sent to Gmail!');
      startOtpCooldown(30);
      otpCodeInput?.focus();
    } catch (err) {
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = 'Send OTP';
      setHint(otpStatusLine, err.message || 'Could not send OTP right now.', 'err');
      showToast(err.message || 'OTP send failed');
    }
  });

  gmailOtpForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!otpNameInput || !otpEmailInput || !otpCodeInput || !window.OtpVerifier?.verifyEmailOtp) return;

    const name = otpNameInput.value.trim();
    const email = activeOtpEmail || window.OtpVerifier.normalizeEmail(otpEmailInput.value.trim());
    const code = otpCodeInput.value.trim();

    if (!name) {
      setHint(otpStatusLine, 'Please enter your full name.', 'err');
      otpNameInput.focus();
      return;
    }
    if (!email || !/^\d{6}$/.test(code)) {
      setHint(otpStatusLine, 'Enter the 6-digit OTP code from your Gmail.', 'err');
      otpCodeInput.focus();
      return;
    }

    if (verifyOtpBtn) {
      verifyOtpBtn.disabled = true;
      verifyOtpBtn.textContent = 'Verifying OTP...';
    }

    try {
      const res = await window.OtpVerifier.verifyEmailOtp(email, code, activeOtpMode);
      showToast(`Gmail ${res.email} verified!`);
      unlockWebsite({
        name,
        email: res.email,
        uid: res.uid || null,
        verificationToken: res.verificationToken || null,
        firebaseIdToken: res.firebaseIdToken || null,
        emailVerified: true,
        authMode: 'gmail-otp',
        expiresAt: Date.now() + AUTO_LOCK_MS,
        loggedInAt: new Date().toISOString()
      });
    } catch (err) {
      setHint(otpStatusLine, err.message || 'OTP verification failed.', 'err');
      showToast(err.message || 'Invalid OTP');
    } finally {
      if (verifyOtpBtn) {
        verifyOtpBtn.disabled = false;
        verifyOtpBtn.textContent = 'Verify 6-Digit OTP & Unlock →';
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
    summary.textContent = `Thanks, ${name}! Tap below to send your inquiry directly on WhatsApp (9673911067), Email, or Call.`;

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
    callLink.textContent = 'Call 9373531067';

    box.append(waLink, emailLink, callLink);
    formFeedback.append(summary, box);

    if (
      window.OtpVerifier?.getServerBaseUrl?.() &&
      window.OtpVerifier?.submitContactToServer &&
      email &&
      (currentSession?.verificationToken || currentSession?.firebaseIdToken)
    ) {
      window.OtpVerifier.submitContactToServer({
        name,
        phone,
        email,
        type,
        message,
        verificationToken: currentSession?.verificationToken || undefined,
        firebaseIdToken: currentSession?.firebaseIdToken || undefined
      }).then((srvRes) => {
        if (srvRes?.ok) {
          summary.textContent = `Thanks, ${name}! Your verified inquiry was logged on the server — you can also ping directly via WhatsApp, Email, or Call below.`;
        }
      }).catch(() => {});
    }

    showToast('Inquiry ready to send!');
  });

  // Scroll-to-top button
  window.addEventListener('scroll', () => {
    if (!scrollTopBtn) return;
    scrollTopBtn.hidden = window.scrollY < 320;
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

  // Boot: handle Google Sign-In redirect callback, active session, or Login Gate
  (async () => {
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
