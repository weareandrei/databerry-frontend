'use client'

import { PageBody } from '@/app/hub/(components)/layout/PageBody'
import { SubscriptionSection } from './(components)/SubscriptionSection'
import { TimezonePicker, useScrollToTimezoneAnchor } from './(components)/TimezonePicker'
import { TrafficSourceSelector } from './(components)/TrafficSourceSelector'

/** What every project shares. */
export default function SettingsPage() {
  const timezoneRef = useScrollToTimezoneAnchor()
  return (
    <PageBody title="Settings">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-10 py-2 lg:py-6">
        <SubscriptionSection />
        <section>
          <h2 className="text-base font-semibold text-foreground">Traffic source</h2>
          <p className="mt-1 mb-4 text-sm text-pretty text-muted-foreground">
            Where visitors and sources come from. On Auto it’s Google Analytics if you connected it,
            otherwise PostHog.
          </p>
          <TrafficSourceSelector />
        </section>
        <section id="timezone" ref={timezoneRef}>
          <h2 className="text-base font-semibold text-foreground">Timezone</h2>
          <p className="mt-1 mb-4 text-sm text-pretty text-muted-foreground">
            Decides when a day starts and ends, everywhere in Databerry.
          </p>
          <TimezonePicker />
        </section>
      </div>
    </PageBody>
  )
}
