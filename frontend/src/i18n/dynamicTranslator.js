/**
 * Dynamic Backend Content Translator (English -> Hindi when lang === 'hi').
 * Preserves numbers, units (mg/dL, mmHg, %, kg/m2), dates, IDs (P001, APT-...),
 * and standard medical abbreviations (HbA1c, BMI, LDL, HDL, ECG, SHAP).
 * Never modifies underlying ML prediction values.
 */

const RISK_MAP = {
  Low: 'कम जोखिम (Low)',
  Moderate: 'मध्यम जोखिम (Moderate)',
  High: 'उच्च जोखिम (High)',
  'Not Assessed': 'आकलन नहीं हुआ',
  Pending: 'लंबित',
}

const STATUS_MAP = {
  booked: 'बुक किया गया',
  confirmed: 'स्वीकृत',
  rejected: 'अस्वीकृत',
  completed: 'पूर्ण',
  cancelled: 'रद्द',
  rescheduled: 'पुनर्निर्धारित',
  pending_review: 'समीक्षा लंबित',
  extracted: 'निकाला गया',
  edited: 'संपादित',
  missing: 'अनुपलब्ध',
}

const TERM_MAP = {
  Pregnancies: 'गर्भधारण (Pregnancies)',
  Glucose: 'ग्लूकोज (Glucose)',
  'Blood Glucose': 'ब्लड ग्लूकोज',
  'Blood Pressure': 'रक्तचाप (Blood Pressure)',
  'Systolic BP': 'सिस्टोलिक BP',
  'Diastolic BP': 'डायस्टोलिक BP',
  'Skin Thickness': 'त्वचा की मोटाई',
  Insulin: 'इंसुलिन (Insulin)',
  BMI: 'BMI',
  'Diabetes Pedigree': 'डायबिटीज़ पेडिग्री',
  Age: 'उम्र (Age)',
  Gender: 'लिंग (Gender)',
  Height: 'ऊँचाई (Height)',
  Weight: 'वज़न (Weight)',
  Cholesterol: 'कोलेस्ट्रॉल (Cholesterol)',
  'Cholesterol Level': 'कोलेस्ट्रॉल स्तर',
  'Total Cholesterol': 'कुल कोलेस्ट्रॉल (Total Cholesterol)',
  'HDL Cholesterol': 'HDL कोलेस्ट्रॉल',
  'LDL Cholesterol': 'LDL कोलेस्ट्रॉल',
  Triglycerides: 'ट्राइग्लिसराइड्स (Triglycerides)',
  HbA1c: 'HbA1c',
  Smoking: 'धूम्रपान',
  'Smoking Status': 'धूम्रपान स्थिति',
  Alcohol: 'शराब सेवन',
  'Physical Activity': 'शारीरिक गतिविधि',
  'Full Name': 'पूरा नाम',
  'Date of Birth': 'जन्म तिथि',
  'Phone Number': 'फ़ोन नंबर',
  Address: 'पता',
  Male: 'पुरुष',
  Female: 'महिला',
  Other: 'अन्य',
  Yes: 'हाँ',
  No: 'नहीं',
  Never: 'कभी नहीं',
  Former: 'पूर्व में',
  Current: 'वर्तमान',
  Active: 'सक्रिय',
  Inactive: 'निष्क्रिय',
  Sedentary: 'कम सक्रिय',
  Normal: 'सामान्य',
  'Above Normal': 'सामान्य से अधिक',
  'Well Above Normal': 'काफ़ी अधिक',
  'General Physician': 'सामान्य चिकित्सक (General Physician)',
  Endocrinologist: 'एंडोक्राइनोलॉजिस्ट (हार्मोन व मधुमेह विशेषज्ञ)',
  Diabetologist: 'डायबेटोलॉजिस्ट (मधुमेह विशेषज्ञ)',
  Cardiologist: 'कार्डियोलॉजिस्ट (हृदय रोग विशेषज्ञ)',
  'Internal Medicine': 'आंतरिक चिकित्सा (Internal Medicine)',
  'All Recommended': 'सभी अनुशंसित विशेषज्ञ',
  patient: 'मरीज',
  doctor: 'डॉक्टर',
  admin: 'एडमिन',
}

const EXACT_PHRASE_MAP = {
  'Random Forest (Balanced, PIMA Dataset)': 'रैंडम फ़ॉरेस्ट (संतुलित, PIMA डेटासेट)',
  'Gradient Boosting (Cardiovascular Dataset)': 'ग्रेडिएंट बूस्टिंग (हृदय रोग डेटासेट)',
  'Rule-Based Scoring Engine (Demo Fallback)': 'नियम-आधारित स्कोरिंग इंजन (डेमो फ़ॉलबैक)',
  'Schedule laboratory HbA1c and fasting plasma glucose confirmation promptly.':
    'कृपया शीघ्र लैब से HbA1c और फास्टिंग प्लाज़्मा ग्लूकोज की पुष्टि जांच कराएं।',
  'Consult an Endocrinologist, Diabetologist, or General Physician within 1-2 weeks.':
    '1-2 सप्ताह के भीतर एंडोक्राइनोलॉजिस्ट, डायबेटोलॉजिस्ट या सामान्य चिकित्सक से परामर्श लें।',
  'Discuss structured nutrition, physical activity, and weight management with your clinician.':
    'अपने डॉक्टर से संतुलित आहार, नियमित व्यायाम और वज़न प्रबंधन की योजना पर चर्चा करें।',
  'Schedule a follow-up fasting glucose and HbA1c screening with your doctor.':
    'अपने डॉक्टर के साथ फॉलो-अप फास्टिंग ग्लूकोज और HbA1c जांच तय करें।',
  'Discuss preventive nutrition and regular aerobic activity habits.':
    'संतुलित आहार और नियमित शारीरिक गतिविधि की आदतों पर चर्चा करें।',
  'Track weight/BMI and blood pressure periodically.':
    'समय-समय पर वज़न/BMI और रक्तचाप (BP) की जांच करते रहें।',
  'Maintain routine preventive health checkups and annual metabolic screening.':
    'नियमित स्वास्थ्य जांच और वार्षिक मेटाबोलिक स्क्रीनिंग जारी रखें।',
  'Continue balanced nutrition and regular physical activity.':
    'संतुलित भोजन और नियमित शारीरिक गतिविधि जारी रखें।',
  'Schedule prompt evaluation with a Cardiologist or General Physician.':
    'शीघ्र कार्डियोलॉजिस्ट (हृदय विशेषज्ञ) या सामान्य चिकित्सक से परामर्श लें।',
  'Discuss resting ECG, fasting lipid panel, and blood pressure monitoring.':
    'ECG, फास्टिंग लिपिड पैनल और नियमित रक्तचाप निगरानी पर चर्चा करें।',
  'Seek immediate emergency care if chest pain, breathlessness, dizziness, or numbness occur.':
    'यदि सीने में दर्द, सांस फूलना, चक्कर या सुन्नपन हो, तो तुरंत आपातकालीन चिकित्सा सेवा लें।',
  'Review blood pressure and fasting lipid profile with a physician.':
    'डॉक्टर से अपने रक्तचाप और फास्टिंग लिपिड प्रोफ़ाइल की समीक्षा कराएं।',
  'Discuss heart-healthy nutrition, smoking cessation (if applicable), and regular physical activity.':
    'हृदय-अनुकूल आहार, धूम्रपान छोड़ने (यदि लागू हो) और नियमित व्यायाम पर चर्चा करें।',
  'Schedule follow-up cardiovascular screening within 3-6 months.':
    '3-6 महीनों के भीतर फॉलो-अप हृदय रोग स्क्रीनिंग कराएं।',
  'Maintain annual blood pressure and lipid health checks.':
    'वार्षिक रक्तचाप और लिपिड जांच नियमित कराते रहें।',
  'Continue regular physical activity and heart-healthy dietary habits.':
    'नियमित व्यायाम और हृदय-स्वस्थ खानपान जारी रखें।',
  'Confirm fasting plasma glucose and laboratory HbA1c values.':
    'लैब से फास्टिंग ग्लूकोज और HbA1c मानों की पुष्टि कराएं।',
  'Review weight/BMI targets and structured nutrition or physical activity plans.':
    'वज़न/BMI लक्ष्य और संतुलित आहार/व्यायाम योजना की समीक्षा करें।',
  'Discuss family history and blood pressure targets with an Endocrinologist or Physician.':
    'एंडोक्राइनोलॉजिस्ट या चिकित्सक से पारिवारिक इतिहास और रक्तचाप लक्ष्यों पर चर्चा करें।',
  'Confirm office/home resting blood pressure readings across multiple days.':
    'कई दिनों तक आराम की स्थिति में रक्तचाप (BP) रीडिंग दर्ज कर पुष्टि करें।',
  'Request a fasting lipid profile (Total Cholesterol, LDL, HDL, Triglycerides).':
    'फास्टिंग लिपिड प्रोफ़ाइल (Total Cholesterol, LDL, HDL, Triglycerides) जांच कराएं।',
  'Consult a Cardiologist or General Physician regarding modifiable cardiovascular factors.':
    'सुधार योग्य हृदय कारकों के लिए कार्डियोलॉजिस्ट या सामान्य चिकित्सक से परामर्श लें।',
  'Coordinated medical review recommended: consult a Cardiologist and Endocrinologist/Diabetologist (or General Physician).':
    'समन्वित चिकित्सा समीक्षा की सलाह: कार्डियोलॉजिस्ट और एंडोक्राइनोलॉजिस्ट/डायबेटोलॉजिस्ट (या सामान्य चिकित्सक) से परामर्श लें।',
  'Consult an Endocrinologist, Diabetologist, or General Physician with confirmatory fasting glucose/HbA1c.':
    'फास्टिंग ग्लूकोज/HbA1c पुष्टि के साथ एंडोक्राइनोलॉजिस्ट, डायबेटोलॉजिस्ट या सामान्य चिकित्सक से मिलें।',
  'Consult a Cardiologist or General Physician with resting blood pressure log and lipid panel.':
    'रक्तचाप लॉग और लिपिड पैनल के साथ कार्डियोलॉजिस्ट या सामान्य चिकित्सक से मिलें।',
  'Both metabolic and cardiovascular inputs appear within baseline reference thresholds.':
    'मेटाबोलिक और हृदय रोग दोनों से जुड़े मान सामान्य संदर्भ सीमा के भीतर प्रतीत होते हैं।',
  'Low physical activity is an actionable shared lifestyle factor for both conditions.':
    'कम शारीरिक गतिविधि दोनों स्थितियों के लिए सुधार योग्य साझा जीवनशैली कारक है।',
  'Type-2 Diabetes and Cardiovascular Disease risks are evaluated by two independent trained ML models. Statistical correlation does not prove causation, and probabilities are NOT combined into an invented single score.':
    'टाइप-2 मधुमेह और हृदय रोग जोखिम का आकलन दो स्वतंत्र प्रशिक्षित ML मॉडल द्वारा किया जाता है। सांख्यिकीय सहसंबंध कारण सिद्ध नहीं करता, और दोनों संभावनाओं को मिलाकर कोई कृत्रिम एकल स्कोर नहीं बनाया गया है।',
  'SHAP (SHapley Additive exPlanations) reflects feature importance inside the ML model — it demonstrates statistical model attribution, not biological causation.':
    'SHAP मान ML मॉडल के भीतर प्रत्येक पैरामीटर के प्रभाव को दर्शाते हैं — यह सांख्यिकीय योगदान दिखाता है, प्रत्यक्ष जैविक कारण नहीं।',
  'Evaluated on strictly held-out 20% test split (154 records) from PIMA Indians Diabetes public dataset using leak-free median imputation and standard scaling. Not clinically validated.':
    'PIMA Indians Diabetes सार्वजनिक डेटासेट के 20% होल्ड-आउट टेस्ट विभाजन (154 रिकॉर्ड) पर मूल्यांकित। यह क्लिनिकल सत्यापन नहीं है।',
}

export function translateRiskLevel(level, lang) {
  if (lang !== 'hi' || !level) return level || 'Not Assessed'
  return RISK_MAP[level] || level
}

export function translateStatus(status, lang) {
  if (lang !== 'hi' || !status) return status
  return STATUS_MAP[String(status).toLowerCase()] || status
}

export function translateTerm(term, lang) {
  if (lang !== 'hi' || !term) return term
  return TERM_MAP[term] || term
}

export function translateDynamicText(text, lang) {
  if (lang !== 'hi' || !text) return text
  const s = String(text).trim()
  if (EXACT_PHRASE_MAP[s]) return EXACT_PHRASE_MAP[s]

  // Pattern: Diabetes/CV summary from ml_service.py
  let m = s.match(/^The Type-2 Diabetes screening model estimated a (\w+) risk tier\. Upward model contributions came primarily from (.+?)\.(?: Factors pulling the estimate downward included (.+?)\.)?$/)
  if (m) {
    const lvl = translateRiskLevel(m[1], 'hi')
    let out = `टाइप-2 मधुमेह स्क्रीनिंग मॉडल ने ${lvl} स्तर का आकलन किया है। जोखिम बढ़ाने में मुख्य योगदान ${m[2]} का रहा।`
    if (m[3]) out += ` जोखिम कम करने वाले कारकों में ${m[3]} शामिल रहे।`
    return out
  }

  m = s.match(/^The Cardiovascular screening model estimated a (\w+) risk tier\. Primary upward contributions came from (.+?)\.(?: Protective \/ downward factors included (.+?)\.)?$/)
  if (m) {
    const lvl = translateRiskLevel(m[1], 'hi')
    let out = `हृदय रोग स्क्रीनिंग मॉडल ने ${lvl} स्तर का आकलन किया है। मुख्य बढ़ोतरी योगदान ${m[2]} से रहा।`
    if (m[3]) out += ` सुरक्षात्मक कारकों में ${m[3]} शामिल रहे।`
    return out
  }

  // Pattern: Shared factor messages
  m = s.match(/^Elevated BMI \(([^)]+)\) relates to both metabolic and cardiovascular screening tiers\.$/)
  if (m) return `बढ़ा हुआ BMI (${m[1]}) मेटाबोलिक और हृदय रोग दोनों स्क्रीनिंग स्तरों से जुड़ा है।`

  m = s.match(/^Elevated Blood Glucose \(([^)]+)\) influences both screening assessments\.$/)
  if (m) return `बढ़ा हुआ ब्लड ग्लूकोज (${m[1]}) दोनों स्वास्थ्य आकलनों को प्रभावित करता है।`

  m = s.match(/^Elevated Blood Pressure \(([^)]+)\) contributes to cardiovascular strain and metabolic follow-up\.$/)
  if (m) return `उच्च रक्तचाप (${m[1]}) हृदय दबाव और मेटाबोलिक फॉलो-अप दोनों के लिए महत्वपूर्ण है।`

  // Pattern: Alerts
  m = s.match(/^Diabetes risk (\w+) \(([^)]+)\)\. Glucose: ([^.]+)\.$/)
  if (m) return `मधुमेह जोखिम ${translateRiskLevel(m[1], 'hi')} (${m[2]})। ग्लूकोज: ${m[3]}।`

  m = s.match(/^Cardiovascular risk (\w+) \(([^)]+)\)\. Systolic BP: ([^.]+)\.$/)
  if (m) return `हृदय रोग जोखिम ${translateRiskLevel(m[1], 'hi')} (${m[2]})। सिस्टोलिक BP: ${m[3]}।`

  m = s.match(/^Dr\. (.+?) accepted your appointment \(([^)]+)\) on ([^ ]+) at ([^.]+)\.$/)
  if (m) return `डॉ. ${m[1]} ने आपका अपॉइंटमेंट (${m[2]}) दिनांक ${m[3]} को ${m[4]} बजे स्वीकार कर लिया है।`

  m = s.match(/^Dr\. (.+?) declined appointment ([^.]+)\. Please select another available slot\.$/)
  if (m) return `डॉ. ${m[1]} ने अपॉइंटमेंट ${m[2]} अस्वीकार कर दिया है। कृपया कोई अन्य उपलब्ध स्लॉट चुनें।`

  return s
}
