/* =========================================================
   Glow & Grace Hair Studio — interactions
   ========================================================= */

/* ------------------------- config ------------------------- */

const SALON = {
  name: "Glow & Grace Hair Studio",
  phone: "+919876543210",
  phoneDisplay: "+91 98765 43210",
  whatsapp: "919876543210",
  email: "hello@glowandgrace.example",
  instagram: "https://instagram.com/glowandgrace.studio",
  instagramHandle: "@glowandgrace.studio",
  upiId: "glowandgrace@upi",
  upiName: "Glow & Grace Hair Studio",
  advance: 200,
  address: "Shop 4, Sai Complex, Pimpalwadi Road, Shirdi, Maharashtra 423109",
  mapsUrl:
    "https://www.google.com/maps/search/?api=1&query=Sai+Complex+Pimpalwadi+Road+Shirdi+Maharashtra+423109",
  demoMode: true,
};

const IST = "Asia/Kolkata";
const DAY_NAMES = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  mr: ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
};

/* ------------------------- marathi copy ------------------------- */

const MR = {
  "demo.text": "प्रिव्ह्यू वेबसाइट — सलूनची माहिती आणि UPI आयडी डेमोसाठी आहे.",
  "demo.link": "सेटअप गाइड",
  "demo.close": "डेमो सूचना बंद करा",
  "top.note": "विनाबुकिंग स्वागत · मंगळवार सुट्टी",
  "status.checking": "स्टुडिओ वेळ तपासत आहे…",
  "nav.services": "सेवा",
  "nav.book": "बुकिंग",
  "nav.about": "आमच्याविषयी",
  "nav.gallery": "गॅलरी",
  "nav.reviews": "अभिप्राय",
  "nav.contact": "संपर्क",
  "nav.faq": "प्रश्नोत्तरे",
  "cta.whatsapp": "व्हॉट्सअ‍ॅप",
  "cta.book": "आता बुक करा",
  "cta.bookFull": "अ‍ॅपॉइंटमेंट बुक करा",
  "cta.viewServices": "सेवा पहा",
  "cta.bookService": "बुक करा",
  "cta.call": "कॉल",
  "cta.eyebrow": "तुमची खुर्ची तयार आहे",
  "cta.title": "चांगल्या हेअर डेसाठी तयार?",
  "cta.text": "दोन मिनिटांत तुमची खुर्ची बुक करा — बाकी आम्ही सांभाळतो.",
  "cta.button": "अ‍ॅपॉइंटमेंट बुक करा",
  "lang.switch": "भाषा बदला",
  "menu.open": "मेनू उघडा",
  "menu.close": "मेनू बंद करा",

  "hero.eyebrow": "हेअर अ‍ॅन्ड ब्युटी स्टुडिओ · शिर्डी",
  "hero.title1": "केसांना मिळेल तो लुक",
  "hero.titleEm": "जो तुम्हाला शोभेल.",
  "hero.lead":
    "अचूक हेअरकट, सुंदर कलर आणि आरामदायी हेअर स्पा — तुमचे म्हणणे ऐकून घेणाऱ्या स्टायलिस्टांकडून. ऑनलाइन बुक करा, UPI ने अ‍ॅडव्हान्स भरा आणि ताजेतवाने होऊन जा.",
  "hero.trust1": "4.9★ · 480+ Google रिव्ह्यू",
  "hero.trust2": "प्रमाणित स्टायलिस्ट",
  "hero.trust3": "स्वच्छतेला प्राधान्य",
  "hero.statusLabel": "स्टुडिओ स्थिती",
  "hero.priceLabel": "हेअरकट पासून",
  "hero.priceNote": "वॉश, कट आणि फिनिश",
  "hero.altMain": "आरसा आणि स्टायलिंग चेअरसह सलूनचे आतले दृश्य",
  "hero.altFloat": "सॉफ्ट वेव्हज आणि गोल्ड इअररिंग्ससह पोर्ट्रेट",

  "services.eyebrow": "सेवा मेनू",
  "services.title": "सेवा आणि दर",
  "services.lead":
    "सुरुवातीचे दर, प्रामाणिक सल्ला. छोट्या सल्ल्यानंतर अंतिम रक्कम कळते — काउंटरवर आश्चर्य नाही.",
  "services.note": "केसांची लांबी आणि प्रॉडक्टनुसार दर बदलू शकतात.",
  "filter.all": "सर्व",
  "filter.hair": "हेअर",
  "filter.colour": "कलर",
  "filter.skin": "स्किन",
  "filter.bridal": "ब्राइडल",
  "cat.hair": "हेअर",
  "cat.colour": "कलर",
  "cat.skin": "स्किन आणि ब्युटी",
  "cat.bridal": "ब्राइडल",
  "dur.20": "20 मिनिटे",
  "dur.30": "30 मिनिटे",
  "dur.45": "45 मिनिटे",
  "dur.60": "60 मिनिटे",
  "dur.75": "75 मिनिटे",
  "dur.90": "90 मिनिटे",
  "dur.120": "120 मिनिटे",
  "dur.180": "180 मिनिटे",

  "svc.s1.name": "सिग्नेचर हेअरकट आणि स्टाइलिंग",
  "svc.s1.desc": "सल्ला, अचूक कट आणि तुमच्या चेहऱ्याला व दिनचर्येला साजेसा फिनिश.",
  "svc.s1.opt": "सिग्नेचर हेअरकट आणि स्टाइलिंग — ₹399",
  "svc.s2.name": "लेअर्ड कट आणि ब्लो-ड्राय",
  "svc.s2.desc": "मध्यम ते लांब केसांना मूव्हमेंट आणि व्हॉल्यूम, बाऊन्सी ब्लो-ड्रायसह.",
  "svc.s2.opt": "लेअर्ड कट आणि ब्लो-ड्राय — ₹599",
  "svc.s3.name": "बियर्ड ट्रिम आणि शेप",
  "svc.s3.desc": "स्वच्छ लाइन्स, शार्प एजेस आणि गरम टॉवेल फिनिश.",
  "svc.s3.opt": "बियर्ड ट्रिम आणि शेप — ₹199",
  "svc.s4.name": "हेअर स्पा आणि डीप कंडिशनिंग",
  "svc.s4.desc": "आरामदायी स्काल्प मसाजसोबत केसांची दुरुस्ती, ओलावा आणि चमक.",
  "svc.s4.opt": "हेअर स्पा आणि डीप कंडिशनिंग — ₹899",
  "svc.s5.name": "ग्लोबल हेअर कलर",
  "svc.s5.desc": "अमोनिया-फ्री, समान रंग आणि ग्लॉसी फिनिश.",
  "svc.s5.opt": "ग्लोबल हेअर कलर — ₹1,899",
  "svc.s6.name": "कॉपर बालयाज आणि हायलाइट्स",
  "svc.s6.desc": "तुमच्या त्वचेच्या टोननुसार हाताने पेंट केलेले हायलाइट्स.",
  "svc.s6.opt": "कॉपर बालयाज आणि हायलाइट्स — ₹2,999",
  "svc.s7.name": "रूट टच-अप",
  "svc.s7.desc": "दोन कलर अपॉइंटमेंटमधील ग्रे कव्हरेजसाठी झटपट सेवा.",
  "svc.s7.opt": "रूट टच-अप — ₹699",
  "svc.s8.name": "ग्लो फेशियल",
  "svc.s8.desc": "डीप क्लीन्स, एक्सफोलिएशन आणि हायड्रेशनने त्वचेला तात्काळ चमक.",
  "svc.s8.opt": "ग्लो फेशियल — ₹999",
  "svc.s9.name": "थ्रेडिंग कॉम्बो",
  "svc.s9.desc": "भुवया आणि वरचा ओठ — काही मिनिटांत.",
  "svc.s9.opt": "थ्रेडिंग कॉम्बो — ₹99",
  "svc.s10.name": "मॅनिक्युअर + पेडिक्युअर",
  "svc.s10.desc": "हात आणि पायांसाठी कटिकल केअर, मसाज आणि पॉलिश.",
  "svc.s10.opt": "मॅनिक्युअर + पेडिक्युअर — ₹899",
  "svc.s11.name": "HD ब्राइडल मेकअप",
  "svc.s11.desc": "तुमच्या खास दिवसासाठी लाँग-वेअर HD बेस, लॅशेस आणि साडी ड्रेपिंग.",
  "svc.s11.opt": "HD ब्राइडल मेकअप — ₹7,999",
  "svc.s12.name": "पार्टी मेकअप + हेअर",
  "svc.s12.desc": "सॉफ्ट ग्लॅम आणि संध्याकाळभर टिकणारी हेअरस्टाइल.",
  "svc.s12.opt": "पार्टी मेकअप + हेअर — ₹1,999",
  "svc.s13.name": "ब्राइडल हेअर स्टाइलिंग",
  "svc.s13.desc": "ब्रॅड, बन किंवा सॉफ्ट वेव्ह्ज — ट्रायल उपलब्ध.",
  "svc.s13.opt": "ब्राइडल हेअर स्टाइलिंग — ₹2,499",

  "book.eyebrow": "ऑनलाइन बुकिंग",
  "book.title": "दोन मिनिटे. एक ताजीतवानी भेट.",
  "book.lead":
    "सेवा आणि वेळ निवडा. आम्ही WhatsApp वर कन्फर्म करतो. ₹200 UPI ने अ‍ॅडव्हान्स भरा, उर्वरित स्टुडिओमध्ये.",
  "book.formTitle": "अ‍ॅपॉइंटमेंट विनंती",
  "book.badge": "WhatsApp वर पुष्टी",
  "book.name": "पूर्ण नाव",
  "book.namePh": "तुमचे नाव",
  "book.phone": "मोबाइल नंबर",
  "book.phonePh": "10 अंकी मोबाइल नंबर",
  "book.service": "सेवा",
  "book.servicePh": "सेवा निवडा",
  "book.stylist": "स्टायलिस्ट",
  "book.date": "तारीख",
  "book.tuesdayHint": "मंगळवारी सुट्टी",
  "book.time": "वेळ",
  "book.timePh": "वेळ निवडा",
  "book.noSlots": "आज स्लॉट शिल्लक नाहीत — उद्या पहा",
  "book.notes": "नोंद (ऐच्छिक)",
  "book.notesPh": "केसांची लांबी, हवा असलेला स्टाइल, अ‍ॅलर्जी…",
  "book.consent": "या बुकिंगबाबत WhatsApp वर संपर्क साधण्यास माझी संमती आहे.",
  "book.submit": "WhatsApp वर कन्फर्म करा",
  "book.note":
    "यामुळे तुमची विनंती घेऊन WhatsApp उघडेल. कामाच्या वेळेत 15 मिनिटांत उत्तर देतो.",
  "otp.title": "मोबाइल नंबर व्हेरिफाय करा",
  "otp.sub":
    "वरील 10 अंकी मोबाइल नंबर टाका. आम्ही SMS ने 6 अंकी OTP पाठवू. बुकिंगसाठी व्हेरिफिकेशन आवश्यक आहे.",
  "otp.send": "OTP पाठवा",
  "otp.sending": "OTP पाठवत आहे…",
  "otp.note":
    "SMS चार्जेस लागू शकतात. पुढे जाताना तुम्ही व्हेरिफिकेशन कोड मिळण्यास संमती देता.",
  "otp.legal":
    "reCAPTCHA संरक्षण. <a href=\"https://policies.google.com/privacy\" target=\"_blank\" rel=\"noopener\">Privacy Policy</a> आणि <a href=\"https://policies.google.com/terms\" target=\"_blank\" rel=\"noopener\">Terms</a> लागू.",
  "otp.codeLabel": "6 अंकी OTP टाका",
  "otp.codePh": "6 अंकी कोड",
  "otp.verify": "व्हेरिफाय करा",
  "otp.verifying": "व्हेरिफाय करत आहे…",
  "otp.sentTo": "{phone} वर OTP पाठवला",
  "otp.resend": "OTP पुन्हा पाठवा",
  "otp.resendIn": "{seconds} सेकंदांनी पुन्हा पाठवा",
  "otp.change": "नंबर बदला",
  "otp.verified": "मोबाइल नंबर व्हेरिफाय झाला",
  "otp.gate": "बुकिंग सुरू करण्यासाठी वरील मोबाइल नंबर व्हेरिफाय करा.",
  "stylist.any": "कोणताही स्टायलिस्ट",
  "stylist.shruti": "श्रुती — सिनियर स्टायलिस्ट",
  "stylist.aarti": "आरती — कलर स्पेशालिस्ट",
  "stylist.rahul": "राहुल — हेअर आणि बियर्ड",

  "pay.tag": "अ‍ॅडव्हान्स",
  "pay.sub": "अंतिम बिलातून वजा होईल",
  "pay.scan": "कोणत्याही UPI अ‍ॅपने स्कॅन करा",
  "pay.upiLabel": "UPI आयडी",
  "pay.copy": "कॉपी",
  "pay.payBtn": "UPI अ‍ॅपने भरा",
  "pay.apps": "GPay · PhonePe · Paytm · BHIM",
  "pay.step1": "वरील UPI आयडीवर ₹200 भरा.",
  "pay.step2": "पेमेंटचा स्क्रीनशॉट WhatsApp वर पाठवा.",
  "pay.step3": "आम्ही स्लॉट कन्फर्म करतो आणि अ‍ॅडव्हान्स बिलातून वजा करतो.",
  "pay.demo": "डेमो UPI आयडी — खरे पेमेंट घेण्यापूर्वी script.js मध्ये बदला.",

  "success.title": "विनंती पाठवली!",
  "success.text":
    "तुमच्या माहितीसह WhatsApp उघडले आहे. स्लॉट लॉक करण्यासाठी मेसेज पाठवा.",
  "success.whatsapp": "WhatsApp पुन्हा उघडा",
  "success.pay": "₹200 अ‍ॅडव्हान्स भरा",
  "success.calendar": "Google Calendar मध्ये जोडा",
  "success.new": "नवीन बुकिंग",

  "about.eyebrow": "आमची कथा",
  "about.title": "छोटा स्टुडिओ, मोठी ओढ: तुमचे केस.",
  "about.p1":
    "ग्लो & ग्रेसची सुरुवात 2016 मध्ये दोन खुर्च्या आणि एका नियमाने झाली — हेअरकटमध्ये घाई नाही. आज शिर्डीत पाच स्टायलिस्ट केस, त्वचा आणि ब्राइडल लुक सांभाळतात.",
  "about.p2":
    "आम्ही प्रोफेशनल, अमोनिया-फ्री कलर आणि स्वच्छ साधने वापरतो. प्रत्येक अपॉइंटमेंट सल्ल्याने सुरू होते — कारण घरीही पुन्हा साधता येईल असा लुकच सर्वोत्तम.",
  "about.f1": "स्वच्छता प्रथम",
  "about.f1d":
    "प्रत्येक ग्राहकासाठी सॅनिटाइज्ड साधने, ताजे लिनेन आणि सिंगल-यूज ब्लेड.",
  "about.f2": "विश्वासार्ह प्रॉडक्ट्स",
  "about.f2d": "प्रोफेशनल कलर, सल्फेट-फ्री केअर आणि प्रामाणिक सल्ला.",
  "about.f3": "ऐकणारे स्टायलिस्ट",
  "about.f3d": "पाच प्रमाणित स्टायलिस्ट, नियमित ट्रेनिंग आणि विक्रीसाठी दबाव नाही.",
  "about.f4": "पारदर्शक दर",
  "about.f4d": "मेनूवर सुरुवातीचे दर आणि काम सुरू करण्यापूर्वी अंतिम रक्कम.",
  "about.alt": "सलूनची साधने, बाटल्या आणि वनस्पती",
  "stat.years": "वर्षांची सेवा",
  "stat.clients": "आनंदी ग्राहक",
  "stat.rating": "Google रेटिंग",
  "stat.stylists": "प्रमाणित स्टायलिस्ट",

  "gallery.eyebrow": "लुकबुक",
  "gallery.title": "अलीकडचे काम, खरे टेक्सचर.",
  "gallery.lead":
    "तुमच्या पुढील अपॉइंटमेंटसाठी थोडी प्रेरणा. एखादा लुक सेव्ह करा आणि स्टुडिओमध्ये दाखवा.",
  "gallery.1": "सॉफ्ट वेव्ह्ज",
  "gallery.1d": "उबदार ब्लो-ड्राय फिनिश",
  "gallery.2": "क्लासिक बॉब",
  "gallery.2d": "शार्प, कमी मेंटेनन्स कट",
  "gallery.3": "ब्राइडल ब्रॅड",
  "gallery.3d": "फुलं, रिबन आणि सर्व",
  "gallery.4": "बियर्ड स्कल्प्ट",
  "gallery.4d": "स्वच्छ लाइन्स, हॉट-टॉवेल फिनिश",
  "gallery.5": "ग्लास-स्किन ग्लो",
  "gallery.5d": "हायड्रेशन फेशियल",
  "gallery.6": "कलर बार",
  "gallery.6d": "कॉपर, प्लम, कॅरामेल",

  "reviews.eyebrow": "ग्राहकांचे शब्द",
  "reviews.title": "शिर्डीतले (आणि बाहेरचेही) आवडते.",
  "reviews.lead": "खुर्चीवरून आलेले काही अभिप्राय. परवानगीने शेअर केलेले.",
  "reviews.scoreSub": "480+ Google रिव्ह्यू",
  "reviews.google": "Google रिव्ह्यू",
  "reviews.r1":
    "अगदी मी मागितल्यासारखाच हेअरकट — आणि घरी स्टाइल कसा करायचा तेही सांगितले. स्टुडिओ अगदी स्वच्छ आहे.",
  "reviews.r1name": "स्नेहा कुलकर्णी",
  "reviews.r1meta": "हेअरकट · शिर्डी",
  "reviews.r2":
    "पाच तासांच्या कार्यक्रमातही माझा लग्नाचा मेकअप फ्रेश होता. प्रत्येक रुपयाला योग्य.",
  "reviews.r2name": "प्रिया शिंदे",
  "reviews.r2meta": "ब्राइडल मेकअप · नाशिक",
  "reviews.r3":
    "फोनवरून स्लॉट बुक केला, UPI ने अ‍ॅडव्हान्स भरला आणि वाट न पाहता आत गेलो. हेअर स्पा भारी होता.",
  "reviews.r3name": "राहुल मोरे",
  "reviews.r3meta": "हेअर स्पा · शिर्डी",

  "faq.eyebrow": "माहितीसाठी",
  "faq.title": "प्रश्नांची उत्तरे.",
  "faq.lead": "अजून प्रश्न आहे? कॉल करा किंवा मेसेज पाठवा — माणूसच उत्तर देईल.",
  "faq.q1": "ऑनलाइन बुकिंग कशी होते?",
  "faq.a1":
    "फॉर्म भरा, WhatsApp वर पाठवा आणि UPI ने ₹200 अ‍ॅडव्हान्स भरा. कामाच्या वेळेत 15 मिनिटांत स्लॉट कन्फर्म करतो.",
  "faq.q2": "अ‍ॅडव्हान्स बिलातून वजा होतो का?",
  "faq.a2":
    "हो. ₹200 अंतिम बिलातून वजा होतात. उर्वरित रक्कम स्टुडिओमध्ये UPI, कार्ड किंवा रोखीने भरता येते.",
  "faq.q3": "वेळ बदलू किंवा रद्द करू शकतो का?",
  "faq.a3":
    "स्लॉटच्या किमान 4 तास आधी मेसेज करा. तुमचा अ‍ॅडव्हान्स पुढील अपॉइंटमेंटसाठी राखीव राहतो.",
  "faq.q4": "विनाबुकिंग येता येते का?",
  "faq.a4":
    "हो, खुर्ची मोकळी असल्यास. शनिवार-रविवार लवकर भरतात, त्यामुळे ऑनलाइन बुकिंग सुरक्षित.",
  "faq.q5": "ब्राइडल पॅकेजमध्ये काय असते?",
  "faq.a5":
    "ट्रायल, HD मेकअप, हेअर स्टाइलिंग आणि साडी ड्रेपिंग — ₹12,999 पासून. तारीख सांगून कस्टम कोटेशन घ्या.",
  "faq.q6": "कोणते पेमेंट पर्याय आहेत?",
  "faq.a6":
    "UPI (GPay, PhonePe, Paytm), डेबिट/क्रेडिट कार्ड आणि रोख. अ‍ॅडव्हान्स ऑनलाइन, उर्वरित स्टुडिओमध्ये.",

  "contact.eyebrow": "भेट द्या",
  "contact.title": "पिंपळवाडी रोडवर भेटा.",
  "contact.lead":
    "साईबाबा मंदिर पार्किंगपासून दोन मिनिटे. स्ट्रीट पार्किंग उपलब्ध; शनिवार-रविवार अपॉइंटमेंट घ्या.",
  "contact.addressLabel": "पत्ता",
  "contact.address":
    "शॉप 4, साई कॉम्प्लेक्स, पिंपळवाडी रोड, शिर्डी, महाराष्ट्र 423109",
  "contact.phoneLabel": "कॉल किंवा WhatsApp",
  "contact.emailLabel": "ईमेल",
  "contact.social": "स्टुडिओ फॉलो करा",
  "contact.hoursLabel": "स्टुडिओ वेळ",
  "contact.directionsTitle": "सहज सापडेल",
  "contact.directionsText":
    "साई कॉम्प्लेक्स पार्किंगसमोर, पहिला मजला. सोनेरी कमानीचा आरसा शोधा.",
  "contact.directions": "दिशा मिळवा",
  "contact.mapsLabel": "Google Maps मध्ये पत्ता उघडा",
  "contact.walk": "विनाबुकिंग स्वागत",
  "hours.monfri": "सोम, बुध – शुक्र",
  "hours.tue": "मंगळवार",
  "hours.closed": "सुट्टी",
  "hours.weekend": "शनिवार – रविवार",
  "hours.time1": "10:00 AM – 8:30 PM",
  "hours.time2": "9:30 AM – 9:00 PM",

  "footer.tagline": "शिर्डीच्या मनामध्ये हेअर, कलर आणि ब्राइडल स्टुडिओ. 2016 पासून.",
  "footer.explore": "एक्सप्लोर",
  "footer.services": "सेवा",
  "footer.visit": "भेट",
  "footer.hours": "सोम, बुध–शुक्र 10–8:30 · शनि–रवि 9:30–9 · मंगळ सुट्टी",
  "footer.rights": "सर्व हक्क राखीव.",
  "footer.demo":
    "प्रिव्ह्यूसाठी बनवलेली डेमो वेबसाइट. लाइव्ह करण्यापूर्वी नाव, फोन, पत्ता आणि UPI आयडी बदला.",
  "lightbox.close": "चित्र बंद करा",

  "status.open": "आता उघडे · {time} पर्यंत",
  "status.closed": "बंद · {day} {time} ला उघडे",
  "status.closedToday": "बंद · आज {time} ला उघडे",

  "err.name": "कृपया तुमचे नाव टाका.",
  "err.phone": "वैध 10 अंकी मोबाइल नंबर टाका.",
  "err.service": "कृपया सेवा निवडा.",
  "err.date": "कृपया तारीख निवडा.",
  "err.datePast": "आज किंवा पुढील तारीख निवडा.",
  "err.tuesday": "मंगळवार साप्ताहिक सुट्टी आहे. दुसरा दिवस निवडा.",
  "err.dateRange": "बुकिंग 60 दिवसांपर्यंत उपलब्ध आहे.",
  "err.time": "कृपया वेळ निवडा.",
  "err.timePast": "वेळ झाली आहे. नंतरची वेळ निवडा.",
  "err.consent": "कृपया संमतीचा बॉक्स टिक करा.",
  "err.otpRequired": "बुकिंगपूर्वी कृपया मोबाइल नंबर OTP ने व्हेरिफाय करा.",
  "err.otpCode": "मोबाइलवर पाठवलेला 6 अंकी OTP टाका.",
  "err.otpInvalid": "OTP चूक आहे. कृपया SMS तपासून पुन्हा प्रयत्न करा.",
  "err.otpExpired": "OTP ची मुदत संपली आहे. कृपया नवीन OTP पाठवा.",
  "err.otpTooMany": "खूप प्रयत्न झाले. काही मिनिटांनी पुन्हा प्रयत्न करा.",
  "err.otpQuota": "सध्या SMS मर्यादा संपली आहे. नंतर प्रयत्न करा किंवा WhatsApp वर संपर्क करा.",
  "err.otpNotEnabled": "फोन OTP अजून सुरू नाही. कृपया सध्या WhatsApp वर बुकिंग करा.",
  "err.otpDomain": "या वेबसाइट पत्त्यावर OTP अजून उपलब्ध नाही. कृपया सध्या WhatsApp वर बुकिंग करा.",
  "err.otpCaptcha": "व्हेरिफिकेशन तपासणी अयशस्वी झाली. कृपया पेज रिफ्रेश करून पुन्हा प्रयत्न करा.",
  "err.otpUnavailable": "OTP सेवा लोड झाली नाही. इंटरनेट कनेक्शन तपासून पुन्हा प्रयत्न करा.",
  "err.otpFailed": "OTP प्रक्रिया पूर्ण झाली नाही. कृपया पुन्हा प्रयत्न करा किंवा WhatsApp वर संपर्क करा.",
  "err.network": "इंटरनेट कनेक्शन तपासा आणि पुन्हा प्रयत्न करा.",

  "summary.name": "नाव",
  "summary.service": "सेवा",
  "summary.date": "तारीख",
  "summary.time": "वेळ",
  "summary.stylist": "स्टायलिस्ट",
  "summary.advance": "अ‍ॅडव्हान्स",

  "toast.copied": "UPI आयडी कॉपी झाली",
  "toast.service": "सेवा निवडली — फॉर्म पूर्ण करा",
  "toast.lang": "भाषा बदलली",
  "toast.otpVerified": "मोबाइल नंबर व्हेरिफाय झाला",

  "meta.title": "ग्लो & ग्रेस हेअर स्टुडिओ — शिर्डीत हेअरकट, कलर आणि ब्राइडल",
  "meta.desc":
    "शिर्डीतील ग्लो & ग्रेस हेअर स्टुडिओ — अचूक हेअरकट, अमोनिया-फ्री कलर, हेअर स्पा आणि ब्राइडल मेकअप. WhatsApp वर ऑनलाइन बुक करा आणि ₹200 अ‍ॅडव्हान्स UPI ने भरा.",
};

/* English strings used by scripts (not present as static HTML) */
const EN_EXTRA = {
  "menu.open": "Open menu",
  "menu.close": "Close menu",
  "lang.switch": "Switch language",
  "status.open": "Open now · until {time}",
  "status.closed": "Closed · opens {day} {time}",
  "status.closedToday": "Closed · opens today {time}",
  "book.timePh": "Select a time",
  "book.noSlots": "No slots left today — try tomorrow",
  "book.tuesdayHint": "Closed on Tuesdays",
  "err.name": "Please enter your name.",
  "err.phone": "Enter a valid 10-digit mobile number.",
  "err.service": "Please choose a service.",
  "err.date": "Please choose a date.",
  "err.datePast": "Please choose today or a future date.",
  "err.tuesday": "Tuesday is our weekly off. Please pick another day.",
  "err.dateRange": "Bookings open up to 60 days ahead.",
  "err.time": "Please choose a time.",
  "err.timePast": "That slot has passed. Pick a later time.",
  "err.consent": "Please tick the consent box.",
  "otp.send": "Send OTP",
  "otp.sending": "Sending OTP…",
  "otp.verify": "Verify",
  "otp.verifying": "Verifying…",
  "otp.sentTo": "OTP sent to {phone}",
  "otp.resend": "Resend OTP",
  "otp.resendIn": "Resend in {seconds}s",
  "err.otpRequired": "Verify your mobile number with OTP before booking.",
  "err.otpCode": "Enter the 6-digit OTP sent to your mobile.",
  "err.otpInvalid": "That OTP is incorrect. Check the SMS and try again.",
  "err.otpExpired": "This OTP has expired. Please resend a new OTP.",
  "err.otpTooMany": "Too many attempts. Please wait a few minutes and try again.",
  "err.otpQuota": "SMS limit reached right now. Try again later or message us on WhatsApp.",
  "err.otpNotEnabled": "Phone OTP is not enabled yet. Please book on WhatsApp for now.",
  "err.otpDomain": "OTP is not allowed on this website address yet. Please book on WhatsApp for now.",
  "err.otpCaptcha": "Verification check failed. Please refresh the page and try again.",
  "err.otpUnavailable":
    "Could not load the OTP service. Check your internet connection and try again.",
  "err.otpFailed": "OTP failed. Please try again or message us on WhatsApp.",
  "err.network": "Check your internet connection and try again.",
  "summary.name": "Name",
  "summary.service": "Service",
  "summary.date": "Date",
  "summary.time": "Time",
  "summary.stylist": "Stylist",
  "summary.advance": "Advance",
  "toast.copied": "UPI ID copied",
  "toast.service": "Service selected — finish the form",
  "toast.lang": "Language switched",
  "toast.otpVerified": "Mobile number verified",
  "pay.demo": "Demo UPI ID — replace it in script.js before taking real payments.",
};

/* ------------------------- state & elements ------------------------- */

let currentLang = "en";
let lastBooking = null;
let toastTimer = null;
let menuIsOpen = false;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

const els = {
  header: $("#siteHeader"),
  menuBtn: $("#menuBtn"),
  mobileMenu: $("#mobileMenu"),
  langToggle: $("#langToggle"),
  langLabel: $(".lang-label"),
  demoBanner: $("#demoBanner"),
  demoClose: $("#demoClose"),
  form: $("#bookingForm"),
  success: $("#bookingSuccess"),
  name: $("#name"),
  phone: $("#phone"),
  service: $("#service"),
  stylist: $("#stylist"),
  date: $("#date"),
  time: $("#time"),
  notes: $("#notes"),
  consent: $("#consent"),
  submit: $("#submitBtn"),
  waAgain: $("#waAgain"),
  calendarLink: $("#calendarLink"),
  newBooking: $("#newBooking"),
  payDemo: $("#payDemo"),
  upiQr: $("#upiQr"),
  upiIdText: $("#upiIdText"),
  copyUpi: $("#copyUpi"),
  upiPayBtn: $("#upiPayBtn"),
  toast: $("#toast"),
  toTop: $("#toTop"),
  lightbox: $("#lightbox"),
  lightboxImg: $("#lightboxImg"),
  lightboxCaption: $("#lightboxCaption"),
  lightboxClose: $("#lightboxClose"),
  year: $("#year"),
  bookingCard: $(".booking-card"),
  otpPanel: $("#otpPanel"),
  otpSendRow: $("#otpSendRow"),
  otpConfirmRow: $("#otpConfirmRow"),
  otpVerifiedRow: $("#otpVerifiedRow"),
  sendOtpBtn: $("#sendOtpBtn"),
  sendOtpLabel: $("#sendOtpLabel"),
  otpCode: $("#otpCode"),
  verifyOtpBtn: $("#verifyOtpBtn"),
  verifyOtpLabel: $("#verifyOtpLabel"),
  resendOtpBtn: $("#resendOtpBtn"),
  resendOtpLabel: $("#resendOtpLabel"),
  changePhoneBtn: $("#changePhoneBtn"),
  changeVerifiedBtn: $("#changeVerifiedBtn"),
  otpSentTo: $("#otpSentTo"),
  otpVerifiedPhone: $("#otpVerifiedPhone"),
  bookingGateNote: $("#bookingGateNote"),
};

const defaultTitle = document.title;
const metaDescription = $('meta[name="description"]');
const defaultDescription = metaDescription ? metaDescription.content : "";

const staticTextNodes = $$("[data-i18n]").map((el) => ({
  el,
  key: el.dataset.i18n,
  html: el.innerHTML,
}));
const staticPlaceholders = $$("[data-i18n-ph]").map((el) => ({
  el,
  key: el.dataset.i18nPh,
  value: el.getAttribute("placeholder") || "",
}));
const staticAria = $$("[data-i18n-aria]").map((el) => ({
  el,
  key: el.dataset.i18nAria,
  value: el.getAttribute("aria-label") || "",
}));
const staticAlts = $$("[data-i18n-alt]").map((el) => ({
  el,
  key: el.dataset.i18nAlt,
  value: el.getAttribute("alt") || "",
}));

/* ------------------------- helpers ------------------------- */

const pad2 = (n) => String(n).padStart(2, "0");
const reduceMotion = () =>
  window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function t(key, vars = {}) {
  const table = currentLang === "mr" ? MR : EN_EXTRA;
  let text = table[key] || EN_EXTRA[key] || key;
  Object.keys(vars).forEach((name) => {
    text = text.split(`{${name}}`).join(String(vars[name]));
  });
  return text;
}

function safeGet(storage, key) {
  try {
    return storage.getItem(key);
  } catch (err) {
    return null;
  }
}

function safeSet(storage, key, value) {
  try {
    storage.setItem(key, value);
  } catch (err) {
    /* storage can be unavailable in private modes */
  }
}

function getIST(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: IST,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const map = {};
    parts.forEach((part) => {
      if (part.type !== "literal") map[part.type] = part.value;
    });
    const weekdayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    let hour = parseInt(map.hour, 10);
    if (hour === 24) hour = 0;
    return {
      y: parseInt(map.year, 10),
      m: parseInt(map.month, 10),
      d: parseInt(map.day, 10),
      wd: weekdayMap[map.weekday],
      minutes: hour * 60 + parseInt(map.minute, 10),
    };
  } catch (err) {
    // Fallback for very old engines without timezone support.
    const now = date;
    return {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate(),
      wd: now.getDay(),
      minutes: now.getHours() * 60 + now.getMinutes(),
    };
  }
}

function todayISO() {
  const p = getIST();
  return `${p.y}-${pad2(p.m)}-${pad2(p.d)}`;
}

function addDaysISO(iso, days) {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

function weekdayISO(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).getUTCDay();
}

function maxDateISO() {
  return addDaysISO(todayISO(), 60);
}

function formatDate(iso, lang = currentLang) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  try {
    return new Intl.DateTimeFormat(lang === "mr" ? "mr-IN" : "en-IN", {
      timeZone: IST,
      weekday: "long",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(Date.UTC(y, m - 1, d, 12)));
  } catch (err) {
    return iso;
  }
}

function minutesToHHMM(minutes) {
  return `${pad2(Math.floor(minutes / 60))}:${pad2(minutes % 60)}`;
}

function timeLabel(hhmm) {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 || 12;
  return `${hour}:${pad2(m)} ${suffix}`;
}

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function cleanPhone(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

function formatPhone(digits) {
  if (!digits) return "";
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

function buildUpiUri() {
  return (
    "upi://pay?pa=" +
    encodeURIComponent(SALON.upiId) +
    "&pn=" +
    encodeURIComponent(SALON.upiName) +
    "&am=" +
    encodeURIComponent(String(SALON.advance)) +
    "&cu=INR&tn=" +
    encodeURIComponent("Advance booking")
  );
}

function whatsappLink(text = "") {
  const base = `https://wa.me/${SALON.whatsapp}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

/* ------------------------- opening hours ------------------------- */

// Sunday 0 … Saturday 6. Tuesday is the weekly off.
const HOURS = {
  0: [570, 1260], // 9:30 AM – 9:00 PM
  1: [600, 1230], // 10:00 AM – 8:30 PM
  2: null,
  3: [600, 1230],
  4: [600, 1230],
  5: [600, 1230],
  6: [570, 1260],
};

function getOpenInfo() {
  const now = getIST();
  const today = HOURS[now.wd];
  if (today && now.minutes >= today[0] && now.minutes < today[1]) {
    return { open: true, close: today[1] };
  }
  let day = now.wd;
  let start = null;
  if (today && now.minutes < today[0]) {
    start = today[0];
  } else {
    for (let step = 1; step <= 7; step += 1) {
      const candidate = (now.wd + step) % 7;
      if (HOURS[candidate]) {
        day = candidate;
        start = HOURS[candidate][0];
        break;
      }
    }
  }
  if (start === null) start = 600;
  return { open: false, day, start };
}

function updateStatus() {
  const info = getOpenInfo();
  let text;
  if (info.open) {
    text = t("status.open", { time: timeLabel(minutesToHHMM(info.close)) });
  } else if (info.day === getIST().wd) {
    text = t("status.closedToday", { time: timeLabel(minutesToHHMM(info.start)) });
  } else {
    text = t("status.closed", {
      day: DAY_NAMES[currentLang][info.day],
      time: timeLabel(minutesToHHMM(info.start)),
    });
  }
  $$(".js-open-status").forEach((el) => {
    el.textContent = text;
  });
  document.body.dataset.open = info.open ? "true" : "false";
}

/* ------------------------- language ------------------------- */

function applyLanguage(lang) {
  currentLang = lang === "mr" ? "mr" : "en";
  safeSet(localStorage, "gg-lang", currentLang);
  document.documentElement.lang = currentLang;

  staticTextNodes.forEach(({ el, key, html }) => {
    const translated = currentLang === "mr" ? MR[key] : null;
    el.innerHTML = translated != null ? translated : html;
  });

  staticPlaceholders.forEach(({ el, key, value }) => {
    const translated = currentLang === "mr" ? MR[key] : null;
    el.setAttribute("placeholder", translated != null ? translated : value);
  });

  staticAria.forEach(({ el, key, value }) => {
    const translated = currentLang === "mr" ? MR[key] : null;
    el.setAttribute("aria-label", translated != null ? translated : value);
  });

  staticAlts.forEach(({ el, key, value }) => {
    const translated = currentLang === "mr" ? MR[key] : null;
    el.setAttribute("alt", translated != null ? translated : value);
  });

  document.title = currentLang === "mr" ? MR["meta.title"] : defaultTitle;
  if (metaDescription) {
    metaDescription.content = currentLang === "mr" ? MR["meta.desc"] : defaultDescription;
  }
  const ogTitle = $('meta[property="og:title"]');
  if (ogTitle) ogTitle.setAttribute("content", document.title);
  const ogDesc = $('meta[property="og:description"]');
  if (ogDesc) {
    ogDesc.setAttribute(
      "content",
      currentLang === "mr"
        ? MR["meta.desc"]
        : "Precision cuts, rich colour and bridal looks in Shirdi. Book online, pay the advance by UPI."
    );
  }

  if (els.langLabel) els.langLabel.textContent = currentLang === "mr" ? "English" : "मराठी";
  if (els.langToggle) els.langToggle.setAttribute("aria-label", t("lang.switch"));

  updateMenuLabel();
  updateStatus();
  updateSlots({ preserve: true });
  updateBookingArtifacts();
  updatePayDemo();
  if (fbAuth) fbAuth.languageCode = currentLang === "mr" ? "mr" : "en";
  renderOtpUI();
}

function updatePayDemo() {
  if (!els.payDemo) return;
  els.payDemo.textContent = SALON.demoMode ? t("pay.demo") : "";
  els.payDemo.hidden = !SALON.demoMode;
}

/* ------------------------- toast & clipboard ------------------------- */

function showToast(message) {
  if (!els.toast) return;
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2600);
}

function fallbackCopy(text) {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    document.execCommand("copy");
  } catch (err) {
    /* ignore */
  }
  area.remove();
}

function copyText(text, successMessage) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard
      .writeText(text)
      .then(() => showToast(successMessage))
      .catch(() => {
        fallbackCopy(text);
        showToast(successMessage);
      });
  } else {
    fallbackCopy(text);
    showToast(successMessage);
  }
}

/* ------------------------- salon links & QR ------------------------- */

function syncSalonDetails() {
  const phoneHref = `tel:${SALON.phone.replace(/[^\d+]/g, "")}`;
  $$('a[href^="tel:"]').forEach((link) => {
    link.setAttribute("href", phoneHref);
    // Never overwrite translated action labels such as "Call" in the mobile bar.
    const span = link.querySelector("span:not([data-i18n])");
    if (span) {
      span.textContent = SALON.phoneDisplay;
    } else if (!link.querySelector("span")) {
      link.textContent = SALON.phoneDisplay;
    }
  });

  $$('a[href^="mailto:"]').forEach((link) => {
    link.setAttribute("href", `mailto:${SALON.email}`);
    link.textContent = SALON.email;
  });

  $$('a[href*="wa.me/"]').forEach((link) => {
    link.setAttribute("href", whatsappLink(""));
  });

  $$('a[href*="instagram.com"]').forEach((link) => {
    link.setAttribute("href", SALON.instagram);
    const span = link.querySelector("span");
    if (span) span.textContent = SALON.instagramHandle;
    else link.textContent = SALON.instagramHandle;
  });

  $$('a[href*="google.com/maps"]').forEach((link) => {
    link.setAttribute("href", SALON.mapsUrl);
  });

  if (els.upiIdText) els.upiIdText.textContent = SALON.upiId;
  if (els.upiPayBtn) els.upiPayBtn.setAttribute("href", buildUpiUri());
}

function renderQr() {
  if (!els.upiQr) return;
  const uri = buildUpiUri();
  try {
    if (typeof qrcode !== "function") throw new Error("QR library missing");
    const qr = qrcode(0, "M");
    qr.addData(uri);
    qr.make();
    els.upiQr.innerHTML = qr.createSvgTag({
      cellSize: 6,
      margin: 3,
      scalable: true,
      alt: { text: "UPI QR code for ₹" + SALON.advance + " advance" },
    });
  } catch (err) {
    els.upiQr.innerHTML =
      '<p class="qr-fallback">UPI<br><strong>' +
      SALON.upiId.replace(/</g, "&lt;") +
      "</strong></p>";
  }
}

/* ------------------------- date & slots ------------------------- */

function getDefaultBookingDate() {
  let iso = todayISO();
  const now = getIST();
  if (now.wd === 2 || now.minutes >= 19 * 60) iso = addDaysISO(iso, 1);
  for (let i = 0; i < 8 && weekdayISO(iso) === 2; i += 1) {
    iso = addDaysISO(iso, 1);
  }
  return iso;
}

function updateDateLimits() {
  if (!els.date) return;
  els.date.min = todayISO();
  els.date.max = maxDateISO();
  if (!els.date.value) els.date.value = getDefaultBookingDate();
}

function updateSlots({ preserve = true } = {}) {
  if (!els.time) return;
  const selectedDate = els.date ? els.date.value : "";
  const previous = preserve ? els.time.value : "";
  els.time.innerHTML = "";

  const placeholder = document.createElement("option");
  placeholder.value = "";
  els.time.appendChild(placeholder);

  if (!selectedDate) {
    placeholder.textContent = t("book.timePh");
    els.time.disabled = true;
    return;
  }

  if (weekdayISO(selectedDate) === 2) {
    placeholder.textContent = t("book.tuesdayHint");
    els.time.disabled = true;
    return;
  }

  const now = getIST();
  const isToday = selectedDate === todayISO();
  const slots = [];
  for (let minutes = 10 * 60; minutes <= 19 * 60; minutes += 45) {
    if (isToday && minutes < now.minutes + 60) continue;
    slots.push(minutes);
  }

  if (!slots.length) {
    placeholder.textContent = t("book.noSlots");
    els.time.disabled = true;
    return;
  }

  placeholder.textContent = t("book.timePh");
  slots.forEach((minutes) => {
    const value = minutesToHHMM(minutes);
    const option = document.createElement("option");
    option.value = value;
    option.textContent = timeLabel(value);
    els.time.appendChild(option);
  });
  els.time.disabled = false;
  if (previous && slots.some((minutes) => minutesToHHMM(minutes) === previous)) {
    els.time.value = previous;
  }
}

/* ------------------------- phone OTP login ------------------------- */

const FIREBASE_SDK_BASE = "https://www.gstatic.com/firebasejs/11.10.0";
const OTP_RESEND_SECONDS = 30;

let fbAuth = null;
let fbAuthApi = null;
let fbAuthPromise = null;

const otp = {
  user: null,
  confirmation: null,
  sentPhone: "",
  sending: false,
  verifying: false,
  resendUntil: 0,
  resendTimer: null,
  errorKey: "",
  recaptcha: null,
};

function getFirebaseConfig() {
  const config = window.SALON_FIREBASE_CONFIG;
  if (!config || typeof config !== "object") return null;
  if (!config.apiKey || !config.authDomain || !config.projectId) return null;
  return config;
}

async function getAuthInstance() {
  if (fbAuth) return fbAuth;
  const config = getFirebaseConfig();
  if (!config) {
    const err = new Error("Firebase config missing");
    err.code = "auth/config-missing";
    throw err;
  }
  if (!fbAuthPromise) {
    fbAuthPromise = Promise.all([
      import(`${FIREBASE_SDK_BASE}/firebase-app.js`),
      import(`${FIREBASE_SDK_BASE}/firebase-auth.js`),
    ])
      .then(([appMod, authMod]) => {
        const app = appMod.getApps().some((item) => item.name === "salon-auth")
          ? appMod.getApp("salon-auth")
          : appMod.initializeApp(config, "salon-auth");
        const auth = authMod.getAuth(app);
        if (config.emulatorUrl) {
          authMod.connectAuthEmulator(auth, config.emulatorUrl, { disableWarnings: true });
        }
        auth.languageCode = currentLang === "mr" ? "mr" : "en";
        fbAuthApi = authMod;
        fbAuth = auth;
        authMod.onAuthStateChanged(auth, (user) => handleAuthUser(user));
        return auth;
      })
      .catch((err) => {
        fbAuthPromise = null;
        if (err && !err.code) {
          const wrapped = new Error("Could not load Firebase SDK");
          wrapped.code = "auth/sdk-load-failed";
          throw wrapped;
        }
        throw err;
      });
  }
  return fbAuthPromise;
}

function getVerifiedPhone() {
  const user = (fbAuth && fbAuth.currentUser) || otp.user;
  return user && user.phoneNumber ? cleanPhone(user.phoneNumber) : "";
}

function isFormPhoneVerified() {
  const verified = getVerifiedPhone();
  return Boolean(verified) && verified === cleanPhone(els.phone ? els.phone.value : "");
}

function mapOtpErrorKey(err) {
  const code = err && err.code ? String(err.code) : "";
  const keys = {
    "auth/invalid-phone-number": "err.phone",
    "auth/missing-phone-number": "err.phone",
    "auth/invalid-verification-code": "err.otpInvalid",
    "auth/missing-verification-code": "err.otpCode",
    "auth/code-expired": "err.otpExpired",
    "auth/invalid-verification-id": "err.otpExpired",
    "auth/session-expired": "err.otpExpired",
    "auth/too-many-requests": "err.otpTooMany",
    "auth/quota-exceeded": "err.otpQuota",
    "auth/operation-not-allowed": "err.otpNotEnabled",
    "auth/configuration-not-found": "err.otpNotEnabled",
    "auth/billing-not-enabled": "err.otpNotEnabled",
    "auth/admin-restricted-operation": "err.otpNotEnabled",
    "auth/unauthorized-domain": "err.otpDomain",
    "auth/captcha-check-failed": "err.otpCaptcha",
    "auth/missing-recaptcha-token": "err.otpCaptcha",
    "auth/invalid-app-credential": "err.otpCaptcha",
    "auth/missing-app-credential": "err.otpCaptcha",
    "auth/app-not-authorized": "err.otpCaptcha",
    "auth/invalid-api-key": "err.otpCaptcha",
    "auth/argument-error": "err.otpCaptcha",
    "auth/network-request-failed": "err.network",
    "auth/sdk-load-failed": "err.otpUnavailable",
    "auth/config-missing": "err.otpUnavailable",
  };
  return keys[code] || "err.otpFailed";
}

function refreshOtpError() {
  const error = document.getElementById("err-otp");
  if (error) {
    if (otp.errorKey) {
      error.textContent = t(otp.errorKey);
      error.classList.add("show");
    } else {
      error.textContent = "";
      error.classList.remove("show");
    }
  }
  if (els.otpCode) els.otpCode.classList.toggle("is-invalid", Boolean(otp.errorKey));
}

function markOtpError(key) {
  otp.errorKey = key || "";
  refreshOtpError();
}

function clearOtpError() {
  otp.errorKey = "";
  refreshOtpError();
}

function stopResendTimer() {
  if (otp.resendTimer) {
    window.clearInterval(otp.resendTimer);
    otp.resendTimer = null;
  }
}

function startResendTimer() {
  stopResendTimer();
  otp.resendTimer = window.setInterval(() => {
    if (Date.now() >= otp.resendUntil) {
      otp.resendUntil = 0;
      stopResendTimer();
    }
    if (otp.confirmation) renderOtpUI();
  }, 500);
}

function clearRecaptcha() {
  if (otp.recaptcha) {
    try {
      otp.recaptcha.clear();
    } catch (err) {
      /* recaptcha may already be gone */
    }
    otp.recaptcha = null;
  }
  const holder = document.getElementById("recaptcha-container");
  if (holder) holder.innerHTML = "";
}

function clearPendingOtp() {
  otp.sentPhone = "";
  otp.confirmation = null;
  otp.resendUntil = 0;
  stopResendTimer();
  if (els.otpCode) els.otpCode.value = "";
  clearRecaptcha();
}

function createRecaptchaVerifier() {
  clearRecaptcha();
  if (!fbAuth || !fbAuthApi) {
    const err = new Error("Auth not ready");
    err.code = "auth/sdk-load-failed";
    throw err;
  }
  otp.recaptcha = new fbAuthApi.RecaptchaVerifier(fbAuth, "recaptcha-container", {
    size: "invisible",
  });
  return otp.recaptcha;
}

function renderOtpUI() {
  const panel = els.otpPanel;
  if (!panel) return;

  const verifiedPhone = getVerifiedPhone();
  const formPhone = cleanPhone(els.phone ? els.phone.value : "");
  const verified = Boolean(verifiedPhone) && verifiedPhone === formPhone;
  const sent =
    !verified &&
    Boolean(otp.confirmation) &&
    Boolean(otp.sentPhone) &&
    otp.sentPhone === formPhone;
  const state = verified ? "verified" : sent ? "sent" : "idle";

  panel.dataset.state = state;
  if (els.otpSendRow) els.otpSendRow.hidden = state !== "idle";
  if (els.otpConfirmRow) els.otpConfirmRow.hidden = state !== "sent";
  if (els.otpVerifiedRow) els.otpVerifiedRow.hidden = state !== "verified";

  const busy = otp.sending || otp.verifying;
  if (els.phone) {
    els.phone.readOnly = verified || busy;
    els.phone.classList.toggle("is-verified", verified);
  }

  if (els.sendOtpLabel) {
    els.sendOtpLabel.textContent = t(otp.sending ? "otp.sending" : "otp.send");
  }
  if (els.sendOtpBtn) {
    els.sendOtpBtn.disabled = otp.sending;
    els.sendOtpBtn.setAttribute("aria-busy", otp.sending ? "true" : "false");
  }

  const remaining = Math.max(0, Math.ceil((otp.resendUntil - Date.now()) / 1000));
  if (els.verifyOtpBtn) {
    els.verifyOtpBtn.disabled = otp.sending || otp.verifying;
    els.verifyOtpBtn.setAttribute("aria-busy", otp.verifying ? "true" : "false");
  }
  if (els.verifyOtpLabel) {
    els.verifyOtpLabel.textContent = t(otp.verifying ? "otp.verifying" : "otp.verify");
  }
  if (els.otpCode) els.otpCode.disabled = otp.sending || otp.verifying;
  if (els.resendOtpBtn) {
    els.resendOtpBtn.disabled = otp.sending || otp.verifying || remaining > 0;
  }
  if (els.resendOtpLabel) {
    let labelKey = "otp.resend";
    if (otp.sending) labelKey = "otp.sending";
    else if (remaining > 0) labelKey = "otp.resendIn";
    els.resendOtpLabel.textContent =
      labelKey === "otp.resendIn" ? t(labelKey, { seconds: remaining }) : t(labelKey);
  }
  if (els.changePhoneBtn) els.changePhoneBtn.disabled = busy;
  if (els.changeVerifiedBtn) els.changeVerifiedBtn.disabled = busy;

  if (els.otpSentTo) {
    els.otpSentTo.textContent =
      state === "sent" ? t("otp.sentTo", { phone: formatPhone(otp.sentPhone) }) : "";
  }
  if (els.otpVerifiedPhone) {
    els.otpVerifiedPhone.textContent = state === "verified" ? formatPhone(formPhone) : "";
  }

  refreshOtpError();

  if (els.submit) els.submit.disabled = !verified;
  if (els.bookingGateNote) els.bookingGateNote.hidden = verified;
}

function handleAuthUser(user) {
  otp.user = user || null;
  const verified = getVerifiedPhone();
  if (verified) {
    const typed = cleanPhone(els.phone ? els.phone.value : "");
    if (!typed || typed === verified) {
      if (els.phone) els.phone.value = verified;
      clearPendingOtp();
      clearOtpError();
      clearError("phone");
    }
  }
  renderOtpUI();
}

async function sendOtp() {
  if (otp.sending || otp.verifying) return;
  clearError("phone");
  clearOtpError();
  const phone = cleanPhone(els.phone ? els.phone.value : "");
  if (!/^[6-9]\d{9}$/.test(phone)) {
    markError("phone", "err.phone");
    if (els.phone) els.phone.focus();
    return;
  }
  if (isFormPhoneVerified()) {
    renderOtpUI();
    return;
  }
  if (otp.sentPhone && otp.sentPhone !== phone) clearPendingOtp();
  otp.sending = true;
  renderOtpUI();
  try {
    const auth = await getAuthInstance();
    if (isFormPhoneVerified()) {
      otp.sending = false;
      clearRecaptcha();
      renderOtpUI();
      return;
    }
    auth.languageCode = currentLang === "mr" ? "mr" : "en";
    const verifier = createRecaptchaVerifier();
    const confirmation = await fbAuthApi.signInWithPhoneNumber(auth, `+91${phone}`, verifier);
    otp.sending = false;
    if (isFormPhoneVerified()) {
      clearPendingOtp();
      renderOtpUI();
      return;
    }
    if (cleanPhone(els.phone ? els.phone.value : "") !== phone) {
      clearRecaptcha();
      renderOtpUI();
      return;
    }
    otp.confirmation = confirmation;
    otp.sentPhone = phone;
    otp.resendUntil = Date.now() + OTP_RESEND_SECONDS * 1000;
    clearOtpError();
    if (els.otpCode) els.otpCode.value = "";
    startResendTimer();
    renderOtpUI();
    if (els.otpCode) els.otpCode.focus();
  } catch (err) {
    otp.sending = false;
    clearRecaptcha();
    if (isFormPhoneVerified()) {
      clearOtpError();
      renderOtpUI();
      return;
    }
    console.warn("Salon OTP send failed:", (err && err.code) || err);
    markOtpError(mapOtpErrorKey(err));
    renderOtpUI();
  }
}

async function verifyOtp() {
  if (otp.verifying || otp.sending) return;
  if (!otp.confirmation || !otp.sentPhone) {
    renderOtpUI();
    return;
  }
  const code = (els.otpCode ? els.otpCode.value : "").replace(/\D/g, "");
  if (els.otpCode) els.otpCode.value = code;
  if (!/^\d{6}$/.test(code)) {
    markOtpError("err.otpCode");
    if (els.otpCode) els.otpCode.focus();
    return;
  }
  otp.verifying = true;
  clearOtpError();
  renderOtpUI();
  try {
    const result = await otp.confirmation.confirm(code);
    otp.verifying = false;
    otp.user = (result && result.user) || (fbAuth && fbAuth.currentUser) || null;
    const verified = getVerifiedPhone();
    if (verified && els.phone) els.phone.value = verified;
    clearPendingOtp();
    clearOtpError();
    clearError("phone");
    renderOtpUI();
    showToast(t("toast.otpVerified"));
  } catch (err) {
    otp.verifying = false;
    console.warn("Salon OTP verify failed:", (err && err.code) || err);
    markOtpError(mapOtpErrorKey(err));
    renderOtpUI();
    if (els.otpCode && otp.errorKey === "err.otpInvalid") {
      els.otpCode.focus();
      if (typeof els.otpCode.select === "function") els.otpCode.select();
    }
  }
}

async function handleChangePhone() {
  if (otp.sending || otp.verifying) return;
  clearOtpError();
  clearError("phone");
  const verified = getVerifiedPhone();
  if (verified && fbAuth && fbAuthApi) {
    try {
      await fbAuthApi.signOut(fbAuth);
    } catch (err) {
      console.warn("Salon OTP sign-out failed:", (err && err.code) || err);
      markOtpError("err.otpFailed");
      renderOtpUI();
      return;
    }
    otp.user = null;
  }
  clearPendingOtp();
  renderOtpUI();
  if (els.phone) {
    els.phone.focus();
    if (typeof els.phone.select === "function") els.phone.select();
  }
}

function handlePhoneInput() {
  clearError("phone");
  if (otp.sending || otp.verifying) return;
  const phone = cleanPhone(els.phone ? els.phone.value : "");
  if (otp.confirmation && otp.sentPhone !== phone) {
    clearPendingOtp();
    clearOtpError();
  } else if (otp.errorKey) {
    clearOtpError();
  }
  renderOtpUI();
}

function handleOtpInput() {
  if (!els.otpCode) return;
  const digits = els.otpCode.value.replace(/\D/g, "").slice(0, 6);
  if (els.otpCode.value !== digits) els.otpCode.value = digits;
  if (otp.errorKey) clearOtpError();
}

function initOtpAuth() {
  if (!els.form || !els.otpPanel) return;
  if (els.sendOtpBtn) els.sendOtpBtn.addEventListener("click", sendOtp);
  if (els.resendOtpBtn) els.resendOtpBtn.addEventListener("click", sendOtp);
  if (els.verifyOtpBtn) els.verifyOtpBtn.addEventListener("click", verifyOtp);
  if (els.changePhoneBtn) els.changePhoneBtn.addEventListener("click", handleChangePhone);
  if (els.changeVerifiedBtn) els.changeVerifiedBtn.addEventListener("click", handleChangePhone);
  if (els.otpCode) {
    els.otpCode.addEventListener("input", handleOtpInput);
    els.otpCode.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        verifyOtp();
      }
    });
  }
  if (els.phone) els.phone.addEventListener("input", handlePhoneInput);
  renderOtpUI();

  const preload = () => {
    getAuthInstance()
      .then(() => renderOtpUI())
      .catch((err) => {
        console.warn("Salon OTP SDK preload failed:", (err && err.code) || err);
      });
  };
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(preload, { timeout: 1800 });
  } else {
    window.setTimeout(preload, 600);
  }
}

/* ------------------------- booking logic ------------------------- */

function optionText(select, value) {
  if (!select) return value || "";
  const found = Array.from(select.options).find((option) => option.value === value);
  return found ? found.textContent.trim() : value || "";
}

function buildMessage(booking) {
  const serviceText = optionText(els.service, booking.service);
  const stylistText = optionText(els.stylist, booking.stylist);
  const dateText = formatDate(booking.date);
  const timeText = timeLabel(booking.time);
  const phoneText = formatPhone(booking.phone);
  const notes = booking.notes ? booking.notes.trim() : "";

  if (currentLang === "mr") {
    const lines = [
      "नमस्कार ग्लो & ग्रेस! ✨",
      "मला अ‍ॅपॉइंटमेंट बुक करायची आहे.",
      "",
      `नाव: ${booking.name}`,
      `फोन: ${phoneText}`,
      `सेवा: ${serviceText}`,
      `स्टायलिस्ट: ${stylistText}`,
      `तारीख: ${dateText}`,
      `वेळ: ${timeText}`,
    ];
    if (notes) lines.push(`नोंद: ${notes}`);
    lines.push("", `अ‍ॅडव्हान्स: ₹${SALON.advance} UPI ने`);
    return lines.join("\n");
  }

  const lines = [
    "Hello Glow & Grace! ✨",
    "I'd like to book an appointment.",
    "",
    `Name: ${booking.name}`,
    `Phone: ${phoneText}`,
    `Service: ${serviceText}`,
    `Stylist: ${stylistText}`,
    `Date: ${dateText}`,
    `Time: ${timeText}`,
  ];
  if (notes) lines.push(`Notes: ${notes}`);
  lines.push("", `Advance: ₹${SALON.advance} via UPI`);
  return lines.join("\n");
}

function buildCalendarUrl(booking) {
  const [y, m, d] = booking.date.split("-").map(Number);
  const [h, min] = booking.time.split(":").map(Number);
  // Convert IST (UTC+5:30) to UTC for the Google Calendar link.
  const start = new Date(Date.UTC(y, m - 1, d, h, min) - 330 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const stamp = (dt) =>
    dt
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const title = optionText(els.service, booking.service) + " — Glow & Grace";
  const details =
    `Booking for ${booking.name}\nPhone: ${formatPhone(booking.phone)}\n` +
    `Stylist: ${optionText(els.stylist, booking.stylist)}\n` +
    `Advance: ₹${SALON.advance} via UPI\n\n` +
    `If you need to reschedule, message us on WhatsApp: ${whatsappLink("")}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${stamp(start)}/${stamp(end)}`,
    details,
    location: SALON.address,
    ctz: IST,
  });
  return "https://calendar.google.com/calendar/render?" + params.toString();
}

function renderSummary(booking) {
  const summary = document.getElementById("bookingSummary");
  if (!summary || !booking) return;
  summary.innerHTML = "";
  const rows = [
    [t("summary.name"), booking.name],
    [t("summary.service"), optionText(els.service, booking.service)],
    [t("summary.date"), formatDate(booking.date)],
    [t("summary.time"), timeLabel(booking.time)],
    [t("summary.stylist"), optionText(els.stylist, booking.stylist)],
    [t("summary.advance"), `₹${SALON.advance}`],
  ];
  rows.forEach(([label, value]) => {
    const cell = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    cell.append(dt, dd);
    summary.appendChild(cell);
  });
}

function updateBookingArtifacts() {
  if (!lastBooking) return;
  renderSummary(lastBooking);
  if (els.waAgain) els.waAgain.setAttribute("href", whatsappLink(buildMessage(lastBooking)));
  if (els.calendarLink) els.calendarLink.setAttribute("href", buildCalendarUrl(lastBooking));
}

function markError(field, key) {
  const error = document.getElementById("err-" + field);
  if (error) {
    error.textContent = t(key);
    error.classList.add("show");
  }
  const input = document.getElementById(field);
  if (input) input.classList.add("is-invalid");
  if (field === "consent" && els.consent) {
    const label = els.consent.closest(".checkbox");
    if (label) label.classList.add("is-invalid");
  }
}

function clearError(field) {
  const error = document.getElementById("err-" + field);
  if (error) {
    error.textContent = "";
    error.classList.remove("show");
  }
  const input = document.getElementById(field);
  if (input) input.classList.remove("is-invalid");
  if (field === "consent" && els.consent) {
    const label = els.consent.closest(".checkbox");
    if (label) label.classList.remove("is-invalid");
  }
}

function clearAllErrors() {
  ["name", "phone", "service", "date", "time", "consent"].forEach(clearError);
}

function validateBooking() {
  clearAllErrors();
  clearOtpError();
  let firstInvalid = null;
  const fail = (field, key) => {
    markError(field, key);
    if (!firstInvalid) firstInvalid = field;
  };

  const name = els.name.value.trim();
  if (name.length < 2) fail("name", "err.name");

  const phone = cleanPhone(els.phone.value);
  if (!/^[6-9]\d{9}$/.test(phone)) {
    fail("phone", "err.phone");
  } else if (!isFormPhoneVerified()) {
    markOtpError("err.otpRequired");
    if (!firstInvalid) firstInvalid = "__otp";
  }

  if (!els.service.value) fail("service", "err.service");

  const selectedDate = els.date.value;
  if (!selectedDate) {
    fail("date", "err.date");
  } else if (weekdayISO(selectedDate) === 2) {
    fail("date", "err.tuesday");
  } else if (selectedDate < todayISO()) {
    fail("date", "err.datePast");
  } else if (selectedDate > maxDateISO()) {
    fail("date", "err.dateRange");
  }

  const selectedTime = els.time.value;
  if (!selectedTime) {
    fail("time", "err.time");
  } else if (
    selectedDate === todayISO() &&
    timeToMinutes(selectedTime) < getIST().minutes + 60
  ) {
    fail("time", "err.timePast");
  }

  if (!els.consent.checked) fail("consent", "err.consent");

  if (firstInvalid) {
    if (firstInvalid === "__otp") {
      const target =
        (els.otpConfirmRow && !els.otpConfirmRow.hidden && els.otpCode) ||
        els.sendOtpBtn ||
        els.phone;
      if (target) target.focus();
    } else {
      const focusTarget = document.getElementById(firstInvalid);
      if (focusTarget) focusTarget.focus();
    }
    return null;
  }

  return {
    name,
    phone,
    service: els.service.value,
    stylist: els.stylist.value,
    date: selectedDate,
    time: selectedTime,
    notes: els.notes.value.trim().slice(0, 200),
  };
}

function syncSalonBookingToCloudflare(booking) {
  const host = window.location.hostname || "";
  const apiUrl =
    host.endsWith(".workers.dev") || host.endsWith(".pages.dev")
      ? `${window.location.origin}/api/salon/bookings`
      : "https://krushna-gujar-patil.krishnagujar592.workers.dev/api/salon/bookings";
  try {
    fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify(booking),
    }).catch(() => {});
  } catch {
    /* ignore background booking telemetry failure */
  }
}

function showBookingSuccess(booking) {
  lastBooking = booking;
  els.form.hidden = true;
  els.success.hidden = false;
  updateBookingArtifacts();
  syncSalonBookingToCloudflare(booking);

  const heading = els.success.querySelector("h3");
  if (heading) {
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
  }

  window.open(els.waAgain.href, "_blank", "noopener");
}

function resetBookingForm() {
  lastBooking = null;
  els.success.hidden = true;
  els.form.hidden = false;
  els.form.reset();
  clearPendingOtp();
  clearOtpError();
  const verifiedPhone = getVerifiedPhone();
  if (verifiedPhone && els.phone) els.phone.value = verifiedPhone;
  updateDateLimits();
  els.date.value = getDefaultBookingDate();
  updateSlots({ preserve: false });
  clearAllErrors();
  if (els.waAgain) els.waAgain.setAttribute("href", "#");
  if (els.calendarLink) els.calendarLink.setAttribute("href", "#");
  renderOtpUI();
  els.name.focus();
}

/* ------------------------- menu & header ------------------------- */

function updateMenuLabel() {
  if (!els.menuBtn) return;
  els.menuBtn.setAttribute("aria-label", t(menuIsOpen ? "menu.close" : "menu.open"));
}

function setMenu(open) {
  if (!els.menuBtn || !els.mobileMenu) return;
  menuIsOpen = Boolean(open);
  els.mobileMenu.hidden = !menuIsOpen;
  els.menuBtn.setAttribute("aria-expanded", String(menuIsOpen));
  const use = els.menuBtn.querySelector("use");
  if (use) use.setAttribute("href", menuIsOpen ? "#i-close" : "#i-menu");
  document.body.classList.toggle("no-scroll", menuIsOpen);
  updateMenuLabel();
}

function initMenu() {
  if (!els.menuBtn || !els.mobileMenu) return;
  els.menuBtn.addEventListener("click", () => setMenu(!menuIsOpen));
  $$("#mobileMenu a").forEach((link) => {
    link.addEventListener("click", () => setMenu(false));
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuIsOpen) setMenu(false);
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 980 && menuIsOpen) setMenu(false);
  });
}

function initHeader() {
  const onScroll = () => {
    if (els.header) els.header.classList.toggle("is-scrolled", window.scrollY > 10);
    if (els.toTop) els.toTop.classList.toggle("is-visible", window.scrollY > 650);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  if (els.toTop) {
    els.toTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduceMotion() ? "auto" : "smooth" });
    });
  }
}

function initReveal() {
  const items = $$(".reveal");
  if (!items.length) return;
  if (!("IntersectionObserver" in window) || reduceMotion()) {
    items.forEach((el) => el.classList.add("is-in"));
    return;
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  items.forEach((el) => {
    const siblings = Array.from(el.parentElement.children).filter((child) =>
      child.classList.contains("reveal")
    );
    const index = siblings.indexOf(el);
    el.style.transitionDelay = `${Math.min(Math.max(index, 0), 4) * 55}ms`;
    observer.observe(el);
  });
}

function initNavSpy() {
  if (!("IntersectionObserver" in window)) return;
  const ids = ["services", "book", "about", "gallery", "reviews", "contact"];
  const sections = ids.map((id) => document.getElementById(id)).filter(Boolean);
  const links = $$(".desktop-nav a");
  if (!sections.length || !links.length) return;
  const spy = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const hash = "#" + entry.target.id;
        links.forEach((link) => {
          link.classList.toggle("is-active", link.getAttribute("href") === hash);
        });
      });
    },
    { rootMargin: "-42% 0px -52% 0px", threshold: 0 }
  );
  sections.forEach((section) => spy.observe(section));
}

/* ------------------------- filters & gallery ------------------------- */

function initFilters() {
  const pills = $$(".filter-pill");
  const cards = $$(".service-card");
  pills.forEach((pill) => {
    pill.setAttribute("aria-pressed", String(pill.classList.contains("is-active")));
    pill.addEventListener("click", () => {
      pills.forEach((item) => {
        item.classList.remove("is-active");
        item.setAttribute("aria-pressed", "false");
      });
      pill.classList.add("is-active");
      pill.setAttribute("aria-pressed", "true");
      const filter = pill.dataset.filter || "all";
      cards.forEach((card) => {
        const visible = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-hidden", !visible);
        if (visible) {
          card.classList.add("is-in");
          card.classList.remove("is-filtering");
          void card.offsetWidth;
          card.classList.add("is-filtering");
        }
      });
    });
  });
}

function initGallery() {
  if (!els.lightbox || !els.lightboxImg) return;
  const open = (button) => {
    const img = button.querySelector("img");
    const title = button.querySelector(".gallery-overlay span");
    const sub = button.querySelector(".gallery-overlay small");
    const src = button.dataset.img || (img ? img.src : "");
    els.lightboxImg.src = src;
    els.lightboxImg.alt = img ? img.alt : "";
    if (els.lightboxCaption) {
      els.lightboxCaption.textContent = [title ? title.textContent : "", sub ? sub.textContent : ""]
        .filter(Boolean)
        .join(" — ");
    }
    document.body.classList.add("no-scroll");
    if (typeof els.lightbox.showModal === "function") {
      if (!els.lightbox.open) els.lightbox.showModal();
    } else {
      els.lightbox.setAttribute("open", "");
    }
  };

  $$(".gallery-btn").forEach((button) => {
    button.addEventListener("click", () => open(button));
  });

  const close = () => {
    if (typeof els.lightbox.close === "function" && els.lightbox.open) {
      els.lightbox.close();
    } else {
      els.lightbox.removeAttribute("open");
      document.body.classList.remove("no-scroll");
    }
  };

  if (els.lightboxClose) els.lightboxClose.addEventListener("click", close);
  els.lightbox.addEventListener("click", (event) => {
    if (event.target === els.lightbox) close();
  });
  els.lightbox.addEventListener("close", () => {
    document.body.classList.remove("no-scroll");
  });
}

/* ------------------------- demo & language ------------------------- */

function initDemo() {
  const footerDemo = $(".footer-demo");
  if (!SALON.demoMode) {
    if (els.demoBanner) els.demoBanner.hidden = true;
    if (footerDemo) footerDemo.hidden = true;
    return;
  }
  if (footerDemo) footerDemo.hidden = false;
  if (els.demoBanner) {
    els.demoBanner.hidden = safeGet(sessionStorage, "gg-demo-dismissed") === "1";
  }
  if (els.demoClose) {
    els.demoClose.addEventListener("click", () => {
      if (els.demoBanner) els.demoBanner.hidden = true;
      safeSet(sessionStorage, "gg-demo-dismissed", "1");
    });
  }
}

function initLanguage() {
  if (!els.langToggle) return;
  els.langToggle.addEventListener("click", () => {
    applyLanguage(currentLang === "mr" ? "en" : "mr");
  });
}

/* ------------------------- booking events ------------------------- */

function initBookingEvents() {
  if (!els.form) return;

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const booking = validateBooking();
    if (!booking) return;
    showBookingSuccess(booking);
  });

  if (els.date) {
    els.date.addEventListener("change", () => {
      clearError("date");
      clearError("time");
      updateSlots({ preserve: false });
      const value = els.date.value;
      if (!value) return;
      if (weekdayISO(value) === 2) markError("date", "err.tuesday");
      else if (value < todayISO()) markError("date", "err.datePast");
      else if (value > maxDateISO()) markError("date", "err.dateRange");
    });
  }

  ["name", "notes"].forEach((id) => {
    const field = document.getElementById(id);
    if (field) field.addEventListener("input", () => clearError(id));
  });

  if (els.service) {
    els.service.addEventListener("change", () => clearError("service"));
  }
  if (els.time) {
    els.time.addEventListener("change", () => clearError("time"));
  }
  if (els.consent) {
    els.consent.addEventListener("change", () => clearError("consent"));
  }

  if (els.copyUpi) {
    els.copyUpi.addEventListener("click", () => {
      copyText(SALON.upiId, t("toast.copied"));
    });
  }

  if (els.newBooking) {
    els.newBooking.addEventListener("click", resetBookingForm);
  }

  $$(".book-service").forEach((button) => {
    button.addEventListener("click", () => {
      const card = button.closest(".service-card");
      if (!card) return;
      if (els.success && !els.success.hidden) {
        els.success.hidden = true;
        els.form.hidden = false;
        lastBooking = null;
      }
      if (els.service) els.service.value = card.dataset.service || "";
      clearError("service");
      if (!els.date || !els.date.value) {
        updateDateLimits();
        updateSlots({ preserve: false });
      }
      const target = document.getElementById("book");
      if (target) {
        target.scrollIntoView({
          behavior: reduceMotion() ? "auto" : "smooth",
          block: "start",
        });
      }
      if (els.bookingCard) {
        els.bookingCard.classList.remove("is-highlight");
        void els.bookingCard.offsetWidth;
        els.bookingCard.classList.add("is-highlight");
        window.setTimeout(() => els.bookingCard.classList.remove("is-highlight"), 1500);
      }
      showToast(t("toast.service"));
    });
  });
}

/* ------------------------- init ------------------------- */

function init() {
  syncSalonDetails();
  renderQr();
  updateDateLimits();
  updateSlots({ preserve: false });
  initDemo();
  initMenu();
  initHeader();
  initReveal();
  initNavSpy();
  initFilters();
  initGallery();
  initBookingEvents();
  initOtpAuth();
  initLanguage();

  if (els.year) els.year.textContent = String(new Date().getFullYear());

  const storedLang = safeGet(localStorage, "gg-lang");
  try {
    applyLanguage(storedLang === "mr" ? "mr" : "en");
  } catch (err) {
    // Never leave a half-translated page behind.
    document.documentElement.lang = "en";
    currentLang = "en";
  }

  updateStatus();
  updatePayDemo();
  window.setInterval(updateStatus, 60 * 1000);
}

window.addEventListener("error", () => {
  $$(".reveal").forEach((el) => el.classList.add("is-in"));
});

init();
