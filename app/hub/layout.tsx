import { StoreProvider } from '@/store/StoreProvider'
import { DashboardProvider } from '@/contexts/DashboardContext'
import { UserSettingsProvider } from '@/contexts/UserSettingsContext'
import { HubShell } from '@/app/hub/(components)/navigation/HubShell'
import { BillingReturnHandler } from '@/app/hub/(components)/gates/BillingReturnHandler'
import { CreateProjectModal } from '@/app/hub/(components)/modals/CreateProjectModal'
import { CreateFolderModal } from '@/app/hub/(components)/modals/CreateFolderModal'
import { FeedbackWidget } from '@/app/hub/(components)/feedback/FeedbackWidget'
import { OnboardingGate } from '@/app/hub/(components)/gates/OnboardingGate'
import { TrialKickoff } from '@/app/hub/(components)/gates/TrialKickoff'
import { SubscriptionGate } from '@/app/hub/(components)/gates/SubscriptionGate'
import { ServerStatusGate } from '@/app/hub/(components)/gates/ServerStatusGate'
import { OAuthReturnHandler } from '@/app/hub/(components)/gates/OAuthReturnHandler'

export default function HubLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style
        dangerouslySetInnerHTML={{
          __html: 'html, body { background-color: var(--c-surface); }',
        }}
      />
      <StoreProvider>
        <DashboardProvider>
          <UserSettingsProvider>
            <HubShell>{children}</HubShell>

            <CreateProjectModal />
            <CreateFolderModal />
            {/* OAuth return toasts, and the follow-up questions (Google
                Analytics property) opened in the hub panel. Lives in the
                hub layout because OAuth starts carry `returnTo` = the page
                they began on. */}
            <OAuthReturnHandler />
            <BillingReturnHandler />
            <FeedbackWidget />
            <OnboardingGate />
            <TrialKickoff />
            <SubscriptionGate />
            <ServerStatusGate />
          </UserSettingsProvider>
        </DashboardProvider>
      </StoreProvider>
    </>
  )
}
