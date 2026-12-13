import type { IncidentCategory, ResourceTag, UiLocale, UrgencyLevel } from "@/lib/types";

export const CATEGORY_LABELS: Record<IncidentCategory, { en: string; hi: string }> = {
  flood_waterlogging: { en: "Flood & Waterlogging", hi: "बाढ़ और जलभराव" },
  road_accident: { en: "Road Accident", hi: "सड़क दुर्घटना" },
  medical_emergency: { en: "Medical Emergency", hi: "चिकित्सा आपातकाल" },
  missing_person: { en: "Missing Person", hi: "लापता व्यक्ति" },
  food_shortage: { en: "Food & Ration Shortage", hi: "खाद्य एवं राशन संकट" },
  public_safety: { en: "Public Safety Threat", hi: "सार्वजनिक सुरक्षा खतरा" },
  fire_hazard: { en: "Fire & Electrical Hazard", hi: "आग एवं बिजली खतरा" },
  infrastructure_collapse: { en: "Structural Collapse", hi: "ढांचागत क्षति" },
  mental_health_crisis: { en: "Mental Health Distress", hi: "मानसिक स्वास्थ्य संकट" },
  other: { en: "General Emergency", hi: "सामान्य आपात स्थिति" },
};

export const URGENCY_META: Record<
  UrgencyLevel,
  { en: string; hi: string; windowEn: string; windowHi: string }
> = {
  CRITICAL: {
    en: "Critical",
    hi: "अत्यंत गंभीर",
    windowEn: "Act immediately (0–15 min)",
    windowHi: "तुरंत कार्रवाई करें (0–15 मिनट)",
  },
  HIGH: {
    en: "High",
    hi: "उच्च प्राथमिकता",
    windowEn: "Urgent coordination (15–60 min)",
    windowHi: "शीघ्र समन्वय (15–60 मिनट)",
  },
  MODERATE: {
    en: "Moderate",
    hi: "मध्यम",
    windowEn: "Action needed today",
    windowHi: "आज कार्रवाई आवश्यक",
  },
  LOW: {
    en: "Low",
    hi: "सामान्य",
    windowEn: "Monitor and follow up",
    windowHi: "निगरानी और फॉलो-अप",
  },
};

export const RESOURCE_TAG_LABELS: Record<ResourceTag, { en: string; hi: string }> = {
  unified_emergency: { en: "Unified Dispatch", hi: "एकीकृत आपात सेवा" },
  disaster_control: { en: "Disaster Control", hi: "आपदा नियंत्रण" },
  flood_rescue: { en: "Flood Rescue", hi: "बाढ़ बचाव" },
  medical_ambulance: { en: "Ambulance", hi: "एम्बुलेंस" },
  child_protection: { en: "Child Protection", hi: "बाल सुरक्षा" },
  missing_person: { en: "Missing Tracing", hi: "खोज सहायता" },
  food_relief: { en: "Food Relief", hi: "खाद्य राहत" },
  women_safety: { en: "Women Safety", hi: "महिला सुरक्षा" },
  police_emergency: { en: "Police", hi: "पुलिस" },
  fire_rescue: { en: "Fire & Rescue", hi: "अग्निशमन" },
  highway_accident: { en: "Highway Aid", hi: "राजमार्ग सहायता" },
  senior_support: { en: "Senior Support", hi: "वरिष्ठ सहायता" },
  mental_health: { en: "Mental Health", hi: "मानसिक स्वास्थ्य" },
  shelter_relief: { en: "Shelter & Kits", hi: "आश्रय एवं राहत" },
};

export const UI_COPY = {
  en: {
    brandName: "SankatSetu",
    brandSubtitle: "Multimodal crisis triage and verified resource bridge",
    apiSettings: "Gemini API",
    apiConnected: "Gemini key active",
    apiNotConfigured: "Key required for live AI",
    regionLabel: "Region directory",
    uiLanguageLabel: "Interface",
    intakeTitle: "Field input",
    intakeSubtitle: "Combine messages, screenshots, photos, or a voice memo in Hindi or English",
    scenarioLabel: "Sample scenarios",
    textLabel: "Situation note or forwarded message",
    textPlaceholder: "Describe what is happening, paste a WhatsApp message, or write in Hindi / Hinglish",
    locationLabel: "Area, landmark, or district (optional)",
    locationPlaceholder: "School, road, ward, or city",
    reportLangLabel: "Brief language",
    mediaLabel: "Photos, screenshots, and voice",
    dropPrompt: "Drop photos or screenshots here, browse files, or paste with Ctrl+V",
    browseImages: "Add images",
    browseAudio: "Upload audio",
    recordVoice: "Record voice",
    stopRecording: "Stop recording",
    recordingActive: "Recording voice note",
    analyzeAction: "Analyze incident",
    analyzingAction: "Analyzing with Gemini",
    clearAction: "Reset",
    previewNoticeTitle: "Reference preview mode",
    previewNoticeBody:
      "No Gemini API key is configured. You are viewing a pre-computed reference dossier for this sample scenario. Add GEMINI_API_KEY in .env.local or open Gemini API settings to run live analysis on custom inputs.",
    liveBadge: "Live Gemini analysis",
    previewBadge: "Reference preview",
    emptyTitle: "Structured triage dossier appears here",
    emptyBody:
      "Submit a message, street photo, chat screenshot, or voice recording on the left, or load a sample scenario to inspect how SankatSetu separates observed facts from AI risks and matches verified contacts.",
    provenanceTitle: "Provenance boundary",
    provenanceRule:
      "Observed evidence comes directly from your input. AI risks require local verification. Emergency contacts are matched strictly from verified statutory and NGO directories.",
    tabSummary: "Overview & actions",
    tabEvidence: "Evidence & gaps",
    tabResources: "Verified resources",
    tabReport: "Shareable brief",
    tabFollowup: "Responder update",
    immediateActions: "Immediate safety steps (0–15 min)",
    coordinationActions: "Coordination steps (15–60 min)",
    avoidActions: "Do not do",
    callScriptTitle: "Dispatcher call script",
    copyScript: "Copy script",
    copied: "Copied",
    observedEvidence: "Observed from submitted inputs",
    inferredRisks: "AI-inferred risks (verify locally)",
    infoGaps: "Missing details to confirm",
    audioTranscripts: "Voice transcript & translation",
    visualObservations: "Image & screenshot findings",
    cannotConfirm: "Cannot confirm from image alone",
    verifiedContactsTitle: "Verified emergency services and relief organizations",
    verifiedContactsSubtitle:
      "Matched strictly against curated government and humanitarian records. Local street addresses are never guessed.",
    localLookupNote: "Local branch or district verification required via official portal",
    copyWhatsapp: "Copy WhatsApp / SMS brief",
    copyMarkdown: "Copy Markdown report",
    downloadJson: "Download JSON",
    printBrief: "Print / Save PDF",
    followupTitle: "Send field update or ask dispatcher question",
    followupPlaceholder:
      "Example: Water is at waist height, 14 children moved upstairs. What should I tell 112?",
    followupSend: "Update triage",
    safetyFooter:
      "Decision-support bridge only. In active danger, call 112 (India), 911 (US), or local statutory emergency services immediately.",
  },
  hi: {
    brandName: "संकटसेतु",
    brandSubtitle: "बहु-माध्यम आपात विश्लेषण और सत्यापित सहायता सेतु",
    apiSettings: "जेमिनी API",
    apiConnected: "जेमिनी कुंजी सक्रिय",
    apiNotConfigured: "लाइव AI के लिए कुंजी आवश्यक",
    regionLabel: "क्षेत्र निर्देशिका",
    uiLanguageLabel: "भाषा",
    intakeTitle: "घटना इनपुट",
    intakeSubtitle: "हिंदी या अंग्रेजी में संदेश, फोटो, स्क्रीनशॉट या वॉइस रिकॉर्डिंग जोड़ें",
    scenarioLabel: "उदाहरण स्थितियाँ",
    textLabel: "स्थिति विवरण या प्राप्त संदेश",
    textPlaceholder: "घटना का विवरण लिखें, व्हाट्सऐप संदेश पेस्ट करें, या हिंदी/हिंग्लिश में लिखें",
    locationLabel: "क्षेत्र, लैंडमार्क या जिला (वैकल्पिक)",
    locationPlaceholder: "यदि ज्ञात हो तो स्कूल, सड़क, वार्ड या शहर लिखें",
    reportLangLabel: "रिपोर्ट भाषा",
    mediaLabel: "फोटो, स्क्रीनशॉट और आवाज़",
    dropPrompt: "फोटो या स्क्रीनशॉट यहाँ छोड़ें, फ़ाइल चुनें, या Ctrl+V से पेस्ट करें",
    browseImages: "फोटो जोड़ें",
    browseAudio: "ऑडियो अपलोड",
    recordVoice: "आवाज़ रिकॉर्ड करें",
    stopRecording: "रिकॉर्डिंग रोकें",
    recordingActive: "वॉइस नोट रिकॉर्ड हो रहा है",
    analyzeAction: "स्थिति का विश्लेषण करें",
    analyzingAction: "जेमिनी विश्लेषण जारी",
    clearAction: "रीसेट",
    previewNoticeTitle: "संदर्भ पूर्वावलोकन मोड",
    previewNoticeBody:
      "जेमिनी API कुंजी सेट नहीं है। आप इस उदाहरण के लिए पूर्व-निर्मित संदर्भ रिपोर्ट देख रहे हैं। लाइव विश्लेषण के लिए .env.local या जेमिनी API सेटिंग्स में कुंजी जोड़ें।",
    liveBadge: "लाइव जेमिनी विश्लेषण",
    previewBadge: "संदर्भ पूर्वावलोकन",
    emptyTitle: "संरचित आपात रिपोर्ट यहाँ दिखेगी",
    emptyBody:
      "बाईं ओर संदेश, सड़क की फोटो, स्क्रीनशॉट या वॉइस रिकॉर्डिंग दें, या किसी उदाहरण स्थिति को लोड करें।",
    provenanceTitle: "सत्यापन सीमा",
    provenanceRule:
      "देखे गए तथ्य सीधे आपके इनपुट से हैं। AI द्वारा अनुमानित जोखिमों की स्थानीय पुष्टि आवश्यक है। संपर्क केवल सत्यापित सरकारी व एनजीओ सूची से दिए जाते हैं।",
    tabSummary: "सारांश और कदम",
    tabEvidence: "साक्ष्य और अंतराल",
    tabResources: "सत्यापित सहायता",
    tabReport: "साझा रिपोर्ट",
    tabFollowup: "अपडेट भेजें",
    immediateActions: "तुरंत सुरक्षा कदम (0–15 मिनट)",
    coordinationActions: "समन्वय कदम (15–60 मिनट)",
    avoidActions: "यह न करें",
    callScriptTitle: "हेल्पलाइन कॉल स्क्रिप्ट",
    copyScript: "स्क्रिप्ट कॉपी करें",
    copied: "कॉपी हो गया",
    observedEvidence: "प्रस्तुत इनपुट से प्राप्त तथ्य",
    inferredRisks: "AI-अनुमानित जोखिम (स्थानीय पुष्टि करें)",
    infoGaps: "पुष्टि के लिए शेष जानकारी",
    audioTranscripts: "वॉइस प्रतिलेख और अनुवाद",
    visualObservations: "फोटो और स्क्रीनशॉट अवलोकन",
    cannotConfirm: "केवल फोटो से पुष्टि संभव नहीं",
    verifiedContactsTitle: "सत्यापित आपातकालीन सेवाएँ और राहत संगठन",
    verifiedContactsSubtitle:
      "केवल सत्यापित सरकारी और मानवीय संस्थानों की सूची से मिलान। स्थानीय पते का अनुमान नहीं लगाया जाता।",
    localLookupNote: "स्थानीय शाखा या जिला विवरण आधिकारिक पोर्टल से जांचें",
    copyWhatsapp: "व्हाट्सऐप / SMS संक्षेप कॉपी करें",
    copyMarkdown: "मार्कडाउन रिपोर्ट कॉपी करें",
    downloadJson: "JSON डाउनलोड करें",
    printBrief: "प्रिंट / PDF सहेजें",
    followupTitle: "नया अपडेट भेजें या प्रश्न पूछें",
    followupPlaceholder:
      "उदाहरण: पानी कमर तक आ गया है, 14 बच्चे दूसरी मंजिल पर हैं। 112 पर क्या बताएं?",
    followupSend: "विश्लेषण अपडेट करें",
    safetyFooter:
      "यह केवल निर्णय-सहायता प्रणाली है। वास्तविक खतरे में तुरंत 112 (भारत), 911 (अमेरिका) या स्थानीय आपात सेवा पर कॉल करें।",
  },
} as const;

export function getLocalizedCategory(category: IncidentCategory, locale: UiLocale): string {
  return CATEGORY_LABELS[category][locale];
}

export function getLocalizedUrgency(urgency: UrgencyLevel, locale: UiLocale): string {
  return URGENCY_META[urgency][locale];
}

export function getLocalizedResourceTag(tag: ResourceTag, locale: UiLocale): string {
  return RESOURCE_TAG_LABELS[tag][locale];
}
