'use client'

/**
 * Adding any remote MCP server by its address, so the chat can use its tools.
 * Sign-in is none, a bearer token, or a header of your choice (`X-Api-Key`…).
 *
 * The server tries the address and credentials before saving: when that
 * fails, its message shows here and nothing typed is lost.
 */

import { useState } from 'react'
import { toast } from 'sonner'
import { InlineErrorBanner } from '@/app/hub/(components)/modals/(components)/InlineErrorBanner'
import { useDashboard } from '@/contexts/DashboardContext'
import { usePlanLimits } from '@/hooks/usePlanLimits'
import { openTierPicker } from '@/hooks/useTierPicker'
import { ALGORITHM } from '@/lib/api'
import { cn } from '@/lib/utils'
import { CardChoice, PANEL_SCROLL, PanelButton, PanelCard, PanelFooter, PanelNote } from '../PanelParts'
import { ProjectPicker } from '../connect/ProjectPicker'
import { useUnsaved } from '../useUnsaved'
import { FORM_FIELD, FormField } from '../view/formParts'

type AuthType = 'none' | 'bearer' | 'custom_header'

const AUTH_OPTIONS: { value: AuthType; label: string; note: string }[] = [
  { value: 'none', label: 'None', note: 'Open to anyone' },
  { value: 'bearer', label: 'Token', note: 'Bearer token' },
  { value: 'custom_header', label: 'Header', note: 'e.g. X-Api-Key' },
]

const isHttpUrl = (value: string) => {
  try {
    const { protocol } = new URL(value)
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

export function AddMcpStep(props: {
  onAdded: () => void
  onUnsavedChange: (unsaved: boolean) => void
}) {
  // MCP is a Pro feature: on a plan without it, say which plan has it.
  const { typeAccess } = usePlanLimits()
  const { allowed, upgradeTo } = typeAccess('mcp')
  if (!allowed) {
    return (
      <>
        <div className={cn(PANEL_SCROLL, 'pt-2')}>
          <PanelNote>
            MCP needs the {upgradeTo?.name ?? 'Pro'} plan. Upgrade to connect MCP servers and use the API.
          </PanelNote>
        </div>
        <PanelFooter>
          <PanelButton onClick={() => openTierPicker('add_mcp')}>See plans</PanelButton>
        </PanelFooter>
      </>
    )
  }
  return <AddMcpForm {...props} />
}

function AddMcpForm({
  onAdded,
  onUnsavedChange,
}: {
  onAdded: () => void
  onUnsavedChange: (unsaved: boolean) => void
}) {
  const { connections, projects } = useDashboard()
  const [name, setName] = useState('')
  const [serverUrl, setServerUrl] = useState('')
  const [projectId, setProjectId] = useState<string | null>(null)
  // Most paid servers take a token.
  const [authType, setAuthType] = useState<AuthType>('bearer')
  const [credential, setCredential] = useState('')
  const [headerName, setHeaderName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const url = serverUrl.trim()
  const urlOk = isHttpUrl(url)
  const credentialOk =
    authType === 'none' ||
    (credential.trim() !== '' && (authType === 'bearer' || headerName.trim() !== ''))
  const canAdd = !saving && name.trim() !== '' && urlOk && credentialOk
  useUnsaved(name.trim() !== '' || url !== '' || credential.trim() !== '', onUnsavedChange)

  const add = async () => {
    if (!canAdd) return
    setSaving(true)
    setError(null)
    try {
      await ALGORITHM.createConnection({
        name: name.trim(),
        type: 'mcp',
        projectId,
        config: {
          serverUrl: url,
          authType,
          authCredential: authType === 'none' ? null : credential.trim(),
          authHeaderName: authType === 'custom_header' ? headerName.trim() : null,
        },
      })
      toast.success(`${name.trim()} is connected`)
      void connections.loadConnections()
      onAdded()
    } catch (err) {
      // Already readable: "Couldn't reach…", "rejected the credentials…".
      setError(err instanceof Error && err.message ? err.message : 'Couldn’t add the server. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className={cn(PANEL_SCROLL, 'pt-2')}>
        <PanelCard>
          <div className="flex flex-col gap-5">
            <ProjectPicker
              projects={projects.projects}
              value={projectId}
              onChange={setProjectId}
              disabled={saving}
            />
            <FormField label="Name">
              {id => (
                <input
                  id={id}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="e.g. Beehiiv"
                  disabled={saving}
                  className={FORM_FIELD}
                />
              )}
            </FormField>
            <FormField
              label="Address"
              hint={
                url && !urlOk ? (
                  <span className="text-amber-700">That doesn’t look like a web address.</span>
                ) : (
                  'Usually starts with https://'
                )
              }
            >
              {id => (
                <input
                  id={id}
                  value={serverUrl}
                  onChange={e => setServerUrl(e.target.value)}
                  placeholder="https://api.example.com/mcp"
                  disabled={saving}
                  spellCheck={false}
                  autoCapitalize="off"
                  inputMode="url"
                  className={FORM_FIELD}
                />
              )}
            </FormField>

            <fieldset className="flex flex-col gap-1.5">
              <legend className="pb-1.5 text-sm font-medium">Sign-in</legend>
              <div className="grid grid-cols-3 gap-2">
                {AUTH_OPTIONS.map(o => {
                  const on = authType === o.value
                  return (
                    <CardChoice
                      key={o.value}
                      on={on}
                      onClick={() => setAuthType(o.value)}
                      disabled={saving}
                      className={cn('min-w-0', on && 'ring-2 ring-primary ring-inset')}
                    >
                      <span className="block text-sm font-medium">{o.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{o.note}</span>
                    </CardChoice>
                  )
                })}
              </div>
            </fieldset>

            {authType === 'custom_header' && (
              <FormField label="Header name">
                {id => (
                  <input
                    id={id}
                    value={headerName}
                    onChange={e => setHeaderName(e.target.value)}
                    placeholder="X-Api-Key"
                    disabled={saving}
                    spellCheck={false}
                    autoCapitalize="off"
                    className={FORM_FIELD}
                  />
                )}
              </FormField>
            )}
            {authType !== 'none' && (
              <FormField label={authType === 'bearer' ? 'Token' : 'Header value'}>
                {id => (
                  <input
                    id={id}
                    type="password"
                    value={credential}
                    onChange={e => setCredential(e.target.value)}
                    placeholder="Paste it here"
                    disabled={saving}
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    className={FORM_FIELD}
                  />
                )}
              </FormField>
            )}

            <InlineErrorBanner message={error} />
          </div>
        </PanelCard>
      </div>
      <PanelFooter note="We try it first and only save it if it works.">
        <PanelButton disabled={!canAdd} onClick={() => void add()}>
          {saving ? 'Checking…' : 'Add server'}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
