import React from 'react'

export default function BrandLogo({ className = 'w-10 h-10' }) {
  return (
    <img
      src="/logo.png"
      alt="MediPredict AI"
      className={`${className} object-contain flex-shrink-0 drop-shadow-sm select-none`}
    />
  )
}
