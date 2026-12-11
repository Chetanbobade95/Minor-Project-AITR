import React from 'react'
import { Link } from 'react-router-dom'
import { FileQuestion, Home, ArrowLeft } from 'lucide-react'
import { useApp, roleHomePath } from '../context/AppContext'

export default function NotFoundPage() {
  const { isAuthenticated, user } = useApp()

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-card max-w-md w-full p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#F0FDFA] border border-teal-200 text-[#0D9488] flex items-center justify-center mx-auto">
          <FileQuestion size={28} />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-[#0D9488]">404 · Page Not Found</p>
          <h1 className="font-display text-2xl font-bold text-[#0F172A]">We could not find that page</h1>
          <p className="text-sm text-[#64748B] leading-relaxed">
            The requested link may have moved or does not exist in MediPredict AI.
          </p>
        </div>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link to="/" className="btn-outline text-sm">
            <Home size={15} />
            Landing Home
          </Link>
          {isAuthenticated && (
            <Link to={roleHomePath(user?.role)} className="btn-primary text-sm">
              <ArrowLeft size={15} />
              Go to My Portal
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
