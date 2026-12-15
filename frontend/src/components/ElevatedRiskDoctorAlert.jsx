import React from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Stethoscope, ShieldAlert, ArrowRight, Info } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import { getRecommendedSpecialties, isElevatedRisk } from '../utils/doctorRecommendationUtils'

export default function ElevatedRiskDoctorAlert({ condition, riskLevel, probability }) {
  const navigate = useNavigate()
  const { riskAssessments, setDoctorSearchIntent } = useApp()
  const { isHindi, trRisk, trTerm } = useLanguage()

  if (!isElevatedRisk(riskLevel)) return null

  const effectiveDiabetesRisk =
    condition === 'diabetes' ? riskLevel : riskAssessments?.diabetes?.level || null
  const effectiveCvRisk =
    condition === 'cardiovascular' ? riskLevel : riskAssessments?.cardiovascular?.level || null

  const { specialties, primaryFocus } = getRecommendedSpecialties({
    diabetesRisk: effectiveDiabetesRisk,
    cvRisk: effectiveCvRisk,
  })

  const handleFindDoctors = () => {
    setDoctorSearchIntent({
      triggeredFrom: condition,
      diabetesRisk: effectiveDiabetesRisk,
      cvRisk: effectiveCvRisk,
      recommendedSpecialties: specialties,
      selectedSpecialty:
        primaryFocus === 'both'
          ? 'All Recommended'
          : condition === 'cardiovascular'
            ? 'Cardiologist'
            : 'Diabetologist',
      timestamp: new Date().toISOString(),
    })
    navigate('/app/doctors')
  }

  const isHigh = riskLevel === 'High'

  return (
    <div
      role="alert"
      className={`rounded-2xl border-2 p-5 shadow-md animate-fade-in ${
        isHigh
          ? 'bg-gradient-to-br from-red-50 via-white to-amber-50/40 border-red-300'
          : 'bg-gradient-to-br from-amber-50 via-white to-teal-50/40 border-amber-300'
      }`}
    >
      <div className="flex items-start gap-3.5">
        <div
          className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${
            isHigh ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'
          }`}
        >
          <Stethoscope className="w-6 h-6" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span
              className={`text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full ${
                isHigh ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
              }`}
            >
              {isHindi ? `${trRisk(riskLevel)} स्क्रीनिंग अलर्ट` : `${riskLevel} Risk Screening Alert`}
            </span>
            {primaryFocus === 'both' && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#1e3a5f] text-white">
                {isHindi ? 'मधुमेह और हृदय रोग दोनों के विशेषज्ञों की सलाह' : 'Combined Diabetes & Cardiac Evaluation Suggested'}
              </span>
            )}
          </div>

          <p className="text-sm font-semibold text-slate-800 leading-relaxed">
            {isHindi
              ? 'आपके स्वास्थ्य आकलन में बढ़ा हुआ जोखिम दिख रहा है। आगे की जांच के लिए योग्य डॉक्टर से परामर्श लेने की सलाह दी जाती है।'
              : 'Your assessment indicates elevated health risk. We recommend consulting a qualified medical professional for further evaluation.'}
          </p>

          <p className="text-xs text-slate-500 mt-1.5 flex items-start gap-1.5">
            <Info className="w-3.5 h-3.5 text-teal-600 flex-shrink-0 mt-0.5" />
            <span>
              {isHindi
                ? `यह AI जोखिम स्कोर (${probability != null ? `${Math.round(probability)}%` : trRisk(riskLevel)}) केवल प्रारंभिक स्क्रीनिंग सहायता है — यह अंतिम चिकित्सा निदान नहीं है।`
                : `This AI risk score (${probability != null ? `${Math.round(probability)}%` : riskLevel}) is a clinical decision support screening indicator — not a confirmed diagnosis.`}
            </span>
          </p>

          {/* Recommended Specialties */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500 mr-1">{isHindi ? 'सुझाए गए विशेषज्ञ:' : 'Recommended specialists:'}</span>
            {specialties.map((spec) => (
              <span
                key={spec}
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200"
              >
                {trTerm(spec)}
              </span>
            ))}
          </div>

          {/* Emergency reminder for High risk */}
          {isHigh && (
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-red-100/70 border border-red-200 px-3 py-2 text-xs text-red-800">
              <ShieldAlert className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <span>
                {isHindi
                  ? 'यदि सीने में दर्द, सांस लेने में गंभीर तकलीफ, बेहोशी या अचानक कमजोरी हो, तो सामान्य अपॉइंटमेंट के बजाय तुरंत आपातकालीन चिकित्सा सहायता लें।'
                  : 'If experiencing chest pain, severe shortness of breath, fainting, or acute neurological symptoms, seek emergency medical care immediately rather than scheduling a routine visit.'}
              </span>
            </div>
          )}

          {/* CTA Button */}
          <div className="mt-4">
            <button
              type="button"
              onClick={handleFindDoctors}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1e3a5f] hover:bg-teal-700 text-white font-semibold text-sm shadow-sm hover:shadow-md transition-all duration-200"
            >
              <MapPin className="w-4 h-4 text-teal-300" />
              {isHindi ? 'मेरे पास डॉक्टर खोजें' : 'Find Doctors Near Me'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
