import React, { useState, useEffect, useCallback } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import {
  Users,
  Search,
  UserPlus,
  Eye,
  Edit3,
  Trash2,
  FileText,
  Activity,
  Download,
  X,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { useApp } from '../context/AppContext'
import api from '../services/api'
import RiskBadge from '../components/RiskBadge'

export default function PatientsDirectory() {
  const { user, editPatient, removePatient, refreshCoreData } = useApp()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()

  const [items, setItems] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [search, setSearch] = useState('')
  const [riskFilter, setRiskFilter] = useState('All')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Quick Edit / Delete confirmation modal states
  const [editingPatient, setEditingPatient] = useState(null)
  const [editError, setEditError] = useState(null)
  const [editSaving, setEditSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadPatients = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.getPatients({
        search: search || undefined,
        risk: riskFilter !== 'All' ? riskFilter : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        page_size: 12,
      })
      setItems(res.items || [])
      setTotal(res.total || 0)
      setTotalPages(res.total_pages || 1)
    } catch (err) {
      setError(err.message || 'Failed to load patients')
    } finally {
      setLoading(false)
    }
  }, [search, riskFilter, dateFrom, dateTo, page])

  useEffect(() => {
    loadPatients()
  }, [loadPatients])

  useEffect(() => {
    const pid = searchParams.get('patientId')
    if (pid) {
      navigate(`/doctor/patients/${encodeURIComponent(pid)}`, { replace: true })
    }
  }, [searchParams, navigate])

  const handleEditSubmit = async (e) => {
    e.preventDefault()
    setEditSaving(true)
    setEditError(null)
    try {
      await editPatient(editingPatient.id, {
        name: editingPatient.name,
        age: parseInt(editingPatient.age, 10),
        gender: editingPatient.gender,
        height_cm: editingPatient.height_cm ? parseFloat(editingPatient.height_cm) : null,
        weight_kg: editingPatient.weight_kg ? parseFloat(editingPatient.weight_kg) : null,
        systolic_bp: editingPatient.systolic_bp ? parseInt(editingPatient.systolic_bp, 10) : null,
        diastolic_bp: editingPatient.diastolic_bp ? parseInt(editingPatient.diastolic_bp, 10) : null,
        smoking: editingPatient.smoking,
        alcohol: editingPatient.alcohol,
        physical_activity: editingPatient.physical_activity,
        family_diabetes: editingPatient.family_diabetes,
        family_heart: editingPatient.family_heart,
        existing_conditions: editingPatient.existing_conditions,
        medications: editingPatient.medications,
        notes: editingPatient.notes,
        contact: editingPatient.contact,
        dob: editingPatient.dob,
      })
      setEditingPatient(null)
      await Promise.all([loadPatients(), refreshCoreData()])
    } catch (err) {
      setEditError(err.message || 'Failed to save changes')
    } finally {
      setEditSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    setError(null)
    try {
      await removePatient(deleteTarget.id)
      setDeleteTarget(null)
      await Promise.all([loadPatients(), refreshCoreData()])
    } catch (err) {
      setError(err.message || 'Failed to delete patient')
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Users className="w-6 h-6 text-teal-600" />
            Patient Management
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Search, inspect completeness, edit records, view prediction history, or export authorized CSVs.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => api.exportPatientsCsv().catch((e) => setError(e.message))}
            className="btn-outline text-xs"
          >
            <Download size={14} /> Export Patients CSV
          </button>
          <button
            type="button"
            onClick={() => api.exportPredictionsCsv().catch((e) => setError(e.message))}
            className="btn-outline text-xs"
          >
            <Download size={14} /> Export Predictions CSV
          </button>
          <Link to="/doctor/patients/register" className="btn-primary text-xs">
            <UserPlus size={14} /> Register Patient
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="medical-card p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search by patient name or ID (e.g. P001)…"
            className="medical-input pl-9"
          />
        </div>

        <select
          value={riskFilter}
          onChange={(e) => {
            setRiskFilter(e.target.value)
            setPage(1)
          }}
          aria-label="Filter by risk level"
          className="medical-select"
        >
          <option value="All">All Risk Levels</option>
          <option value="High">High Risk</option>
          <option value="Moderate">Moderate Risk</option>
          <option value="Low">Low Risk</option>
          <option value="Not Assessed">Not Assessed</option>
        </select>

        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setDateFrom(e.target.value)
            setPage(1)
          }}
          aria-label="Filter from date"
          className="medical-input"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setDateTo(e.target.value)
            setPage(1)
          }}
          aria-label="Filter to date"
          className="medical-input"
        />
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="medical-card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                {['ID', 'Name', 'Age / Gender', 'BMI', 'Completeness', 'Diabetes Risk', 'CV Risk', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400 text-sm">
                    Loading patient records…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-slate-400 text-sm">
                    No matching patients found.
                  </td>
                </tr>
              ) : (
                items.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-[#1e3a5f]">{p.id}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{p.name}</td>
                    <td className="px-4 py-3 text-slate-600">{p.age}y · {p.gender}</td>
                    <td className="px-4 py-3 text-slate-600">{p.bmi ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200">
                        {p.data_completeness ?? 0}%
                      </span>
                    </td>
                    <td className="px-4 py-3"><RiskBadge level={p.diabetesRisk} /></td>
                    <td className="px-4 py-3"><RiskBadge level={p.cvRisk} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Link
                          to={`/doctor/patients/${encodeURIComponent(p.id)}`}
                          title="View Details & History"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700"
                        >
                          <Eye size={14} />
                        </Link>
                        <button
                          type="button"
                          onClick={() => setEditingPatient({ ...p })}
                          title="Edit Patient"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-teal-50 text-slate-600 hover:text-teal-700"
                        >
                          <Edit3 size={14} />
                        </button>
                        <Link
                          to={`/doctor/reports?patientId=${encodeURIComponent(p.id)}`}
                          title="Clinical Report"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700"
                        >
                          <FileText size={14} />
                        </Link>
                        <Link
                          to={`/doctor/predictions/diabetes?patientId=${encodeURIComponent(p.id)}`}
                          title="Run Risk Prediction"
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-emerald-700"
                        >
                          <Activity size={14} />
                        </Link>
                        {user?.role === 'Admin' && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(p)}
                            title="Delete Patient (Admin)"
                            className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>Total records: {total}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-40"
            >
              <ChevronLeft size={14} />
            </button>
            <span>Page {page} of {totalPages}</span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-40"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {editingPatient && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleEditSubmit}
            className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-[#1e3a5f]">Edit Patient {editingPatient.id}</h2>
              <button type="button" onClick={() => setEditingPatient(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="medical-label">Full Name</label>
                <input
                  type="text"
                  value={editingPatient.name}
                  onChange={(e) => setEditingPatient({ ...editingPatient, name: e.target.value })}
                  className="medical-input"
                  required
                />
              </div>
              <div>
                <label className="medical-label">Age</label>
                <input
                  type="number"
                  value={editingPatient.age}
                  onChange={(e) => setEditingPatient({ ...editingPatient, age: e.target.value })}
                  className="medical-input"
                  required
                />
              </div>
              <div>
                <label className="medical-label">Height (cm)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editingPatient.height_cm ?? ''}
                  onChange={(e) => setEditingPatient({ ...editingPatient, height_cm: e.target.value })}
                  className="medical-input"
                />
              </div>
              <div>
                <label className="medical-label">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  value={editingPatient.weight_kg ?? ''}
                  onChange={(e) => setEditingPatient({ ...editingPatient, weight_kg: e.target.value })}
                  className="medical-input"
                />
              </div>
              <div>
                <label className="medical-label">Systolic BP</label>
                <input
                  type="number"
                  value={editingPatient.systolic_bp ?? ''}
                  onChange={(e) => setEditingPatient({ ...editingPatient, systolic_bp: e.target.value })}
                  className="medical-input"
                />
              </div>
              <div>
                <label className="medical-label">Diastolic BP</label>
                <input
                  type="number"
                  value={editingPatient.diastolic_bp ?? ''}
                  onChange={(e) => setEditingPatient({ ...editingPatient, diastolic_bp: e.target.value })}
                  className="medical-input"
                />
              </div>
            </div>

            {editError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">{editError}</div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingPatient(null)} className="btn-outline text-xs">
                Cancel
              </button>
              <button type="submit" disabled={editSaving} className="btn-teal text-xs">
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-lg font-bold text-red-700 flex items-center gap-2">
              <AlertTriangle size={20} /> Confirm Patient Deletion
            </h3>
            <p className="text-sm text-slate-600">
              Permanently delete <strong>{deleteTarget.name}</strong> ({deleteTarget.id}) and all associated predictions, alerts, and follow-ups? This action is logged and cannot be undone.
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="btn-outline text-xs">
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                {deleting ? 'Deleting…' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
