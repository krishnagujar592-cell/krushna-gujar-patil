(() => {
  'use strict';

  const root = document.getElementById('aiAssistant');
  const panel = document.getElementById('aiPanel');
  const fab = document.getElementById('aiFab');
  const closeBtn = document.getElementById('aiCloseBtn');
  const clearBtn = document.getElementById('aiClearBtn');
  const messagesEl = document.getElementById('aiMessages');
  const quickEl = document.getElementById('aiQuickReplies');
  const form = document.getElementById('aiForm');
  const input = document.getElementById('aiInput');
  const sendBtn = document.getElementById('aiSendBtn');
  const loginHelpBtn = document.getElementById('loginAssistantBtn');

  if (!root || !panel || !fab || !messagesEl || !form || !input) return;

  const state = {
    busy: false,
    interactionId: '',
    greeted: false,
    loginHelpShown: false
  };

  const CONTACT = {
    phone1: '+919373531067',
    phone2: '+919673911067',
    whatsapp: 'https://wa.me/919673911067',
    email: 'krushnagujar55@gmail.com',
    location: 'Shirdi, Maharashtra, India',
    site: 'https://website-prosonal.web.app/',
    toolsWeb: 'krushna-tools/',
    toolsRepo: 'https://github.com/krishnagujar592-cell/krushna-tools',
    portfolioApk:
      'https://github.com/krishnagujar592-cell/krushna-portfolio-app/releases/download/v1.0/Krushna-Portfolio-v1.0.apk'
  };

  const QUICK_REPLIES = [
    { label: 'Services & Price', query: 'What services do you offer and what is the price?' },
    { label: 'Gmail OTP Login', query: 'How does Gmail OTP login work?' },
    { label: 'Customer Projects', query: 'Show me customer projects' },
    { label: 'Download Apps', query: 'How can I download your Android apps?' },
    { label: '5 Themes', query: 'Which themes are available?' },
    { label: 'Contact', query: 'What are your contact details?' }
  ];

  function isLoginGateOpen() {
    const gate = document.getElementById('loginGate');
    return Boolean(gate && !gate.hidden);
  }

  function detectLang(raw) {
    const text = String(raw || '');
    if (/[\u0900-\u097F]/.test(text)) return 'mr-dev';
    const romanMarathi =
      /\b(namaskar|namaste|dhanyavad|dhanyawad|kay|kaay|kasa|kase|kashi|kiti|kitna|kitli|ahe|aahe|ahes|pahije|pahijet|mala|mahi|tumhi|tumcha|tumchya|krupaya|karun|karto|karta|karte|sanga|sang|bhet|lavkar|udya|aaj|nahi|hoy|zala|zhala|dya|kuthla|kuthe|kontya|konta|paise|paisa|kharch|divas|vel|madat|kaam|kasa aahe|kay aahe|kiti aahe)\b/i;
    return romanMarathi.test(text) ? 'mr-roman' : 'en';
  }

  function pick(lang, en, mr, mrDev) {
    if (lang === 'mr-dev') return mrDev;
    if (lang === 'mr-roman') return mr;
    return en;
  }

  function scrollAction(label, target) {
    if (isLoginGateOpen()) return { label: '🔐 Login to Open', action: 'login' };
    return { label, action: 'scroll', target };
  }

  function loginAction(lang) {
    if (isLoginGateOpen()) {
      return {
        label: pick(lang, 'Open Gmail OTP Login', 'Gmail OTP Login Ughad', 'Gmail OTP लॉगिन उघडा'),
        action: 'login'
      };
    }
    return scrollAction(
      pick(lang, 'Open My Workspace', 'My Workspace Ughad', 'माझे Workspace उघडा'),
      '#my-workspace'
    );
  }

  function contactActions(lang) {
    return [
      { label: 'WhatsApp ' + CONTACT.phone2, href: CONTACT.whatsapp },
      {
        label: pick(lang, 'Call Now', 'Call Kara', 'कॉल करा'),
        href: 'tel:' + CONTACT.phone2
      },
      { label: 'Email', href: 'mailto:' + CONTACT.email }
    ];
  }

  function classifyIntent(text) {
    const t = text.toLowerCase();
    const rules = [
      {
        id: 'login',
        patterns: [
          /\b(login|log in|sign in|signin|otp|gmail link|password|unlock|verify|verification|resend|auto.?lock|lock|logout|account)\b/i
        ]
      },
      {
        id: 'pricing',
        patterns: [
          /\b(price|pricing|cost|rate|charge|charges|budget|estimate|estimator|quote|fees|kitna|paisa|paise|kharch|rupee|rupees)\b/i
        ]
      },
      {
        id: 'timeline',
        patterns: [
          /\b(how long|timeline|duration|delivery|days|weeks|fast|urgent|lavkar|divas|kadhi)\b/i
        ]
      },
      {
        id: 'downloads',
        patterns: [
          /\b(download|apk|install|android app|portfolio app|music app|zip file|play store|krushna tools)\b/i
        ]
      },
      {
        id: 'projects',
        patterns: [
          /\b(project|projects|portfolio|showcase|customer|client|salon|glow|grace|sai dreams|nirmaan|smartshop|work)\b/i
        ]
      },
      {
        id: 'workspace',
        patterns: [
          /\b(save|saved|bookmark|bookmarks|workspace|export|json|custom project|my projects|my account|dashboard)\b/i
        ]
      },
      {
        id: 'themes',
        patterns: [
          /\b(theme|themes|dark mode|light mode|colour|color|white chocolate|emerald|midnight|indigo|blue white)\b/i
        ]
      },
      {
        id: 'hosting',
        patterns: [
          /\b(host|hosting|domain|\.org|cloudflare|firebase hosting|github pages|seo|google|rank|ranking|index|indexing|search console|pages\.dev|custom domain)\b/i
        ]
      },
      {
        id: 'security',
        patterns: [
          /\b(secure|security|safe|safety|privacy|data|hack|hacking|pbkdf2|protected|protection)\b/i
        ]
      },
      {
        id: 'payment',
        patterns: [
          /\b(payment|pay|advance|upi|emi|installment|installments|deposit|invoice|razorpay)\b/i
        ]
      },
      {
        id: 'features',
        patterns: [/\b(feature|features|7 features|portal feature|facility|suvidha)\b/i]
      },
      {
        id: 'services',
        patterns: [
          /\b(service|services|what do you do|what can you|offer|offers|development|developer|ui|ux|design|website|web app|mobile app|android app|flutter|react native|node\.?js|firebase)\b/i
        ]
      },
      {
        id: 'about',
        patterns: [
          /\b(who|about|krushna|experience|skill|skills|tech|technology|stack|qualification|where|shirdi|location)\b/i
        ]
      },
      {
        id: 'contact',
        patterns: [
          /\b(contact|whatsapp|phone|call|number|email|mail|instagram|facebook|snapchat|github|reach|talk|bhet|sampark)\b/i
        ]
      },
      {
        id: 'thanks',
        patterns: [/\b(thanks|thank you|thanku|dhanyavad|dhanyawad|thx)\b/i]
      },
      {
        id: 'greeting',
        patterns: [/\b(hi|hello|hey|namaskar|namaste|good morning|good evening|good afternoon)\b/i]
      }
    ];

    const scores = {};
    rules.forEach((rule) => {
      const hits = rule.patterns.reduce((count, re) => count + (re.test(t) ? 1 : 0), 0);
      if (hits > 0) scores[rule.id] = (scores[rule.id] || 0) + hits;
    });

    // Intent boosts for clear customer questions
    if (/\b(otp|login|sign in|password|verify|gmail link|lock)\b/i.test(t)) {
      scores.login = (scores.login || 0) + 3;
    }
    if (/\b(price|cost|budget|estimate|estimator|quote|kitna|kiti)\b/i.test(t) && /\b(pais|paise|rupee|rs|₹|price|cost|budget|charge|kharch|kiti)\b/i.test(t)) {
      scores.pricing = (scores.pricing || 0) + 2;
    }
    if (/\b(salon|glow|grace|sai dreams|nirmaan)\b/i.test(t)) {
      scores.projects = (scores.projects || 0) + 2;
    }
    if (/\b(krushna tools|pdf tools|apk|download|install)\b/i.test(t)) {
      scores.downloads = (scores.downloads || 0) + 2;
    }
    if (/\b(\.org|custom domain|domain kharad|domain buy|google rank|rank 1|number 1)\b/i.test(t)) {
      scores.hosting = (scores.hosting || 0) + 3;
    }

    let best = '';
    let bestScore = 0;
    Object.keys(scores).forEach((id) => {
      if (scores[id] > bestScore) {
        best = id;
        bestScore = scores[id];
      }
    });
    return best || 'fallback';
  }

  function buildReply(inputText) {
    const lang = detectLang(inputText);
    const intent = classifyIntent(inputText);

    const replies = {
      greeting: {
        en: "Namaskar! 🙏 I'm Krushna's AI Customer Assistant.\nAsk me about services, pricing, Gmail OTP login, customer projects, Android apps, themes or contact details — in English or Marathi.",
        mr: "Namaskar! 🙏 Mi Krushna cha AI Customer Assistant aahe.\nServices, price, Gmail OTP login, customer projects, Android apps, themes kiwa contact details — kahi hi vichara (English kiwa Marathi).",
        mrDev:
          'नमस्कार! 🙏 मी क्रुष्णाचा AI Customer Assistant आहे.\nServices, price, Gmail OTP login, customer projects, Android apps, themes किंवा contact details — काहीही विचारा.'
      },
      thanks: {
        en: "You're welcome! 😊 If you have any other question, just ask — or contact Krushna directly on WhatsApp +919673911067.",
        mr: 'Dhanyavad! 😊 Ajun kahi prashna asel tar vichara — kiwa Krushna la direct WhatsApp +919673911067 var sampark kara.',
        mrDev:
          'धन्यवाद! 😊 अजून काही प्रश्न असल्यास विचारा — किंवा क्रुष्णाला थेट WhatsApp +919673911067 वर संपर्क करा.'
      },
      services: {
        en: `Krushna offers end-to-end development services:
• Mobile Apps — Android (Kotlin/Java), Flutter, React Native
• Websites & Web Apps — HTML/CSS/JS, React/Next.js, Node.js
• UI/UX Design & Speed Optimization
• Secure Login & Customer Portals — Gmail OTP, Google Sign-In, Firebase Auth
• Hosting, Domain & SEO Setup — Cloudflare Pages, Firebase Hosting, GitHub Pages
• Bug Fixing, Maintenance & Release Support
Tap "View Services" or ask about pricing for an estimate.`,
        mr: `Krushna end-to-end development services deto:
• Mobile Apps — Android (Kotlin/Java), Flutter, React Native
• Websites & Web Apps — HTML/CSS/JS, React/Next.js, Node.js
• UI/UX Design & Speed Optimization
• Secure Login & Customer Portals — Gmail OTP, Google Sign-In, Firebase Auth
• Hosting, Domain & SEO Setup — Cloudflare Pages, Firebase Hosting, GitHub Pages
• Bug Fixing, Maintenance & Release Support
"View Services" var tap kara kiwa price vichara.`,
        mrDev: `क्रुष्णा end-to-end development services देतो:
• Mobile Apps — Android (Kotlin/Java), Flutter, React Native
• Websites & Web Apps — HTML/CSS/JS, React/Next.js, Node.js
• UI/UX Design & Speed Optimization
• Secure Login & Customer Portals — Gmail OTP, Google Sign-In, Firebase Auth
• Hosting, Domain & SEO Setup — Cloudflare Pages, Firebase Hosting, GitHub Pages
• Bug Fixing, Maintenance & Release Support
"View Services" वर टॅप करा किंवा price विचारा.`
      },
      pricing: {
        en: `Indicative pricing from the built-in estimator:
• Business / Portfolio Website — from ₹8,000 (~7 days)
• Full-Stack Web App — from ₹16,000 (~14 days)
• Android / Cross-Platform App — from ₹20,000 (~18 days)
• Mobile App + Website — from ₹32,000 (~28 days)
Extras: Gmail/OTP Auth ₹2,500 • Admin Dashboard ₹5,000 • Payment Integration ₹4,000 • Push Notifications ₹2,500 • Custom UI/UX & Logo ₹3,000. Fast-track adds +25%.
Use the Cost Estimator for your exact range — the final quote depends on features.`,
        mr: `Built-in estimator nusar approximate kharch:
• Business / Portfolio Website — ₹8,000 pasun (~7 divas)
• Full-Stack Web App — ₹16,000 pasun (~14 divas)
• Android / Cross-Platform App — ₹20,000 pasun (~18 divas)
• Mobile App + Website — ₹32,000 pasun (~28 divas)
Extras: Gmail/OTP Auth ₹2,500 • Admin Dashboard ₹5,000 • Payment Integration ₹4,000 • Push Notifications ₹2,500 • Custom UI/UX & Logo ₹3,000. Fast-track la +25%.
Exact range sathi Cost Estimator vapara — final quote features var depend karto.`,
        mrDev: `Built-in estimator नुसार अंदाजे खर्च:
• Business / Portfolio Website — ₹8,000 पासून (~7 दिवस)
• Full-Stack Web App — ₹16,000 पासून (~14 दिवस)
• Android / Cross-Platform App — ₹20,000 पासून (~18 दिवस)
• Mobile App + Website — ₹32,000 पासून (~28 दिवस)
Extras: Gmail/OTP Auth ₹2,500 • Admin Dashboard ₹5,000 • Payment Integration ₹4,000 • Push Notifications ₹2,500 • Custom UI/UX & Logo ₹3,000. Fast-track ला +25%.
Exact range साठी Cost Estimator वापरा — final quote features वर अवलंबून असते.`
      },
      timeline: {
        en: `Typical delivery time:
• Business / Portfolio Website — 5–10 days
• Full-Stack Web App — about 2 weeks
• Android / Cross-Platform App — 2–4 weeks
• Mobile App + Website — about 4 weeks
Fast-track priority is available (+25%). The exact timeline is confirmed after your requirements are discussed.`,
        mr: `Approx timeline:
• Business / Portfolio Website — 5–10 divas
• Full-Stack Web App — sumare 2 aathavde
• Android / Cross-Platform App — 2–4 aathavde
• Mobile App + Website — sumare 4 aathavde
Fast-track priority uplabdh aahe (+25%). Exact timeline requirements kalalyavar confirm hoto.`,
        mrDev: `अंदाजे timeline:
• Business / Portfolio Website — 5–10 दिवस
• Full-Stack Web App — सुमारे 2 आठवडे
• Android / Cross-Platform App — 2–4 आठवडे
• Mobile App + Website — सुमारे 4 आठवडे
Fast-track priority उपलब्ध आहे (+25%). Exact timeline requirements कळल्यावर confirm होतो.`
      },
      login: {
        en: `Customer login is compulsory. Fastest way:
1) On the login screen, open the "Gmail OTP" tab.
2) Enter your full name + Gmail and tap "Send Gmail OTP →".
3) Enter the 6-digit code from your Gmail Inbox/Spam (valid 5 minutes).
4) Tap "Verify OTP & Login →" to unlock the full website.
You can also use "Continue with Google", "Create Account" (password + Gmail verification) or "Gmail Link".
For security, the session auto-locks after 15 minutes of inactivity; use "Lock & Logout" anytime.`,
        mr: `Customer login compulsory aahe. Sopya paddhat:
1) Login screen var "Gmail OTP" tab ughada.
2) Tumche full name + Gmail takun "Send Gmail OTP →" dabaa.
3) Gmail Inbox/Spam madhun 6-digit OTP takaa (5 minut valid).
4) "Verify OTP & Login →" dabaa — website unlock hoil.
"Continue with Google", "Create Account" (password + Gmail verification) kiwa "Gmail Link" hi vaparu shakta.
Security sathi 15 minute inactivity nantar session auto-lock hoto; "Lock & Logout" kadhihi vapara.`,
        mrDev: `Customer login अनिवार्य आहे. सोपी पद्धत:
1) Login screen वर "Gmail OTP" tab उघडा.
2) तुमचे full name + Gmail टाकून "Send Gmail OTP →" दाबा.
3) Gmail Inbox/Spam मधून 6-digit OTP टाका (5 मिनिटे valid).
4) "Verify OTP & Login →" दाबा — website unlock होईल.
"Continue with Google", "Create Account" (password + Gmail verification) किंवा "Gmail Link" ही वापरू शकता.
Security साठी 15 मिनिटे inactivity नंतर session auto-lock होतो; "Lock & Logout" कधीही वापरा.`
      },
      security: {
        en: `Security features on this portal:
• Gmail 6-digit OTP — expires in 5 minutes, max 5 wrong attempts
• Google Sign-In & Firebase Authentication for cloud accounts
• Strong-password checker (8+ chars, upper/lower case, number, symbol)
• 15-minute inactivity auto-lock + instant Lock & Logout
• Saved bookmarks and custom plans stay on your device, linked to your verified email
For your safety: Krushna never asks for your Gmail OTP, bank OTP or card PIN.`,
        mr: `Portal varil security features:
• Gmail 6-digit OTP — 5 minutat expire hoto, maximum 5 chukiche attempts
• Google Sign-In & Firebase Authentication (cloud accounts)
• Strong-password checker (8+ chars, upper/lower, number, symbol)
• 15-minute inactivity auto-lock + instant Lock & Logout
• Saved bookmarks ani custom plans tumchya device var, verified email shi linked rahtat
Tumchya surakshe sathi: Krushna tumcha Gmail OTP, bank OTP kiwa card PIN kadhi vicharat nahi.`,
        mrDev: `Portal वरील security features:
• Gmail 6-digit OTP — 5 मिनिटांत expire होतो, maximum 5 चुकीचे attempts
• Google Sign-In & Firebase Authentication (cloud accounts)
• Strong-password checker (8+ chars, upper/lower, number, symbol)
• 15-minute inactivity auto-lock + instant Lock & Logout
• Saved bookmarks आणि custom plans तुमच्या device वर, verified email शी linked राहतात
तुमच्या सुरक्षेसाठी: क्रुष्णा तुमचा Gmail OTP, bank OTP किंवा card PIN कधीही विचारत नाही.`
      },
      projects: {
        en: `Customer projects & featured work:
• Glow & Grace Hair Studio (Shirdi) — salon website with services, gallery, WhatsApp booking & UPI advance
• Sai Dreams World Tours & Travels — travel packages, enquiry/booking flow, admin dashboard & PostgreSQL
• Nirmaan Digital — responsive business website with SEO & inquiry section
• Featured products: Krushna Tools (17 PDF, text, audio, image & utilities), SmartShop, Business Portal, Expense Tracker and Booking Site
Login to save any project with "☆ Save" to My Saved Projects.`,
        mr: `Customer projects ani featured work:
• Glow & Grace Hair Studio (Shirdi) — salon website: services, gallery, WhatsApp booking ani UPI advance
• Sai Dreams World Tours & Travels — travel packages, enquiry/booking flow, admin dashboard ani PostgreSQL
• Nirmaan Digital — responsive business website: SEO ani inquiry section
• Featured products: Krushna Tools (17 PDF, text, audio, image & utilities), SmartShop, Business Portal, Expense Tracker ani Booking Site
Login karke "☆ Save" tap kara — project My Saved Projects madhe save hoil.`,
        mrDev: `Customer projects आणि featured work:
• Glow & Grace Hair Studio (Shirdi) — salon website: services, gallery, WhatsApp booking आणि UPI advance
• Sai Dreams World Tours & Travels — travel packages, enquiry/booking flow, admin dashboard आणि PostgreSQL
• Nirmaan Digital — responsive business website: SEO आणि inquiry section
• Featured products: Krushna Tools (17 PDF, text, audio, image & utilities), SmartShop, Business Portal, Expense Tracker आणि Booking Site
Login करून "☆ Save" टॅप करा — project My Saved Projects मध्ये save होईल.`
      },
      downloads: {
        en: `Official apps & tools:
• Krushna Tools (Web App / PWA) — 17 private PDF, text, audio, image & utility tools. Open /krushna-tools/.
• Krushna Portfolio App v1.4 APK (3.0 MB) — Liquid Glass portfolio, QR business card & client notes.
Open the "Apps & Tools" section to launch Krushna Tools or download the APK and allow install from your browser if Android asks.`,
        mr: `Official apps & tools:
• Krushna Tools (Web App / PWA) — 17 private PDF, text, audio, image & utility tools. Open /krushna-tools/.
• Krushna Portfolio App v1.4 APK (3.0 MB) — Liquid Glass portfolio, QR business card ani client notes.
"Apps & Tools" section ughada, Krushna Tools launch kara kinva APK download kara, Android ne vicharlyas "Allow from this source" deun Install kara.`,
        mrDev: `Official apps & tools:
• Krushna Tools (Web App / PWA) — 17 private PDF, text, audio, image & utility tools. Open /krushna-tools/.
• Krushna Portfolio App v1.4 APK (3.0 MB) — Liquid Glass portfolio, QR business card आणि client notes.
"Apps & Tools" section उघडा, Krushna Tools launch करा किंवा APK download करा, Android ने विचारल्यास "Allow from this source" देऊन Install करा.`
      },
      workspace: {
        en: `After login, you get a personal customer workspace:
• Tap "☆ Save" on any showcase project to bookmark it
• Add your own app/website idea under "Save Your Own Project Idea"
• Export all saved projects as a JSON file anytime
Saved items stay linked to your verified account on this device. Open "My Saved" from the menu.`,
        mr: `Login nantar tumhala personal customer workspace milto:
• Kontyahi project var "☆ Save" tap kara — bookmark hoil
• "Save Your Own Project Idea" madhe tumchi app/website kalpana save kara
• Saved projects kadhihi JSON file madhe export kara
Saved items tumchya verified account shi ya device var linked rahtat. Menu madhun "My Saved" ughada.`,
        mrDev: `Login नंतर तुम्हाला personal customer workspace मिळतो:
• कोणत्याही project वर "☆ Save" टॅप करा — bookmark होईल
• "Save Your Own Project Idea" मध्ये तुमची app/website कल्पना save करा
• Saved projects कधीही JSON file मध्ये export करा
Saved items तुमच्या verified account शी या device वर linked राहतात. Menu मधून "My Saved" उघडा.`
      },
      themes: {
        en: `Choose from 5 themes using the theme dropdown (top bar on the login screen, header after login) or Aa ⚙ settings:
• White Chocolate
• Dark Chocolate
• Blue & White
• Midnight Indigo
• Emerald Cream
Your theme choice is saved on this device.`,
        mr: `Theme dropdown vaprun 5 themes madhun nivad kara (login screen var top bar, login nantar header) kiwa Aa ⚙ settings:
• White Chocolate
• Dark Chocolate
• Blue & White
• Midnight Indigo
• Emerald Cream
Tumchi theme choice ya device var save rahte.`,
        mrDev: `Theme dropdown वापरून 5 themes मधून निवड करा (login screen वर top bar, login नंतर header) किंवा Aa ⚙ settings:
• White Chocolate
• Dark Chocolate
• Blue & White
• Midnight Indigo
• Emerald Cream
तुमची theme choice या device वर save राहते.`
      },
      hosting: {
        en: `This website is live on Firebase Hosting (https://website-prosonal.web.app/) and mirrored on GitHub Pages and Cloudflare Pages. SEO setup includes title/description, Open Graph, JSON-LD (Person, FAQ, SoftwareApplication), sitemap.xml, robots.txt, llms.txt and Google Search Console verification.
A .org custom domain is not connected yet — it needs domain purchase + DNS/Cloudflare custom-domain setup. Guaranteed #1 ranking on Google is not possible, but strong on-page SEO, fast hosting and Search Console submission are ready.`,
        mr: `Hi website Firebase Hosting var live aahe (https://website-prosonal.web.app/) ani GitHub Pages + Cloudflare Pages var mirror aahe. SEO setup madhe title/description, Open Graph, JSON-LD, sitemap.xml, robots.txt, llms.txt ani Google Search Console verification aahe.
.org custom domain ajun connect kelela nahi — tyasathi domain kharadun DNS/Cloudflare custom domain set karave lagel. Google var #1 rank guarantee shakya nahi, pan strong on-page SEO, fast hosting ani Search Console submit ready aahe.`,
        mrDev: `ही website Firebase Hosting वर live आहे (https://website-prosonal.web.app/) आणि GitHub Pages + Cloudflare Pages वर mirror आहे. SEO setup मध्ये title/description, Open Graph, JSON-LD, sitemap.xml, robots.txt, llms.txt आणि Google Search Console verification आहे.
.org custom domain अजून connect केलेला नाही — त्यासाठी domain खरेदी करून DNS/Cloudflare custom domain सेट करावे लागेल. Google वर #1 rank ची हमी शक्य नाही, पण strong on-page SEO, fast hosting आणि Search Console submit तयार आहे.`
      },
      payment: {
        en: `Payment terms (advance, milestones, UPI) are discussed directly with Krushna before the project starts — nothing is charged from this page.
For your safety, never share your Gmail OTP, bank OTP or card PIN with anyone.`,
        mr: `Payment terms (advance, milestones, UPI) project suru honya purvi Krushna shi direct tharavle jatat — ya page varun kahich charge hot nahi.
Surakshesathi tumcha Gmail OTP, bank OTP kiwa card PIN konalahi share karu naka.`,
        mrDev: `Payment terms (advance, milestones, UPI) project सुरू होण्यापूर्वी क्रुष्णाशी थेट ठरवले जातात — या page वरून काहीही charge होत नाही.
सुरक्षेसाठी तुमचा Gmail OTP, bank OTP किंवा card PIN कोणालाही share करू नका.`
      },
      features: {
        en: `7 features built for customers:
1) Gmail OTP secure login
2) 5 beautiful themes
3) AI customer assistant (24×7)
4) Smart cost estimator
5) Saved projects workspace with JSON export
6) Official apps & tools (Krushna Tools & Portfolio App)
7) Direct WhatsApp, call & email support`,
        mr: `Customers sathi 7 features:
1) Gmail OTP secure login
2) 5 beautiful themes
3) AI customer assistant (24×7)
4) Smart cost estimator
5) Saved projects workspace with JSON export
6) Official apps & tools (Krushna Tools & Portfolio App)
7) Direct WhatsApp, call & email support`,
        mrDev: `Customers साठी 7 features:
1) Gmail OTP secure login
2) 5 beautiful themes
3) AI customer assistant (24×7)
4) Smart cost estimator
5) Saved projects workspace with JSON export
6) Official apps & tools (Krushna Tools & Portfolio App)
7) Direct WhatsApp, call आणि email support`
      },
      servicesFallback: {
        en: 'Krushna builds mobile apps, websites, web apps, secure customer portals and SEO-ready business sites. Ask about "services" or "pricing" for details.',
        mr: 'Krushna mobile apps, websites, web apps, secure customer portals ani SEO-ready business sites banavto. Details sathi "services" kiwa "price" vichara.',
        mrDev:
          'क्रुष्णा mobile apps, websites, web apps, secure customer portals आणि SEO-ready business sites बनवतो. Details साठी "services" किंवा "price" विचारा.'
      },
      about: {
        en: `Krushna Narayan Gujar Patil is an App Developer & Web Developer from Shirdi, Maharashtra.
• Apps: Android (Kotlin/Java), Flutter, React Native
• Web: HTML/CSS/JS, React/Next.js, Node.js, Firebase, SQL
• Built: Krushna Tools, Krushna Portfolio App, Krushna Music App and customer websites/platforms
• Workflow: clean UI, mobile-first performance, direct communication and deployment support`,
        mr: `Krushna Narayan Gujar Patil heal Shirdi, Maharashtra che App Developer & Web Developer aahet.
• Apps: Android (Kotlin/Java), Flutter, React Native
• Web: HTML/CSS/JS, React/Next.js, Node.js, Firebase, SQL
• Built: Krushna Tools, Krushna Portfolio App, Krushna Music App ani customer websites/platforms
• Workflow: clean UI, mobile-first performance, direct communication ani deployment support`,
        mrDev: `क्रुष्णा नारायण गुजर पाटील हे Shirdi, Maharashtra चे App Developer & Web Developer आहेत.
• Apps: Android (Kotlin/Java), Flutter, React Native
• Web: HTML/CSS/JS, React/Next.js, Node.js, Firebase, SQL
• Built: Krushna Tools, Krushna Portfolio App, Krushna Music App आणि customer websites/platforms
• Workflow: clean UI, mobile-first performance, direct communication आणि deployment support`
      },
      contact: {
        en: `Direct contact with Krushna:
• WhatsApp: +919673911067 (wa.me/919673911067)
• Phone: +919373531067 / +919673911067
• Gmail: krushnagujar55@gmail.com
• Location: Shirdi, Maharashtra, India
• Instagram: @krushnagujarpatil_o1 • GitHub: krishnagujar592-cell
Tap below to message on WhatsApp, call or email.`,
        mr: `Krushna shi direct sampark:
• WhatsApp: +919673911067 (wa.me/919673911067)
• Phone: +919373531067 / +919673911067
• Gmail: krushnagujar55@gmail.com
• Location: Shirdi, Maharashtra, India
• Instagram: @krushnagujarpatil_o1 • GitHub: krishnagujar592-cell
Khali tap karun WhatsApp, call kiwa email kara.`,
        mrDev: `क्रुष्णाशी थेट संपर्क:
• WhatsApp: +919673911067 (wa.me/919673911067)
• Phone: +919373531067 / +919673911067
• Gmail: krushnagujar55@gmail.com
• Location: Shirdi, Maharashtra, India
• Instagram: @krushnagujarpatil_o1 • GitHub: krishnagujar592-cell
खाली टॅप करून WhatsApp, call किंवा email करा.`
      },
      fallback: {
        en: `I'm not sure I understood that exactly. You can ask me about:
• Services & pricing (cost estimator)
• Gmail OTP login & security
• Customer projects & Android app downloads
• Themes, saved projects or contact details
For direct help: WhatsApp +919673911067 or krushnagujar55@gmail.com.`,
        mr: `Mala te nakyane samajle nahi. Tumhi mala vicharu shakta:
• Services ani pricing (cost estimator)
• Gmail OTP login ani security
• Customer projects ani Android app downloads
• Themes, saved projects kiwa contact details
Direct madati sathi: WhatsApp +919673911067 kiwa krushnagujar55@gmail.com.`,
        mrDev: `मला ते नक्की समजले नाही. तुम्ही मला विचारू शकता:
• Services आणि pricing (cost estimator)
• Gmail OTP login आणि security
• Customer projects आणि Android app downloads
• Themes, saved projects किंवा contact details
Direct मदतीसाठी: WhatsApp +919673911067 किंवा krushnagujar55@gmail.com.`
      }
    };

    const selected = replies[intent] || replies.fallback;
    let text = pick(lang, selected.en, selected.mr, selected.mrDev);
    let actions = [];

    switch (intent) {
      case 'services':
        actions = [
          scrollAction(pick(lang, 'View Services', 'Services Paha', 'Services पहा'), '#services'),
          scrollAction(pick(lang, 'Cost Estimator', 'Cost Estimator', 'Cost Estimator'), '#estimator')
        ];
        break;
      case 'pricing':
        actions = isLoginGateOpen()
          ? [loginAction(lang), contactActions(lang)[0]]
          : [
              scrollAction(pick(lang, 'Open Cost Estimator', 'Cost Estimator Ughad', 'Cost Estimator उघडा'), '#estimator'),
              scrollAction(pick(lang, 'Send Enquiry', 'Enquiry Pathva', 'Enquiry पाठवा'), '#contact')
            ];
        break;
      case 'timeline':
        actions = [
          scrollAction(pick(lang, 'Open Cost Estimator', 'Cost Estimator Ughad', 'Cost Estimator उघडा'), '#estimator'),
          ...contactActions(lang).slice(0, 1)
        ];
        break;
      case 'login':
        actions = [loginAction(lang), contactActions(lang)[0]];
        break;
      case 'security':
        actions = [
          loginAction(lang),
          scrollAction(pick(lang, 'See 7 Features', '7 Features Paha', '7 Features पहा'), '#features')
        ];
        break;
      case 'projects':
        actions = [
          scrollAction(pick(lang, 'Customer Projects', 'Customer Projects', 'Customer Projects'), '#client-projects'),
          { label: pick(lang, 'Open Salon Site', 'Salon Site Ughad', 'Salon Site उघडा'), href: 'salon/' },
          scrollAction(pick(lang, 'Featured Work', 'Featured Work', 'Featured Work'), '#projects')
        ];
        break;
      case 'downloads':
        actions = [
          scrollAction(pick(lang, 'Open Apps & Tools', 'Apps & Tools Ughad', 'Apps & Tools उघडा'), '#download-app'),
          { label: 'Krushna Tools', href: CONTACT.toolsWeb },
          { label: pick(lang, 'Krushna Tools GitHub', 'Krushna Tools GitHub', 'Krushna Tools GitHub'), href: CONTACT.toolsRepo }
        ];
        break;
      case 'workspace':
        actions = [
          isLoginGateOpen()
            ? loginAction(lang)
            : scrollAction(pick(lang, 'Open My Workspace', 'My Workspace Ughad', 'माझे Workspace उघडा'), '#my-workspace'),
          scrollAction(pick(lang, 'View Projects', 'Projects Paha', 'Projects पहा'), '#projects')
        ];
        break;
      case 'themes':
        actions = [
          scrollAction(pick(lang, 'See 7 Features', '7 Features Paha', '7 Features पहा'), '#features'),
          contactActions(lang)[0]
        ];
        break;
      case 'hosting':
        actions = [
          { label: pick(lang, 'Open Live Website', 'Live Website Ughad', 'Live Website उघडा'), href: CONTACT.site },
          scrollAction(pick(lang, 'View 7 Features', '7 Features Paha', '7 Features पहा'), '#features')
        ];
        break;
      case 'payment':
      case 'thanks':
        actions = contactActions(lang);
        break;
      case 'features':
        actions = [
          scrollAction(pick(lang, 'Open 7 Features', '7 Features Ughad', '7 Features उघडा'), '#features'),
          scrollAction(pick(lang, 'Cost Estimator', 'Cost Estimator', 'Cost Estimator'), '#estimator')
        ];
        break;
      case 'about':
        actions = [
          scrollAction(pick(lang, 'About Krushna', 'Krushna Vishayi', 'क्रुष्णा विषयी'), '#about'),
          scrollAction(pick(lang, 'Skills & Stack', 'Skills & Stack', 'Skills & Stack'), '#skills')
        ];
        break;
      case 'contact':
        actions = contactActions(lang);
        break;
      case 'fallback':
        actions = [
          contactActions(lang)[0],
          scrollAction(pick(lang, 'Services', 'Services', 'Services'), '#services'),
          scrollAction(pick(lang, 'Cost Estimator', 'Cost Estimator', 'Cost Estimator'), '#estimator')
        ];
        break;
      default:
        break;
    }

    if (intent === 'greeting') {
      actions = [
        scrollAction(pick(lang, 'Services & Price', 'Services & Price', 'Services & Price'), '#services'),
        loginAction(lang)
      ];
    }

    const seen = new Set();
    actions = actions.filter((act) => {
      const key = act.href ? `href:${act.href}` : `${act.action || ''}:${act.target || ''}:${act.label || ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return { text, actions };
  }

  function scrollToBottom() {
    requestAnimationFrame(() => {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    });
  }

  function createMessage(role, text, actions = []) {
    const msg = document.createElement('div');
    msg.className = `ai-msg ${role === 'user' ? 'user' : 'bot'}`;
    const body = document.createElement('span');
    body.textContent = text;
    msg.append(body);

    if (actions.length) {
      const wrap = document.createElement('div');
      wrap.className = 'ai-msg-actions';
      actions.forEach((act) => {
        let el;
        if (act.href) {
          el = document.createElement('a');
          el.href = act.href;
          if (/^https?:\/\//i.test(act.href)) {
            el.target = '_blank';
            el.rel = 'noopener noreferrer';
          }
        } else {
          el = document.createElement('button');
          el.type = 'button';
          el.dataset.aiAction = act.action || 'scroll';
          el.dataset.target = act.target || '';
          el.addEventListener('click', () => handleAction(el));
        }
        el.className = 'ai-action-btn';
        el.textContent = act.label;
        wrap.append(el);
      });
      msg.append(wrap);
    }
    return msg;
  }

  function addMessage(role, text, actions = []) {
    const msg = createMessage(role, text, actions);
    messagesEl.append(msg);
    scrollToBottom();
    return msg;
  }

  function setTyping(visible) {
    const existing = document.getElementById('aiTyping');
    if (existing) existing.remove();
    if (!visible) return;
    const typing = document.createElement('div');
    typing.id = 'aiTyping';
    typing.className = 'ai-msg bot ai-typing-row';
    typing.setAttribute('aria-label', 'Assistant is typing');
    typing.innerHTML = '<span class="ai-typing"><span></span><span></span><span></span></span>';
    messagesEl.append(typing);
    scrollToBottom();
  }

  function setBusy(busy) {
    state.busy = busy;
    if (sendBtn) sendBtn.disabled = busy;
    if (input) input.disabled = busy;
    panel.setAttribute('aria-busy', busy ? 'true' : 'false');
  }

  function focusOtpLogin() {
    closePanel();
    const gate = document.getElementById('loginGate');
    if (gate && !gate.hidden) {
      const tabBtn = document.querySelector('[data-sec-tab="email-otp"]');
      if (tabBtn) tabBtn.click();
      const nameInput = document.getElementById('otpName');
      if (nameInput) {
        nameInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => nameInput.focus({ preventScroll: true }), 200);
      }
      const status = document.getElementById('otpStatus');
      if (status && !status.classList.contains('err') && !status.classList.contains('ok')) {
        status.textContent = 'Enter your full name and Gmail, then tap "Send Gmail OTP →".';
      }
    } else {
      document.getElementById('my-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function handleAction(el) {
    const action = el.dataset.aiAction;
    if (action === 'login') {
      focusOtpLogin();
      return;
    }
    if (action === 'scroll') {
      const target = el.dataset.target ? document.querySelector(el.dataset.target) : null;
      closePanel();
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
      }
    }
  }

  function closePanel() {
    panel.hidden = true;
    fab.setAttribute('aria-expanded', 'false');
    root.classList.remove('is-open');
  }

  function openPanel() {
    panel.hidden = false;
    fab.setAttribute('aria-expanded', 'true');
    root.classList.add('is-open');
    if (!state.greeted) {
      state.greeted = true;
      const lang = document.documentElement.lang && document.documentElement.lang.startsWith('mr') ? 'mr-dev' : 'en';
      addMessage('bot', pick(
        lang,
        "Namaskar! 🙏 I'm Krushna's AI Customer Assistant.\nAsk me about services, pricing, Gmail OTP login, customer projects, Android apps, themes or contact details — in English or Marathi.",
        "Namaskar! 🙏 Mi Krushna cha AI Customer Assistant aahe.\nServices, price, Gmail OTP login, customer projects, Android apps, themes kiwa contact details — kahi hi vichara (English kiwa Marathi).",
        'नमस्कार! 🙏 मी क्रुष्णाचा AI Customer Assistant आहे.\nServices, price, Gmail OTP login, customer projects, Android apps, themes किंवा contact details — काहीही विचारा.'
      ));
    }
    scrollToBottom();
    setTimeout(() => {
      if (!panel.hidden && window.innerWidth > 540) input.focus();
    }, 60);
  }

  function togglePanel() {
    if (panel.hidden) openPanel();
    else closePanel();
  }

  function renderQuickReplies() {
    if (!quickEl) return;
    quickEl.replaceChildren(
      ...QUICK_REPLIES.map((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ai-chip';
        btn.textContent = item.label;
        btn.addEventListener('click', () => {
          if (state.busy) return;
          sendMessage(item.query);
        });
        return btn;
      })
    );
  }

  function getLiveAiBaseUrl() {
    const cfg = window.APP_OTP_CONFIG || {};
    const configured = String(cfg.assistantServerUrl || cfg.otpServerUrl || '').trim();
    if (configured) return configured.replace(/\/+$/, '');
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      const url = window.OtpVerifier?.getAssistantServerUrl?.() || '';
      return String(url).replace(/\/+$/, '');
    }
    return '';
  }

  async function fetchLiveAiReply(message) {
    const base = getLiveAiBaseUrl();
    if (!base) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const sessionRaw = (() => {
        try {
          return localStorage.getItem('kgp_session_v4');
        } catch {
          return null;
        }
      })();
      let customerName = '';
      if (sessionRaw) {
        try {
          customerName = JSON.parse(sessionRaw)?.name || '';
        } catch {
          customerName = '';
        }
      }
      const res = await fetch(`${base}/api/assistant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          previousInteractionId: state.interactionId || '',
          customerName
        }),
        signal: controller.signal
      });
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      if (data?.ok && typeof data.reply === 'string' && data.reply.trim()) {
        state.interactionId = data.interactionId || state.interactionId || '';
        return { text: data.reply.trim(), actions: [] };
      }
      return null;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function sendMessage(rawText) {
    const text = String(rawText || '').trim();
    if (!text || state.busy) return;

    addMessage('user', text);
    input.value = '';
    setBusy(true);
    setTyping(true);

    let reply = null;
    try {
      reply = await fetchLiveAiReply(text);
    } catch {
      reply = null;
    }

    if (!reply) {
      await new Promise((resolve) => setTimeout(resolve, 260));
      reply = buildReply(text);
    }

    setTyping(false);
    addMessage('bot', reply.text, reply.actions || []);
    setBusy(false);
    input.focus();
  }

  function resetChat() {
    messagesEl.replaceChildren();
    state.interactionId = '';
    state.greeted = false;
    state.loginHelpShown = false;
    setTyping(false);
    openPanel();
    input.focus();
  }

  fab.addEventListener('click', togglePanel);
  closeBtn?.addEventListener('click', closePanel);
  clearBtn?.addEventListener('click', resetChat);

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    sendMessage(input.value);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage(input.value);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) closePanel();
  });

  loginHelpBtn?.addEventListener('click', () => {
    openPanel();
    if (!state.loginHelpShown) {
      state.loginHelpShown = true;
      setTimeout(() => sendMessage('How does Gmail OTP login work?'), 180);
    }
  });

  renderQuickReplies();

  // Expose a tiny API for debugging / future AI wiring
  window.KruthnaAssistant = {
    open: openPanel,
    close: closePanel,
    ask: sendMessage
  };
})();
