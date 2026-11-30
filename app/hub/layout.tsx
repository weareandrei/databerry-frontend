import { StoreProvider } from '@/store/StoreProvider'
import { DashboardProvider } from '@/contexts/DashboardContext'
import { UserSettingsProvider } from '@/contexts/UserSettingsContext'
import { Sidebar } from '@/app/hub/(components)/navigation/Sidebar'
import { BillingReturnHandler } from '@/app/hub/(components)/gates/BillingReturnHandler'
import { CreateProjectModal } from '@/app/hub/(components)/modals/CreateProjectModal'
import { CreateFolderModal } from '@/app/hub/(components)/modals/CreateFolderModal'
import { CreateConnectionModal } from '@/app/hub/(components)/modals/CreateConnectionModal/CreateConnectionModal'
import { CreateViewModal } from '@/app/hub/(components)/modals/CreateViewModal/CreateViewModal'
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
            <div className="dashboard flex h-screen overflow-hidden font-sans">
              <Sidebar />

              <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden border-l border-stroke bg-white pt-[60px] lg:pt-0">
                {children}
              </div>
            </div>

            <CreateProjectModal />
            <CreateFolderModal />
            <CreateConnectionModal />
            <CreateViewModal />
            {/* OAuth return toasts + GA property / Stripe product pickers.
                Lives in the hub layout (not just `/hub/connections`)
                because OAuth starts carry `returnTo` = the page they began
                on, and project-scoped create flows land on
                `/hub/project/:id/connections?stripe=select-products…`. */}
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
