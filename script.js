(() => {
  'use strict';

  const SESSION_KEY = 'kgp_session_v2';
  const DATA_KEY_PREFIX = 'kgp_customer_data_';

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
  const waLoginForm = document.getElementById('waLoginForm');
  const waLoginNameInput = document.getElementById('waLoginName');
  const waLoginPhoneInput = document.getElementById('waLoginPhone');
  const waSendOtpBtn = document.getElementById('waSendOtpBtn');
  const waOtpRow = document.getElementById('waOtpRow');
  const waDirectBox = document.getElementById('waDirectBox');
  const waCodeBadge = document.getElementById('waCodeBadge');
  const waOpenChatLink = document.getElementById('waOpenChatLink');
  const waOtpInput = document.getElementById('waOtpInput');
  const waVerifyBtn = document.getElementById('waVerifyBtn');
  const waStatusLine = document.getElementById('waStatusLine');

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
  let waOtpMode = null;
  let waCooldownId = null;

  function setHint(el, text, kind = '') {
    if (!el) return;
    el.textContent = text;
    el.className = kind ? `otp-hint ${kind}` : 'otp-hint';
  }

  function startCooldown(button, timerSetter, defaultLabel, seconds = 30) {
    if (!button) return;
    let left = seconds;
    button.disabled = true;
    button.textContent = `Resend (${left}s)`;
    const id = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(id);
        button.disabled = false;
        button.textContent = defaultLabel;
      } else {
        button.textContent = `Resend (${left}s)`;
      }
    }, 1000);
    timerSetter(id);
  }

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
      accountKey: session.accountKey || session.phone
    };
    currentSession = normalizedSession;
    storageSet(SESSION_KEY, JSON.stringify(normalizedSession));

    if (loginGate) loginGate.hidden = true;
    if (siteShell) siteShell.hidden = false;

    const displayHandle = normalizedSession.phone || normalizedSession.name;
    if (accountAvatar) accountAvatar.textContent = (normalizedSession.name || displayHandle || 'U')[0].toUpperCase();
    if (accountEmailText) accountEmailText.textContent = displayHandle;

    if (senderNameInput && !senderNameInput.value.trim()) senderNameInput.value = normalizedSession.name || '';
    if (senderPhoneInput && normalizedSession.phone && !senderPhoneInput.value.trim()) {
      senderPhoneInput.value = normalizedSession.phone;
    }

    if (otpModeBadge) {
      otpModeBadge.textContent = '✓ WhatsApp Verified';
      otpModeBadge.classList.add('verified');
    }
    if (submitContactBtn) {
      submitContactBtn.disabled = false;
      submitContactBtn.textContent = 'Send Verified Message';
    }

    renderWorkspace();
    triggerRevealObserver();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function lockWebsite() {
    currentSession = null;
    waOtpMode = null;
    clearInterval(waCooldownId);
    storageRemove(SESSION_KEY);
    if (siteShell) siteShell.hidden = true;
    if (loginGate) loginGate.hidden = false;
    if (waOtpRow) waOtpRow.hidden = true;
    if (waDirectBox) waDirectBox.hidden = true;
    if (waOtpInput) waOtpInput.value = '';
    if (waSendOtpBtn) {
      waSendOtpBtn.disabled = false;
      waSendOtpBtn.textContent = 'Get WhatsApp OTP';
    }
    if (senderNameInput) senderNameInput.value = '';
    if (senderEmailInput) senderEmailInput.value = '';
    if (senderPhoneInput) senderPhoneInput.value = '';
    setHint(waStatusLine, 'We will generate a free 6-digit code to confirm via WhatsApp (9673911067).');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  // Free WhatsApp OTP Login Flow
  waSendOtpBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier || !waLoginPhoneInput) return;
    const name = waLoginNameInput?.value.trim() || '';
    const rawPhone = waLoginPhoneInput.value.trim();

    if (!name) {
      setHint(waStatusLine, 'Please enter your full name first.', 'err');
      waLoginNameInput?.focus();
      return;
    }

    clearInterval(waCooldownId);

    const handleDirectResult = (result) => {
      waOtpMode = result.mode;
      if (waOtpRow) waOtpRow.hidden = false;
      if (result.directWaUrl && waDirectBox && waOpenChatLink) {
        waDirectBox.hidden = false;
        waOpenChatLink.href = result.directWaUrl;
        if (waCodeBadge && result.code) waCodeBadge.textContent = result.code;
        // Launch WhatsApp directly inside the click gesture so mobile browsers allow it
        window.open(result.directWaUrl, '_blank', 'noopener,noreferrer');
      } else if (waDirectBox) {
        waDirectBox.hidden = true;
      }
      waOtpInput?.focus();
      setHint(waStatusLine, result.message || `WhatsApp code ready for ${result.phone}.`, 'ok');
      showToast('Opening WhatsApp with your OTP...');
      startCooldown(waSendOtpBtn, (id) => { waCooldownId = id; }, 'New Code', 30);
    };

    try {
      if (!window.OtpVerifier.getServerBaseUrl()) {
        const result = window.OtpVerifier.createDirectWhatsAppChallenge(rawPhone, name);
        handleDirectResult(result);
        return;
      }

      waSendOtpBtn.disabled = true;
      waSendOtpBtn.textContent = 'Sending...';
      setHint(waStatusLine, 'Sending WhatsApp OTP...');
      const result = await window.OtpVerifier.sendWhatsAppOtp(rawPhone, name);
      handleDirectResult(result);
    } catch (err) {
      waSendOtpBtn.disabled = false;
      waSendOtpBtn.textContent = 'Get WhatsApp OTP';
      setHint(waStatusLine, err.message || 'Could not create WhatsApp OTP.', 'err');
      showToast(err.message || 'WhatsApp OTP failed');
    }
  });

  waLoginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!window.OtpVerifier || !waLoginPhoneInput || !waOtpInput) return;

    const name = waLoginNameInput?.value.trim() || '';
    const rawPhone = waLoginPhoneInput.value.trim();
    const code = waOtpInput.value.trim();

    if (!name) {
      setHint(waStatusLine, 'Please enter your name.', 'err');
      return;
    }

    if (waVerifyBtn) {
      waVerifyBtn.disabled = true;
      waVerifyBtn.textContent = 'Verifying...';
    }

    try {
      const result = await window.OtpVerifier.verifyWhatsAppOtp(rawPhone, code, waOtpMode);
      showToast('Welcome! WhatsApp verified.');
      unlockWebsite({
        name,
        phone: result.phone,
        loggedInAt: new Date().toISOString()
      });
    } catch (err) {
      setHint(waStatusLine, err.message || 'Invalid WhatsApp OTP code.', 'err');
      showToast(err.message || 'Invalid OTP');
    } finally {
      if (waVerifyBtn) {
        waVerifyBtn.disabled = false;
        waVerifyBtn.textContent = 'Verify & Login';
      }
    }
  });

  logoutBtn?.addEventListener('click', () => {
    lockWebsite();
    showToast('Logged out successfully');
  });

  contactForm?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!formFeedback) return;

    const name = senderNameInput?.value.trim() || '';
    const phone = senderPhoneInput?.value.trim() || currentSession?.phone || '';
    const email = senderEmailInput?.value.trim() || '';
    const type = projectTypeSelect?.value || 'Project Inquiry';
    const message = messageBodyInput?.value.trim() || '';

    formFeedback.replaceChildren();
    formFeedback.className = 'form-feedback';

    if (!name || !phone || !message) {
      formFeedback.classList.add('err');
      formFeedback.textContent = 'Please enter your name, WhatsApp number, and project details.';
      return;
    }

    const subject = encodeURIComponent(`[Portfolio - WhatsApp Verified] ${type} — ${name}`);
    const body = encodeURIComponent(
      `Hi Krushna,\n\nName: ${name}\nWhatsApp Number: ${phone}\nEmail: ${email || 'Not provided'}\nProject Type: ${type}\n\nDetails:\n${message}`
    );
    const mailtoHref = `mailto:krushnagujar55@gmail.com?subject=${subject}&body=${body}`;

    formFeedback.classList.add('ok');
    const summary = document.createElement('p');
    summary.textContent = `Thanks, ${name}! Tap below to send your inquiry directly on WhatsApp (9673911067), Email, or Call.`;

    const box = document.createElement('div');
    box.className = 'mailto-box';

    const waText = encodeURIComponent(
      `Hi Krushna, I'm ${name} (${phone}${email ? `, ${email}` : ''}). Project: ${type}. ${message}`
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

  // Boot: restore existing verified WhatsApp session or show Login Gate
  try {
    const rawSession = storageGet(SESSION_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      if (parsed && parsed.phone && parsed.name) {
        unlockWebsite(parsed);
        return;
      }
    }
  } catch {
    storageRemove(SESSION_KEY);
  }
  lockWebsite();
})();
