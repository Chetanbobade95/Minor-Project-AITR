import React, { useEffect, useState, useCallback } from 'react'
import { Users, UserPlus, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react'
import api from '../../services/api'
import { useApp } from '../../context/AppContext'
import LoadingSpinner from '../../components/LoadingSpinner'

export default function AdminUsersPage() {
  const { user: currentUser } = useApp()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const [newUser, setNewUser] = useState({
    username: '',
    full_name: '',
    role: 'Doctor',
    password: '',
  })
  const [creating, setCreating] = useState(false)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const list = await api.getUsers()
      setUsers(Array.isArray(list) ? list : [])
    } catch (err) {
      setError(err.message || 'Failed to load user accounts.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const handleCreate = async (e) => {
    e.preventDefault()
    setFeedback(null)
    setError(null)
    if (!newUser.username.trim() || !newUser.full_name.trim() || newUser.password.length < 6) {
      setError('Username, full name, and a password of at least 6 characters are required.')
      return
    }
    setCreating(true)
    try {
      const created = await api.createUser({
        username: newUser.username.trim(),
        full_name: newUser.full_name.trim(),
        role: newUser.role,
        password: newUser.password,
      })
      setUsers((prev) => [...prev, created])
      setNewUser({ username: '', full_name: '', role: 'Doctor', password: '' })
      setFeedback(`Account '${created.username}' created as ${created.role}.`)
    } catch (err) {
      setError(err.message || 'Failed to create user.')
    } finally {
      setCreating(false)
    }
  }

  const handleRoleChange = async (userId, nextRole) => {
    setFeedback(null)
    setError(null)
    try {
      const updated = await api.updateUser(userId, { role: nextRole })
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)))
      setFeedback(`Updated role for '${updated.username}' to ${updated.role}.`)
    } catch (err) {
      setError(err.message || 'Failed to update user role.')
    }
  }

  const handleToggleActive = async (target) => {
    setFeedback(null)
    setError(null)
    try {
      const updated = await api.updateUser(target.id, { is_active: !target.is_active })
      setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)))
      setFeedback(
        `Account '${updated.username}' is now ${updated.is_active ? 'Active' : 'Disabled'}.`
      )
    } catch (err) {
      setError(err.message || 'Failed to update account status.')
    }
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1e3a5f] flex items-center gap-2">
            <Users size={22} className="text-teal-600" />
            User & Role Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Create staff accounts, assign Patient / Doctor / Admin roles, and manage access.
          </p>
        </div>
        <button
          type="button"
          onClick={loadUsers}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-semibold text-slate-700"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div role="status" className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle2 size={18} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Create Staff/User Account Form */}
      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <h2 className="font-bold text-[#1e3a5f] text-base flex items-center gap-2">
          <UserPlus size={18} className="text-teal-600" />
          Add New Account
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="Username (e.g. dr.verma)"
            value={newUser.username}
            onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            required
          />
          <input
            type="text"
            placeholder="Full Name"
            value={newUser.full_name}
            onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            required
          />
          <select
            value={newUser.role}
            onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
            aria-label="Account Role"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="Doctor">Doctor</option>
            <option value="Admin">Admin</option>
            <option value="Patient">Patient</option>
          </select>
          <input
            type="password"
            placeholder="Password (min 6 chars)"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            required
          />
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={creating}
            className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white text-sm font-semibold"
          >
            {creating ? 'Creating…' : 'Create Account'}
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading && users.length === 0 ? (
          <div className="py-12">
            <LoadingSpinner message="Loading users…" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Username</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Linked Patient</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isSelf = currentUser?.id === u.id
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-semibold text-[#1e3a5f]">{u.username}</td>
                      <td className="px-4 py-3 text-slate-700">{u.full_name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-500">{u.patient_id || '—'}</td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.username}`}
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          disabled={isSelf}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-semibold bg-white disabled:opacity-60"
                        >
                          <option value="Patient">Patient</option>
                          <option value="Doctor">Doctor</option>
                          <option value="Admin">Admin</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            u.is_active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {u.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(u)}
                          disabled={isSelf}
                          className="px-3 py-1 rounded-lg border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 disabled:opacity-40"
                        >
                          {u.is_active ? 'Deactivate' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
