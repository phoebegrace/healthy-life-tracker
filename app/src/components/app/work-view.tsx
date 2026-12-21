import { Users, ArrowUpDown, ChevronDown, Clapperboard, Gamepad2 as Game, Globe, GraduationCap, Megaphone, Newspaper, Smartphone, TrendingUp, Tv, Folder as FolderGlyph, BookOpen, Briefcase, Camera, Check, ChevronLeft, ChevronRight, ExternalLink, Flag, Lightbulb as Idea, Link2, ArrowRight, Gamepad2, Home, Lightbulb, MoreHorizontal, Music, Palette, Plus, Rocket, ShoppingBag, Star, Trash2, type LucideIcon } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { BottomSheet } from '@/components/motion/bottom-sheet'
import { shrinkPhoto } from '@/lib/store'
import { CADENCE, SORTS, sortProjects, startedLabel, type ProjectSort, LINK_PRESETS, PROJECT_CATEGORIES, categoryOf, categoriesOf, linkColor, CLIENT_COLORS, DEFAULT_FOLDER, FOLDER_ICONS, STATUS, fullUrl, hostOf, statusLabel, statusShort, dueLabel, isDueToday, isOverdue, newWorkId, progress, todayISO, type Client, type Folder, type Project, type Task, type WorkData } from '@/lib/work'
import { LargeTitle, Section, haptic } from './ios'

export type WorkActions = {
  saveFolder: (f: Folder, logo?: Blob | null) => void
  deleteFolder: (f: Folder) => void
  saveClient: (c: Client, logo?: Blob | null) => void
  deleteClient: (c: Client) => void
  saveProject: (p: Project, logo?: Blob | null) => void
  deleteProject: (p: Project) => void
  saveTask: (t: Task) => void
  deleteTask: (t: Task) => void
}

const ICONS: Record<string, LucideIcon> = { users: Users, globe: Globe, game: Game, phone: Smartphone, megaphone: Megaphone, clapper: Clapperboard, tv: Tv, news: Newspaper, trend: TrendingUp, school: GraduationCap, folder: FolderGlyph, briefcase: Briefcase, rocket: Rocket, palette: Palette, gamepad: Gamepad2, music: Music, book: BookOpen, bag: ShoppingBag, lightbulb: Lightbulb, home: Home, star: Star }
export const FolderIcon = ({ name, className = 'size-4' }: { name: string; className?: string }) => {
  const I = ICONS[name] ?? Briefcase
  return <I className={className} strokeWidth={2.2} />
}

const field = 'w-full rounded-[10px] bg-black/[.05] px-3 py-2.5 text-[16px] outline-none focus:ring-2 focus:ring-[#007aff]/40'

/** Looks at a logo once: does it have see-through areas, and is it mostly light?
    Older uploads were saved as JPEG, which turned see-through backgrounds solid black;
    for those, the black around the edges is removed again (`src` then points to the fixed copy). */
type LogoLook = { clear: boolean; light: boolean; src?: string }
const lookCache = new Map<string, LogoLook>()

function unBlack(img: HTMLImageElement): string | null {
  const max = 400
  const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
  const w = Math.max(1, Math.round(img.naturalWidth * s))
  const h = Math.max(1, Math.round(img.naturalHeight * s))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(img, 0, 0, w, h)
  const im = g.getImageData(0, 0, w, h)
  const d = im.data
  const dark = (i: number) => d[i + 3] > 200 && d[i] < 24 && d[i + 1] < 24 && d[i + 2] < 24
  // Only when all four corners are solid black.
  const corners = [0, (w - 1) * 4, (h - 1) * w * 4, ((h - 1) * w + w - 1) * 4]
  if (!corners.every(dark)) return null
  // Flood-fill the black that touches the edges and make it see-through.
  const seen = new Uint8Array(w * h)
  const stack: number[] = []
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x)
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1)
  let removed = 0
  while (stack.length) {
    const p = stack.pop()!
    if (seen[p]) continue
    seen[p] = 1
    if (!dark(p * 4)) continue
    d[p * 4 + 3] = 0
    removed++
    const x = p % w
    const y = (p - x) / w
    if (x > 0) stack.push(p - 1)
    if (x < w - 1) stack.push(p + 1)
    if (y > 0) stack.push(p - w)
    if (y < h - 1) stack.push(p + w)
  }
  // If nearly everything was black, it was a black logo, not a background: leave it.
  if (removed > w * h * 0.97) return null
  g.putImageData(im, 0, 0)
  return c.toDataURL('image/png')
}

function useLogoLook(src?: string) {
  const [look, setLook] = useState<LogoLook | null>(() => (src ? lookCache.get(src) ?? null : null))
  useEffect(() => {
    if (!src) return
    if (lookCache.has(src)) {
      setLook(lookCache.get(src)!)
      return
    }
    const img = new Image()
    img.onload = () => {
      try {
        const fixed = unBlack(img)
        const measure = (el: HTMLImageElement | HTMLCanvasElement) => {
          const c = document.createElement('canvas')
          c.width = 48
          c.height = 48
          const g = c.getContext('2d', { willReadFrequently: true })!
          g.drawImage(el, 0, 0, 48, 48)
          const d = g.getImageData(0, 0, 48, 48).data
          let sum = 0
          let weight = 0
          let clearPx = 0
          for (let i = 0; i < d.length; i += 4) {
            const a = d[i + 3] / 255
            if (a < 0.1) clearPx++
            sum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * a
            weight += a
          }
          return { clear: clearPx > 48 * 48 * 0.08, light: weight > 0 && sum / weight > 200 }
        }
        const done = (res: LogoLook) => {
          lookCache.set(src, res)
          setLook(res)
        }
        if (fixed) {
          const f = new Image()
          f.onload = () => done({ ...measure(f), src: fixed })
          f.src = fixed
        } else done(measure(img))
      } catch {
        setLook({ clear: false, light: false })
      }
    }
    img.src = src
  }, [src])
  return look
}

/** A solid outline that traces the logo's own shape, like the food stickers' die-cut edge. */
const traced = (color: string, w: number) =>
  [`${w}px 0 0 ${color}`, `-${w}px 0 0 ${color}`, `0 ${w}px 0 ${color}`, `0 -${w}px 0 ${color}`, `${w * 0.7}px ${w * 0.7}px 0 ${color}`, `-${w * 0.7}px -${w * 0.7}px 0 ${color}`, `${w * 0.7}px -${w * 0.7}px 0 ${color}`, `-${w * 0.7}px ${w * 0.7}px 0 ${color}`]
    .map((s) => `drop-shadow(${s})`)
    .join(' ') + ' drop-shadow(0 1px 2px rgba(0,0,0,.28))'

function Logo({ src, name, color, size = 44 }: { src?: string; name: string; color: string; size?: number }) {
  const look = useLogoLook(src)
  if (!src)
    return (
      <span className="grid shrink-0 place-items-center rounded-[12px] font-bold text-white" style={{ width: size, height: size, background: color, fontSize: size * 0.42 }}>
        {name.trim().slice(0, 1).toUpperCase() || '?'}
      </span>
    )
  // Cut-out logos (with see-through areas) float on the page with a traced edge; solid images sit in a white tile.
  const cut = look?.clear
  const edge = Math.max(1, Math.round(size / 36))
  return (
    <span className={`grid shrink-0 place-items-center rounded-[12px] ${cut ? '' : 'bg-white ring-1 ring-black/15 ring-inset'}`} style={{ width: size, height: size, padding: Math.round(size * (cut ? 0.12 : 0.1)) }}>
      <img src={look?.src ?? src} alt="" className="max-h-full max-w-full object-contain" style={cut ? { filter: traced(look!.light ? '#1c1c1e' : '#ffffff', edge) } : undefined} />
    </span>
  )
}

function Bar({ pct, color }: { pct: number; color: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-black/[.07]">
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${pct * 100}%` }} />
    </div>
  )
}

export function WorkView({ data, photos, actions, workLine }: { data: WorkData; photos: Record<string, string>; actions: WorkActions; workLine?: string }) {
  // Work opens on your folders; clients live inside their folder.
  const [nav, setNav] = useState<{ folder?: string; client?: string; project?: string }>(() => {
    try {
      return JSON.parse(localStorage.getItem('work-nav') ?? '{}')
    } catch {
      return {}
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem('work-nav', JSON.stringify(nav))
    } catch {
      /* private mode */
    }
  }, [nav])
  const folder = data.folders.find((f) => f.id === nav.folder) ?? data.folders[0]
  const inFolder = !!nav.folder && data.folders.some((f) => f.id === nav.folder)
  const go = (n: { folder?: string; client?: string; project?: string }) => {
    setNav(n)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  const [folderSheet, setFolderSheet] = useState<Partial<Folder> | null>(null)
  const [clientSheet, setClientSheet] = useState<Partial<Client> | null>(null)
  const [projectSheet, setProjectSheet] = useState<Partial<Project> | null>(null)
  const [taskSheet, setTaskSheet] = useState<Task | null>(null)

  const client = data.clients.find((c) => c.id === nav.client)
  const project = data.projects.find((p) => p.id === nav.project)
  // If something was deleted (here or on another device), step back.
  useEffect(() => {
    // Wait until saved work has loaded, so a refresh doesn't bounce you back.
    if (!data.clients.length && !data.projects.length && data.folders.length <= 1) return
    if (nav.project && !project) setNav(nav.client ? { folder: nav.folder, client: nav.client } : {})
    else if (nav.client && !client) setNav({ folder: nav.folder })
    else if (nav.folder && !data.folders.some((f) => f.id === nav.folder)) setNav({})
  }, [nav, project, client, data]) // eslint-disable-line react-hooks/exhaustive-deps

  const clientsHere = data.clients.filter((c) => c.folder === folder.id)
  // Projects without a client sit on the main Work screen.
  const [sortBy, setSortBy] = useState<ProjectSort>(() => {
    try {
      const s = localStorage.getItem('work-sort')
      return (SORTS.some((x) => x.id === s) ? s : s === 'started' ? 'latest' : 'latest') as ProjectSort
    } catch {
      return 'latest'
    }
  })
  const changeSort = (s: ProjectSort) => {
    setSortBy(s)
    try {
      localStorage.setItem('work-sort', s)
    } catch {
      /* private mode */
    }
  }
  const sortSwitch = (
    <label className="relative flex items-center gap-1 rounded-full bg-black/[.05] py-1 pr-2 pl-2.5 text-[13px] font-semibold">
      <ArrowUpDown className="size-3.5 text-[var(--label-2)]" />
      <select value={sortBy} onChange={(e) => changeSort(e.target.value as ProjectSort)} aria-label="Sort projects" className="appearance-none bg-transparent pr-0.5 outline-none">
        {SORTS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
      <ChevronDown className="size-3.5 text-[var(--label-2)]" />
    </label>
  )
  const loose = sortProjects(data.projects.filter((p) => !p.client || !data.clients.some((c) => c.id === p.client)), sortBy)
  const projectsOf = (cid: string) => sortProjects(data.projects.filter((p) => p.client === cid), sortBy)
  const tasksOf = (pid: string) => data.tasks.filter((t) => t.project === pid)
  const tasksOfClient = (cid: string) => {
    const ids = new Set(projectsOf(cid).map((p) => p.id))
    return data.tasks.filter((t) => ids.has(t.project))
  }
  const folderTasks = clientsHere.flatMap((c) => tasksOfClient(c.id))
  const today = todayISO()
  const soon = useMemo(() => {
    const in3 = new Date()
    in3.setDate(in3.getDate() + 3)
    const lim = in3.toISOString().slice(0, 10)
    return folderTasks
      .filter((t) => !t.done && t.due && t.due <= lim)
      .sort((a, b) => (a.due ?? '').localeCompare(b.due ?? '') || (a.priority === 'high' ? -1 : 1))
      .slice(0, 6)
  }, [folderTasks, today]) // eslint-disable-line react-hooks/exhaustive-deps

  const where = (t: Task) => {
    const p = data.projects.find((x) => x.id === t.project)
    const c = p && data.clients.find((x) => x.id === p.client)
    return { p, c }
  }

  const toggle = (t: Task) => {
    haptic(t.done ? 5 : undefined)
    actions.saveTask({ ...t, done: !t.done, doneAt: t.done ? undefined : Date.now() })
  }

  return (
    <div className="space-y-5">
      <AnimatePresence mode="wait" initial={false}>
        {project ? (
          <motion.div key={`p-${project.id}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-5">
            <BackBar label={client?.name ?? 'Work'} onBack={() => (client ? go({ folder: client.folder, client: client.id }) : go({}))} onMore={() => setProjectSheet(project)} />
            <ProjectPage project={project} client={client} photos={photos} tasks={tasksOf(project.id)} onToggle={toggle} onAdd={(t) => actions.saveTask(t)} onOpenTask={setTaskSheet} onSave={(p) => actions.saveProject(p)} onEdit={() => setProjectSheet(project)} />
          </motion.div>
        ) : client ? (
          <motion.div key={`c-${client.id}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-5">
            <BackBar label={data.folders.find((f) => f.id === client.folder)?.name ?? 'Work'} onBack={() => go({ folder: client.folder })} onMore={() => setClientSheet(client)} />
            <div className="mx-4 flex items-center gap-3.5">
              <Logo src={client.logo ? photos[client.logo] : undefined} name={client.name} color={client.color} size={64} />
              <div className="min-w-0">
                <h1 className="truncate text-[28px] leading-tight font-bold">{client.name}</h1>
                <p className="text-[14px] text-[var(--label-2)]">
                  {projectsOf(client.id).length} project{projectsOf(client.id).length === 1 ? '' : 's'} · {progress(tasksOfClient(client.id)).open} open task{progress(tasksOfClient(client.id)).open === 1 ? '' : 's'}
                </p>
                {client.note && <p className="mt-0.5 text-[14px] leading-snug">{client.note}</p>}
              </div>
            </div>
            <Section
              title="Projects"
              action={
                <span className="flex items-center gap-3">
                  {sortSwitch}
                <button onClick={() => setProjectSheet({ client: client.id })} className="flex items-center gap-1 text-[15px] font-semibold text-[#007aff]">
                  <Plus className="size-4" /> Project
                </button>
                </span>
              }
            >
              {projectsOf(client.id).length === 0 ? (
                <EmptyRow text="No projects yet." cta="Add a project" onClick={() => setProjectSheet({ client: client.id })} />
              ) : (
                <div className="divide-y divide-black/[.06]">
                  {projectsOf(client.id).map((p) => {
                    const pr = progress(tasksOf(p.id))
                    const late = tasksOf(p.id).filter((t) => isOverdue(t, today)).length
                    return (
                      <button key={p.id} onClick={() => go({ folder: client.folder, client: client.id, project: p.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                        {p.logo && photos[p.logo] ? <Logo src={photos[p.logo]} name={p.name} color={client.color} size={36} /> : <span className="size-2.5 shrink-0 rounded-full" style={{ background: p.status === 'active' ? client.color : STATUS[p.status]?.color ?? client.color }} />}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[16px] font-semibold">{p.name}</span>
                            {p.status !== 'active' && (
                              <span className="shrink-0 rounded-full px-1.5 text-[11px] font-semibold uppercase" style={{ background: `${STATUS[p.status]?.color ?? '#8e8e93'}1f`, color: STATUS[p.status]?.color ?? '#8e8e93' }}>
                                {statusShort(p)}
                              </span>
                            )}
                          </span>
                          <SubLine p={p} late={late} today={today} />
                          {pr.total > 0 && (
                            <span className="mt-1.5 block">
                              <Bar pct={pr.pct} color={client.color} />
                            </span>
                          )}
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-[var(--label-3,#c7c7cc)]" />
                      </button>
                    )
                  })}
                </div>
              )}
            </Section>
          </motion.div>
        ) : (
          !inFolder ? (
          <motion.div key="folders" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }} className="space-y-5">
            <LargeTitle eyebrow={workLine ?? 'Clients, projects and tasks'} title="Work" />
            <Section
              title="Folders"
              action={
                <button onClick={() => setFolderSheet({})} className="flex items-center gap-1 text-[15px] font-semibold text-[#007aff]">
                  <Plus className="size-4" /> Folder
                </button>
              }
            >
              <div className="divide-y divide-black/[.06]">
                {data.folders.map((f) => {
                  const cs = data.clients.filter((c) => c.folder === f.id)
                  const ts = cs.flatMap((c) => tasksOfClient(c.id))
                  const due = ts.filter((x) => isDueToday(x, today) || isOverdue(x, today)).length
                  return (
                    <button key={f.id} onClick={() => go({ folder: f.id })} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-black/[.04]">
                      {f.logo && photos[f.logo] ? (
                        <Logo src={photos[f.logo]} name={f.name} color="#1c1c1e" size={44} />
                      ) : (
                        <span className="grid size-[44px] shrink-0 place-items-center rounded-[12px] bg-[#1c1c1e] text-white">
                          <FolderIcon name={f.emoji} className="size-[22px]" />
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[17px] font-semibold">{f.name}</span>
                        <span className="block text-[13px] text-[var(--label-2)]">
                          {cs.length} {cs.length === 1 ? 'item' : 'items'} · {progress(ts).open} open task{progress(ts).open === 1 ? '' : 's'}
                          {due ? <span className="font-semibold text-[#ff3b30]"> · {due} due</span> : null}
                        </span>
                      </span>
                      {cs.filter((c) => c.logo && photos[c.logo]).slice(0, 3).length > 0 && (
                        <span className="flex -space-x-2">
                          {cs
                            .filter((c) => c.logo && photos[c.logo])
                            .slice(0, 3)
                            .map((c) => (
                              <span key={c.id} className="rounded-[10px] bg-white ring-2 ring-white">
                                <Logo src={photos[c.logo!]} name={c.name} color={c.color} size={28} />
                              </span>
                            ))}
                        </span>
                      )}
                      <ChevronRight className="size-4 shrink-0 text-[var(--label-3,#c7c7cc)]" />
                    </button>
                  )
                })}
              </div>
            </Section>

            <Section
              title="Projects"
              action={
                <span className="flex items-center gap-3">
                  {sortSwitch}
                <button onClick={() => setProjectSheet({ client: '' })} className="flex items-center gap-1 text-[15px] font-semibold text-[#007aff]">
                  <Plus className="size-4" /> Project
                </button>
                </span>
              }
              footer="Projects on their own, without a folder or client."
            >
              {loose.length === 0 ? (
                <button onClick={() => setProjectSheet({ client: '' })} className="w-full px-4 py-3.5 text-left text-[15px] text-[#007aff]">
                  + Add a project
                </button>
              ) : (
                <div className="divide-y divide-black/[.06]">
                  {loose.map((p) => {
                    const pr = progress(tasksOf(p.id))
                    const late = tasksOf(p.id).filter((x) => isOverdue(x, today)).length
                    return (
                      <button key={p.id} onClick={() => go({ project: p.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                        <Logo src={p.logo ? photos[p.logo] : undefined} name={p.name} color="#007aff" size={44} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2">
                            <span className="truncate text-[17px] font-semibold">{p.name}</span>
                            {p.status !== 'active' && (
                              <span className="shrink-0 rounded-full px-1.5 text-[11px] font-semibold uppercase" style={{ background: `${STATUS[p.status]?.color ?? '#8e8e93'}1f`, color: STATUS[p.status]?.color ?? '#8e8e93' }}>
                                {statusShort(p)}
                              </span>
                            )}
                          </span>
                          <SubLine p={p} late={late} today={today} />
                          {pr.total > 0 && (
                            <span className="mt-1.5 block">
                              <Bar pct={pr.pct} color="#007aff" />
                            </span>
                          )}
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-[var(--label-3,#c7c7cc)]" />
                      </button>
                    )
                  })}
                </div>
              )}
            </Section>
          </motion.div>
          ) : (
          <motion.div key={`f-${folder.id}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} className="space-y-5">
            <BackBar label="Work" onBack={() => go({})} onMore={() => setFolderSheet(folder)} />
            <div className="mx-4 flex items-center gap-3">
              {folder.logo && photos[folder.logo] ? (
                <Logo src={photos[folder.logo]} name={folder.name} color="#1c1c1e" size={52} />
              ) : (
                <span className="grid size-[52px] shrink-0 place-items-center rounded-[14px] bg-[#1c1c1e] text-white">
                  <FolderIcon name={folder.emoji} className="size-6" />
                </span>
              )}
              <h1 className="min-w-0 truncate text-[30px] leading-tight font-bold">{folder.name}</h1>
            </div>

            {folderTasks.length > 0 && (
              <div className="mx-4 grid grid-cols-3 gap-2">
                {(
                  [
                    ['Due today', folderTasks.filter((t) => isDueToday(t, today)).length, '#007aff'],
                    ['Late', folderTasks.filter((t) => isOverdue(t, today)).length, '#ff3b30'],
                    ['Open', progress(folderTasks).open, '#1c1c1e'],
                  ] as const
                ).map(([l, n, c]) => (
                  <div key={l} className="ios-card rounded-[14px] px-3 py-2.5">
                    <p className="text-[12px] font-semibold text-[var(--label-2)]">{l}</p>
                    <p className="text-[24px] leading-tight font-bold tabular-nums" style={{ color: n ? c : undefined }}>
                      {n}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {soon.length > 0 && (
              <Section title="Coming up">
                <div className="divide-y divide-black/[.06]">
                  {soon.map((t) => {
                    const { p, c } = where(t)
                    return <TaskRow key={t.id} t={t} sub={`${c?.name ?? ''}${p ? ` · ${p.name}` : ''}`} color={c?.color} onToggle={() => toggle(t)} onOpen={() => setTaskSheet(t)} />
                  })}
                </div>
              </Section>
            )}

            <Section
              title={folder.id === DEFAULT_FOLDER.id || /work/i.test(folder.name) ? 'Clients' : 'Projects by group'}
              action={
                <button onClick={() => setClientSheet({ folder: folder.id })} className="flex items-center gap-1 text-[15px] font-semibold text-[#007aff]">
                  <Plus className="size-4" /> {folder.id === DEFAULT_FOLDER.id || /work/i.test(folder.name) ? 'Client' : 'Group'}
                </button>
              }
            >
              {clientsHere.length === 0 ? (
                <EmptyRow
                  text={folder.id === DEFAULT_FOLDER.id ? 'Add your first client, then projects and tasks under it.' : `Nothing in ${folder.name} yet.`}
                  cta={folder.id === DEFAULT_FOLDER.id || /work/i.test(folder.name) ? 'Add a client' : 'Add a group'}
                  onClick={() => setClientSheet({ folder: folder.id })}
                />
              ) : (
                <div className="divide-y divide-black/[.06]">
                  {clientsHere.map((c) => {
                    const pr = progress(tasksOfClient(c.id))
                    const active = projectsOf(c.id).filter((p) => p.status !== 'done' && p.status !== 'live').length
                    return (
                      <button key={c.id} onClick={() => go({ folder: c.folder, client: c.id })} className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-black/[.04]">
                        <Logo src={c.logo ? photos[c.logo] : undefined} name={c.name} color={c.color} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[17px] font-semibold">{c.name}</span>
                          <span className="block text-[13px] text-[var(--label-2)]">
                            {active} active project{active === 1 ? '' : 's'} · {pr.open} open task{pr.open === 1 ? '' : 's'}
                          </span>
                        </span>
                        <ChevronRight className="size-4 shrink-0 text-[var(--label-3,#c7c7cc)]" />
                      </button>
                    )
                  })}
                </div>
              )}
            </Section>
          </motion.div>
          )
        )}
      </AnimatePresence>

      <FolderSheet
        value={folderSheet}
        onClose={() => setFolderSheet(null)}
        canDelete={!!folderSheet?.id && folderSheet.id !== DEFAULT_FOLDER.id}
        count={folderSheet?.id ? data.clients.filter((c) => c.folder === folderSheet.id).length : 0}
        photos={photos}
        onSave={(f, logo) => {
          const id = f.id ?? newWorkId('wf')
          actions.saveFolder({ id, name: f.name, emoji: f.emoji, order: f.order ?? data.folders.length, logo: f.logo }, logo)
          setFolderSheet(null)
        }}
        onDelete={(f) => {
          actions.deleteFolder(f)
          setFolderSheet(null)
          go({})
        }}
      />
      <ClientSheet
        value={clientSheet}
        folders={data.folders}
        photos={photos}
        isWork={folder.id === DEFAULT_FOLDER.id || /work/i.test(folder.name)}
        onClose={() => setClientSheet(null)}
        onSave={(c, logo) => {
          actions.saveClient(c, logo)
          setClientSheet(null)
        }}
        onDelete={(c) => {
          actions.deleteClient(c)
          setClientSheet(null)
          go({ folder: c.folder })
        }}
      />
      <ProjectSheet
        value={projectSheet}
        photos={photos}
        count={projectSheet?.client ? data.projects.filter((p) => p.client === projectSheet.client).length : 0}
        onClose={() => setProjectSheet(null)}
        onSave={(p, logo) => {
          actions.saveProject(p, logo)
          setProjectSheet(null)
          if (!projectSheet?.id) go(p.client ? { folder: data.clients.find((c) => c.id === p.client)?.folder, client: p.client, project: p.id } : { project: p.id })
        }}
        onDelete={(p) => {
          actions.deleteProject(p)
          setProjectSheet(null)
          go(p.client ? { folder: data.clients.find((c) => c.id === p.client)?.folder, client: p.client } : {})
        }}
      />
      <TaskSheet
        value={taskSheet}
        onClose={() => setTaskSheet(null)}
        onSave={(t) => {
          actions.saveTask(t)
          setTaskSheet(null)
        }}
        onDelete={(t) => {
          actions.deleteTask(t)
          setTaskSheet(null)
        }}
      />
    </div>
  )
}

function BackBar({ label, onBack, onMore }: { label: string; onBack: () => void; onMore: () => void }) {
  return (
    <div className="flex items-center justify-between px-2 pt-2">
      <button onClick={onBack} className="flex items-center gap-0.5 text-[17px] text-[#007aff]">
        <ChevronLeft className="size-6" /> <span className="max-w-[220px] truncate">{label}</span>
      </button>
      <button onClick={onMore} className="ios-icon-btn" aria-label="Edit">
        <MoreHorizontal className="size-5" />
      </button>
    </div>
  )
}

function EmptyRow({ text, cta, onClick }: { text: string; cta: string; onClick: () => void }) {
  return (
    <div className="p-4">
      <p className="text-[15px] leading-snug text-[var(--label-2)]">{text}</p>
      <motion.button whileTap={{ scale: 0.97 }} onClick={onClick} className="mt-3 w-full rounded-[12px] bg-[#007aff] py-3 text-[16px] font-semibold text-white">
        {cta}
      </motion.button>
    </div>
  )
}

function TaskRow({ t, sub, color = '#007aff', onToggle, onOpen }: { t: Task; sub?: string; color?: string; onToggle: () => void; onOpen: () => void }) {
  const today = todayISO()
  const late = isOverdue(t, today)
  return (
    <div className="flex items-start gap-3 px-4 py-2.5">
      <button role="checkbox" aria-checked={t.done} aria-label={t.title} onClick={onToggle} className="mt-0.5 shrink-0">
        <motion.span className="grid size-[24px] place-items-center rounded-full border-2" animate={{ backgroundColor: t.done ? color : 'rgba(0,0,0,0)', borderColor: t.done ? color : 'rgba(60,60,67,.3)' }}>
          {t.done && <Check className="size-3.5 text-white" strokeWidth={3.4} />}
        </motion.span>
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className={`flex items-center gap-1.5 text-[16px] leading-snug ${t.done ? 'text-[var(--label-2)] line-through' : ''}`}>
          {t.priority === 'high' && !t.done && <Flag className="size-3.5 shrink-0 fill-[#ff9500] text-[#ff9500]" aria-label="High priority" />}
          <span className="min-w-0">{t.title}</span>
        </span>
        {(sub || t.due || t.note) && (
          <span className="mt-0.5 block truncate text-[13px] text-[var(--label-2)]">
            {t.due && !t.done && <span className={late ? 'font-semibold text-[#ff3b30]' : t.due === today ? 'font-semibold text-[#007aff]' : ''}>{dueLabel(t.due, today)}</span>}
            {t.due && !t.done && (sub || t.note) ? ' · ' : ''}
            {sub || t.note}
          </span>
        )}
      </button>
    </div>
  )
}

function ProjectPage({ project, client, photos, tasks, onToggle, onAdd, onOpenTask, onSave, onEdit }: { onSave: (p: Project) => void; onEdit: () => void; project: Project; client?: Client; photos: Record<string, string>; tasks: Task[]; onToggle: (t: Task) => void; onAdd: (t: Task) => void; onOpenTask: (t: Task) => void }) {
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const [showDone, setShowDone] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const open = tasks.filter((t) => !t.done).sort((a, b) => (a.priority === 'high' ? 0 : 1) - (b.priority === 'high' ? 0 : 1) || (a.due ?? '9').localeCompare(b.due ?? '9') || a.order - b.order)
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0))
  const pr = progress(tasks)
  const color = client?.color ?? '#007aff'
  const add = () => {
    const title = text.trim()
    if (!title) return
    haptic(5)
    onAdd({ id: newWorkId('wt'), project: project.id, title, done: false, due: due || undefined, order: Date.now() })
    setText('')
    setDue('')
    input.current?.focus()
  }
  return (
    <>
      <div className="mx-4 flex items-center gap-3.5">
        <Logo src={project.logo ? photos[project.logo] : client?.logo ? photos[client.logo] : undefined} name={project.name} color={color} size={56} />
        <div className="min-w-0 flex-1">
          {(client || categoriesOf(project).length > 0) && (
            <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] font-semibold text-[var(--label-2)]">
              {client?.name}
              {client && categoriesOf(project).length ? ' · ' : ''}
              {categoriesOf(project).map((c, i) => {
                const cat = categoryOf(c)!
                return (
                  <span key={c} className="inline-flex items-center gap-1" style={{ color: cat.color }}>
                    {i > 0 && <span className="text-[var(--label-2)]">·</span>}
                    <FolderIcon name={cat.icon} className="size-3.5" /> {cat.label}
                  </span>
                )
              })}
            </p>
          )}
          <h1 className="text-[26px] leading-tight font-bold">{project.name}</h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[14px] text-[var(--label-2)]">
            <span className="rounded-full px-2 py-0.5 text-[12px] font-semibold" style={{ background: `${(STATUS[project.status] ?? STATUS.active).color}1f`, color: (STATUS[project.status] ?? STATUS.active).color }}>
              {statusLabel(project)}
            </span>
            {project.started ? <span>Started {startedLabel(project.started)}</span> : null}
            {project.due ? <span>· due {dueLabel(project.due)}</span> : null}
          </p>
        </div>
      </div>
      {pr.total > 0 && (
        <div className="mx-4 -mt-2">
          <Bar pct={pr.pct} color={color} />
        </div>
      )}
      <Section
        title="Details"
        action={
          <button onClick={onEdit} className="text-[15px] font-semibold text-[#007aff]">
            Edit
          </button>
        }
      >
        {project.note ? (
          <p className="px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap">{project.note}</p>
        ) : (
          <button onClick={onEdit} className="w-full px-4 py-3 text-left text-[15px] text-[var(--label-2)]">
            What it is, the goal, who it’s for… Tap to add.
          </button>
        )}
        {(project.links ?? []).length > 0 && (
          <div className="divide-y divide-black/[.06] border-t border-black/[.06]">
            {project.links!.map((l) => (
              <a key={l.id} href={fullUrl(l.url)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-3 active:bg-black/[.04]">
                <span className="grid size-8 shrink-0 place-items-center rounded-[8px]" style={{ background: `${linkColor(l)}1a`, color: linkColor(l) }}>
                  <Link2 className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-semibold">{l.label || hostOf(l.url)}</span>
                  <span className="block truncate text-[12.5px] text-[var(--label-2)]">{hostOf(l.url)}</span>
                </span>
                <ExternalLink className="size-4 shrink-0 text-[var(--label-2)]" />
              </a>
            ))}
          </div>
        )}
        <button onClick={onEdit} className="flex w-full items-center gap-1 border-t border-black/[.06] px-4 py-2.5 text-[14px] font-semibold text-[#007aff]">
          <Plus className="size-4" /> {(project.links ?? []).length ? 'Add or edit links' : 'Add a link (site, Figma, Drive…)'}
        </button>
      </Section>

      <Section title="Tasks">
        <div className="flex items-center gap-2 border-b border-black/[.06] px-4 py-2.5">
          <Plus className="size-5 shrink-0 text-[#007aff]" />
          <input
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()}
            placeholder="Add a task"
            enterKeyHint="done"
            className="min-w-0 flex-1 bg-transparent py-1 text-[16px] outline-none"
          />
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} aria-label="Due date" className={`w-[118px] shrink-0 rounded-[8px] bg-black/[.05] px-2 py-1 text-[13px] ${due ? '' : 'text-[var(--label-2)]'}`} />
          {text.trim() && (
            <button onClick={add} className="shrink-0 rounded-full bg-[#007aff] px-3 py-1 text-[14px] font-semibold text-white">
              Add
            </button>
          )}
        </div>
        {open.length === 0 && <p className="px-4 py-3 text-[15px] text-[var(--label-2)]">{done.length ? 'All done here' : 'Type a task above and press Add.'}</p>}
        <div className="divide-y divide-black/[.06]">
          <AnimatePresence initial={false}>
            {open.map((t) => (
              <motion.div key={t.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                <TaskRow t={t} color={color} onToggle={() => onToggle(t)} onOpen={() => onOpenTask(t)} />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
        {done.length > 0 && (
          <>
            <button onClick={() => setShowDone((s) => !s)} className="w-full border-t border-black/[.06] px-4 py-2.5 text-left text-[14px] font-semibold text-[var(--label-2)]">
              {showDone ? 'Hide' : 'Show'} done ({done.length})
            </button>
            {showDone && (
              <div className="divide-y divide-black/[.06]">
                {done.map((t) => (
                  <TaskRow key={t.id} t={t} color={color} onToggle={() => onToggle(t)} onOpen={() => onOpenTask(t)} />
                ))}
              </div>
            )}
          </>
        )}
      </Section>
      <ProjectNotes project={project} onSave={onSave} />
      <FuturePlans project={project} onSave={onSave} onToTask={(text) => onAdd({ id: newWorkId('wt'), project: project.id, title: text, done: false, order: Date.now() })} />
    </>
  )
}

function DeleteButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!sure) return
    const id = setTimeout(() => setSure(false), 3000)
    return () => clearTimeout(id)
  }, [sure])
  return (
    <button onClick={() => (sure ? onConfirm() : setSure(true))} className={`flex w-full items-center justify-center gap-1.5 rounded-[12px] py-3 text-[16px] font-semibold ${sure ? 'bg-[#ff3b30] text-white' : 'text-[#ff3b30]'}`}>
      <Trash2 className="size-4" /> {sure ? 'Tap again to delete' : label}
    </button>
  )
}

function SaveButton({ disabled, onClick, children }: { disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button whileTap={{ scale: 0.97 }} disabled={disabled} onClick={onClick} className="w-full rounded-[12px] bg-[#007aff] py-3.5 text-[17px] font-semibold text-white disabled:opacity-40">
      {children}
    </motion.button>
  )
}

function LogoPicker({ current, color, name, onPick }: { current?: string; color: string; name: string; onPick: (b: Blob, url: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="flex items-center gap-3">
      <Logo src={current} name={name || '?'} color={color} size={60} />
      <button onClick={() => ref.current?.click()} className="flex items-center gap-1.5 rounded-full bg-black/[.05] px-3.5 py-2 text-[15px] font-semibold">
        <Camera className="size-4" /> {current ? 'Change logo' : 'Add logo'}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          const b = await shrinkPhoto(f, 400, 'image/png')
          onPick(b, URL.createObjectURL(b))
        }}
      />
    </div>
  )
}

function FolderSheet({ value, photos, onClose, onSave, onDelete, canDelete, count }: { value: Partial<Folder> | null; photos: Record<string, string>; onClose: () => void; onSave: (f: Partial<Folder> & { name: string; emoji: string }, logo?: Blob | null) => void; onDelete: (f: Folder) => void; canDelete: boolean; count: number }) {
  const [name, setName] = useState('')
  const [logo, setLogo] = useState<{ blob: Blob; url: string } | null>(null)
  const [emoji, setEmoji] = useState<string>('rocket')
  useEffect(() => {
    if (value) {
      setName(value.name ?? '')
      setEmoji(value.emoji ?? 'rocket')
      setLogo(null)
    }
  }, [value])
  return (
    <BottomSheet open={!!value} onOpenChange={(o) => !o && onClose()} snapPoints={['auto']} className="ios-sheet lg:max-w-[480px]" title={value?.id ? 'Edit folder' : 'New folder'} description="Group clients or side projects, e.g. Work, Side projects.">
      <div className="space-y-4 pb-10">
        <input autoFocus={!value?.id} className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Side projects" />
        <div className="flex flex-wrap gap-2">
          {FOLDER_ICONS.map((e) => (
            <button key={e} onClick={() => setEmoji(e)} aria-label={e} className={`grid size-11 place-items-center rounded-[12px] ${emoji === e ? 'bg-[#007aff]/15 text-[#007aff] ring-2 ring-[#007aff]' : 'bg-black/[.05]'}`}>
              <FolderIcon name={e} className="size-5" />
            </button>
          ))}
        </div>
        <div>
          <p className="mb-1.5 text-[13px] text-[var(--label-2)]">Logo (optional, shows instead of the icon)</p>
          <LogoPicker current={logo?.url ?? (value?.logo ? photos[value.logo] : undefined)} color="#1c1c1e" name={name} onPick={(blob, url) => setLogo({ blob, url })} />
        </div>
        <SaveButton disabled={!name.trim()} onClick={() => onSave({ ...value, name: name.trim(), emoji }, logo?.blob ?? null)}>
          {value?.id ? 'Save' : 'Create folder'}
        </SaveButton>
        {canDelete && value?.id && (count ? <p className="text-center text-[13px] text-[var(--label-2)]">Move or delete its {count} item{count === 1 ? '' : 's'} first to delete this folder.</p> : <DeleteButton label="Delete folder" onConfirm={() => onDelete(value as Folder)} />)}
      </div>
    </BottomSheet>
  )
}

function ClientSheet({ value, folders, photos, isWork, onClose, onSave, onDelete }: { value: Partial<Client> | null; folders: Folder[]; photos: Record<string, string>; isWork: boolean; onClose: () => void; onSave: (c: Client, logo?: Blob | null) => void; onDelete: (c: Client) => void }) {
  const [d, setD] = useState<Partial<Client>>({})
  const [logo, setLogo] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    if (value) {
      setD({ color: CLIENT_COLORS[Math.floor(Math.random() * 6)], ...value })
      setLogo(null)
    }
  }, [value])
  const noun = isWork ? 'client' : 'group'
  return (
    <BottomSheet open={!!value} onOpenChange={(o) => !o && onClose()} snapPoints={[0.85]} className="ios-sheet lg:max-w-[480px]" title={value?.id ? `Edit ${noun}` : `New ${noun}`} description={isWork ? 'A company or person you work for.' : 'A side project or a group of them.'}>
      <div className="space-y-4 pb-10">
        <LogoPicker current={logo?.url ?? (d.logo ? photos[d.logo] : undefined)} color={d.color ?? '#007aff'} name={d.name ?? ''} onPick={(blob, url) => setLogo({ blob, url })} />
        <input className={field} value={d.name ?? ''} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder={isWork ? 'e.g. Lunatik Marketing' : 'e.g. Draw Rumble'} />
        <div>
          <p className="mb-1.5 text-[13px] text-[var(--label-2)]">Colour</p>
          <div className="flex flex-wrap gap-2">
            {CLIENT_COLORS.map((c) => (
              <button key={c} onClick={() => setD({ ...d, color: c })} aria-label={c} className={`size-9 rounded-full ${d.color === c ? 'ring-2 ring-offset-2' : ''}`} style={{ background: c, ['--tw-ring-color' as string]: c }} />
            ))}
          </div>
        </div>
        <input className={field} value={d.note ?? ''} onChange={(e) => setD({ ...d, note: e.target.value || undefined })} placeholder="Note (optional)" />
        {folders.length > 1 && (
          <div>
            <p className="mb-1.5 text-[13px] text-[var(--label-2)]">Folder</p>
            <div className="flex flex-wrap gap-2">
              {folders.map((f) => (
                <button key={f.id} onClick={() => setD({ ...d, folder: f.id })} className={`rounded-full px-3.5 py-2 text-[15px] ${d.folder === f.id ? 'bg-[#1c1c1e] font-semibold text-white' : 'bg-black/[.05]'}`}>
                  <span className="inline-flex items-center gap-1.5"><FolderIcon name={f.emoji} /> {f.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <SaveButton
          disabled={!d.name?.trim()}
          onClick={() => onSave({ id: d.id ?? newWorkId('wc'), folder: d.folder ?? DEFAULT_FOLDER.id, name: d.name!.trim(), color: d.color ?? '#007aff', logo: d.logo, note: d.note, order: d.order ?? Date.now() }, logo?.blob ?? null)}
        >
          {value?.id ? 'Save' : `Add ${noun}`}
        </SaveButton>
        {value?.id && <DeleteButton label={`Delete ${noun}, its projects and tasks`} onConfirm={() => onDelete(value as Client)} />}
      </div>
    </BottomSheet>
  )
}

function ProjectSheet({ value, photos, count, onClose, onSave, onDelete }: { value: Partial<Project> | null; photos: Record<string, string>; count: number; onClose: () => void; onSave: (p: Project, logo?: Blob | null) => void; onDelete: (p: Project) => void }) {
  const [d, setD] = useState<Partial<Project>>({})
  const [logo, setLogo] = useState<{ blob: Blob; url: string } | null>(null)
  useEffect(() => {
    if (value) {
      setD({ status: 'active', ...(value.id ? {} : { started: todayISO() }), ...value })
      setLogo(null)
    }
  }, [value])
  return (
    <BottomSheet open={!!value} onOpenChange={(o) => !o && onClose()} snapPoints={[0.92]} className="ios-sheet lg:max-w-[480px]" title={value?.id ? 'Edit project' : 'New project'}>
      <div className="space-y-4 pb-10">
        <input autoFocus={!value?.id} className={field} value={d.name ?? ''} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. Website redesign" />
        <div className="grid grid-cols-2 gap-2">
          <label className="block min-w-0">
            <span className="mb-1 block text-[13px] text-[var(--label-2)]">Date started</span>
            <input type="date" className={field} value={d.started ?? ''} onChange={(e) => setD({ ...d, started: e.target.value || undefined })} />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-[13px] text-[var(--label-2)]">Due (optional)</span>
            <input type="date" className={field} value={d.due ?? ''} onChange={(e) => setD({ ...d, due: e.target.value || undefined })} />
          </label>
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] text-[var(--label-2)]">Status</span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(STATUS) as (keyof typeof STATUS)[]).map((s) => (
              <button key={s} onClick={() => setD({ ...d, status: s, cadence: s === 'recurring' ? d.cadence ?? 'weekly' : d.cadence })} className={`rounded-full px-3 py-1.5 text-[14px] font-semibold ${d.status === s ? 'text-white' : 'bg-black/[.05]'}`} style={d.status === s ? { background: STATUS[s].color } : undefined}>
                {STATUS[s].label}
              </button>
            ))}
          </div>
          {d.status === 'recurring' && (
            <div className="mt-2 flex flex-wrap gap-2 rounded-[12px] bg-[#5856d6]/[.07] p-2">
              {(Object.keys(CADENCE) as (keyof typeof CADENCE)[]).map((c) => (
                <button key={c} onClick={() => setD({ ...d, cadence: c })} className={`rounded-full px-3 py-1.5 text-[13px] font-semibold ${d.cadence === c ? 'bg-[#5856d6] text-white' : 'bg-white'}`}>
                  {CADENCE[c]}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] text-[var(--label-2)]">Categories · pick one or more</span>
          <div className="flex flex-wrap gap-2">
            {PROJECT_CATEGORIES.map((c) => (
              <button key={c.id} onClick={() => { const cur = categoriesOf(d); setD({ ...d, category: undefined, categories: cur.includes(c.id) ? cur.filter((x) => x !== c.id) : [...cur, c.id] }) }} aria-pressed={categoriesOf(d).includes(c.id)} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] font-semibold ${categoriesOf(d).includes(c.id) ? 'text-white' : 'bg-black/[.05]'}`} style={categoriesOf(d).includes(c.id) ? { background: c.color } : undefined}>
                <FolderIcon name={c.icon} className="size-4" /> {c.label}
              </button>
            ))}
            <input
              value={categoriesOf(d).find((c) => !PROJECT_CATEGORIES.some((x) => x.id === c)) ?? ''}
              onChange={(e) => {
                const known = categoriesOf(d).filter((c) => PROJECT_CATEGORIES.some((x) => x.id === c))
                setD({ ...d, category: undefined, categories: e.target.value ? [...known, e.target.value] : known })
              }}
              placeholder="Other…"
              className="w-[110px] rounded-full bg-black/[.05] px-3 py-1.5 text-[14px] outline-none"
            />
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-[13px] text-[var(--label-2)]">Details</span>
          <textarea className={`${field} min-h-[90px]`} value={d.note ?? ''} onChange={(e) => setD({ ...d, note: e.target.value || undefined })} placeholder="What it is, the goal, who it’s for, the brief…" />
        </label>
        <div>
          <span className="mb-1 block text-[13px] text-[var(--label-2)]">Links</span>
          <div className="space-y-2">
            {(d.links ?? []).map((l, i) => (
              <div key={l.id} className="flex gap-2">
                <input className={`${field} w-[38%]`} value={l.label} onChange={(e) => setD({ ...d, links: d.links!.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} placeholder="Label" />
                <input className={field} inputMode="url" autoCapitalize="none" value={l.url} onChange={(e) => setD({ ...d, links: d.links!.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)) })} placeholder={LINK_PRESETS.find((p) => p.label === l.label)?.hint ?? 'https://…'} />
                <button onClick={() => setD({ ...d, links: d.links!.filter((_, j) => j !== i) })} aria-label="Remove link" className="shrink-0 px-1 text-[#ff3b30]">
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(categoriesOf(d).includes('social') ? LINK_PRESETS.slice(1, 8) : [LINK_PRESETS[0], ...LINK_PRESETS.slice(1, 5)]).map((lp) => (
              <button key={lp.label} onClick={() => setD({ ...d, links: [...(d.links ?? []), { id: newWorkId('wk'), label: lp.label, url: '' }] })} className="flex items-center gap-1 rounded-full bg-black/[.05] px-2.5 py-1 text-[13px] font-semibold">
                <span className="size-2 rounded-full" style={{ background: lp.color }} /> {lp.label}
              </button>
            ))}
            <button onClick={() => setD({ ...d, links: [...(d.links ?? []), { id: newWorkId('wk'), label: '', url: '' }] })} className="flex items-center gap-1 rounded-full px-2 py-1 text-[13px] font-semibold text-[#007aff]">
              <Plus className="size-3.5" /> Other link
            </button>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-[13px] text-[var(--label-2)]">Project logo (optional, else the client’s)</p>
          <LogoPicker current={logo?.url ?? (d.logo ? photos[d.logo] : undefined)} color="#8e8e93" name={d.name ?? ''} onPick={(blob, url) => setLogo({ blob, url })} />
        </div>
        <SaveButton disabled={!d.name?.trim()} onClick={() => onSave({ id: d.id ?? newWorkId('wp'), client: d.client ?? '', name: d.name!.trim(), status: d.status ?? 'active', due: d.due, logo: d.logo, note: d.note, order: d.order ?? count, started: d.started, cadence: d.status === 'recurring' ? d.cadence ?? 'weekly' : undefined, category: undefined, categories: categoriesOf(d).map((c) => c.trim()).filter(Boolean), links: (d.links ?? []).filter((l) => l.url.trim()).map((l) => ({ ...l, label: l.label.trim(), url: l.url.trim() })), plans: d.plans }, logo?.blob ?? null)}>
          {value?.id ? 'Save' : 'Create project'}
        </SaveButton>
        {value?.id && <DeleteButton label="Delete project and its tasks" onConfirm={() => onDelete(value as Project)} />}
      </div>
    </BottomSheet>
  )
}

function TaskSheet({ value, onClose, onSave, onDelete }: { value: Task | null; onClose: () => void; onSave: (t: Task) => void; onDelete: (t: Task) => void }) {
  const [d, setD] = useState<Task | null>(null)
  useEffect(() => {
    if (value) setD(value)
  }, [value])
  return (
    <BottomSheet open={!!value} onOpenChange={(o) => !o && onClose()} snapPoints={['auto']} className="ios-sheet lg:max-w-[480px]" title="Task">
      {d && (
        <div className="space-y-4 pb-10">
          <input className={field} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[13px] text-[var(--label-2)]">Due</span>
              <input type="date" className={field} value={d.due ?? ''} onChange={(e) => setD({ ...d, due: e.target.value || undefined })} />
            </label>
            <div>
              <span className="mb-1 block text-[13px] text-[var(--label-2)]">Priority</span>
              <button onClick={() => setD({ ...d, priority: d.priority === 'high' ? 'normal' : 'high' })} className={`flex w-full items-center justify-center gap-1.5 rounded-[10px] py-2.5 text-[15px] font-semibold ${d.priority === 'high' ? 'bg-[#ff9500] text-white' : 'bg-black/[.05]'}`}>
                <Flag className="size-4" /> {d.priority === 'high' ? 'High' : 'Normal'}
              </button>
            </div>
          </div>
          <textarea className={`${field} min-h-[70px]`} value={d.note ?? ''} onChange={(e) => setD({ ...d, note: e.target.value || undefined })} placeholder="Notes (optional)" />
          <SaveButton disabled={!d.title.trim()} onClick={() => onSave({ ...d, title: d.title.trim() })}>
            Save
          </SaveButton>
          <DeleteButton label="Delete task" onConfirm={() => onDelete(d)} />
        </div>
      )}
    </BottomSheet>
  )
}

/** Ideas for later. Each can become a task with one tap. */
function FuturePlans({ project, onSave, onToTask }: { project: Project; onSave: (p: Project) => void; onToTask: (text: string) => void }) {
  const [text, setText] = useState('')
  const plans = project.plans ?? []
  const add = () => {
    const v = text.trim()
    if (!v) return
    haptic(5)
    onSave({ ...project, plans: [...plans, { id: newWorkId('wn'), text: v }] })
    setText('')
  }
  return (
    <Section title="Future plans" footer="Ideas for later. Tap the arrow to turn one into a task.">
      <div className="flex items-center gap-2 border-b border-black/[.06] px-4 py-2.5">
        <Idea className="size-5 shrink-0 text-[#ff9500]" />
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} placeholder="Add an idea or next phase" enterKeyHint="done" className="min-w-0 flex-1 bg-transparent py-1 text-[16px] outline-none" />
        {text.trim() && (
          <button onClick={add} className="shrink-0 rounded-full bg-[#ff9500] px-3 py-1 text-[14px] font-semibold text-white">
            Add
          </button>
        )}
      </div>
      {plans.length === 0 ? (
        <p className="px-4 py-3 text-[15px] text-[var(--label-2)]">Nothing planned yet.</p>
      ) : (
        <ul className="divide-y divide-black/[.06]">
          {plans.map((pl) => (
            <li key={pl.id} className="flex items-start gap-3 px-4 py-2.5">
              <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[#ff9500]" />
              <span className="min-w-0 flex-1 text-[15px] leading-snug">{pl.text}</span>
              <button
                onClick={() => {
                  haptic()
                  onToTask(pl.text)
                  onSave({ ...project, plans: plans.filter((x) => x.id !== pl.id) })
                }}
                aria-label="Make it a task"
                className="grid size-7 shrink-0 place-items-center rounded-full bg-[#007aff]/10 text-[#007aff]"
              >
                <ArrowRight className="size-4" />
              </button>
              <button onClick={() => onSave({ ...project, plans: plans.filter((x) => x.id !== pl.id) })} aria-label="Remove idea" className="grid size-7 shrink-0 place-items-center text-[var(--label-2)]">
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/** Running notes on a project: meeting notes, decisions, things to remember. Newest first. */
function ProjectNotes({ project, onSave }: { project: Project; onSave: (p: Project) => void }) {
  const [text, setText] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const notes = [...(project.notes ?? [])].sort((a, b) => b.at - a.at)
  const add = () => {
    const v = text.trim()
    if (!v) return
    haptic(5)
    onSave({ ...project, notes: [...(project.notes ?? []), { id: newWorkId('wo'), text: v, at: Date.now() }] })
    setText('')
  }
  const when = (at: number) => {
    const d = new Date(at)
    const today = new Date()
    const sameDay = d.toDateString() === today.toDateString()
    return sameDay ? `Today, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
  }
  return (
    <Section title="Notes">
      <div className="border-b border-black/[.06] px-4 py-2.5">
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={text ? 3 : 1} placeholder="Write a note…" className="w-full resize-none bg-transparent py-1 text-[16px] leading-snug outline-none" />
        {text.trim() && (
          <div className="flex justify-end">
            <button onClick={add} className="rounded-full bg-[#007aff] px-3.5 py-1.5 text-[14px] font-semibold text-white">
              Save note
            </button>
          </div>
        )}
      </div>
      {notes.length === 0 ? (
        <p className="px-4 py-3 text-[15px] text-[var(--label-2)]">No notes yet.</p>
      ) : (
        <ul className="divide-y divide-black/[.06]">
          {notes.map((n) => (
            <li key={n.id} className="px-4 py-3">
              {editing === n.id ? (
                <>
                  <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={3} autoFocus className="w-full resize-none rounded-[10px] bg-black/[.04] px-3 py-2 text-[15px] leading-snug outline-none" />
                  <div className="mt-1.5 flex justify-end gap-3 text-[14px] font-semibold">
                    <button onClick={() => onSave({ ...project, notes: (project.notes ?? []).filter((x) => x.id !== n.id) })} className="text-[#ff3b30]">
                      Delete
                    </button>
                    <button onClick={() => setEditing(null)} className="text-[var(--label-2)]">
                      Cancel
                    </button>
                    <button
                      onClick={() => {
                        if (draft.trim()) onSave({ ...project, notes: (project.notes ?? []).map((x) => (x.id === n.id ? { ...x, text: draft.trim() } : x)) })
                        setEditing(null)
                      }}
                      className="text-[#007aff]"
                    >
                      Save
                    </button>
                  </div>
                </>
              ) : (
                <button
                  onClick={() => {
                    setEditing(n.id)
                    setDraft(n.text)
                  }}
                  className="block w-full text-left"
                >
                  <span className="block text-[12px] font-semibold text-[var(--label-2)]">{when(n.at)}</span>
                  <span className="mt-0.5 block text-[15px] leading-snug whitespace-pre-wrap">{n.text}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}


/** Under a project's name: its categories and the date it started, plus late and due notes. */
function SubLine({ p, late, today }: { p: Project; late: number; today: string }) {
  const cats = categoriesOf(p).map((c) => categoryOf(c)!)
  const bits = [p.started ? `Started ${startedLabel(p.started)}` : '', p.due ? `due ${dueLabel(p.due, today)}` : ''].filter(Boolean)
  if (!cats.length && !bits.length && !late) return null
  return (
    <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[13px] text-[var(--label-2)]">
      {cats.map((cat) => (
        <span key={cat.id} className="inline-flex shrink-0 items-center" style={{ color: cat.color }} title={cat.label}>
          <FolderIcon name={cat.icon} className="size-3.5" />
        </span>
      ))}
      <span className="truncate">{bits.join(' · ') || cats.map((c) => c.label).join(' · ')}</span>
      {late ? <span className="shrink-0 text-[#ff3b30]">· {late} late</span> : null}
    </span>
  )
}

/** Home: work tasks that are due or late, plus what's coming up next. Tick them off right here. */
export function WorkToday({ data, onToggle, onOpen }: { data: WorkData; onToggle: (t: Task) => void; onOpen: () => void }) {
  const today = todayISO()
  const where = (t: Task) => {
    const p = data.projects.find((x) => x.id === t.project)
    const c = p && data.clients.find((x) => x.id === p.client)
    return { p, c }
  }
  const open = data.tasks.filter((t) => !t.done && where(t).p)
  const now = open.filter((t) => isOverdue(t, today) || isDueToday(t, today) || (t.priority === 'high' && !t.due))
  const doneToday = data.tasks.filter((t) => t.done && t.doneAt && new Date(t.doneAt).toDateString() === new Date().toDateString())
  const next = open
    .filter((t) => !now.includes(t))
    .sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9') || a.order - b.order)
    .slice(0, Math.max(0, 4 - now.length))
  if (!open.length && !doneToday.length) return null
  const row = (t: Task) => {
    const { p, c } = where(t)
    return <TaskRow key={t.id} t={t} sub={[c?.name, p?.name].filter(Boolean).join(' · ')} color={c?.color ?? '#007aff'} onToggle={() => onToggle(t)} onOpen={onOpen} />
  }
  return (
    <Section
      title="Work"
      action={
        <button onClick={onOpen} className="text-[15px] text-[#007aff]">
          Open →
        </button>
      }
      footer={doneToday.length ? `${doneToday.length} task${doneToday.length === 1 ? '' : 's'} done today.` : undefined}
    >
      {now.length > 0 && (
        <>
          <p className="px-4 pt-3 text-[12px] font-semibold tracking-wide text-[var(--label-2)] uppercase">Due now</p>
          <div className="divide-y divide-black/[.06]">{now.map(row)}</div>
        </>
      )}
      {next.length > 0 && (
        <>
          <p className="px-4 pt-3 text-[12px] font-semibold tracking-wide text-[var(--label-2)] uppercase">Up next</p>
          <div className="divide-y divide-black/[.06]">{next.map(row)}</div>
        </>
      )}
      {!now.length && !next.length && <p className="px-4 py-3 text-[15px] text-[var(--label-2)]">All caught up.</p>}
    </Section>
  )
}
