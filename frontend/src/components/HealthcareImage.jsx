import React, { useState } from 'react'
import { Stethoscope } from 'lucide-react'

/**
 * Responsive HealthcareImage component with crisp aspect-ratio framing,
 * optional lazy loading, consistent border radius, and safe SVG/icon fallback.
 */
export default function HealthcareImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  lazy = true,
}) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-[#F1F5F9] border border-[#E2E8F0] flex flex-col items-center justify-center text-[#0D9488] p-4 ${className}`}
      >
        <Stethoscope className="w-8 h-8 opacity-75" aria-hidden="true" />
        <span className="mt-2 text-xs font-medium text-[#64748B] text-center">{alt}</span>
      </div>
    )
  }

  return (
    <div className={`overflow-hidden bg-[#F1F5F9] ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={lazy ? 'lazy' : 'eager'}
        decoding="async"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  )
}
