/**
 * Shared Body Mass Index (BMI) utility used across Health Tracker,
 * Patient Profile, Patient Registration, and Disease Screening forms.
 *
 * Units: height in centimeters (cm), weight in kilograms (kg).
 * Valid bounds: height 50-250 cm, weight 10-300 kg.
 */

export function calculateBmi(weightKg, heightCm) {
  const w = typeof weightKg === 'number' ? weightKg : parseFloat(weightKg)
  const h = typeof heightCm === 'number' ? heightCm : parseFloat(heightCm)
  if (Number.isNaN(w) || Number.isNaN(h) || h < 50 || h > 250 || w < 10 || w > 300) {
    return null
  }
  const hm = h / 100
  return Math.round((w / (hm * hm)) * 10) / 10
}

/**
 * Standard WHO adult BMI categories with South Asian / ICMR context.
 */
export function classifyBmi(bmi) {
  const val = typeof bmi === 'number' ? bmi : parseFloat(bmi)
  if (Number.isNaN(val) || val <= 0) return null

  if (val < 18.5) {
    return {
      key: 'underweight',
      labelEn: 'Underweight',
      labelHi: 'कम वजन',
      badgeCls: 'bg-sky-50 text-sky-700 border-sky-200',
      asianNoteEn: 'Standard & Asian WHO cutoff (< 18.5 kg/m2). Consider nutritional review if unintended weight loss occurs.',
      asianNoteHi: 'मानक और एशियाई WHO श्रेणी (< 18.5 kg/m2)। यदि वजन अचानक कम हुआ है तो पोषण संबंधी जांच कराएं।',
    }
  }
  if (val < 23.0) {
    return {
      key: 'normal',
      labelEn: 'Normal Weight',
      labelHi: 'सामान्य वजन',
      badgeCls: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
      asianNoteEn: 'Within both standard WHO (18.5–24.9) and ICMR/Asia-Pacific (18.5–22.9) normal range.',
      asianNoteHi: 'मानक WHO (18.5–24.9) और ICMR/एशियाई सामान्य सीमा (18.5–22.9) दोनों के भीतर है।',
    }
  }
  if (val < 25.0) {
    return {
      key: 'asian_overweight',
      labelEn: 'Normal (Elevated for South Asian Cutoff)',
      labelHi: 'सामान्य (दक्षिण एशियाई सीमा के अनुसार थोड़ा अधिक)',
      badgeCls: 'bg-amber-50 text-[#D97706] border-amber-200',
      asianNoteEn: 'Standard WHO considers 18.5–24.9 normal, while ICMR/Asia-Pacific consensus flags >= 23.0 kg/m2 as overweight for Indian adults.',
      asianNoteHi: 'मानक WHO इसे सामान्य (18.5–24.9) मानता है, लेकिन भारतीय वयस्कों के लिए ICMR >= 23.0 kg/m2 पर सतर्क रहने की सलाह देता है।',
    }
  }
  if (val < 30.0) {
    return {
      key: 'overweight',
      labelEn: 'Overweight',
      labelHi: 'अधिक वजन',
      badgeCls: 'bg-amber-50 text-[#D97706] border-amber-200',
      asianNoteEn: 'WHO Overweight (25.0–29.9 kg/m2). ICMR/Asia-Pacific consensus defines >= 25.0 kg/m2 as obesity cutoff in Asian Indian adults.',
      asianNoteHi: 'WHO के अनुसार अधिक वजन (25.0–29.9 kg/m2)। भारतीय वयस्कों के लिए ICMR >= 25.0 को मोटापे की सीमा मानता है।',
    }
  }
  return {
    key: 'obese',
    labelEn: 'Obesity Range',
    labelHi: 'मोटापा श्रेणी',
    badgeCls: 'bg-red-50 text-[#DC2626] border-red-200',
    asianNoteEn: 'BMI >= 30.0 kg/m2. Discuss metabolic screening (blood sugar, lipid profile, blood pressure) with a qualified doctor.',
    asianNoteHi: 'BMI >= 30.0 kg/m2। योग्य डॉक्टर से ब्लड शुगर, कोलेस्ट्रॉल और ब्लड प्रेशर की जांच पर सलाह लें।',
  }
}
