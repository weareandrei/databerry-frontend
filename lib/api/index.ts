/**
 * Public entry for `@/lib/api`. Re-exports every domain module and
 * assembles `ALGORITHM` from the per-domain endpoint groups.
 */
import { accountApi } from './account'
import { billingApi } from './billing'
import { calendlyApi } from './calendly'
import { chatApi } from './chat'
import { connectionsApi } from './connections'
import { decisionsApi } from './decisions'
import { feedbackApi } from './feedback'
import { foldersApi } from './folders'
import { googleAnalyticsApi } from './googleAnalytics'
import { peopleApi } from './people'
import { posthogApi } from './posthog'
import { projectsApi } from './projects'
import { sentryApi } from './sentry'
import { stripeApi } from './stripe'
import { vercelApi } from './vercel'
import { viewsApi } from './views'

export {
  ApiError,
  ConnectionMissingError,
  DataPausedError,
  IntegrationReauthError,
  apiRequest,
  withSignal,
} from './client'
export type { IntegrationReauthProvider } from './client'
export type { OAuthStartOptions } from './oauthStart'
export type { MyAccount, FirstStepsResponse, DataAccess, DataPausedReason } from './account'
export type { MySubscription, SubscriptionStatus } from './billing'
export type { Decision, DecisionAnalysis, DecisionInput, DecisionWindowNumbers } from './decisions'
export type { WebhookEvent, WebhookEventsResponse, WebhookKey } from './connections'
export type { CalendlyMeeting } from './calendly'
export type { SentryIssue } from './sentry'
export type { GAProperty } from './googleAnalytics'
export type {
  PosthogEventDefinition,
  PosthogFunnelStep,
  PosthogFunnelResult,
  PosthogRetentionRow,
  PosthogRetentionResult,
  PosthogUserRow,
  PosthogUsersResult,
} from './posthog'
export type {
  StripeTopCustomer,
  StripeProductOption,
  StripeProductsForConnection,
  StripeAccountStatus,
} from './stripe'
export type {
  PeopleListResult,
  PersonRow,
  PersonEvent,
  ActivityCategory,
  ActivityEvent,
  ActivityTimelineResult,
} from './people'
export { USER_SETTINGS, PROJECT_SETTINGS } from './settings'
export type { UserSettings, ProjectSettings } from './settings'
export { PROJECT_OVERVIEW } from './overview'
export { AI_INSIGHTS, type AiInsight, type AiInsightsResponse } from './aiInsights'
export { SEARCH_CONSOLE } from './searchConsole'
export type { SearchQueryRow, TopSearchesResponse, TopSearchesStatus } from './searchConsole'
export type {
  OverviewBucket,
  OverviewChartResponse,
  WorkspaceTotalsResponse,
  OverviewNumber,
  OverviewNumberMetric,
  OverviewNumbersResponse,
  OverviewJourneyResponse,
  OverviewSubscriptionsResponse,
  OverviewBestDaysResponse,
  OverviewInsight,
  OverviewSource,
  OverviewSourcesResponse,
  OverviewUser,
  OverviewUsersResponse,
  OverviewCountry,
  OverviewCountriesResponse,
  OverviewPage,
  OverviewPagesResponse,
  OverviewCampaign,
  OverviewCampaignsResponse,
  OverviewProviderHealth,
} from './overview'

export const ALGORITHM = {
  ...accountApi,
  ...projectsApi,
  ...foldersApi,
  ...connectionsApi,
  ...calendlyApi,
  ...sentryApi,
  ...googleAnalyticsApi,
  ...vercelApi,
  ...posthogApi,
  ...stripeApi,
  ...viewsApi,
  ...billingApi,
  ...feedbackApi,
  ...chatApi,
  ...peopleApi,
  ...decisionsApi,
}
