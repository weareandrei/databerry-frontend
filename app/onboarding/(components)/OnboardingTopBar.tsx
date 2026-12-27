/** Onboarding top bar: the landing-page notch with logo, step indicators and sign out. */
import Image from 'next/image'
import { DATABERRY_LOGO_PATH } from '@/constants/brand'
import { NotchBar } from '@/app/(components)/navbar'
import { cn } from '@/lib/utils'
import { Pressable } from '@/components/ui/Pressable'
import { STEPS } from '../constants'

export function OnboardingTopBar({
  activeIdx,
  signOut,
}: {
  activeIdx: number
  signOut: () => void
}) {
  return (
    <NotchBar widthClassName="w-[95%] md:w-[920px]">
      <Image
        src={DATABERRY_LOGO_PATH}
        alt="Databerry"
        width={24}
        height={24}
        className="md:w-[30px] md:h-[30px] rounded-lg shrink-0"
      />
      <div className="hidden sm:flex items-center gap-5 md:gap-7">
        {STEPS.map((s, i) => (
          <span key={s.id} className="flex items-center gap-2">
            <span
              className={cn(
                'h-2 w-2 rounded-full transition-colors',
                i === activeIdx ? 'bg-primary' : 'bg-primary/25',
              )}
            />
            <span
              className={cn(
                'text-sm whitespace-nowrap',
                i === activeIdx ? 'font-semibold text-foreground' : 'text-muted-foreground',
              )}
            >
              {s.label}
            </span>
          </span>
        ))}
      </div>
      <Pressable
        press="none"
        onClick={signOut}
        className="text-sm font-medium text-foreground underline underline-offset-2 hover:text-black"
      >
        Sign out
      </Pressable>
    </NotchBar>
  )
}
