import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Mic, MicOff, Volume2, MessageSquare, Send, X, CheckCircle2, AlertCircle, Sparkles, FileText, HeartPulse,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function VoiceAssistant() {
  const navigate = useNavigate()
  const { user, setDoctorSearchIntent, assistantOpen, setAssistantOpen } = useApp()
  const { lang: appLang, t, td, trRisk, trTerm } = useLanguage()

  const [voiceLang, setVoiceLang] = useState(appLang === 'hi' ? 'hi-IN' : 'en-IN')
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [reply, setReply] = useState('')
  const [pendingAction, setPendingAction] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    setVoiceLang(appLang === 'hi' ? 'hi-IN' : 'en-IN')
  }, [appLang])

  const isHi = voiceLang === 'hi-IN'

  const quickPrompts = isHi
    ? [
        'मेरा मधुमेह जोखिम बताओ',
        'मेरी हृदय रोग रिपोर्ट समझाओ',
        'अपनी लैब रिपोर्ट का सारांश बताओ',
        'मेरे पास डॉक्टर खोजें',
      ]
    : [
        'Show my diabetes risk',
        'Explain my cardiovascular assessment',
        'Summarize my medical reports',
        'Find a nearby cardiologist',
      ]

  const speak = (text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    try {
      window.speechSynthesis.cancel()
      const utter = new SpeechSynthesisUtterance(text)
      utter.lang = voiceLang
      window.speechSynthesis.speak(utter)
    } catch {
      // Ignore synthesis unavailability
    }
  }

  const startListening = () => {
    setError(null)
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRec) {
      setError(
        isHi
          ? 'ब्राउज़र वॉइस इनपुट उपलब्ध नहीं है। कृपया नीचे टेक्स्ट लिखें।'
          : 'Browser speech recognition is unavailable here. Please type your question below.'
      )
      return
    }
    const rec = new SpeechRec()
    rec.lang = voiceLang
    rec.interimResults = false
    rec.maxAlternatives = 1
    setListening(true)
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript || ''
      setTranscript(spoken)
      setListening(false)
    }
    rec.onerror = () => {
      setListening(false)
      setError(
        isHi
          ? 'आवाज़ स्पष्ट समझ नहीं आई। कृपया दोबारा बोलें या टाइप करें।'
          : 'Could not capture speech clearly. Please try again or type your request.'
      )
    }
    rec.onend = () => setListening(false)
    rec.start()
  }

  const processCommand = async (rawText) => {
    const q = rawText.trim().toLowerCase()
    if (!q) return
    setError(null)
    setPendingAction(null)

    try {
      const hindiReq = isHi || /mera|meri|batao|samjhao|dikhao|paas|मेरा|मेरी|बताओ|समझाओ|दिखाओ|सारांश/.test(q)

      if (q.includes('diabetes') || q.includes('sugar') || q.includes('glucose') || q.includes('मधुमेह')) {
        const [prof, exp] = await Promise.all([
          api.getMyPatientProfile().catch(() => user?.patient_profile),
          api.getExplainableInsights().catch(() => null),
        ])
        const dExp = exp?.diabetes
        const lvl = trRisk(prof?.diabetesRisk || dExp?.risk_level || 'Not Assessed')
        const prob = prof?.diabetesProbability ?? dExp?.probability
        const drivers = (dExp?.modifiable_factors || []).map((f) => trTerm(f)).join(', ')
        const msg = hindiReq
          ? `Patient ID ${prof?.id || ''} पर आपका नवीनतम टाइप-2 मधुमेह जोखिम स्तर ${lvl}${prob != null ? ` (${prob}%)` : ''} है।${drivers ? ` मुख्य सुधार योग्य कारक: ${drivers}।` : ''} यह स्क्रीनिंग सहायता है, पुष्ट निदान नहीं।`
          : `Under Patient ID ${prof?.id || ''}, your latest Type-2 Diabetes screening tier is ${lvl}${prob != null ? ` (${prob}%)` : ''}.${drivers ? ` Key modifiable factors: ${drivers}.` : ''} This is a clinical decision support estimate, not a diagnosis.`
        setReply(msg)
        speak(msg)
        return
      }

      if (q.includes('cardio') || q.includes('heart') || q.includes('explain') || q.includes('samjhao') || q.includes('हृदय')) {
        const exp = await api.getExplainableInsights().catch(() => null)
        const cv = exp?.cardiovascular
        const msg = cv
          ? (hindiReq
              ? `आपका हृदय रोग जोखिम स्तर ${trRisk(cv.risk_level)} (${cv.probability}%) है। मुख्य कारक: ${(cv.modifiable_factors || []).map((f) => trTerm(f)).join(', ')}। ${td(cv.summary_text || '')}`
              : `Your latest Cardiovascular assessment is ${cv.risk_level} (${cv.probability}%). ${cv.summary_text || ''}`)
          : (hindiReq
              ? 'अभी कोई हृदय रोग आकलन दर्ज नहीं है। क्या आप क्लिनिकल स्वास्थ्य आकलन खोलना चाहते हैं?'
              : 'No cardiovascular assessment found yet. Would you like to open Health Analysis?')
        setReply(msg)
        speak(msg)
        if (!cv) {
          setPendingAction({
            label: hindiReq ? 'पुष्टि करें: स्वास्थ्य विश्लेषण खोलें' : 'Confirm: Open Health Analysis',
            route: '/app/assess/unified',
          })
        }
        return
      }

      if (q.includes('scan') || q.includes('upload') || q.includes('lab') || q.includes('report') || q.includes('purani') || q.includes('रिपोर्ट')) {
        const reps = await api.listMedicalReports().catch(() => [])
        const latest = Array.isArray(reps) && reps.length > 0 ? reps[0] : null
        const msg = latest
          ? (hindiReq
              ? `आपके खाते में कुल ${reps.length} अपलोड की गई मेडिकल रिपोर्ट हैं। नवीनतम रिपोर्ट "${latest.filename}" (${latest.status}) है। पूरी रिपोर्ट देखने के लिए नीचे पुष्टि करें।`
              : `You have ${reps.length} medical report(s) saved. The latest is "${latest.filename}" (${latest.status}). Confirm below to open Medical Reports.`)
          : (hindiReq
              ? 'आप अपनी पिछली क्लिनिकल रिपोर्ट या लैब रिपोर्ट स्कैनर खोलने के लिए नीचे पुष्टि करें।'
              : 'Confirm below to open your Clinical Medical Reports.')
        setReply(msg)
        speak(msg)
        setPendingAction({
          label: hindiReq ? 'पुष्टि करें: मेडिकल रिपोर्ट खोलें' : 'Confirm: Open Medical Reports',
          route: '/app/reports',
        })
        return
      }

      if (q.includes('doctor') || q.includes('cardiologist') || q.includes('paas') || q.includes('appointment') || q.includes('डॉक्टर')) {
        const specialty = q.includes('cardio') ? 'Cardiologist' : q.includes('diabet') ? 'Diabetologist' : 'All Recommended'
        const isBook = q.includes('book') || q.includes('appointment') || q.includes('अपॉइंटमेंट')
        const route = isBook ? '/app/appointments' : '/app/doctors'
        const msg = hindiReq
          ? `${isBook ? 'अपॉइंटमेंट बुकिंग' : 'नज़दीकी डॉक्टर खोज'} खोलने से पहले कृपया पुष्टि करें।`
          : `Please confirm if you would like to open ${isBook ? 'Appointment Booking' : 'Find a Doctor'}.`
        setReply(msg)
        speak(msg)
        setPendingAction({
          label: hindiReq
            ? (isBook ? 'पुष्टि करें: अपॉइंटमेंट खोलें' : `पुष्टि करें: ${trTerm(specialty)} खोजें`)
            : (isBook ? 'Confirm: Open Appointment Booking' : `Confirm: Find ${specialty}`),
          route,
          intent: { selectedSpecialty: specialty },
        })
        return
      }

      if (q.includes('what if') || q.includes('scenario') || q.includes('future') || q.includes('सिम्युलेटर')) {
        const msg = hindiReq
          ? 'भविष्य स्वास्थ्य जोखिम सिम्युलेटर खोलने के लिए कृपया पुष्टि करें।'
          : 'Please confirm to open the Future Health Risk Forecast Simulator.'
        setReply(msg)
        speak(msg)
        setPendingAction({
          label: hindiReq ? 'पुष्टि करें: भविष्य जोखिम पूर्वानुमान खोलें' : 'Confirm: Open Future Risk Forecast',
          route: '/app/forecast',
        })
        return
      }

      const fallback = hindiReq
        ? 'आप मधुमेह जोखिम, हृदय रोग रिपोर्ट, लैब रिपोर्ट सारांश या नज़दीकी डॉक्टर के बारे में पूछ सकते हैं।'
        : 'You can ask about your Type-2 Diabetes risk, Cardiovascular assessment, Medical Reports summary, or nearby specialists.'
      setReply(fallback)
      speak(fallback)
    } catch (err) {
      setError(err.message || 'Unable to process assistant request.')
    }
  }

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 max-w-[calc(100vw-1.5rem)]">
      {!assistantOpen ? (
        <button
          type="button"
          onClick={() => setAssistantOpen(true)}
          className="flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-4 sm:py-2.5 rounded-full bg-gradient-to-r from-[#103B70] to-[#1557A6] hover:brightness-110 text-white shadow-medical border border-white/25 text-[11px] sm:text-xs font-semibold transition-all"
          title={t('voice.title')}
        >
          <Sparkles className="w-4 h-4 text-[#35B9D8] flex-shrink-0" />
          <span className="truncate">{t('voice.fabLabel')}</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-1.5rem)] max-w-md bg-white/95 backdrop-blur-xl rounded-3xl border border-[#D8EBFF] shadow-medical overflow-hidden animate-slide-up">
          <div className="bg-gradient-to-r from-[#103B70] to-[#1557A6] text-white px-5 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#35B9D8]" />
              </div>
              <div>
                <p className="text-xs font-bold">{t('voice.title')}</p>
                <p className="text-[10px] text-[#D8EBFF]">{t('voice.subtitle')}</p>
              </div>
            </div>
            <button type="button" onClick={() => setAssistantOpen(false)} className="text-white/80 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#71849A] font-semibold">{t('voice.langLabel')}</span>
              <div className="flex gap-1.5 bg-[#EAF4FF] p-0.5 rounded-full border border-[#D8EBFF]">
                {[
                  { code: 'en-IN', label: 'English' },
                  { code: 'hi-IN', label: 'हिंदी' },
                ].map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setVoiceLang(l.code)}
                    className={`px-3 py-1 rounded-full font-semibold transition-all ${
                      voiceLang === l.code
                        ? 'bg-[#1557A6] text-white shadow-sm'
                        : 'text-[#71849A] hover:text-[#103B70]'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Suggested Prompt Chips */}
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  onClick={() => {
                    setTranscript(qp)
                    processCommand(qp)
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#EAF4FF] hover:bg-[#D8EBFF] text-[#1557A6] font-medium text-[11px] border border-[#D8EBFF] transition-colors text-left"
                >
                  {qp}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={startListening}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-semibold border transition-colors ${
                  listening
                    ? 'bg-[#E65353] text-white border-[#E65353] animate-pulse'
                    : 'bg-[#EAF4FF] text-[#103B70] border-[#D8EBFF] hover:bg-[#D8EBFF]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-[#1557A6]" />}
                {listening ? t('voice.listening') : t('voice.speak')}
              </button>
              <input
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && processCommand(transcript)}
                placeholder={t('voice.placeholder')}
                className="flex-1 px-3 py-2 rounded-xl border border-[#D8EBFF] bg-white outline-none focus:ring-2 focus:ring-[#35B9D8]"
              />
              <button
                type="button"
                onClick={() => processCommand(transcript)}
                className="px-3 py-2 rounded-xl bg-[#1557A6] text-white hover:bg-[#103B70] transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {error && (
              <div className="rounded-xl bg-[#E65353]/10 border border-[#E65353]/30 p-2.5 text-[#b93232] flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {reply && (
              <div className="rounded-2xl bg-[#EAF4FF]/80 border border-[#D8EBFF] p-3.5 space-y-2">
                <p className="text-[#18324D] leading-relaxed">{reply}</p>
                <button
                  type="button"
                  onClick={() => speak(reply)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1557A6] hover:underline"
                >
                  <Volume2 className="w-3.5 h-3.5" /> {t('voice.readAloud')}
                </button>
              </div>
            )}

            {pendingAction && (
              <button
                type="button"
                onClick={() => {
                  if (pendingAction.intent) setDoctorSearchIntent(pendingAction.intent)
                  navigate(pendingAction.route)
                  setPendingAction(null)
                }}
                className="btn-primary w-full text-xs py-2"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#35B9D8]" />
                {pendingAction.label}
              </button>
            )}

            <p className="text-[10px] text-[#71849A]">{t('voice.privacyNote')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
