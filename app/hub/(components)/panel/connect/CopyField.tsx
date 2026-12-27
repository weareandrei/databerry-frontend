'use client'

/** Read-only value with a copy-to-clipboard button (webhook URL, API key, drain URL). */
import { useState } from 'react'
import { Copy, Check } from '@phosphor-icons/react'
import { Pressable } from '@/components/ui/Pressable'

export function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      <div className="flex items-start gap-2 bg-muted rounded-md px-3 py-2">
        <code className="flex-1 text-xs font-mono break-all leading-relaxed">{value}</code>
        <Pressable
          onClick={copy}
          aria-label={copied ? 'Copied' : `Copy ${label}`}
          className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
        >
          {copied ? <Check size={14} weight="bold" /> : <Copy size={14} weight="bold" />}
        </Pressable>
      </div>
    </div>
  )
}
