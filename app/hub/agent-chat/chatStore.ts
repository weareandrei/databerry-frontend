/**
 * Saved chats, in this browser, per signed-in user. Every conversation is
 * kept on its own, so starting a new one doesn't lose the last, and Home can
 * reopen any of them. Each page (all projects, or one project) remembers
 * which of its chats was open.
 */

import type { ChatMessage as Msg } from './(components)/types'

export interface SavedChat {
  id: string
  /** `null`: the chat about all projects. */
  projectId: string | null
  /** Its first question. */
  title: string
  /** When a message was last added. */
  updatedAt: number
  messages: Msg[]
}

const CHATS = 'databerry:chats:v2:'
const OPEN = 'databerry:chat-open:v2:'
/** The one conversation per page kept before every chat was saved on its own. */
const OLD = 'databerry:chat:v1:'
const KEEP = 30

const scope = (projectId: string | null) => projectId ?? 'all'

function read<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or blocked: the chat still works, it just isn't kept.
  }
}

const titleOf = (messages: Msg[]) =>
  messages.find(m => m.role === 'user')?.content.trim().replace(/\s+/g, ' ') ?? ''

/** The chats kept before, as saved chats, once. */
function fromOld(userId: string): SavedChat[] {
  const chats: SavedChat[] = []
  const now = Date.now()
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(OLD + userId)) continue
    const rest = key.slice((OLD + userId).length)
    const projectId = rest.startsWith(':project:') ? rest.slice(':project:'.length) : null
    const messages = read<Msg[]>(key, [])
    if (!Array.isArray(messages) || !messages.some(m => m.role === 'user')) continue
    const chat = { id: crypto.randomUUID(), projectId, title: titleOf(messages), updatedAt: now - i, messages }
    chats.push(chat)
    write(OPEN + userId + ':' + scope(projectId), chat.id)
  }
  return chats
}

/** Newest first. */
export function loadChats(userId: string): SavedChat[] {
  const saved = read<SavedChat[] | null>(CHATS + userId, null)
  if (Array.isArray(saved)) return saved
  const imported = fromOld(userId).sort((a, b) => b.updatedAt - a.updatedAt)
  write(CHATS + userId, imported)
  return imported
}

export function findChat(userId: string, id: string): SavedChat | null {
  return loadChats(userId).find(c => c.id === id) ?? null
}

/** Keeps the chat, newest first. Opening one again doesn't move it up: only a new message does. */
export function saveChat(userId: string, chat: Omit<SavedChat, 'title' | 'updatedAt'>): void {
  if (!chat.messages.some(m => m.role === 'user')) return
  const all = loadChats(userId)
  const before = all.find(c => c.id === chat.id)
  const changed = !before || before.messages.length !== chat.messages.length
  const next: SavedChat = {
    ...chat,
    title: titleOf(chat.messages),
    updatedAt: changed ? Date.now() : before.updatedAt,
  }
  const rest = all.filter(c => c.id !== chat.id)
  write(CHATS + userId, [next, ...rest].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, KEEP))
}

/** The chat that was open on this page. */
export function openChatId(userId: string, projectId: string | null): string | null {
  return read<string | null>(OPEN + userId + ':' + scope(projectId), null)
}

export function setOpenChat(userId: string, projectId: string | null, id: string): void {
  write(OPEN + userId + ':' + scope(projectId), id)
}
