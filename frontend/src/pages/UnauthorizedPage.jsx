import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ShieldAlert, ArrowLeft } from 'lucide-react'
import { useApp, roleHomePath } from '../context/AppContext'

export default function UnauthorizedPage() {
  const navigate = useNavigate()
  const { user, isAuthenticated } = useApp()

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card max-w-md w-full p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 text-[#DC2626] flex items-center justify-center mx-auto">
          <ShieldAlert size={28} />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">403 · Access Restricted</p>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">Unauthorized Route</h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Your signed-in role ({user?.role || 'Guest'}) does not have permission to view this portal page.
          </p>
        </div>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(isAuthenticated ? roleHomePath(user?.role) : '/login', { replace: true })}
            className="btn-primary text-sm"
          >
            <ArrowLeft size={16} />
            {isAuthenticated ? `Return to ${user?.role} Portal` : 'Go to Login'}
          </button>
        </div>
      </div>
    </div>
  )
}
