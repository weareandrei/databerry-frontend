/** Agent chat turns. */
import { apiFetch } from './client'

export const chatApi = {
  /**
   * One agent-chat turn. Goes through the shared request pipeline (auth,
   * session refresh, reachability, error parsing). A 2xx can still carry
   * a framed failure (`reply` missing, `error` set); non-2xx rejects with
   * `ApiError`. Reply shape is the caller's (`useAgentChat`).
   */
  sendChat: <TReply>(body: {
    messages: { role: string; content: string }[]
    tz?: string | null
    projectId?: string
  }) => apiFetch<TReply>('/chat', { method: 'POST', body: JSON.stringify(body) }),
}
