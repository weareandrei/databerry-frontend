/** User settings and per-project settings. */
import { apiFetch } from './client'

// ─────────────────────────────────────────────────────────────────────────────
// User Settings
// ─────────────────────────────────────────────────────────────────────────────

export interface UserSettings {
  userId: string
  preferredTrafficConnectionId: string | null
  /**
   * IANA timezone (e.g. `Europe/Bucharest`). `null` = "not set yet" — the
   * `UserSettingsProvider` auto-detects via
   * `Intl.DateTimeFormat()...timeZone` on first load and writes it back.
   */
  timezone: string | null
}

export const USER_SETTINGS = {
  get: () => apiFetch<UserSettings>('/user-settings'),

  update: (patch: {
    preferredTrafficConnectionId?: string | null
    /** Pass an IANA name (or `null` to clear). Server sanitizes / falls back
     *  to `'UTC'` if the input doesn't match the IANA shape. */
    timezone?: string | null
  }) =>
    apiFetch<UserSettings>('/user-settings', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
}

// ─────────────────────────────────────────────────────────────────────────────
// Project Settings (per-project intelligence configuration)
// ─────────────────────────────────────────────────────────────────────────────

export interface ProjectSettings {
  projectId: string
  conversionConnectionId: string | null
  conversionEvent: string | null
  /** Tiles in Overview's top row, in order; `null` until someone picks them. */
  keyTiles: string[] | null
}

export type ProjectSettingsPatch = Partial<Omit<ProjectSettings, 'projectId'>>

export const PROJECT_SETTINGS = {
  get: (projectId: string) => apiFetch<ProjectSettings>(`/project-settings/${projectId}`),

  update: (projectId: string, patch: ProjectSettingsPatch) =>
    apiFetch<ProjectSettings>(`/project-settings/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),
}
