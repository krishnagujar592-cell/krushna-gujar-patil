# Glow & Grace Hair Studio — salon website

A fast, self-contained static website for a hair salon: service menu, lookbook,
reviews, WhatsApp booking, a UPI advance payment and Firebase Phone Auth OTP
verification before booking. Designed for GitHub Pages, Netlify or Firebase Hosting.
No custom server, booking database or payment gateway is needed; only Firebase Phone
Auth (billed per SMS on the Blaze plan) is used for OTP.

**English + Marathi:** visitors can switch between the two languages with the button
in the header. The choice is remembered on their device.

> **Demo notice:** the salon name, address, phone number, Instagram handle and UPI ID
> are placeholders. Replace them before sharing the site publicly. The demo banner and
> the warning in the payment card stay visible until you set `demoMode: false`.

---

## 1. What is included

- **WhatsApp booking** — the form builds a ready-to-send message with the customer's
  name, phone, service, stylist, date and time. Nothing is stored on a server.
- **Phone OTP gate** — before booking, the customer verifies their 10-digit mobile
  number with a 6-digit SMS code using Firebase Phone Auth. The submit button stays
  disabled until the verified Firebase phone number matches the form number.
- **UPI advance** — a QR code and a `upi://pay` deep link for a ₹200 advance. The QR is
  generated in the browser, so it works without any payment API.
- **Google Calendar** — after submitting, the customer can add the appointment to
  their calendar from the confirmation panel.
- **Service filter** — All / Hair / Colour / Skin / Bridal.
- **Lookbook lightbox, reviews, FAQ, hours, map link, mobile quick-action bar.**
- **Accessibility basics** — skip link, keyboard focus, alt text, reduced-motion
  support, native `<details>` FAQ and a native `<dialog>` lightbox.

The salon site itself has no backend, but the booking form needs an internet
connection for Firebase Phone Auth and reCAPTCHA. Apart from Google Fonts, Firebase
Auth, the WhatsApp/Calendar links, everything works without a server. The QR library
is bundled locally.

---

## 2. Preview locally

From the repository root:

```bash
python3 -m http.server 8080
```

Then open <http://localhost:8080/salon/>.

Firebase does not allow `localhost` as an authorized domain for Phone Auth, so real
SMS OTP will not work locally. The rest of the page works on localhost. To test OTP
locally, either use fictional phone numbers on a deployed domain (section 5) or run the
Firebase Auth Emulator and set `emulatorUrl` in `salon/firebase-config.js`.

Opening `salon/index.html` directly in a browser also works for the basic page, but a
local server behaves more like the deployed site.

---

## 3. Replace the demo details

### 3.1 Contact details and UPI — `salon/script.js`

Open `salon/script.js` and edit the `SALON` object at the top:

```js
const SALON = {
  name: "Glow & Grace Hair Studio",
  phone: "+919876543210",          // tel: link, digits with country code
  phoneDisplay: "+91 98765 43210", // what visitors see
  whatsapp: "919876543210",        // country code + number, no + and no spaces
  email: "hello@glowandgrace.example",
  instagram: "https://instagram.com/glowandgrace.studio",
  instagramHandle: "@glowandgrace.studio",
  upiId: "glowandgrace@upi",
  upiName: "Glow & Grace Hair Studio",
  advance: 200,
  address: "Shop 4, Sai Complex, Pimpalwadi Road, Shirdi, Maharashtra 423109",
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=...",
  demoMode: true,
};
```

The script applies these values to phone, WhatsApp, email, Instagram, Maps and UPI
links across the page. Set `demoMode: false` when the real details are in place; this
hides the top demo banner, the footer demo note and the UPI warning.

**Still edit these in `salon/index.html` by hand** (they are page copy, not config):

- the visible salon **name** in the header, mobile menu, footer, page `<title>`,
  Open Graph tags and the JSON-LD block at the bottom — search for `Glow & Grace`;
- the **address** in the contact card and footer — search for `Sai Complex`;
- the **email** text — search for `hello@glowandgrace.example`;
- the **opening-hours table** text if your hours differ;
- the reviews and FAQ if they are not accurate for your salon.

Also replace the salon name in the two WhatsApp message greetings in `script.js`
(search for `Hello Glow & Grace` and `नमस्कार ग्लो & ग्रेस`).

> The placeholder email ends in `.example`, and the demo UPI ID is fake. Do not send
> real money to it.

### 3.2 Before going live — quick checklist

- [ ] `SALON.phone`, `phoneDisplay`, `whatsapp` are the salon's real numbers.
- [ ] `SALON.upiId` is the salon's own UPI ID; scan the QR on the live site with a
      phone and confirm the payee name before accepting payments.
- [ ] `SALON.address` and the address text in `index.html` match Google Maps.
- [ ] The map link opens the correct location.
- [ ] The salon name is replaced everywhere (`index.html`, `script.js`, JSON-LD).
- [ ] `demoMode: false` and the demo texts no longer appear.
- [ ] The opening hours and the Tuesday day off match reality (see section 4.2).
- [ ] Firebase Console setup is done (section 5): Blaze plan active, Phone provider
      enabled, SMS region policy allows India (+91), live domains authorized.
- [ ] Live OTP send/verify works with a real Indian mobile; verified phone stays
      verified after reload and submit unlocks only for that number.
- [ ] "Change number" signs out, clears the verification and locks submit again.
- [ ] A test booking opens WhatsApp with the right message.
- [ ] Test on a real Android phone and an iPhone; test the UPI app link.
- [ ] Replace the demo reviews/photos, or clearly label them.

---

## 4. How booking works

1. The customer picks a service, stylist, date and time and accepts the consent box.
2. They enter their 10-digit mobile number and tap **Send OTP**, then enter the
   6-digit code from the SMS. The submit button stays disabled and a gate note is
   shown until Firebase verifies that exact number.
3. JavaScript validates the fields (name, Indian mobile number, date, time, consent)
   and checks that the verified Firebase phone matches the form phone.
4. The form **opens WhatsApp** with a prefilled message. The customer sends it.
5. The customer pays the ₹200 advance with the UPI QR / UPI app and sends a screenshot.
6. The salon replies on WhatsApp to confirm the slot; the advance is adjusted in the
   final bill.

This is intentionally a **request**, not a guaranteed reservation. There is no server,
so two people can request the same slot. Reply quickly, or mark slots manually. If you
need real-time availability, booking records or automatic payment verification, that
requires a backend/database (for example Supabase or Firebase) — the static site is a
deliberately simple starting point. The OTP gate also runs in the browser: it stops the
normal booking flow until the number is verified, but there is no server to re-check
the Firebase ID token before opening WhatsApp (see section 5).

### 4.1 Dates and time slots — `script.js`

- Bookings open up to **60 days** ahead.
- **Tuesday is closed**; the form shows a message and disables the time list.
- Slots run **10:00 to 19:30 in 45-minute steps**.
- Same-day slots need a **60-minute lead time**; past slots are hidden.
- Times are calculated in **IST (Asia/Kolkata)**.

Search for `HOURS`, `updateSlots`, `getDefaultBookingDate` and `getIST` in
`salon/script.js`. If you change the step to 30 minutes, update the loop in
`updateSlots`; if you change the advance, see section 6.

### 4.2 Opening hours — four places

The hours appear in the top bar, the contact table, the footer and the JSON-LD SEO
data. Keep them consistent:

| What | Where |
| --- | --- |
| Open/closed badge, slots | `HOURS` object in `salon/script.js` |
| Contact table | `salon/index.html` around `hours.monfri` |
| Footer summary | `salon/index.html` around `footer.hours` |
| Search-engine data | JSON-LD `openingHoursSpecification` at the bottom of `index.html` |

Current demo schedule: Mon, Wed–Fri 10:00–20:30 · Sat–Sun 09:30–21:00 · Tue closed.

---

## 5. Phone OTP verification (Firebase)

Booking is locked until the customer's mobile number is OTP-verified.

### 5.1 How it works

- `salon/firebase-config.js` holds the public web-app config for Firebase project
  `website-prosonal` (web app "Glow & Grace Salon"). Public web config is safe to ship
  in the browser. Never put service-account keys, passwords or billing secrets in
  frontend files or the repository.
- `salon/script.js` loads the Firebase Auth v11.10.0 modular SDK from
  `https://www.gstatic.com/firebasejs/11.10.0/` with dynamic `import()` after page
  load (or when **Send OTP** is tapped). If the SDK cannot load, the panel shows a
  friendly error and booking stays locked.
- Flow: **Send OTP** → 6-digit OTP field + **Verify** → verified state with a
  read-only phone number. **Resend OTP** waits 30 seconds; **Change number** signs out
  and locks booking again. Panel messages work in English and Marathi.
- The submit button (`#submitBtn`) starts disabled in HTML and is enabled only when
  `auth.currentUser.phoneNumber` matches the phone in the form after `cleanPhone()`.
  `validateBooking()` repeats the check, so bypassing the button does not submit.
- Firebase keeps the verified session in browser storage (default local persistence),
  so a returning visitor can see the number already verified and pre-filled.
  **Change number** or clearing site data removes it. After a successful booking,
  **New booking** keeps the verified session.
- An invisible `RecaptchaVerifier` uses `#recaptcha-container`. The floating reCAPTCHA
  badge is hidden with CSS because the panel shows the required notice and links
  ("Protected by reCAPTCHA. Privacy Policy & Terms apply."). Keep that notice if you
  change the styles — Google's terms require attribution.
- `mapOtpErrorKey()` maps Firebase error codes to friendly messages: provider not
  enabled, unauthorized domain, quota / too many requests, invalid or expired code,
  reCAPTCHA failure, and network / SDK failure.

### 5.2 Firebase Console setup (required before live OTP works)

The web app already exists in project **website-prosonal**. Phone Auth stays disabled
until the project owner completes these steps in the
[Firebase Console](https://console.firebase.google.com/project/website-prosonal):

1. **Upgrade to Blaze**: Settings → Usage and billing → Modify plan. Phone Auth is not
   available on Spark; real SMS is billed per verification. Set a budget alert.
2. **Enable Phone provider**: Authentication → Sign-in method → Phone → Enable → Save.
3. **SMS region policy**: Authentication → Settings → SMS region policy → allow
   **India (+91)** (and any other country you expect customers from). New projects
   default to allowing no regions.
4. **Authorized domains**: Authentication → Settings → Authorized domains. Make sure
   `website-prosonal.web.app`, `website-prosonal.firebaseapp.com` and the GitHub Pages
   host `krishnagujar592-cell.github.io` are listed. Add your custom domain if you use
   one. Firebase does not allow `localhost` for Phone Auth.
5. **Optional test numbers**: Authentication → Sign-in method → Phone → Phone numbers
   for testing. Add fictional numbers with fixed 6-digit codes to test without sending
   real SMS or using quota. Test from a deployed page, not localhost.
6. Deploy the site again after enabling the provider and policies (section 10).

> Use the `website-prosonal` config in `salon/firebase-config.js`. The older root
> `firebase-config.js` points to `krushnaportfolio-262e0`, which the current Firebase
> CLI login cannot access. Do not copy that project ID into the salon config.

If the panel says **"Phone OTP is not enabled yet"**, steps 1–4 are incomplete or the
config points to another project. If it says **"OTP is not allowed on this website
address yet"**, the page's domain is missing from Authorized domains.

### 5.3 Local testing with the Auth Emulator (optional)

With the Firebase CLI and Java installed:

```bash
npx firebase-tools emulators:start --only auth --project website-prosonal
```

Set `emulatorUrl: "http://127.0.0.1:9099"` in `salon/firebase-config.js` while testing
and leave it `""` for production. The Auth Emulator disables reCAPTCHA, does not send
SMS and prints the verification code in the terminal. No Java runtime is installed on
this phone, so the emulator was not run during development; reset `emulatorUrl` before
deploying.

### 5.4 Security note for a static site

The OTP gate protects the browser UI and the normal WhatsApp request flow. The site
stores no bookings and has no server to re-check the Firebase ID token before opening
WhatsApp. If you later add a backend (Firestore, Cloud Functions, Supabase, etc.),
verify the Firebase ID token server-side before creating a booking; never trust a
phone number sent by the client.

---

## 6. UPI advance payment

- The amount is `SALON.advance` (default ₹200). It appears in the pay card, the form
  intro, FAQ text, the WhatsApp message and the UPI link. Search for `₹200` /
  `SALON.advance` if you change it.
- The QR is drawn by the bundled `vendor/qrcode.js` library — no network request, no
  gateway fee and no merchant account API.
- The "Pay with UPI app" button uses a standard `upi://pay?...` deep link. On a phone
  it opens the user's UPI app; on desktop it may do nothing, so the QR is shown too.
- The site **cannot confirm that a payment arrived**. The customer sends the payment
  screenshot on WhatsApp; you confirm it manually.
- A static UPI QR is intended for a real salon/business UPI ID. Check your bank/PSP
  rules for accepting advance payments this way.
- Keep `demoMode: true` while the UPI ID is a placeholder so the warning remains
  visible.

---

## 7. Editing services and prices

Services live in two places that must stay in sync:

1. the service cards in `salon/index.html` (name, description, duration, price,
   `data-category`, `data-service`), and
2. the `<select id="service">` options in the booking form.

- `data-service` on a card must equal the `value` of the matching `<option>`.
- The option text is what appears in the WhatsApp message (e.g.
  `Signature Haircut & Styling — ₹399`).
- The English card title/description also need a Marathi entry in the `MR` dictionary
  in `salon/script.js` if you want them translated.
- The filter buttons use `data-filter="hair|colour|skin|bridal"`; categories must match
  the card's `data-category`.

There are 13 demo services across Hair, Colour, Skin and Bridal.

---

## 8. Photos and illustrations

All images are hand-drawn SVGs in `salon/images/`. Replace them with real photos when
you have them. Keep the same file name (or update `src`) and these aspect ratios:

| File | Suggested photo | Used for |
| --- | --- | --- |
| `hero-main.svg` | 900 × 1100 portrait | Large hero arch |
| `hero-float.svg` | 600 × 760 portrait | Small floating hero photo |
| `about.svg` | 900 × 700 landscape | About section |
| `gallery-*.svg` | 700 × 900 portrait | Six lookbook tiles |

JPG or WebP is fine — change the file extension in `index.html` too. After replacing a
photo, update its `alt` text and the corresponding `data-i18n-alt` key in both
languages (the `MR` dictionary in `script.js`). Use compressed images (target under
200–300 KB each) and keep the `width`/`height` attributes roughly correct to avoid
layout jumps.

The illustrations are original artwork made for this project; you can keep them, edit
them, or replace them freely.

### Social sharing image

`salon/images/og-cover.png` (1200 × 630) is the preview card shown when the link is
shared on WhatsApp, Facebook or X. It uses the same illustration and branding. Replace
it with a real photo or a new design if you like, keep the 1200 × 630 size, and update
the `og:image` / `twitter:image` URLs in `index.html` if the folder moves to a custom
domain.

---

## 9. Language / translation

- The toggle in the header switches between English and Marathi and stores the choice
  in `localStorage` (`gg-lang`).
- English is the default copy in `index.html`, marked with `data-i18n="key"`.
- Marathi translations live in the `MR` object in `salon/script.js`.
- Placeholders use `data-i18n-ph`, aria labels use `data-i18n-aria`, and image alt text
  uses `data-i18n-alt`.
- To add a text: add the attribute in HTML, add the English default in the HTML, and
  add the Marathi string to `MR`. The script falls back to the English HTML if a
  Marathi key is missing.
- Dynamic strings (open/closed status, validation errors, WhatsApp summary labels,
  OTP status / countdown / errors) are in `MR` and in `EN_EXTRA` in `script.js`.
  `applyLanguage()` calls `renderOtpUI()` so the OTP panel updates live when the
  language changes.
- The reCAPTCHA notice (`otp.legal`) contains links; its translation is inserted as
  HTML by the existing `data-i18n` logic, so keep the `<a>` tags in both languages.
- Marathi uses the Mukta font; English uses Playfair Display + Manrope via Google
  Fonts. If you remove the Marathi version, you can drop the Mukta font link.

---

## 10. Deploy

### GitHub Pages

The repository already deploys from the root. Just commit `salon/` and push:

```bash
git add salon
git commit -m "Add salon website with Firebase OTP"
git push
```

URL: `https://krishnagujar592-cell.github.io/krushna-gujar-patil/salon/`
(add that host under Firebase Authentication → Settings → Authorized domains).

### Firebase Hosting

The Firebase Hosting site is `website-prosonal.web.app`
(`https://website-prosonal.web.app/salon/`). The repository's default
`.firebaserc` points to a different, inaccessible project, so always pass the project
explicitly:

```bash
bash scripts/build-static.sh
npx firebase-tools deploy --only hosting --project website-prosonal
```

The build copies `salon/` (including `salon/firebase-config.js`) into `dist/`.
Add `website-prosonal.web.app` and `website-prosonal.firebaseapp.com` to Authorized
domains in Firebase Console.

### Netlify

`netlify.toml` copies `salon` into `dist/` during the build. Connect the repo to
Netlify and deploy; the site will be at `/salon/`. If you move the salon folder to its
own repository, make `salon/` the publish directory instead. Add the Netlify host to
Firebase Authorized domains too.

### Custom domain

All hosts support a custom domain. After adding one, add its host to Firebase
Authorized domains (Phone Auth needs it), and update the `sitemap.xml` URL and the Open
Graph URL in `salon/index.html` if you add canonical/social URLs.

---

## 11. Final test checklist

- [ ] Header, hero, services, booking, pay card, about, gallery, reviews, FAQ, contact,
      footer all look right at 360 px, 768 px and 1280 px wide.
- [ ] Language toggle changes all visible copy; open/closed status, validation
      errors and OTP panel messages/countdown also switch.
- [ ] Empty form submit shows errors and focuses the first invalid field.
- [ ] Booking submit stays disabled before OTP verification; after Send OTP, a wrong
      code shows an error, a correct code verifies, and only the matching number
      unlocks submit.
- [ ] After reload the verified phone is restored; Change number signs out, clears the
      verification and disables submit again.
- [ ] reCAPTCHA notice and links are visible; no console errors.
- [ ] Tuesday date is rejected and the time list says "Closed on Tuesdays".
- [ ] A valid booking opens WhatsApp with all details; the summary and calendar link
      are correct.
- [ ] QR scans and shows the right UPI ID and ₹200; the UPI button opens a UPI app on
      a phone.
- [ ] Copy UPI shows a toast; the demo warning is visible while `demoMode` is on.
- [ ] Filters, gallery lightbox, mobile menu and back-to-top work.
- [ ] No console errors; images load; page works with JavaScript disabled for the
      basic content (form/QR/OTP need JavaScript).

---

## 12. File map

```text
salon/
├── index.html          # page content, booking form, OTP panel, payment, JSON-LD
├── style.css           # all styles, responsive layout, animations
├── script.js           # SALON config, translations, booking, OTP gate, UPI QR
├── firebase-config.js  # public Firebase web config for website-prosonal
├── README.md           # this guide
├── images/             # 9 SVG illustrations + og-cover.png (social preview)
└── vendor/
    └── qrcode.js       # qrcode-generator 1.4.4 (MIT), local copy
```

No build step, no npm install, no server code. Firebase Auth SDK and reCAPTCHA are
loaded from Google's CDN in the browser when the page is online.

---

## Credits

- QR generation: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator)
  by Kazuhiko Arase (MIT), vendored in `vendor/qrcode.js`.
- Fonts: Playfair Display, Manrope and Mukta via Google Fonts.
- Icons and illustrations: inline SVG / original artwork for this site.

The site is a demo template; the reviews, statistics and photographs are illustrative
and should be replaced with real salon content before launch.
