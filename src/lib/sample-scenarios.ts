import { matchVerifiedResources } from "@/lib/resource-matcher";
import type { AnalyzeResponsePayload, RegionCode, ReportLanguage, TriageReport } from "@/lib/types";

export interface SampleScenario {
  id: string;
  labelEn: string;
  labelHi: string;
  tagEn: string;
  tagHi: string;
  defaultRegion: RegionCode;
  defaultReportLanguage: ReportLanguage;
  text: string;
  locationText: string;
  sampleImages?: Array<{
    url: string;
    name: string;
    mimeType: string;
  }>;
  sampleAudio?: Array<{
    url: string;
    name: string;
    mimeType: string;
  }>;
  previewReport: TriageReport;
}

export const SAMPLE_SCENARIOS: readonly SampleScenario[] = [
  {
    id: "flood-school",
    labelEn: "Flooded street near school",
    labelHi: "स्कूल के पास जलभराव में फंसे बच्चे",
    tagEn: "Photo + Text",
    tagHi: "फोटो + टेक्स्ट",
    defaultRegion: "IN",
    defaultReportLanguage: "bilingual",
    text: "Children are stuck near the school, roads are blocked and water levels are rising.",
    locationText: "",
    sampleImages: [
      {
        url: "/samples/flooded-school-street.jpg",
        name: "flooded-school-street.jpg",
        mimeType: "image/jpeg",
      },
    ],
    previewReport: {
      incidentTitle: "Rising Floodwater Blocking Road Access Near School Gate",
      incidentTitleHi: "स्कूल गेट के पास बढ़ते जलभराव से सड़क अवरुद्ध, बच्चे फंसे होने की सूचना",
      detectedLanguages: ["English"],
      category: "flood_waterlogging",
      secondaryCategories: ["public_safety", "infrastructure_collapse"],
      urgency: "CRITICAL",
      urgencyRationale:
        "Reported presence of stranded children combined with actively rising floodwater, blocked vehicle access, and visible roadside utility pole wiring.",
      timeSensitivity: "Immediate action required (0–15 minutes)",
      executiveSummary:
        "Muddy rainwater covers the entire roadway outside a gated school compound, submerging roadside vehicles up to tire/axle height and cutting off normal road access. The reporter states children are stuck nearby and water continues rising; exact district, school name, and number of children remain unconfirmed.",
      executiveSummaryHi:
        "स्कूल परिसर के बाहर की पूरी सड़क पर गंदा बारिश का पानी भर गया है और सड़क मार्ग बंद दिख रहा है। सूचना के अनुसार बच्चे पास में फंसे हैं और पानी लगातार बढ़ रहा है; स्कूल का सटीक नाम, जिला और बच्चों की संख्या अभी अपुष्ट है।",
      locationSummary: {
        providedLocation: null,
        extractedLandmarks: ["Gated school compound wall and steps", "Stranded roadside auto-rickshaw and bicycle"],
        needsAddressVerification: true,
      },
      audioTranscripts: [],
      visualObservations: [
        {
          attachmentIndex: 0,
          summary:
            "Daytime urban street submerged by muddy rainwater during ongoing rain, outside a walled compound with double metal gates and entrance steps.",
          observableIndicators: [
            "Floodwater spans curb-to-curb across the street, reaching near the lower wheel hub of a parked green-yellow auto-rickshaw and bicycle",
            "Active rainfall ripples visible across the water surface",
            "Overhead utility cables and a roadside pole stand immediately adjacent to the flooded curb",
            "Entrance steps and ramp leading into the gated compound appear above the current street water line",
          ],
          cannotConfirmFromImage:
            "Exact water depth across deeper road pockets, flow velocity, whether energized lines are down, exact school name/city, or how many children are inside or outside the gate.",
        },
      ],
      confirmedFacts: [
        {
          source: "text",
          statement: "Reporter states children are stuck near the school and water levels are rising.",
          exactEvidence: "Children are stuck near the school, roads are blocked and water levels are rising.",
        },
        {
          source: "image",
          statement: "Street outside the gated compound is flooded across the full road width during rain.",
          exactEvidence: "Flooded asphalt street with stranded auto-rickshaw, bicycle, and rain ripples.",
        },
        {
          source: "image",
          statement: "Overhead power/telecom cables and a utility pole border the flooded road.",
          exactEvidence: "Utility pole with bundled cables on the right edge beside submerged curb.",
        },
      ],
      aiInferredRisks: [
        {
          risk: "Electrocution hazard from submerged utility pole bases, streetlamps, or fallen wires",
          severity: "CRITICAL",
          confidence: "high",
          reasoning:
            "Utility pole and low-hanging overhead cables are visible directly beside standing water.",
          verificationQuestion: "Are any wires hanging low, sparking, or submerged near the school gate?",
        },
        {
          risk: "Rapid water rise trapping children or caregivers on ground level or in vehicles",
          severity: "CRITICAL",
          confidence: "high",
          reasoning:
            "Ongoing rain ripples in the photo combined with reporter's statement that water levels are rising.",
          verificationQuestion: "Can all children move onto the raised school steps or an upper floor safely right now?",
        },
        {
          risk: "Delayed ambulance or rescue access due to flooded road blockage",
          severity: "HIGH",
          confidence: "medium",
          reasoning:
            "Two-wheelers and auto-rickshaws appear parked/stranded along the curb, suggesting standard vehicles may stall.",
          verificationQuestion: "Which alternate high-ground street or approach road remains passable for rescue teams?",
        },
      ],
      informationGaps: [
        "Exact school name, ward/locality, city/district, and GPS pin for dispatchers",
        "Exact number of children and adults currently stranded, and whether anyone is injured or cold",
        "Whether children are safely inside an upper room of the school vs exposed on the street",
        "Whether electricity supply to the street/compound has been shut off",
      ],
      actionPlan: {
        immediate: [
          {
            title: "Move everyone to high dry ground indoors",
            detail:
              "Guide children and staff inside the compound and onto the highest accessible floor or dry raised platform away from the gate.",
            rationale: "Reduces drowning, cold-exposure, and open-drain fall risks while water rises.",
          },
          {
            title: "Call 112 and 1077 immediately with a landmark pin",
            detail:
              "Dial 112 (ERSS) and 1077 (District Disaster Control Room) with the school name, ward, headcount, and blocked road warning.",
            rationale: "Initiates municipal boat/high-clearance rescue dispatch and electricity isolation.",
          },
          {
            title: "Stay clear of poles, gates, and submerged cables",
            detail:
              "Keep everyone at least several meters away from metal poles, submerged electrical boxes, and wet metal gates.",
            rationale: "Standing floodwater near roadside poles carries acute stray-voltage risk.",
          },
        ],
        coordination: [
          {
            title: "Establish headcount and parent/teacher contact log",
            detail:
              "Write down the count and names of stranded children, note any medical needs, and preserve phone battery (enable low-power mode).",
            rationale: "Prevents separation confusion during evacuation and preserves communication.",
          },
          {
            title: "Notify local Child Helpline (1098) if minors are unaccompanied",
            detail:
              "If children are separated from guardians or school staff, alert 1098 along with 112 so child-protection teams coordinate safe shelter.",
            rationale: "Ensures verified custody and family reunification.",
          },
        ],
        doNotDo: [
          {
            title: "Do not walk or drive children through murky floodwater",
            detail:
              "Never attempt to wade or push vehicles through water where road curbs, open manholes, and live cables are hidden.",
            rationale: "Open drains and swept footing cause fatal accidents even in knee-deep water.",
          },
          {
            title: "Do not touch metal railings, poles, or wet switches",
            detail:
              "Avoid touching compound iron gates or utility poles while water is touching electrical infrastructure.",
            rationale: "Stray current cannot be seen before contact.",
          },
        ],
      },
      recommendedResourceTags: [
        "unified_emergency",
        "flood_rescue",
        "disaster_control",
        "child_protection",
        "medical_ambulance",
        "shelter_relief",
      ],
      authorityRolesToContact: [
        "Unified Emergency Dispatch (112)",
        "District Disaster Management Control Room / Municipal Flood Cell (1077)",
        "State Disaster Response / Fire & Water Rescue Team (1070 / 101)",
        "Local Electricity Distribution Fault Desk (via 112/1077 to isolate power)",
      ],
      dispatcherCallScript: {
        english:
          "Emergency flood rescue needed near [EXACT SCHOOL NAME & LANDMARK]. Roads are blocked and water levels are rising. Approximately [COUNT] children are stranded at [GROUND FLOOR / UPPER FLOOR]. Please dispatch water rescue and isolate roadside electrical supply.",
        hindi:
          "आपातकालीन बाढ़ बचाव सहायता चाहिए। स्थान: [स्कूल का सटीक नाम व लैंडमार्क]। सड़क पर पानी भर गया है और जलस्तर बढ़ रहा है। यहाँ लगभग [संख्या] बच्चे फंसे हैं। कृपया तुरंत बचाव दल भेजें और सड़क की बिजली सप्लाई बंद करवाएं।",
      },
      limitationsNotice:
        "Reference preview generated for demonstration. AI-inferred hazards must be verified on site. All emergency helplines below come strictly from verified public directories.",
    },
  },
  {
    id: "hindi-road-accident",
    labelEn: "Hindi voice report: road collision",
    labelHi: "हिंदी वॉइस रिपोर्ट: सड़क दुर्घटना",
    tagEn: "Hindi Audio + Text",
    tagHi: "हिंदी ऑडियो + टेक्स्ट",
    defaultRegion: "IN",
    defaultReportLanguage: "bilingual",
    text: "कृपया जल्दी मदद भेजें, मुख्य सड़क पर एक्सीडेंट हुआ है।",
    locationText: "NH-44 bypass stretch (km marker unconfirmed)",
    sampleAudio: [
      {
        url: "/samples/hindi-accident-voice.wav",
        name: "hindi-accident-voice.wav",
        mimeType: "audio/wav",
      },
    ],
    previewReport: {
      incidentTitle: "Two-Vehicle Road Collision with Reported Injury and Road Blockage",
      incidentTitleHi: "मुख्य सड़क पर दो वाहनों की टक्कर, एक व्यक्ति घायल व यातायात अवरुद्ध",
      detectedLanguages: ["Hindi (Devanagari)", "Hindi (Spoken Audio)"],
      category: "road_accident",
      secondaryCategories: ["medical_emergency"],
      urgency: "CRITICAL",
      urgencyRationale:
        "Active trauma injury reported in voice memo alongside full traffic blockage on a highway stretch creating secondary collision risk.",
      timeSensitivity: "Immediate trauma & traffic dispatch (0–10 minutes)",
      executiveSummary:
        "A Hindi voice message and text alert report a collision between two vehicles on the main road/NH-44 bypass stretch. One person is reported injured and traffic is completely blocked; exact kilometer marker, vehicle types, and injury severity are unconfirmed.",
      executiveSummaryHi:
        "हिंदी वॉइस संदेश और टेक्स्ट में मुख्य सड़क / NH-44 बाईपास हिस्से पर दो वाहनों की टक्कर की सूचना है। एक व्यक्ति घायल बताया गया है और यातायात पूरी तरह बंद है; सटीक किलोमीटर निशान और चोट की गंभीरता की पुष्टि शेष है।",
      locationSummary: {
        providedLocation: "NH-44 bypass stretch (km marker unconfirmed)",
        extractedLandmarks: ["Main road / NH-44 bypass stretch"],
        needsAddressVerification: true,
      },
      audioTranscripts: [
        {
          attachmentIndex: 0,
          detectedLanguage: "Hindi",
          originalTranscript:
            "मदद कीजिए, यहाँ मुख्य सड़क पर दो गाड़ियों की टक्कर हो गई है, एक व्यक्ति घायल है और ट्रैफिक पूरी तरह बंद है। कृपया तुरंत एम्बुलेंस भेजें।",
          translatedText:
            "Please help, two vehicles have collided here on the main road, one person is injured and traffic is completely blocked. Please send an ambulance immediately.",
          clarityNote: "Clear spoken Hindi voice recording.",
        },
      ],
      visualObservations: [],
      confirmedFacts: [
        {
          source: "audio",
          statement: "Two vehicles collided on the main road with one injured person and complete traffic stoppage.",
          exactEvidence: "दो गाड़ियों की टक्कर हो गई है, एक व्यक्ति घायल है और ट्रैफिक पूरी तरह बंद है",
        },
        {
          source: "text",
          statement: "Caller requested urgent assistance on NH-44 bypass stretch.",
          exactEvidence: "कृपया जल्दी मदद भेजें, मुख्य सड़क पर एक्सीडेंट हुआ है।",
        },
      ],
      aiInferredRisks: [
        {
          risk: "Secondary multi-vehicle pileup due to stalled traffic on highway bypass",
          severity: "CRITICAL",
          confidence: "high",
          reasoning: "Full lane blockage on fast-moving NH bypass creates immediate risk of approaching vehicles colliding.",
          verificationQuestion: "Are warning triangles, hazard lights, or safe traffic marshaling visible upstream?",
        },
        {
          risk: "Internal bleeding, spinal trauma, or delayed golden-hour care for the injured person",
          severity: "CRITICAL",
          confidence: "high",
          reasoning: "Voice note reports an injured victim without details on consciousness or bleeding.",
          verificationQuestion: "Is the injured person conscious, breathing normally, or heavily bleeding?",
        },
      ],
      informationGaps: [
        "Exact NH-44 kilometer milestone, nearest toll plaza, or town/flyover name",
        "Whether the injured person is trapped inside a vehicle or conscious/bleeding",
        "Whether fuel leakage or fire hazard is present at the crash site",
      ],
      actionPlan: {
        immediate: [
          {
            title: "Call 108, 112, and 1033 (Highway Helpline) immediately",
            detail:
              "Dial 108 for ambulance, 112 for police/fire, and 1033 for NHAI highway patrol & crane rescue using the nearest km stone.",
            rationale: "Triggers both medical trauma ambulance and highway lane-clearance patrol.",
          },
          {
            title: "Secure the perimeter upstream before approaching",
            detail:
              "Turn on hazard lights of stopped vehicles and place reflective triangles or visible markers safely upstream off the carriageway.",
            rationale: "Prevents secondary crashes into rescuers and victims.",
          },
        ],
        coordination: [
          {
            title: "Check consciousness and control external bleeding without moving neck/spine",
            detail:
              "Speak to the injured person, check breathing, and apply gentle clean cloth pressure to active bleeding only if safe.",
            rationale: "Protects airway and limits blood loss while preserving spinal alignment.",
          },
          {
            title: "Share nearest milestone or GPS coordinates with dispatcher",
            detail:
              "Read the nearest white/yellow highway kilometer post or nearby petrol pump/toll name to 1033/112.",
            rationale: "Highway ambulances require exact direction-of-travel lane info.",
          },
        ],
        doNotDo: [
          {
            title: "Do not pull or lift a crash victim unnecessarily",
            detail:
              "Unless there is active fire or imminent danger, do not twist or drag the injured person out of the vehicle.",
            rationale: "Improper movement can worsen spinal or internal injuries.",
          },
          {
            title: "Do not crowd around the lane or smoke near vehicles",
            detail: "Keep bystanders off active lanes and away from potential fuel spills.",
            rationale: "Prevents ignition hazards and keeps emergency lane open.",
          },
        ],
      },
      recommendedResourceTags: [
        "unified_emergency",
        "medical_ambulance",
        "highway_accident",
        "police_emergency",
      ],
      authorityRolesToContact: [
        "Emergency Ambulance & Trauma Service (108)",
        "NHAI Highway Accident Helpline (1033)",
        "Unified Police & Rescue Dispatch (112)",
      ],
      dispatcherCallScript: {
        english:
          "Urgent road accident on NH-44 bypass near [NEAREST KM STONE / TOLL]. Two vehicles collided, at least 1 person is injured, and the road is blocked. Please send an ambulance and highway patrol immediately.",
        hindi:
          "तुरंत सहायता भेजें। NH-44 बाईपास पर [निकटतम किमी पत्थर / टोल] के पास दो गाड़ियों की टक्कर हुई है। एक व्यक्ति घायल है और सड़क पूरी तरह बंद है। कृपया एम्बुलेंस (108) और हाईवे पेट्रोल (1033) भेजें।",
      },
      limitationsNotice:
        "Reference preview generated for demonstration. Verify vehicle hazards and patient status locally. Helplines listed are verified statutory numbers.",
    },
  },
  {
    id: "food-water-screenshot",
    labelEn: "Chat screenshot: water & food shortage",
    labelHi: "चैट स्क्रीनशॉट: पानी और राशन संकट",
    tagEn: "Screenshot + Hinglish",
    tagHi: "स्क्रीनशॉट + हिंग्लिश",
    defaultRegion: "IN",
    defaultReportLanguage: "bilingual",
    text: "Received this screenshot from our ward volunteer group. Please organize what is needed and who to contact.",
    locationText: "Ward 14, Block C near Railway Fatak (city/district unconfirmed)",
    sampleImages: [
      {
        url: "/samples/food-shortage-screenshot.png",
        name: "food-shortage-screenshot.png",
        mimeType: "image/png",
      },
    ],
    previewReport: {
      incidentTitle: "Post-Waterlogging Drinking Water, Milk, ORS & Ration Shortage (35 Families)",
      incidentTitleHi: "जलभराव के बाद 35 परिवारों में पेयजल, दूध, ORS और राशन की गंभीर कमी",
      detectedLanguages: ["English", "Hinglish (Romanized Hindi)"],
      category: "food_shortage",
      secondaryCategories: ["flood_waterlogging", "medical_emergency"],
      urgency: "HIGH",
      urgencyRationale:
        "35 families including 6 young children and 2 elderly residents reportedly lack clean drinking water, milk, and ORS since yesterday while vehicle access remains cut off.",
      timeSensitivity: "Urgent relief coordination within 1–3 hours",
      executiveSummary:
        "Messages captured in the Ward 14 Relief Coordination screenshot report that Block C's water tank has been empty since yesterday morning, leaving approximately 35 families near Railway Fatak without clean drinking water or dry rations. A volunteer notes 2 elderly residents and 6 young children are present, milk and ORS are depleted, and the access road remains closed to supply trucks.",
      executiveSummaryHi:
        "वार्ड 14 राहत समूह के स्क्रीनशॉट के अनुसार कल सुबह से ब्लॉक C की पानी की टंकी खाली है और रेलवे फाटक के पास लगभग 35 परिवार बिना स्वच्छ पेयजल व सूखे राशन के हैं। स्वयंसेवक के अनुसार वहाँ 2 बुजुर्ग और 6 छोटे बच्चे हैं, दूध और ORS समाप्त हो चुका है, तथा सड़क बंद होने से सप्लाई ट्रक अंदर नहीं आ पा रहा है।",
      locationSummary: {
        providedLocation: "Ward 14, Block C near Railway Fatak (city/district unconfirmed)",
        extractedLandmarks: ["Ward 14", "Block C water tank", "Railway Fatak"],
        needsAddressVerification: true,
      },
      audioTranscripts: [],
      visualObservations: [
        {
          attachmentIndex: 0,
          summary:
            "Messaging screenshot titled 'Ward 14 Relief Coordination Group' showing three messages sent between 10:18 AM and 10:24 AM.",
          observableIndicators: [
            "Sunita Verma (10:18 AM): Block C water tank empty since yesterday morning; ~35 families near Railway Fatak lack clean drinking water or dry rations after waterlogging",
            "Ramesh (Volunteer, 10:21 AM): 2 elderly persons ('2 buzurg') and 6 small children ('6 chhote bachche'); milk and ORS exhausted; supply truck blocked by closed road",
            "Coordinator Note (10:24 AM): Requests urgent food kits, drinking water, and escalation to district control",
          ],
          cannotConfirmFromImage:
            "City/district name, sender phone numbers, exact point of contact inside Block C, or whether smaller carts/boats can traverse the blocked road.",
        },
      ],
      confirmedFacts: [
        {
          source: "image",
          statement: "Screenshot reports ~35 families near Block C / Railway Fatak without clean drinking water or dry rations.",
          exactEvidence: "Around 35 families near Railway Fatak have no clean drinking water or dry rations after the waterlogging.",
        },
        {
          source: "image",
          statement: "Volunteer reports 2 elderly people and 6 young children with milk and ORS depleted.",
          exactEvidence: "2 buzurg aur 6 chhote bachche hain, milk aur ORS bhi khatam ho gaya hai.",
        },
      ],
      aiInferredRisks: [
        {
          risk: "Dehydration and waterborne illness among infants, children, and elderly residents",
          severity: "HIGH",
          confidence: "high",
          reasoning: "No clean drinking water since previous morning combined with exhausted ORS and milk stocks.",
          verificationQuestion: "Is anyone showing signs of fever, severe diarrhea, or dehydration requiring 108 medical dispatch?",
        },
        {
          risk: "Relief delivery failure if standard trucks are dispatched onto a blocked road",
          severity: "MODERATE",
          confidence: "high",
          reasoning: "Volunteer states the access road is closed to supply trucks.",
          verificationQuestion: "What is the nearest passable drop-off point where volunteers can carry hand-portable water/ration packs?",
        },
      ],
      informationGaps: [
        "City, district, and state for Ward 14 / Block C / Railway Fatak",
        "Verified on-site coordinator name and callback number for receiving deliveries",
        "Last-mile access method from nearest open road (footbridge, handcart, or shallow boat)",
      ],
      actionPlan: {
        immediate: [
          {
            title: "Escalate to District Disaster Control Room (1077) with city/district added",
            detail:
              "Call 1077 and report 35 marooned households including 6 children and 2 seniors needing potable water tankers/packets and ORS.",
            rationale: "DDMC authorizes municipal water tankers, medical kits, and local PDS emergency distribution.",
          },
          {
            title: "Confirm last-mile handoff point before dispatching supplies",
            detail:
              "Ask Ramesh or Sunita in the ward group for the exact passable road junction where smaller carts or volunteers can receive supplies.",
            rationale: "Prevents relief vehicles from turning back at the blocked street.",
          },
        ],
        coordination: [
          {
            title: "Request medical/ORS replenishment and child/elderly priority packs",
            detail:
              "Contact 1098 (if children need urgent care), 14567 (Elderline), 1967 (PDS helpline), and regional branches of Indian Red Cross, Goonj, or Akshaya Patra.",
            rationale: "Combines statutory ration/health channels with verified NGO relief kitchens and kits.",
          },
          {
            title: "Advise households on temporary water safety",
            detail:
              "Share guidance not to consume standing floodwater and to boil or chlorinate stored water if fuel is available until potable water arrives.",
            rationale: "Prevents acute cholera/gastroenteritis outbreaks post-waterlogging.",
          },
        ],
        doNotDo: [
          {
            title: "Do not forward unverified private bank/UPI donation links",
            detail: "Channel relief only through district control rooms or verified official NGO portals.",
            rationale: "Protects donors and ensures aid reaches the verified ward coordinator.",
          },
        ],
      },
      recommendedResourceTags: [
        "food_relief",
        "disaster_control",
        "shelter_relief",
        "child_protection",
        "senior_support",
        "medical_ambulance",
      ],
      authorityRolesToContact: [
        "District Disaster Management Control Room (1077)",
        "State Food & Civil Supplies / PDS Helpline (1967)",
        "Indian Red Cross / Akshaya Patra / Goonj Regional Relief Desks",
        "Child Helpline (1098) & Elderline (14567) for vulnerable residents",
      ],
      dispatcherCallScript: {
        english:
          "Requesting urgent drinking water, ORS, milk, and dry rations for approximately 35 waterlogged families in Ward 14, Block C near Railway Fatak, [CITY/DISTRICT]. Two elderly residents and six young children are affected, and the main approach road is blocked for trucks. Nearest passable drop point is [LANDMARK].",
        hindi:
          "वार्ड 14, ब्लॉक C, रेलवे फाटक के पास [शहर/जिला] में जलभराव से फंसे लगभग 35 परिवारों के लिए स्वच्छ पेयजल, ORS, दूध और सूखे राशन की तत्काल आवश्यकता है। यहाँ 2 बुजुर्ग और 6 छोटे बच्चे हैं और सप्लाई ट्रक के लिए सड़क बंद है। कृपया 1077 व स्थानीय प्रशासन से राहत भिजवाएं।",
      },
      limitationsNotice:
        "Reference preview generated for demonstration. Confirm the city/district and local coordinator contact before mobilizing relief vehicles.",
    },
  },
  {
    id: "missing-child-bilingual",
    labelEn: "Bilingual alert: missing 7-year-old",
    labelHi: "द्विभाषी सूचना: 7 वर्षीय लापता बच्चा",
    tagEn: "Hindi + English Text",
    tagHi: "हिंदी + अंग्रेजी टेक्स्ट",
    defaultRegion: "IN",
    defaultReportLanguage: "bilingual",
    text: "मेरा 7 साल का भतीजा आर्यन शाम 5:15 बजे से सब्जी मंडी गेट नंबर 2 के पास से लापता है। उसने नीली टी-शर्ट और काली पैंट पहनी है। Please help, we don't know which portal or helpline to call first.",
    locationText: "Sabzi Mandi Gate No. 2 (city and police station unconfirmed)",
    previewReport: {
      incidentTitle: "Missing 7-Year-Old Child (Aryan) Last Seen Near Sabzi Mandi Gate No. 2",
      incidentTitleHi: "7 वर्षीय बच्चा आर्यन सब्जी मंडी गेट नंबर 2 के पास से लापता",
      detectedLanguages: ["Hindi (Devanagari)", "English"],
      category: "missing_person",
      secondaryCategories: ["public_safety"],
      urgency: "CRITICAL",
      urgencyRationale:
        "Missing 7-year-old minor in a crowded public market area; immediate hours are critical for CCTV preservation and local search.",
      timeSensitivity: "Immediate action required (every minute matters)",
      executiveSummary:
        "A bilingual report states that a 7-year-old boy named Aryan has been missing since 5:15 PM near Sabzi Mandi Gate No. 2, wearing a blue T-shirt and black pants. City/district and family callback details are not yet included.",
      executiveSummaryHi:
        "प्राप्त सूचना के अनुसार 7 वर्षीय आर्यन शाम 5:15 बजे से सब्जी मंडी गेट नंबर 2 के पास से लापता है। उसने नीली टी-शर्ट और काली पैंट पहनी है। शहर/जिला और संपर्क नंबर अभी दर्ज नहीं हैं।",
      locationSummary: {
        providedLocation: "Sabzi Mandi Gate No. 2 (city and police station unconfirmed)",
        extractedLandmarks: ["Sabzi Mandi Gate No. 2"],
        needsAddressVerification: true,
      },
      audioTranscripts: [],
      visualObservations: [],
      confirmedFacts: [
        {
          source: "text",
          statement: "Child's name is Aryan, age 7, last seen near Sabzi Mandi Gate No. 2 at 5:15 PM.",
          exactEvidence: "मेरा 7 साल का भतीजा आर्यन शाम 5:15 बजे से सब्जी मंडी गेट नंबर 2 के पास से लापता है।",
        },
        {
          source: "text",
          statement: "Clothing description: blue T-shirt and black pants.",
          exactEvidence: "उसने नीली टी-शर्ट और काली पैंट पहनी है।",
        },
      ],
      aiInferredRisks: [
        {
          risk: "Rapid movement away from market perimeter or transit exit points (bus stand / auto stand)",
          severity: "CRITICAL",
          confidence: "high",
          reasoning: "Sabzi Mandi gates typically connect to crowded transport corridors.",
          verificationQuestion: "Which city/police station jurisdiction covers this Sabzi Mandi, and is a recent clear photo available?",
        },
      ],
      informationGaps: [
        "City, district, and nearest police station name",
        "Recent clear photograph of Aryan (do not share publicly without guardian consent; give directly to police/1098)",
        "Height, footwear color, spoken language, or any distinctive mark",
        "Guardian callback phone number for police & Childline",
      ],
      actionPlan: {
        immediate: [
          {
            title: "Call 112 (Police) and 1098 (Child Helpline) right now",
            detail:
              "Give Aryan's age (7), last seen time (5:15 PM), location (Sabzi Mandi Gate No. 2), and clothing (blue T-shirt, black pants) to 112 and 1098 simultaneously.",
            rationale: "Triggers immediate patrol alert, market loudspeaker announcement, and child-protection desk coordination.",
          },
          {
            title: "Alert market security and preserve Gate No. 2 CCTV footage",
            detail:
              "Ask the market association / nearby shopkeepers immediately to check and save CCTV footage starting from 5:00 PM.",
            rationale: "Shop DVR systems can overwrite or delay police access if not flagged early.",
          },
        ],
        coordination: [
          {
            title: "File a formal Missing Person report at the nearest Police Station and register on Khoya-Paya / TrackChild",
            detail:
              "Do not wait 24 hours; Indian guidelines treat missing-child cases as urgent cognizable matters. Upload details on khoyapaya.gov.in after police report.",
            rationale: "Links case into nationwide TrackChild / Mission Vatsalya and police databases.",
          },
        ],
        doNotDo: [
          {
            title: "Do not delay police reporting waiting 24 hours",
            detail: "Report immediately—there is no waiting period for a missing child.",
            rationale: "First hours determine CCTV recovery and transport hub checks.",
          },
          {
            title: "Do not post unverified guardian phone numbers recklessly without safety caution",
            detail: "Coordinate verified tips through local police / 112 / 1098 to avoid hoax calls or ransom scams.",
            rationale: "Families of missing children are frequently targeted by fraudsters.",
          },
        ],
      },
      recommendedResourceTags: [
        "unified_emergency",
        "missing_person",
        "child_protection",
        "police_emergency",
      ],
      authorityRolesToContact: [
        "Unified Police Dispatch (112 / 100)",
        "Child Helpline (1098)",
        "Nearest Police Station & Khoya-Paya / TrackChild Official Portal",
      ],
      dispatcherCallScript: {
        english:
          "Urgent missing child report: 7-year-old boy Aryan missing since 5:15 PM near Sabzi Mandi Gate No. 2, [CITY]. Wearing a blue T-shirt and black pants. Requesting immediate patrol check, transit hub alert, and Gate 2 CCTV preservation.",
        hindi:
          "तुरंत सहायता करें: 7 वर्षीय बच्चा आर्यन शाम 5:15 बजे से सब्जी मंडी गेट नंबर 2, [शहर] के पास से लापता है। उसने नीली टी-शर्ट और काली पैंट पहनी है। कृपया तुरंत पुलिस गश्त, नज़दीकी बस/स्टेशन अलर्ट और गेट 2 के सीसीटीवी की जांच करवाएं।",
      },
      limitationsNotice:
        "Reference preview generated for demonstration. Report immediately to 112/1098 and nearest police station.",
    },
  },
];

export const SAMPLE_SCENARIO_MAP: ReadonlyMap<string, SampleScenario> = new Map(
  SAMPLE_SCENARIOS.map((scenario) => [scenario.id, scenario]),
);

export function buildPreviewResponse(
  scenarioId: string,
  regionOverride?: RegionCode,
  reportLanguageOverride?: ReportLanguage,
): AnalyzeResponsePayload | null {
  const scenario = SAMPLE_SCENARIO_MAP.get(scenarioId);
  if (!scenario) return null;

  const region = regionOverride ?? scenario.defaultRegion;
  const reportLanguage = reportLanguageOverride ?? scenario.defaultReportLanguage;

  const matchedResources = matchVerifiedResources({
    region,
    category: scenario.previewReport.category,
    secondaryCategories: scenario.previewReport.secondaryCategories,
    recommendedTags: scenario.previewReport.recommendedResourceTags,
    urgency: scenario.previewReport.urgency,
  });

  return {
    report: scenario.previewReport,
    matchedResources,
    metadata: {
      mode: "reference_preview",
      model: "reference-preview-v1",
      analyzedAt: new Date().toISOString(),
      inputSummary: {
        textChars: scenario.text.length,
        imageCount: scenario.sampleImages?.length ?? 0,
        audioCount: scenario.sampleAudio?.length ?? 0,
        region,
        reportLanguage,
      },
    },
  };
}
