(() => {
  'use strict';

  const html = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  const menuToggle = document.getElementById('menuToggle');
  const navMenu = document.getElementById('navMenu');
  const toast = document.getElementById('toast');
  const yearNow = document.getElementById('yearNow');

  if (yearNow) {
    yearNow.textContent = String(new Date().getFullYear());
  }

  // Safe localStorage helpers (sandboxes may restrict storage)
  function getSavedTheme() {
    try {
      return localStorage.getItem('kgp-chocolate-theme');
    } catch {
      return null;
    }
  }

  function saveTheme(theme) {
    try {
      localStorage.setItem('kgp-chocolate-theme', theme);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  const savedTheme = getSavedTheme();
  if (savedTheme === 'light' || savedTheme === 'dark') {
    html.setAttribute('data-theme', savedTheme);
  }

  themeToggle?.addEventListener('click', () => {
    const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    html.setAttribute('data-theme', next);
    saveTheme(next);
    showToast(next === 'light' ? 'White Chocolate theme' : 'Dark Chocolate theme');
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

  // Project detail modal
  const PROJECT_DETAILS = {
    smartshop: {
      type: 'Mobile App • Sample Showcase',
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
      title: 'Modern Service & Booking Site',
      desc: 'High-conversion business website with transparent service tiers and direct customer contact.',
      points: [
        'SEO-friendly semantic HTML and fast Core Web Vitals',
        'Direct click-to-call (9673911067) and email inquiry options',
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

  // Contact form + Gmail Login + Gmail OTP verification
  const contactForm = document.getElementById('contactForm');
  const formFeedback = document.getElementById('formFeedback');
  const senderNameInput = document.getElementById('senderName');
  const senderEmailInput = document.getElementById('senderEmail');
  const senderPhoneInput = document.getElementById('senderPhone');
  const googleSignInBtn = document.getElementById('googleSignInBtn');
  const googleSignOutBtn = document.getElementById('googleSignOutBtn');
  const gmailAuthChip = document.getElementById('gmailAuthChip');
  const gmailAuthLabel = document.getElementById('gmailAuthLabel');
  const sendOtpBtn = document.getElementById('sendOtpBtn');
  const otpVerifyRow = document.getElementById('otpVerifyRow');
  const otpInput = document.getElementById('otpInput');
  const verifyOtpBtn = document.getElementById('verifyOtpBtn');
  const otpStatusLine = document.getElementById('otpStatusLine');
  const otpModeBadge = document.getElementById('otpModeBadge');
  const submitContactBtn = document.getElementById('submitContactBtn');

  let authState = {
    verified: false,
    email: null,
    mode: null,
    firebaseIdToken: null,
    verificationToken: null
  };
  let resendTimerId = null;

  function setOtpStatus(text, kind = '') {
    if (!otpStatusLine) return;
    otpStatusLine.textContent = text;
    otpStatusLine.className = kind ? `otp-hint ${kind}` : 'otp-hint';
  }

  function applyVerifiedState(nextState, badgeText) {
    authState = { ...nextState, verified: true };
    if (otpVerifyRow) otpVerifyRow.hidden = true;
    if (otpModeBadge) {
      otpModeBadge.textContent = badgeText;
      otpModeBadge.classList.add('verified');
    }
    if (submitContactBtn) {
      submitContactBtn.disabled = false;
      submitContactBtn.textContent = 'Send Verified Message';
    }
  }

  function hasVerificationBackend() {
    const v = window.OtpVerifier;
    if (!v) return false;
    return Boolean(
      v.hasRealFirebaseConfig() ||
      v.hasRealEmailJsConfig() ||
      v.getAppsScriptUrl() ||
      v.getServerBaseUrl()
    );
  }

  function resetVerification() {
    authState = {
      verified: false,
      email: null,
      mode: null,
      firebaseIdToken: null,
      verificationToken: null
    };
    const backendActive = hasVerificationBackend();
    if (googleSignInBtn) googleSignInBtn.hidden = false;
    if (gmailAuthChip) gmailAuthChip.hidden = true;
    if (senderEmailInput) senderEmailInput.readOnly = false;
    if (sendOtpBtn) sendOtpBtn.hidden = false;
    if (submitContactBtn) {
      submitContactBtn.disabled = backendActive;
      submitContactBtn.textContent = backendActive ? 'Verify Gmail to Send' : 'Prepare Email Message';
    }
    if (otpModeBadge) {
      otpModeBadge.textContent = backendActive
        ? (window.OtpVerifier?.getActiveModeLabel() || 'Gmail Login & OTP')
        : 'Direct Email Mode';
      otpModeBadge.classList.remove('verified');
    }
  }

  function startResendCooldown(seconds = 30) {
    if (!sendOtpBtn) return;
    clearInterval(resendTimerId);
    let left = seconds;
    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = `Resend (${left}s)`;
    resendTimerId = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(resendTimerId);
        sendOtpBtn.disabled = false;
        sendOtpBtn.textContent = 'Resend OTP';
      } else {
        sendOtpBtn.textContent = `Resend (${left}s)`;
      }
    }, 1000);
  }

  resetVerification();

  senderEmailInput?.addEventListener('input', () => {
    if (authState.verified && (authState.mode === 'gmail-otp' || authState.mode === 'emailjs-otp')) {
      resetVerification();
      setOtpStatus('Gmail changed — please verify OTP again.');
    }
  });

  googleSignInBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier) return;
    googleSignInBtn.disabled = true;
    setOtpStatus('Opening Google / Gmail sign-in...');
    try {
      const result = await window.OtpVerifier.signInWithGmail();
      if (senderNameInput && !senderNameInput.value.trim() && result.name) {
        senderNameInput.value = result.name;
      }
      if (senderEmailInput) {
        senderEmailInput.value = result.email;
        senderEmailInput.readOnly = true;
      }
      if (sendOtpBtn) sendOtpBtn.hidden = true;
      if (googleSignInBtn) googleSignInBtn.hidden = true;
      if (gmailAuthChip && gmailAuthLabel) {
        gmailAuthLabel.textContent = `✓ Signed in: ${result.email}`;
        gmailAuthChip.hidden = false;
      }
      applyVerifiedState(
        {
          email: result.email,
          mode: result.mode,
          firebaseIdToken: result.firebaseIdToken,
          verificationToken: null
        },
        '✓ Gmail Signed In'
      );
      setOtpStatus(`Verified via Google Sign-In (${result.email}).`, 'ok');
      showToast(`Signed in as ${result.email}`);
    } catch (err) {
      setOtpStatus(err.message || 'Gmail sign-in failed.', 'err');
      showToast(err.message || 'Gmail sign-in failed');
    } finally {
      googleSignInBtn.disabled = false;
    }
  });

  googleSignOutBtn?.addEventListener('click', async () => {
    await window.OtpVerifier?.signOutGmail();
    resetVerification();
    setOtpStatus('Signed out. Sign in with Gmail or verify an Email OTP.');
    showToast('Signed out');
  });

  sendOtpBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier || !senderEmailInput) return;
    const rawEmail = senderEmailInput.value.trim();

    clearInterval(resendTimerId);
    sendOtpBtn.disabled = true;
    sendOtpBtn.textContent = 'Sending...';
    setOtpStatus('Sending 6-digit OTP to your Gmail...');

    try {
      const result = await window.OtpVerifier.sendEmailOtp(rawEmail);
      authState.mode = result.mode;
      if (otpVerifyRow) otpVerifyRow.hidden = false;
      otpInput?.focus();
      setOtpStatus(result.message || `6-digit OTP sent to ${result.email}.`, 'ok');
      showToast(`OTP sent to ${result.email}`);
      startResendCooldown(30);
    } catch (err) {
      sendOtpBtn.disabled = false;
      sendOtpBtn.textContent = 'Send OTP';
      setOtpStatus(err.message || 'Could not send Email OTP.', 'err');
      showToast(err.message || 'OTP send failed');
    }
  });

  verifyOtpBtn?.addEventListener('click', async () => {
    if (!window.OtpVerifier || !senderEmailInput || !otpInput) return;
    const rawEmail = senderEmailInput.value.trim();
    const code = otpInput.value.trim();

    verifyOtpBtn.disabled = true;
    verifyOtpBtn.textContent = 'Verifying...';

    try {
      const result = await window.OtpVerifier.verifyEmailOtp(rawEmail, code, authState.mode);
      applyVerifiedState(
        {
          email: result.email,
          mode: result.mode,
          firebaseIdToken: null,
          verificationToken: result.verificationToken
        },
        '✓ Gmail OTP Verified'
      );
      setOtpStatus(`Verified: ${result.email}`, 'ok');
      showToast('Gmail OTP verified!');
    } catch (err) {
      setOtpStatus(err.message || 'Invalid OTP code.', 'err');
      showToast(err.message || 'Invalid OTP');
    } finally {
      verifyOtpBtn.disabled = false;
      verifyOtpBtn.textContent = 'Verify OTP';
    }
  });

  contactForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!formFeedback) return;

    const name = senderNameInput?.value.trim() || '';
    const typedEmail = window.OtpVerifier?.normalizeEmail(senderEmailInput?.value.trim() || '') || '';
    const phone = senderPhoneInput?.value.trim() || '';
    const type = document.getElementById('projectType')?.value || 'Project Inquiry';
    const message = document.getElementById('messageBody')?.value.trim() || '';

    formFeedback.replaceChildren();
    formFeedback.className = 'form-feedback';

    const backendActive = hasVerificationBackend();
    if (backendActive && (!authState.verified || !authState.email)) {
      formFeedback.classList.add('err');
      formFeedback.textContent = 'Please sign in with Gmail or verify your Email OTP first.';
      return;
    }

    const activeEmail = authState.email || typedEmail;
    if (!name || !activeEmail || !message) {
      formFeedback.classList.add('err');
      formFeedback.textContent = 'Please enter your name, valid Gmail/email, and project details.';
      return;
    }

    if (submitContactBtn) {
      submitContactBtn.disabled = true;
      submitContactBtn.textContent = 'Submitting...';
    }

    let serverSaved = null;
    if (backendActive && authState.verified) {
      try {
        serverSaved = await window.OtpVerifier?.submitContactToServer({
          name,
          email: activeEmail,
          phone,
          type,
          message,
          firebaseIdToken: authState.firebaseIdToken,
          verificationToken: authState.verificationToken
        });
      } catch (err) {
        formFeedback.classList.add('err');
        formFeedback.textContent = err.message || 'Server submission failed.';
        if (submitContactBtn) {
          submitContactBtn.disabled = false;
          submitContactBtn.textContent = 'Send Verified Message';
        }
        return;
      }
    }

    const subjectPrefix = authState.verified ? '[Portfolio - Gmail Verified]' : '[Portfolio]';
    const subject = encodeURIComponent(`${subjectPrefix} ${type} — ${name}`);
    const body = encodeURIComponent(
      `Hi Krushna,\n\nName: ${name}\nGmail: ${activeEmail}\nPhone: ${phone || 'Not provided'}\nProject Type: ${type}\n\nDetails:\n${message}`
    );
    const mailtoHref = `mailto:krushnagujar555@gmail.com?subject=${subject}&body=${body}`;

    formFeedback.classList.add('ok');
    const summary = document.createElement('p');
    if (serverSaved?.id) {
      summary.textContent = `Thanks, ${name}! Verified inquiry saved (#${serverSaved.id.slice(0, 8)})${serverSaved.ownerNotified ? ' and emailed to Krushna' : ''}.`;
    } else if (authState.verified) {
      summary.textContent = `Thanks, ${name}! Gmail (${activeEmail}) verified — tap below to send directly to krushnagujar555@gmail.com.`;
    } else {
      summary.textContent = `Thanks, ${name}! Your message is ready — tap "Open Email App" to send to krushnagujar555@gmail.com.`;
    }

    const box = document.createElement('div');
    box.className = 'mailto-box';

    const emailLink = document.createElement('a');
    emailLink.href = mailtoHref;
    emailLink.className = 'btn btn-primary btn-sm';
    emailLink.textContent = 'Open Email App';

    const callLink = document.createElement('a');
    callLink.href = 'tel:+919673911067';
    callLink.className = 'btn btn-secondary btn-sm';
    callLink.textContent = 'Call 9673911067';

    box.append(emailLink, callLink);
    formFeedback.append(summary, box);

    if (submitContactBtn) {
      submitContactBtn.disabled = false;
      submitContactBtn.textContent = authState.verified ? 'Send Verified Message' : 'Prepare Email Message';
    }
    showToast(serverSaved?.id ? 'Verified inquiry saved!' : 'Ready to send email.');
  });

  // Scroll reveal animations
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
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }
})();
