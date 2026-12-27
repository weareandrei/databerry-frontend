'use client'

import { useEffect } from 'react'

/** While `unsaved`, a click outside the panel doesn't close it. */
export function useUnsaved(unsaved: boolean, onChange: (unsaved: boolean) => void) {
  useEffect(() => {
    onChange(unsaved)
    return () => onChange(false)
  }, [unsaved, onChange])
}
