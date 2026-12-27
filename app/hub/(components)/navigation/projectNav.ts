import { CardsThree, ChatsTeardrop, Gear, MegaphoneSimple, SquaresFour, Users } from '@phosphor-icons/react'
import type { SideIslandItem } from './islands/SideIsland'

/** The pages of a project, in the order of the menu. */
export const PROJECT_NAV = [
  { id: 'overview', label: 'Overview', icon: SquaresFour },
  { id: 'agent', label: 'Ask agent', icon: ChatsTeardrop },
  { id: 'campaigns', label: 'Marketing campaigns', icon: MegaphoneSimple },
  { id: 'users', label: 'Users', icon: Users },
] as const satisfies readonly SideIslandItem[]

/** Below the line in that menu. */
export const PROJECT_NAV_FOOTER = [
  { id: 'connections', label: 'Connections', icon: CardsThree },
  { id: 'settings', label: 'Settings', icon: Gear },
] as const satisfies readonly SideIslandItem[]
