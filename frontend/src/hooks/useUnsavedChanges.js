import { useEffect } from 'react'

/**
 * Warns user before leaving/reloading browser tab when a form has unsaved edits.
 */
export default function useUnsavedChanges(isDirty) {
  useEffect(() => {
    if (!isDirty) return undefined
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])
}
