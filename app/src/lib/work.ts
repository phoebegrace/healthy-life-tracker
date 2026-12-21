import { keyOf, type Entry } from './store'

/** Work tab: folders → clients → projects → tasks. Each item is a meta entry, so it syncs like everything else. */
export const WORK_FOLDER = 'work-folder'
export const WORK_CLIENT = 'work-client'
export const WORK_PROJECT = 'work-project'
export const WORK_TASK = 'work-task'
export const WORK_LOGO = 'work-logo'

export type Folder = { id: string; name: string; emoji: string; order: number; logo?: string }
export type Client = { id: string; folder: string; name: string; color: string; logo?: string; note?: string; order: number }
export type ProjectStatus = 'planning' | 'active' | 'review' | 'live' | 'recurring' | 'paused' | 'done'
export type Cadence = 'daily' | 'weekly' | 'biweekly' | 'monthly' | 'quarterly'
export const CADENCE: Record<Cadence, string> = { daily: 'Daily', weekly: 'Weekly', biweekly: 'Every 2 weeks', monthly: 'Monthly', quarterly: 'Quarterly' }
export type ProjectLink = { id: string; label: string; url: string }
/** `note` holds the project details. `plans` are future ideas, not tasks yet. */
export type Project = { id: string; client: string; name: string; status: ProjectStatus; due?: string; logo?: string; note?: string; order: number; links?: ProjectLink[]; plans?: { id: string; text: string }[]; notes?: { id: string; text: string; at: number }[]; cadence?: Cadence; category?: string; categories?: string[]; started?: string }
/** Short label for lists: recurring projects just show how often. */
export const statusShort = (p: Pick<Project, 'status' | 'cadence'>) => (p.status === 'recurring' && p.cadence ? CADENCE[p.cadence] : (STATUS[p.status] ?? STATUS.active).label)
/** Status label, with how often for recurring projects (e.g. "Recurring · Weekly"). */
export const statusLabel = (p: Pick<Project, 'status' | 'cadence'>) => (p.status === 'recurring' && p.cadence ? `Recurring · ${CADENCE[p.cadence]}` : (STATUS[p.status] ?? STATUS.active).label)

export const STATUS: Record<ProjectStatus, { label: string; color: string }> = {
  planning: { label: 'Planning', color: '#af52de' },
  active: { label: 'In progress', color: '#007aff' },
  review: { label: 'In review', color: '#ff9500' },
  live: { label: 'Live', color: '#34c759' },
  recurring: { label: 'Recurring', color: '#5856d6' },
  paused: { label: 'Paused', color: '#8e8e93' },
  done: { label: 'Done', color: '#30b0c7' },
}
/** Makes "example.com" into a link you can open. */
export const fullUrl = (u: string) => (/^[a-z]+:\/\//i.test(u.trim()) ? u.trim() : `https://${u.trim()}`)
export const hostOf = (u: string) => {
  try {
    return new URL(fullUrl(u)).hostname.replace(/^www\./, '')
  } catch {
    return u
  }
}
export type Task = { id: string; project: string; title: string; done: boolean; doneAt?: number; due?: string; priority?: 'high' | 'normal'; note?: string; order: number }

export type WorkData = { folders: Folder[]; clients: Client[]; projects: Project[]; tasks: Task[] }

/** The first folder always exists, so you can start right away. You can rename it. */
export const DEFAULT_FOLDER: Folder = { id: 'wf-work', name: 'Work', emoji: 'briefcase', order: 0 }

export const CLIENT_COLORS = ['#007aff', '#34c759', '#ff9500', '#ff2d55', '#af52de', '#5856d6', '#ff3b30', '#00c7be', '#1c1c1e']
/** Folder icon names; drawn as SVG icons in the Work tab. (`emoji` holds one of these.) */
export const FOLDER_ICONS = ['briefcase', 'rocket', 'palette', 'gamepad', 'music', 'book', 'bag', 'lightbulb', 'home', 'star'] as const

const parse = <T,>(e: Entry): T | null => {
  try {
    return JSON.parse(e.note) as T
  } catch {
    return null
  }
}

export function workOf(entries: Entry[]): WorkData {
  const folders: Folder[] = []
  const clients: Client[] = []
  const projects: Project[] = []
  const tasks: Task[] = []
  for (const e of entries) {
    if (!e.foodId.startsWith('work-')) continue
    if (e.foodId === WORK_FOLDER) {
      const f = parse<Folder>(e)
      if (f) folders.push({ ...f, id: e.id })
    } else if (e.foodId === WORK_CLIENT) {
      const c = parse<Client>(e)
      if (c) clients.push({ ...c, id: e.id })
    } else if (e.foodId === WORK_PROJECT) {
      const p = parse<Project>(e)
      if (p) projects.push({ ...p, id: e.id })
    } else if (e.foodId === WORK_TASK) {
      const t = parse<Task>(e)
      if (t) tasks.push({ ...t, id: e.id })
    }
  }
  if (!folders.some((f) => f.id === DEFAULT_FOLDER.id)) folders.push(DEFAULT_FOLDER)
  const byOrder = <X extends { order: number }>(a: X, b: X) => a.order - b.order
  return { folders: folders.sort(byOrder), clients: clients.sort(byOrder), projects: projects.sort(byOrder), tasks: tasks.sort(byOrder) }
}

export const newWorkId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

const meta = (id: string, foodId: string, name: string, body: object): Entry => ({ id, dateKey: '0000-01-01', createdAt: Date.now(), name, note: JSON.stringify(body), foodId, portion: 0, kcal: 0, hasPhoto: false })
export const folderEntry = (f: Folder) => meta(f.id, WORK_FOLDER, f.name, f)
export const clientEntry = (c: Client) => meta(c.id, WORK_CLIENT, c.name, c)
export const projectEntry = (p: Project) => meta(p.id, WORK_PROJECT, p.name, p)
export const taskEntry = (t: Task) => meta(t.id, WORK_TASK, t.title, t)
export const logoEntry = (id: string): Entry => ({ ...meta(id, WORK_LOGO, 'Logo', {}), hasPhoto: true })

export const todayISO = () => keyOf(new Date())
export const isOverdue = (t: Task, today = todayISO()) => !t.done && !!t.due && t.due < today
export const isDueToday = (t: Task, today = todayISO()) => !t.done && t.due === today

export function dueLabel(due: string, today = todayISO()): string {
  if (due === today) return 'Today'
  const d = new Date(`${due}T00:00:00`)
  const t = new Date(`${today}T00:00:00`)
  const diff = Math.round((d.getTime() - t.getTime()) / 86_400_000)
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff < 0) return `${-diff}d late`
  if (diff < 7) return d.toLocaleDateString('en-US', { weekday: 'short' })
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/** Open and done counts for a project or a whole client. */
export function progress(tasks: Task[]) {
  const done = tasks.filter((t) => t.done).length
  return { done, total: tasks.length, open: tasks.length - done, pct: tasks.length ? done / tasks.length : 0 }
}

/** Project categories to pick from (you can also type your own). `icon` names are drawn in the Work tab. */
export const PROJECT_CATEGORIES: { id: string; label: string; icon: string; color: string }[] = [
  { id: 'website', label: 'Website', icon: 'globe', color: '#007aff' },
  { id: 'game', label: 'Game', icon: 'game', color: '#ff2d55' },
  { id: 'app', label: 'App', icon: 'phone', color: '#5856d6' },
  { id: 'social', label: 'Social media content', icon: 'megaphone', color: '#ff9500' },
  { id: 'video', label: 'Video', icon: 'clapper', color: '#af52de' },
  { id: 'entertainment', label: 'Entertainment', icon: 'tv', color: '#ff375f' },
  { id: 'news', label: 'News', icon: 'news', color: '#636366' },
  { id: 'music', label: 'Music', icon: 'music', color: '#30b0c7' },
  { id: 'design', label: 'Design', icon: 'palette', color: '#ff6482' },
  { id: 'marketing', label: 'Marketing', icon: 'trend', color: '#34c759' },
  { id: 'shop', label: 'Shop', icon: 'bag', color: '#a2845e' },
  { id: 'school', label: 'School', icon: 'school', color: '#0a84ff' },
  { id: 'community', label: 'Community', icon: 'users', color: '#ff9f0a' },
]
export const categoryOf = (c?: string) => (c ? PROJECT_CATEGORIES.find((x) => x.id === c) ?? { id: c, label: c, icon: 'folder', color: '#8e8e93' } : null)

/** Quick link presets, so social accounts get labelled consistently. */
export const LINK_PRESETS: { label: string; color: string; hint: string }[] = [
  { label: 'Website', color: '#007aff', hint: 'https://' },
  { label: 'Instagram', color: '#e1306c', hint: 'instagram.com/' },
  { label: 'TikTok', color: '#111111', hint: 'tiktok.com/@' },
  { label: 'YouTube', color: '#ff0000', hint: 'youtube.com/@' },
  { label: 'Facebook', color: '#1877f2', hint: 'facebook.com/' },
  { label: 'X', color: '#111111', hint: 'x.com/' },
  { label: 'Threads', color: '#111111', hint: 'threads.net/@' },
  { label: 'LinkedIn', color: '#0a66c2', hint: 'linkedin.com/' },
  { label: 'Roblox', color: '#e2231a', hint: 'roblox.com/games/' },
  { label: 'Figma', color: '#a259ff', hint: 'figma.com/' },
  { label: 'Drive', color: '#1fa463', hint: 'drive.google.com/' },
]
/** A colour for a link, from its label or address. */
export const linkColor = (l: { label: string; url: string }) => {
  const s = `${l.label} ${l.url}`.toLowerCase()
  return LINK_PRESETS.find((p) => p.label !== 'Website' && s.includes(p.label.toLowerCase()))?.color ?? '#007aff'
}

export type ProjectSort = 'latest' | 'oldest' | 'name' | 'status' | 'due'
export const SORTS: { id: ProjectSort; label: string }[] = [
  { id: 'latest', label: 'Latest' },
  { id: 'oldest', label: 'Oldest' },
  { id: 'name', label: 'A–Z' },
  { id: 'status', label: 'Status' },
  { id: 'due', label: 'Due soonest' },
]
const STATUS_ORDER: ProjectStatus[] = ['active', 'review', 'planning', 'recurring', 'live', 'paused', 'done']
/** Latest/oldest go by start date (then when it was added); projects without a date go last. */
export function sortProjects(list: Project[], by: ProjectSort | string): Project[] {
  const out = [...list]
  const name = (a: Project, b: Project) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true })
  const start = (p: Project) => p.started ?? ''
  switch (by) {
    case 'name':
      return out.sort(name)
    case 'oldest':
      return out.sort((a, b) => (!start(a) ? 1 : !start(b) ? -1 : start(a).localeCompare(start(b))) || a.order - b.order)
    case 'status':
      return out.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || name(a, b))
    case 'due':
      return out.sort((a, b) => (!a.due ? 1 : !b.due ? -1 : a.due.localeCompare(b.due)) || name(a, b))
    default:
      return out.sort((a, b) => start(b).localeCompare(start(a)) || b.order - a.order)
  }
}
export const startedLabel = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

/** A project's categories (older projects saved just one). */
export const categoriesOf = (p: Pick<Project, 'category' | 'categories'>) => (p.categories?.length ? p.categories : p.category ? [p.category] : [])
