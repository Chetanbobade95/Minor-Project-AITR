import React from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { UserCheck, ShieldCheck, ArrowRightLeft } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import LanguageSwitcher from '../../components/LanguageSwitcher'

export default function DoctorProfilePage() {
  const { t } = useTranslation()
  const { user, backendStatus, healthInfo } = useApp()

  return (
    <div className="max-w-3xl space-y-6 pb-8">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#F0FDFA] text-[#0D9488] flex items-center justify-center">
            <UserCheck size={24} />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[#0F172A]">
              {user?.full_name || user?.username}
            </h1>
            <p className="text-sm text-[#64748B]">
              {t('auth.doctorRole')} · Role: <strong>{user?.role}</strong>
            </p>
          </div>
        </div>
        <LanguageSwitcher />
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-xs text-[#64748B]">Username</p>
          <p className="font-mono font-bold text-[#0F172A] mt-1">{user?.username}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-xs text-[#64748B]">Active Role</p>
          <p className="font-bold text-[#0D9488] mt-1">{user?.role}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-xs text-[#64748B]">Backend Status</p>
          <p className="font-semibold text-[#0F172A] mt-1 capitalize">{backendStatus}</p>
        </div>
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <p className="text-xs text-[#64748B]">ML Pipeline Version</p>
          <p className="font-semibold text-[#0F172A] mt-1">{healthInfo?.model_version || '2.0.0'}</p>
        </div>
      </div>

      {user?.role === 'Admin' && (
        <div className="bg-[#EFF6FF] border border-blue-200 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-[#0F172A]">
            <ShieldCheck size={20} className="text-[#2563EB]" />
            <span>Your account also has Administrator privileges.</span>
          </div>
          <Link to="/admin/dashboard" className="btn-primary text-xs px-4 py-2">
            <ArrowRightLeft size={14} /> Switch to Admin Portal
          </Link>
        </div>
      )}
    </div>
  )
}
