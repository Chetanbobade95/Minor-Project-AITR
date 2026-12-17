import React, { useEffect, useState } from 'react'
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts'
import { Sliders, TrendingDown, AlertTriangle, Save, CheckCircle2, AlertCircle } from 'lucide-react'
import { useApp } from '../context/AppContext'
import { useLanguage } from '../context/LanguageContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

export default function WhatIfSimulator() {
  const { user } = useApp()
  const { t } = useLanguage()
  const profile = user?.patient_profile

  const [inputs, setInputs] = useState({
    scenario_name: 'BMI & Glucose Target',
    horizon_months: 6,
    baseline_bmi: 29.0,
    baseline_glucose: 142,
    baseline_systolic_bp: 144,
    baseline_diastolic_bp: 90,
    baseline_cholesterol_tier: 2,
    baseline_smoking: false,
    baseline_active: false,
    sim_bmi: 24.8,
    sim_glucose: 108,
    sim_systolic_bp: 122,
    sim_diastolic_bp: 78,
    sim_cholesterol_tier: 1,
    sim_smoking: false,
    sim_active: true,
  })
  const [simResult, setSimResult] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [savedMsg, setSavedMsg] = useState(null)

  useEffect(() => {
    if (profile) {
      setInputs((prev) => ({
        ...prev,
        baseline_bmi: profile.bmi || prev.baseline_bmi,
        baseline_systolic_bp: profile.systolic_bp || prev.baseline_systolic_bp,
        baseline_diastolic_bp: profile.diastolic_bp || prev.baseline_diastolic_bp,
        baseline_smoking: profile.smoking === 'Current',
        baseline_active: profile.physical_activity === 'Active' || profile.physical_activity === 'Moderate',
      }))
    }
    api.getForecastHistory().then((res) => setHistory(Array.isArray(res) ? res : [])).catch(() => {})
  }, [profile])

  const runSimulation = async (save = false) => {
    setLoading(true)
    setError(null)
    setSavedMsg(null)
    try {
      const res = await api.simulateWhatIf({
        patient_id: profile?.id,
        ...inputs,
        save_scenario: save,
      })
      setSimResult(res)
      if (save) {
        setSavedMsg(t('simulator.savedMsg'))
        const hist = await api.getForecastHistory().catch(() => [])
        setHistory(Array.isArray(hist) ? hist : [])
      }
    } catch (err) {
      setError(err.message || 'Simulation failed.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (profile?.id) {
      runSimulation(false)
    }
  }, [profile?.id])

  const setNum = (key, val) => setInputs((p) => ({ ...p, [key]: Number(val) }))

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 mb-1">
          <Sliders className="w-4 h-4" /> {t('simulator.badge')}
        </div>
        <h1 className="text-2xl font-bold text-[#1e3a5f]">{t('simulator.title')}</h1>
        <p className="text-xs text-slate-500 mt-1">{t('simulator.subtitle')}</p>
      </div>

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
        <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
        <span>
          <strong>{t('simulator.noticeTitle')}</strong> {t('simulator.noticeText')}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700">
          <AlertCircle className="w-4 h-4" /> {error}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4" /> {savedMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-[#1e3a5f]">{t('simulator.controlsTitle')}</h2>

          <div>
            <label className="medical-label">{t('simulator.scenarioLabel')}</label>
            <input
              value={inputs.scenario_name}
              onChange={(e) => setInputs((p) => ({ ...p, scenario_name: e.target.value }))}
              className="medical-input"
            />
          </div>

          <div>
            <label className="medical-label">{t('simulator.horizonLabel')}</label>
            <div className="grid grid-cols-3 gap-2">
              {[3, 6, 12].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setNum('horizon_months', m)}
                  className={`py-2 px-1 rounded-xl text-[11px] sm:text-xs font-semibold border ${
                    inputs.horizon_months === m
                      ? 'bg-[#1e3a5f] text-white border-[#1e3a5f]'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {m} {t('simulator.months')}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100 text-xs">
            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>{t('simulator.targetBmi', { val: inputs.baseline_bmi })}</span>
                <span className="text-teal-700">{inputs.sim_bmi} kg/m²</span>
              </div>
              <input type="range" min="18" max="42" step="0.2" value={inputs.sim_bmi} onChange={(e) => setNum('sim_bmi', e.target.value)} className="w-full accent-teal-600" />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>{t('simulator.targetGlucose', { val: inputs.baseline_glucose })}</span>
                <span className="text-teal-700">{inputs.sim_glucose} mg/dL</span>
              </div>
              <input type="range" min="70" max="260" step="1" value={inputs.sim_glucose} onChange={(e) => setNum('sim_glucose', e.target.value)} className="w-full accent-teal-600" />
            </div>

            <div>
              <div className="flex justify-between font-semibold text-slate-700 mb-1">
                <span>{t('simulator.targetSbp', { val: inputs.baseline_systolic_bp })}</span>
                <span className="text-teal-700">{inputs.sim_systolic_bp} mmHg</span>
              </div>
              <input type="range" min="95" max="190" step="1" value={inputs.sim_systolic_bp} onChange={(e) => setNum('sim_systolic_bp', e.target.value)} className="w-full accent-teal-600" />
            </div>

            <div>
              <label className="medical-label">{t('simulator.targetChol')}</label>
              <select
                value={inputs.sim_cholesterol_tier}
                onChange={(e) => setNum('sim_cholesterol_tier', e.target.value)}
                className="medical-input"
              >
                <option value={1}>{t('cardio.chol1')}</option>
                <option value={2}>{t('cardio.chol2')}</option>
                <option value={3}>{t('cardio.chol3')}</option>
              </select>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="font-semibold text-slate-700">{t('simulator.physActive')}</label>
              <input type="checkbox" checked={inputs.sim_active} onChange={(e) => setInputs((p) => ({ ...p, sim_active: e.target.checked }))} />
            </div>
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700">{t('simulator.smoking')}</label>
              <input type="checkbox" checked={inputs.sim_smoking} onChange={(e) => setInputs((p) => ({ ...p, sim_smoking: e.target.checked }))} />
            </div>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => runSimulation(false)}
              disabled={loading}
              className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              {loading ? t('simulator.runningBtn') : t('simulator.runBtn')}
            </button>
            <button
              type="button"
              onClick={() => runSimulation(true)}
              disabled={loading}
              className="inline-flex items-center gap-1 px-3 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1e3a5f]"
            >
              <Save className="w-3.5 h-3.5" /> {t('simulator.saveBtn')}
            </button>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {simResult && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'diabetes', title: t('simulator.diabScenario') },
                  { key: 'cardiovascular', title: t('simulator.cvScenario') },
                ].map(({ key, title }) => {
                  const block = simResult[key]
                  if (!block) return null
                  return (
                    <div key={key} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
                      <h3 className="text-sm font-bold text-[#1e3a5f]">{title}</h3>
                      <div className="flex items-center justify-between text-xs gap-2">
                        <div>
                          <div className="text-slate-400">{t('simulator.baselineEst')}</div>
                          <div className="text-xl font-bold text-slate-700">{block.baseline_probability}%</div>
                          <RiskBadge level={block.baseline_level} />
                        </div>
                        <TrendingDown className={`w-6 h-6 flex-shrink-0 ${block.difference <= 0 ? 'text-emerald-600' : 'text-amber-600'}`} />
                        <div className="text-right">
                          <div className="text-slate-400">{t('simulator.hypotheticalEst')}</div>
                          <div className="text-xl font-extrabold text-teal-700">{block.simulated_probability}%</div>
                          <RiskBadge level={block.simulated_level} />
                        </div>
                      </div>
                      <div className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${block.difference <= 0 ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                        {t('simulator.modelChange', { delta: block.difference > 0 ? `+${block.difference}` : block.difference })}
                      </div>
                    </div>
                  )
                })}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <h3 className="text-sm font-bold text-[#1e3a5f] mb-1">
                  {t('simulator.chartTitle', { months: inputs.horizon_months })}
                </h3>
                <p className="text-[11px] text-slate-400 mb-4">{t('simulator.chartSubtitle')}</p>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={simResult.timeline || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Line type="monotone" dataKey="diabetes_baseline" name={t('simulator.diabScenario') + ' (Base)'} stroke="#94a3b8" strokeDasharray="4 4" />
                      <Line type="monotone" dataKey="diabetes_simulated" name={t('simulator.diabScenario')} stroke="#0d9488" strokeWidth={2.5} />
                      <Line type="monotone" dataKey="cv_baseline" name={t('simulator.cvScenario') + ' (Base)'} stroke="#cbd5e1" strokeDasharray="4 4" />
                      <Line type="monotone" dataKey="cv_simulated" name={t('simulator.cvScenario')} stroke="#1e3a5f" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {history.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-2">
              <h3 className="text-sm font-bold text-[#1e3a5f]">{t('simulator.savedListTitle', { count: history.length })}</h3>
              <div className="divide-y divide-slate-100 text-xs">
                {history.slice(0, 5).map((h) => (
                  <div key={h.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-800">{h.scenario_name}</span>
                      <span className="text-slate-400 ml-2">({h.horizon_months}m)</span>
                    </div>
                    <div className="text-slate-600">
                      Diabetes: {h.diabetes_baseline}% → <strong>{h.diabetes_simulated}%</strong> · CV: {h.cv_baseline}% → <strong>{h.cv_simulated}%</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
