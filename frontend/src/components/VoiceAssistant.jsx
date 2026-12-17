import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mic, MicOff, Volume2, MessageSquare, Send, X, CheckCircle2, AlertCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'

export default function VoiceAssistant() {
  const navigate = useNavigate()
  const { user, setDoctorSearchIntent } = useApp()
  const { lang: appLang, t, td, trRisk, trTerm } = useLanguage()

  const [open, setOpen] = useState(false)
  const [voiceLang, setVoiceLang] = useState(appLang === 'hi' ? 'hi-IN' : 'en-IN')
  const [listening, setListening] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [reply, setReply] = useState('')
  const [pendingAction, setPendingAction] = useState(null)
  const [error, setError] = useState(null)

  // Synchronize voice language automatically when global website language changes
  useEffect(() => {
    setVoiceLang(appLang === 'hi' ? 'hi-IN' : 'en-IN')
  }, [appLang])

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
        voiceLang === 'hi-IN'
          ? 'ब्राउज़र वॉइस इनपुट उपलब्ध नहीं है। कृपया नीचे टेक्स्ट लिखें।'
          : 'Browser speech recognition is unavailable here. Please use the text box below.'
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
        voiceLang === 'hi-IN'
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
      const isHindi = voiceLang === 'hi-IN' || /mera|meri|batao|samjhao|dikhao|paas|मेरा|मेरी|बताओ|दिखाओ/.test(q)

      if (q.includes('diabetes') || q.includes('sugar') || q.includes('मधुमेह')) {
        const prof = await api.getMyPatientProfile().catch(() => user?.patient_profile)
        const lvl = trRisk(prof?.diabetesRisk || 'Not Assessed')
        const prob = prof?.diabetesProbability != null ? `${prof.diabetesProbability}%` : ''
        const msg = isHindi
          ? `आपकी स्थायी Patient ID ${prof?.id || ''} पर नवीनतम मधुमेह स्क्रीनिंग स्तर ${lvl} ${prob} दर्ज है। यह सहायक अनुमान है, पुष्ट निदान नहीं।`
          : `Under your Patient ID ${prof?.id || ''}, your latest Type-2 Diabetes screening tier is ${lvl} ${prob}. Remember this is screening support, not a medical diagnosis.`
        setReply(msg)
        speak(msg)
        return
      }

      if (q.includes('cardio') || q.includes('heart') || q.includes('explain') || q.includes('samjhao') || q.includes('हृदय')) {
        const exp = await api.getExplainableInsights().catch(() => null)
        const cv = exp?.cardiovascular
        const msg = cv
          ? (isHindi
              ? `आपकी हृदय रोग जोखिम श्रेणी ${trRisk(cv.risk_level)} (${cv.probability}%) है। मुख्य कारक: ${(cv.modifiable_factors || []).map((f) => trTerm(f)).join(', ')}। ${td(cv.summary_text || '')}`
              : `Your latest Cardiovascular assessment is ${cv.risk_level} (${cv.probability}%). ${cv.summary_text || ''}`)
          : (isHindi
              ? 'अभी कोई हृदय रोग आकलन दर्ज नहीं है। क्या आप संयुक्त स्वास्थ्य आकलन पेज खोलना चाहते हैं?'
              : 'No cardiovascular assessment found yet. Would you like to open Unified Assessment?')
        setReply(msg)
        speak(msg)
        if (!cv) {
          setPendingAction({
            label: isHindi ? 'पुष्टि करें: संयुक्त स्वास्थ्य आकलन खोलें' : 'Open Unified Assessment',
            route: '/app/assess/unified',
          })
        }
        return
      }

      if (q.includes('doctor') || q.includes('cardiologist') || q.includes('paas') || q.includes('appointment') || q.includes('डॉक्टर')) {
        const specialty = q.includes('cardio') ? 'Cardiologist' : q.includes('diabet') ? 'Diabetologist' : 'All Recommended'
        const isBook = q.includes('book') || q.includes('appointment') || q.includes('अपॉइंटमेंट')
        const route = isBook ? '/app/appointments' : '/app/doctors'
        const msg = isHindi
          ? `${isBook ? 'अपॉइंटमेंट बुकिंग' : 'नज़दीकी डॉक्टर खोज'} खोलने से पहले कृपया पुष्टि करें।`
          : `Please confirm if you would like to open ${isBook ? 'Appointment Booking' : 'Find Nearby Doctors'}.`
        setReply(msg)
        speak(msg)
        setPendingAction({
          label: isHindi
            ? (isBook ? 'पुष्टि करें: अपॉइंटमेंट खोलें' : `पुष्टि करें: ${trTerm(specialty)} खोजें`)
            : (isBook ? 'Confirm: Open Appointment Booking' : `Confirm: Find ${specialty}`),
          route,
          intent: { selectedSpecialty: specialty },
        })
        return
      }

      if (q.includes('report') || q.includes('purani') || q.includes('history') || q.includes('रिपोर्ट')) {
        const msg = isHindi
          ? 'कृपया पुष्टि करें कि क्या आप अपनी क्लिनिकल रिपोर्ट खोलना चाहते हैं।'
          : 'Please confirm to open your Clinical Reports & History.'
        setReply(msg)
        speak(msg)
        setPendingAction({
          label: isHindi ? 'पुष्टि करें: मेरी रिपोर्ट खोलें' : 'Confirm: Open My Reports',
          route: '/app/reports',
        })
        return
      }

      if (q.includes('what if') || q.includes('scenario') || q.includes('future') || q.includes('सिम्युलेटर')) {
        const msg = isHindi
          ? 'What-If भविष्य स्वास्थ्य सिम्युलेटर खोलने के लिए कृपया पुष्टि करें।'
          : 'Please confirm to open the What-If Scenario Simulator.'
        setReply(msg)
        speak(msg)
        setPendingAction({
          label: isHindi ? 'पुष्टि करें: सिम्युलेटर खोलें' : 'Confirm: Open What-If Simulator',
          route: '/app/forecast',
        })
        return
      }

      const fallback = isHindi
        ? 'आप यह पूछ सकते हैं: "Mera diabetes risk batao", "Meri cardiovascular report samjhao", "Mere paas doctor dikhao", या "Meri purani reports dikhao"। '
        : 'Try asking: "Show my diabetes risk", "Explain my cardiovascular assessment", "Find a nearby cardiologist", or "Show my previous reports".'
      setReply(fallback)
      speak(fallback)
    } catch (err) {
      setError(err.message || 'Unable to process voice request.')
    }
  }

  return (
    <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 max-w-[calc(100vw-1.5rem)]">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-1.5 sm:gap-2 px-3 py-2 sm:px-3.5 sm:py-2.5 rounded-full bg-[#1e3a5f] hover:bg-[#162d4a] text-white shadow-xl text-[11px] sm:text-xs font-semibold"
          title={t('voice.title')}
        >
          <Mic className="w-4 h-4 text-teal-400 flex-shrink-0" />
          <span className="truncate">{t('voice.fabLabel')}</span>
        </button>
      ) : (
        <div className="w-[calc(100vw-1.5rem)] sm:w-96 max-w-sm bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
          <div className="bg-[#1e3a5f] text-white px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold">
              <MessageSquare className="w-4 h-4 text-teal-400" />
              {t('voice.title')}
            </div>
            <button type="button" onClick={() => setOpen(false)} className="text-slate-300 hover:text-white">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500 font-semibold">{t('voice.langLabel')}</span>
              <div className="flex gap-1.5">
                {[
                  { code: 'en-IN', label: 'English' },
                  { code: 'hi-IN', label: 'हिंदी' },
                ].map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setVoiceLang(l.code)}
                    className={`px-2.5 py-1 rounded-lg font-semibold border ${
                      voiceLang === l.code
                        ? 'bg-teal-600 text-white border-teal-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={startListening}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl font-semibold border ${
                  listening
                    ? 'bg-red-600 text-white border-red-600 animate-pulse'
                    : 'bg-slate-100 text-slate-800 border-slate-200 hover:bg-slate-200'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4 text-teal-600" />}
                {listening ? t('voice.listening') : t('voice.speak')}
              </button>
              <input
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={t('voice.placeholder')}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 outline-none focus:ring-1 focus:ring-teal-500"
              />
              <button
                type="button"
                onClick={() => processCommand(transcript)}
                className="px-3 py-2 rounded-xl bg-teal-600 text-white hover:bg-teal-700"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 p-2 text-red-700 flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {reply && (
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
                <p className="text-slate-700 leading-relaxed">{reply}</p>
                <button
                  type="button"
                  onClick={() => speak(reply)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline"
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
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#1e3a5f] text-white font-semibold"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-teal-300" />
                {pendingAction.label}
              </button>
            )}

            <p className="text-[10px] text-slate-400">{t('voice.privacyNote')}</p>
          </div>
        </div>
      )}
    </div>
  )
}
