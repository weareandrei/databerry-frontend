'use client'

import type { Tool } from '@/constants/tools'
import { currentReturnTo, getOAuthUrlFor } from '@/lib/connections/connectionFlows'
import { cn } from '@/lib/utils'
import { ConnectIntro } from '../ConnectIntro'
import { PANEL_SCROLL, PanelButton, PanelCard, PanelFooter } from '../PanelParts'
import type { ConnectFormProps } from './ConnectStep'
import { useConnect } from './useConnect'

export type OAuthTool = Tool & { type: 'google_analytics' | 'calendly' | 'sentry' }

/** The connection is made on the server; they come back to this page. */
export function ConnectOAuth({
  tool,
  projectId,
  projectPicker,
}: ConnectFormProps & { tool: OAuthTool }) {
  const { busy, error, run } = useConnect(tool.type)
  return (
    <>
      <div className={cn(PANEL_SCROLL, 'flex flex-col gap-6 pt-2')}>
        <ConnectIntro
          tool={tool}
          steps={[`${tool.name} asks you to sign in.`, 'Approve read access, and you’re back here.']}
        >
          <PanelCard>{projectPicker}</PanelCard>
        </ConnectIntro>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
      </div>
      <PanelFooter>
        <PanelButton
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const { url } = await getOAuthUrlFor(tool.type, {
                projectId,
                returnTo: currentReturnTo(),
              })
              window.location.href = url
            }, `Couldn’t open ${tool.name}. Try again.`)
          }
        >
          {busy ? 'Opening…' : `Continue with ${tool.name}`}
        </PanelButton>
      </PanelFooter>
    </>
  )
}
