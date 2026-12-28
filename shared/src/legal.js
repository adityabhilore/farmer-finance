// The privacy policy and the words for deleting an account. The app and the website both show these, so they always match.
// Every text is [English, मराठी, हिन्दी].

// Shown while an admin has not filled in that detail in App settings.
const EMPTY = {
  owner: ['[name of the owner or company]', '[मालकाचे किंवा कंपनीचे नाव]', '[मालिक या कंपनी का नाम]'],
  contact: ['[phone number or email]', '[फोन नंबर किंवा ईमेल]', '[फोन नंबर या ईमेल]'],
  updated: ['[date]', '[तारीख]', '[तारीख]'],
  backupDays: ['[number]', '[संख्या]', '[संख्या]'],
};
const COLUMN = { en: 0, mr: 1, hi: 2 };

const INTRO = [
  'Hishob is a record book for farmers. This page says what we keep about you, why we keep it, and how you can delete it. Hishob is run by {owner}.',
  'हिशोब ही शेतकऱ्यांची नोंदवही आहे. आम्ही तुमची कोणती माहिती ठेवतो, का ठेवतो आणि ती तुम्ही कशी मिटवू शकता, हे या पानावर लिहिले आहे. हिशोब {owner} चालवतात.',
  'हिशोब किसानों की हिसाब की किताब है. हम आपकी कौन सी जानकारी रखते हैं, क्यों रखते हैं और आप उसे कैसे मिटा सकते हैं, यह इस पेज पर लिखा है. हिशोब को {owner} चलाते हैं.',
];

// [title, ...points]
const SECTIONS = [
  [
    ['What we keep', 'आम्ही काय ठेवतो', 'हम क्या रखते हैं'],
    [
      'Your account: name, mobile number, village, taluka, district, state, the language and crop you choose, the day you joined and when you last opened the app.',
      'तुमचे खाते: नाव, मोबाईल नंबर, गाव, तालुका, जिल्हा, राज्य, तुम्ही निवडलेली भाषा आणि पीक, खाते उघडल्याचा दिवस आणि तुम्ही ॲप शेवटचे कधी उघडले.',
      'आपका खाता: नाम, मोबाइल नंबर, गांव, तालुका, जिला, राज्य, आपकी चुनी हुई भाषा और फसल, खाता बनाने का दिन और आपने ऐप आखिरी बार कब खोला.',
    ],
    [
      'Your password, in a scrambled form that we cannot read.',
      'तुमचा पासवर्ड, आम्हाला वाचता येणार नाही अशा स्वरूपात.',
      'आपका पासवर्ड, ऐसे रूप में जिसे हम पढ़ नहीं सकते.',
    ],
    [
      'Your records: shops, farms, bills, products, payments, notes and the history of changes. This includes the shop owner’s name, mobile number and address, if you write them.',
      'तुमच्या नोंदी: दुकाने, शेते, बिले, वस्तू, दिलेले पैसे, टिपा आणि बदलांचा इतिहास. तुम्ही लिहिल्यास दुकानदाराचे नाव, मोबाईल नंबर आणि पत्ताही यात असतो.',
      'आपके रिकॉर्ड: दुकानें, खेत, बिल, सामान, भुगतान, नोट और बदलावों का इतिहास. अगर आप लिखें तो दुकानदार का नाम, मोबाइल नंबर और पता भी इसमें होता है.',
    ],
    [
      'The bill photos and PDFs that you add.',
      'तुम्ही जोडलेले बिलांचे फोटो आणि PDF.',
      'आपके जोड़े हुए बिल के फोटो और PDF.',
    ],
    [
      'The questions you send to Hishob support, and our answers.',
      'तुम्ही हिशोब सपोर्टला पाठवलेले प्रश्न आणि आमची उत्तरे.',
      'हिशोब सपोर्ट को भेजे हुए आपके सवाल और हमारे जवाब.',
    ],
  ],
  [
    ['What we do not take', 'आम्ही काय घेत नाही', 'हम क्या नहीं लेते'],
    [
      'We do not take your location, contacts, messages or call history.',
      'आम्ही तुमचे लोकेशन, फोनमधील नंबर, मेसेज किंवा कॉलची माहिती घेत नाही.',
      'हम आपकी लोकेशन, फोन के नंबर, मैसेज या कॉल की जानकारी नहीं लेते.',
    ],
    [
      'The app opens your camera, photos or files only when you choose to add a bill photo or PDF.',
      'तुम्ही बिलाचा फोटो किंवा PDF जोडायचे ठरवता, तेव्हाच ॲप कॅमेरा, फोटो किंवा फाइल उघडते.',
      'ऐप आपका कैमरा, फोटो या फाइल तभी खोलता है जब आप बिल का फोटो या PDF जोड़ना चाहते हैं.',
    ],
    [
      'There are no advertisements in the app, and we do not follow what you do in other apps.',
      'ॲपमध्ये जाहिराती नाहीत आणि तुम्ही इतर ॲपमध्ये काय करता ते आम्ही पाहत नाही.',
      'ऐप में विज्ञापन नहीं हैं और आप दूसरे ऐप में क्या करते हैं, यह हम नहीं देखते.',
    ],
  ],
  [
    ['Why we keep it', 'आम्ही ती का ठेवतो', 'हम इसे क्यों रखते हैं'],
    [
      'To show you your own record, work out what is left to pay, keep a safe copy if your phone is lost, and help you when you ask us.',
      'तुमचा हिशोब तुम्हाला दाखवण्यासाठी, किती बाकी आहे ते काढण्यासाठी, फोन हरवल्यास नोंदी सुरक्षित राहाव्यात म्हणून आणि तुम्ही मदत मागितल्यास ती करण्यासाठी.',
      'आपको आपका हिसाब दिखाने, कितना बाकी है यह निकालने, फोन खोने पर रिकॉर्ड सुरक्षित रखने और आपके मांगने पर मदद करने के लिए.',
    ],
    [
      'The server also uses your internet address (IP) for a short time, to stop people who try to guess passwords.',
      'पासवर्ड ओळखण्याचा प्रयत्न करणाऱ्यांना थांबवण्यासाठी सर्व्हर तुमचा इंटरनेट पत्ता (IP) थोडा वेळ वापरतो.',
      'पासवर्ड का अंदाजा लगाने वालों को रोकने के लिए सर्वर आपका इंटरनेट पता (IP) थोड़ी देर इस्तेमाल करता है.',
    ],
  ],
  [
    ['Who can see it', 'ती कोण पाहू शकते', 'इसे कौन देख सकता है'],
    [
      'In the app, only your account opens your shops, bills and amounts. Shops cannot see them.',
      'ॲपमध्ये तुमची दुकाने, बिले आणि रकमा फक्त तुमच्या खात्यातूनच दिसतात. दुकानदारांना त्या दिसत नाहीत.',
      'ऐप में आपकी दुकानें, बिल और रकम सिर्फ आपके खाते से दिखती हैं. दुकानदार इन्हें नहीं देख सकते.',
    ],
    [
      'Hishob support can see your account details and your questions, so they can help you. They see your shops, bills, photos and amounts only if you allow it in the app. It ends after 24 hours, and you can stop it at any time. They cannot change these records, and the app shows you that they looked.',
      'मदत करता यावी म्हणून हिशोब सपोर्टला तुमच्या खात्याची माहिती आणि तुमचे प्रश्न दिसतात. तुम्ही ॲपमध्ये परवानगी दिली तरच त्यांना तुमची दुकाने, बिले, फोटो आणि रकमा दिसतात. ही परवानगी 24 तासांनी संपते आणि तुम्ही ती कधीही बंद करू शकता. ते या नोंदी बदलू शकत नाहीत आणि त्यांनी पाहिल्याचे ॲपमध्ये दिसते.',
      'मदद कर सकें इसलिए हिशोब सपोर्ट को आपके खाते की जानकारी और आपके सवाल दिखते हैं. आप ऐप में इजाजत दें तभी उन्हें आपकी दुकानें, बिल, फोटो और रकम दिखती हैं. यह इजाजत 24 घंटे में खत्म हो जाती है और आप इसे कभी भी बंद कर सकते हैं. वे इन रिकॉर्ड को बदल नहीं सकते, और उन्होंने देखा यह ऐप में दिखता है.',
    ],
    [
      'When you ask, support can open an account for you, correct your details, give you a new password or delete your account. You see what they changed in the app, under Settings.',
      'तुम्ही सांगितल्यास सपोर्ट तुमचे खाते उघडू शकतो, माहिती दुरुस्त करू शकतो, नवीन पासवर्ड देऊ शकतो किंवा खाते मिटवू शकतो. त्यांनी काय बदलले ते ॲपमध्ये सेटिंगमध्ये दिसते.',
      'आपके कहने पर सपोर्ट आपका खाता खोल सकता है, जानकारी सुधार सकता है, नया पासवर्ड दे सकता है या खाता मिटा सकता है. उन्होंने क्या बदला, यह ऐप में सेटिंग में दिखता है.',
    ],
    [
      'The companies that run our server and store bill photos keep the information for us. They may use it only for this work.',
      'आमचा सर्व्हर चालवणाऱ्या आणि बिलांचे फोटो साठवणाऱ्या कंपन्या ही माहिती आमच्यासाठी ठेवतात. त्यांनी ती फक्त याच कामासाठी वापरायची असते.',
      'हमारा सर्वर चलाने वाली और बिल के फोटो रखने वाली कंपनियां यह जानकारी हमारे लिए रखती हैं. वे इसे सिर्फ इसी काम के लिए इस्तेमाल कर सकती हैं.',
    ],
    [
      'We do not sell your information, and we do not give it to shops, banks or advertisers. We give it to the authorities only when the law says we must.',
      'आम्ही तुमची माहिती विकत नाही आणि ती दुकाने, बँका किंवा जाहिरातदारांना देत नाही. कायद्याने बंधनकारक असेल तरच ती सरकारी यंत्रणेला देतो.',
      'हम आपकी जानकारी बेचते नहीं और इसे दुकानों, बैंकों या विज्ञापन वालों को नहीं देते. कानून के अनुसार जरूरी होने पर ही इसे सरकारी विभाग को देते हैं.',
    ],
  ],
  [
    ['Where it is kept', 'ती कुठे ठेवली जाते', 'यह कहां रखी जाती है'],
    [
      'One copy is on your phone, so the app works without internet. Anyone who can open your phone can open it, so keep a lock on your phone.',
      'इंटरनेट नसतानाही ॲप चालावे म्हणून एक प्रत तुमच्या फोनवर असते. तुमचा फोन उघडू शकणारी व्यक्ती ती पाहू शकते, म्हणून फोनला लॉक ठेवा.',
      'बिना इंटरनेट के भी ऐप चले, इसलिए एक कॉपी आपके फोन पर रहती है. जो आपका फोन खोल सकता है वह इसे देख सकता है, इसलिए फोन पर लॉक रखें.',
    ],
    [
      'One copy is on our server. It travels there over a secure connection.',
      'एक प्रत आमच्या सर्व्हरवर असते. ती तिथे सुरक्षित मार्गाने जाते.',
      'एक कॉपी हमारे सर्वर पर रहती है. वह वहां सुरक्षित कनेक्शन से जाती है.',
    ],
  ],
  [
    ['How long we keep it, and how to delete it', 'किती काळ ठेवतो आणि कशी मिटवायची', 'कितने समय रखते हैं और कैसे मिटाएं'],
    [
      'We keep it until you delete your account. You can do that at any time in the app: Settings, then Delete account. You can also do it on our website without the app.',
      'तुम्ही खाते मिटवेपर्यंत आम्ही ती ठेवतो. ॲपमध्ये सेटिंगमध्ये जाऊन तुम्ही खाते कधीही मिटवू शकता. ॲप नसेल तर आमच्या वेबसाइटवरूनही मिटवता येते.',
      'जब तक आप खाता नहीं मिटाते, तब तक हम इसे रखते हैं. ऐप में सेटिंग में जाकर आप कभी भी खाता मिटा सकते हैं. ऐप न हो तो हमारी वेबसाइट से भी मिटा सकते हैं.',
    ],
    [
      'Your account, records, photos and PDFs are deleted at once. Copies in our backups are deleted within {backupDays} days.',
      'तुमचे खाते, नोंदी, फोटो आणि PDF लगेच मिटवले जातात. आमच्या बॅकअपमधील प्रती {backupDays} दिवसांत मिटवल्या जातात.',
      'आपका खाता, रिकॉर्ड, फोटो और PDF तुरंत मिटा दिए जाते हैं. हमारे बैकअप की कॉपियां {backupDays} दिनों में मिटा दी जाती हैं.',
    ],
  ],
  [
    ['What you can ask for', 'तुम्ही काय मागू शकता', 'आप क्या मांग सकते हैं'],
    [
      'You can see and correct your details and records in the app. You can also ask us what we keep about you, or make a complaint.',
      'तुमची माहिती आणि नोंदी तुम्ही ॲपमध्ये पाहू आणि दुरुस्त करू शकता. आम्ही तुमची कोणती माहिती ठेवतो हे विचारू शकता किंवा तक्रार करू शकता.',
      'आप अपनी जानकारी और रिकॉर्ड ऐप में देख और सुधार सकते हैं. हम आपकी क्या जानकारी रखते हैं, यह पूछ सकते हैं या शिकायत कर सकते हैं.',
    ],
    ['Contact: {contact}', 'संपर्क: {contact}', 'संपर्क: {contact}'],
  ],
  [
    ['Age, and changes to this page', 'वय आणि या पानातील बदल', 'उम्र और इस पेज में बदलाव'],
    [
      'Hishob is for people who are 18 or older.',
      'हिशोब 18 वर्षे किंवा त्याहून मोठ्या व्यक्तींसाठी आहे.',
      'हिशोब 18 साल या उससे बड़े लोगों के लिए है.',
    ],
    [
      'If we change this policy, the new one is shown here with a new date. Date of this policy: {updated}.',
      'हे धोरण बदलल्यास नवीन धोरण नवीन तारखेसह इथे दिसेल. या धोरणाची तारीख: {updated}.',
      'यह नीति बदलने पर नई नीति नई तारीख के साथ यहां दिखेगी. इस नीति की तारीख: {updated}.',
    ],
  ],
];

const DRAFT = [
  'This is a draft. The parts in [ ] are not filled in yet.',
  'हा कच्चा मसुदा आहे. [ ] मधील भाग अजून भरलेले नाहीत.',
  'यह कच्चा मसौदा है. [ ] वाले हिस्से अभी भरे नहीं गए हैं.',
];

/** The policy in one language, with the details from App settings: { title, draft, intro, sections: [{ title, points }] }. `draft` is null once every detail is filled in. */
export function privacyPolicy(language, settings) {
  const column = COLUMN[language] ?? 0;
  const details = { ...settings, updated: settings?.updated?.split('-').reverse().join('/') }; // 2027-02-01 reads as 01/02/2027
  const say = (text) => text[column].replace(/\{(\w+)\}/g, (_, name) => details[name] || EMPTY[name][column]);
  return {
    title: say(SHARED_TEXT.privacyPolicy),
    draft: Object.keys(EMPTY).every((name) => details[name]) ? null : say(DRAFT),
    intro: say(INTRO),
    sections: SECTIONS.map(([title, ...points]) => ({ title: say(title), points: points.map(say) })),
  };
}

/** Words used by both the app and the website. */
export const SHARED_TEXT = {
  privacyPolicy: ['Privacy policy', 'गोपनीयता धोरण', 'गोपनीयता नीति'],
  deleteAccount: ['Delete account', 'खाते कायमचे मिटवा', 'खाता हमेशा के लिए मिटाएं'],
  deleteWhat: ['This deletes everything, forever', 'यामुळे सर्व काही कायमचे मिटेल', 'इससे सब कुछ हमेशा के लिए मिट जाएगा'],
  deleteAlso: ['All payments, photos, PDFs and history', 'सर्व पैसे दिल्याच्या नोंदी, फोटो, PDF आणि इतिहास', 'सभी भुगतान, फोटो, PDF और इतिहास'],
  deleteLogin: ['Your name, mobile number and password', 'तुमचे नाव, मोबाईल नंबर आणि पासवर्ड', 'आपका नाम, मोबाइल नंबर और पासवर्ड'],
  deleteNoReturn: ['Nobody can bring it back, not even Hishob support.', 'हे कोणीही परत आणू शकत नाही, हिशोब सपोर्टही नाही.', 'इसे कोई वापस नहीं ला सकता, हिशोब सपोर्ट भी नहीं.'],
  deleteDue: ['You still have {amount} to pay to shops. Write it down first, because this record will be gone.', 'दुकानांचे अजून {amount} बाकी आहेत. आधी ते लिहून ठेवा, कारण ही नोंद राहणार नाही.', 'दुकानों का अभी {amount} बाकी है. पहले इसे लिख लें, क्योंकि यह रिकॉर्ड नहीं रहेगा.'],
  deletePassword: ['Type your password to delete', 'मिटवण्यासाठी पासवर्ड टाका', 'मिटाने के लिए पासवर्ड डालें'],
  deleteNow: ['Delete everything forever', 'सर्व काही कायमचे मिटवा', 'सब कुछ हमेशा के लिए मिटाएं'],
  keepAccount: ['Keep my account', 'माझे खाते ठेवा', 'मेरा खाता रखें'],
  accountDeleted: ['Your account and all its records are deleted.', 'तुमचे खाते आणि सर्व नोंदी मिटवल्या आहेत.', 'आपका खाता और सभी रिकॉर्ड मिटा दिए गए हैं.'],
  billCount: ['{n} bills', '{n} बिलं', '{n} बिल'],
  billCountOne: ['1 bill', '1 बिल', '1 बिल'],
  shopCount: ['{n} shops', '{n} दुकाने', '{n} दुकानें'],
  shopCountOne: ['1 shop', '1 दुकान', '1 दुकान'],
  farmCount: ['{n} farms', '{n} शेते', '{n} खेत'],
  farmCountOne: ['1 farm', '1 शेत', '1 खेत'],
  mobile: ['Mobile number', 'मोबाईल नंबर', 'मोबाइल नंबर'],
  password: ['Password', 'पासवर्ड', 'पासवर्ड'],
  required: ['Fill this in', 'हे भरा', 'इसे भरें'],
  badMobile: ['Enter a 10-digit mobile number', '10 अंकी मोबाईल नंबर टाका', '10 अंकों का मोबाइल नंबर डालें'],
  WRONG_LOGIN: ['The mobile number or password is wrong', 'मोबाईल नंबर किंवा पासवर्ड चुकीचा आहे', 'मोबाइल नंबर या पासवर्ड गलत है'],
  ACCOUNT_PAUSED: ['This account is paused. Contact Hishob support.', 'हे खाते थांबवले आहे. हिशोब सपोर्टशी संपर्क करा.', 'यह खाता रोका गया है. हिशोब सपोर्ट से संपर्क करें.'],
  TOO_MANY_TRIES: ['Too many tries. Wait 15 minutes.', 'खूप वेळा प्रयत्न केला. 15 मिनिटे थांबा.', 'बहुत बार कोशिश हुई. 15 मिनट रुकें.'],
  OFFLINE: ['Could not reach the internet. Check your signal and try again.', 'इंटरनेट मिळाले नाही. सिग्नल तपासून पुन्हा प्रयत्न करा.', 'इंटरनेट नहीं मिला. सिग्नल देखकर फिर कोशिश करें.'],
  SERVER_ERROR: ['Something went wrong. Try again.', 'काहीतरी चुकले. पुन्हा प्रयत्न करा.', 'कुछ गड़बड़ हुई. फिर कोशिश करें.'],
  wrongPassword: ['The password is wrong', 'पासवर्ड चुकीचा आहे', 'पासवर्ड गलत है'],
};
export const sharedText = (language, key, values = {}) =>
  (SHARED_TEXT[key] ?? SHARED_TEXT.SERVER_ERROR)[COLUMN[language] ?? 0].replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
