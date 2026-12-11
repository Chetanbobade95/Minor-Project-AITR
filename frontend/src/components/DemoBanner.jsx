import React from 'react'
import { Info, RefreshCw } from 'lucide-react'
import { useApp } from '../context/AppContext'

export default function DemoBanner({ message, forceShow = false }) {
  const { backendStatus, refreshBackendData } = useApp()

  if (backendStatus !== 'offline' && !forceShow) {
    return null
  }

  return (
    <div className="demo-banner mb-4 justify-between">
      <div className="flex items-center gap-2">
        <Info size={14} className="text-amber-600 flex-shrink-0" />
        <span>
          <strong>{backendStatus === 'offline' ? 'Backend Offline:' : 'Notice:'}</strong>{' '}
          {message ||
            'Live backend server is currently unreachable. Start the FastAPI backend and retry.'}
        </span>
      </div>
      {backendStatus === 'offline' && (
        <button
          type="button"
          onClick={refreshBackendData}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold transition-colors flex-shrink-0"
        >
          <RefreshCw size={12} />
          Retry
        </button>
      )}
    </div>
  )
}
