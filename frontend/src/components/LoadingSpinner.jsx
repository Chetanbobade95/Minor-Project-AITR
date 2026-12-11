import React from 'react'

export default function LoadingSpinner({ message = 'Analyzing...', size = 'lg' }) {
  const sz = size === 'lg' ? 'w-16 h-16' : 'w-10 h-10'
  const inner = size === 'lg' ? 'w-10 h-10' : 'w-6 h-6'

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-12">
      <div className={`relative ${sz}`}>
        <div className={`${sz} rounded-full border-4 border-blue-100 absolute`} />
        <div className={`${sz} rounded-full border-4 border-transparent border-t-blue-600 absolute animate-spin`} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={`${inner} rounded-full bg-blue-50 flex items-center justify-center`}>
            <div className="w-3 h-3 bg-blue-500 rounded-full animate-pulse" />
          </div>
        </div>
      </div>
      <div className="text-center">
        <p className="text-slate-700 font-semibold text-sm">{message}</p>
        <p className="text-slate-400 text-xs mt-0.5">AI model processing...</p>
      </div>
    </div>
  )
}
