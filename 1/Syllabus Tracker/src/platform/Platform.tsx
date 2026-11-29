import { createContext, useContext, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useNavigate, useLocation } from 'react-router-dom'
import Swal from 'sweetalert2'
import Dashboard from '../App'
import SyllabusManager from './SyllabusManager'
import { backendURL, service, setToken, type User, type Role, type Records, type Subject } from '../services/api'

const roles: Role[] = ['student', 'teacher', 'hod']
const demoUsers: User[] = [
  { id: 's1', name: 'Alex Johnson', email: 'alex@example.edu', role: 'student' },
  { id: 't1', name: 'Emma Wilson', email: 'emma@example.edu', role: 'teacher' },
  { id: 'h1', name: 'Jordan Lee', email: 'jordan@example.edu', role: 'hod' },
]
function sampleDay(offset: number) {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const seed: Records = {
  users: demoUsers,
  announcements: [{ id: 'a1', title: 'Welcome to the new semester', body: 'Review your syllabus and set your learning goals for the week.' }],
  subjects: ['Mathematics', 'Physics', 'Computer Science', 'English Literature'].map((name, i) => ({
    id: `sub${i}`, name, teacherId: 't1',
    units: [{ id: `u${i}-1`, title: 'Unit 1 · Foundations' }, { id: `u${i}-2`, title: 'Unit 2 · Applications' }],
    topics: ['Introduction', 'Core principles', 'Applications', 'Practice & revision'].map((title, j) => ({ id: `topic${i}-${j}`, title, unitId: `u${i}-${j < 2 ? 1 : 2}`, completed: j < i + 1, revised: false, plannedDate: sampleDay(j < 3 ? -3 : 7), actualDate: j < i + 1 ? sampleDay(-5) : undefined })),
  })),
}
const button = 'min-h-11 rounded-lg bg-[#637bbe] px-4 py-2 text-sm font-medium text-white hover:bg-[#5068aa] disabled:opacity-60'
const input = 'min-h-11 w-full rounded-lg border border-[#dce1ea] bg-white px-3 py-2 text-sm'
const card = 'rounded-xl border border-[#e2e6ed] bg-white p-5'
const Auth = createContext<{ user: User | null; demo: boolean; login: (user: User) => void; logout: () => Promise<void> }>({ user: null, demo: true, login: () => {}, logout: async () => {} })
function failure(error: unknown) { void Swal.fire({ icon: 'error', title: 'Unable to complete request', text: error instanceof Error ? error.message : 'Please try again.', confirmButtonColor: '#637bbe' }) }
function success(title: string) { void Swal.fire({ icon: 'success', title, toast: true, position: 'top-end', timer: 2000, showConfirmButton: false }) }

export default function Platform() {
  const [user, setUser] = useState<User | null>(null)
  const [ready, setReady] = useState(!backendURL)
  useEffect(() => {
    const expire = () => { setUser(null); setToken(null) }
    window.addEventListener('auth:expired', expire)
    if (backendURL) service.me().then(setUser).catch(() => setUser(null)).finally(() => setReady(true))
    return () => window.removeEventListener('auth:expired', expire)
  }, [])
  async function logout() {
    try { if (backendURL) await service.logout(); setUser(null); setToken(null) } catch (e) { failure(e) }
  }
  if (!ready) return <div role="status" className="p-10 text-center">Restoring your session…</div>
  return <Auth.Provider value={{ user, demo: !backendURL, login: setUser, logout }}><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    {roles.map(role => <Route key={role} path={`/${role}`} element={<Guard role={role} />}><Route index element={<Workspace />} /><Route path=":view" element={<Workspace />} /></Route>)}
    <Route path="*" element={<Navigate replace to={user ? `/${user.role}` : '/login'} />} />
  </Routes></BrowserRouter></Auth.Provider>
}
function Guard({ role }: { role: Role }) {
  const { user } = useContext(Auth)
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return <Outlet />
}
function Login() {
  const { user, demo, login } = useContext(Auth)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  if (user) return <Navigate to={`/${user.role}`} replace />
  return <div className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-5 text-[#252b36]"><section className={`${card} w-full max-w-md !p-8`}><div className="mb-8 text-3xl font-bold tracking-tight text-[#637bbe]">syllabi.</div><h1 className="text-2xl font-semibold">Welcome back.</h1><p className="mb-6 mt-2 text-sm text-[#68717f]">A little progress, every day. Sign in to your workspace.</p>
    {demo ? <><p className="mb-4 rounded-lg bg-[#edf1fa] p-3 text-sm text-[#52638a]">Frontend preview mode. Select a sample role to explore. This is not authenticated access.</p><div className="grid gap-3">{roles.map(role => <button key={role} className={button} onClick={() => { login(demoUsers.find(u => u.role === role)!); navigate(`/${role}`) }}>Preview {role === 'hod' ? 'HOD' : role} dashboard</button>)}</div></> :
    <form className="space-y-4" onSubmit={async e => {
      e.preventDefault(); const data = new FormData(e.currentTarget); setBusy(true)
      try { const result = await service.login(String(data.get('email')), String(data.get('password'))); if (!roles.includes(result.user.role)) throw new Error('Unsupported account role.'); setToken(result.accessToken); login(result.user); navigate(`/${result.user.role}`) } catch (err) { failure(err) } finally { setBusy(false) }
    }}><label className="block text-sm">Email<input className={`${input} mt-2`} type="email" name="email" autoComplete="username" required /></label><label className="block text-sm">Password<input className={`${input} mt-2`} type="password" name="password" autoComplete="current-password" required /></label><button className={`${button} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form>}</section></div>
}
function Workspace() {
  const { user, demo, logout, login } = useContext(Auth)
  const navigate = useNavigate()
  const [data, setData] = useState<Records>(seed)
  const [loading, setLoading] = useState(!demo)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  // The same workspace instance persists between nested role routes.
  const view = useLocation().pathname.split('/')[2] || 'overview'
  const links = user!.role === 'student' ? ['overview', 'syllabus', 'announcements', 'progress', 'profile'] : user!.role === 'teacher' ? ['overview', 'subjects', 'announcements', 'progress', 'profile'] : ['overview', 'subjects', 'people', 'reports', 'pending', 'announcements', 'profile']
  async function load() { setLoading(true); setError(''); try { setData(await service.records()) } catch { setError('Could not load academic records. Check your backend connection.'); } finally { setLoading(false) } }
  useEffect(() => { if (!demo) void load() }, [demo])
  async function mutate(remote: () => Promise<unknown>, next: Records, message: string) {
    setBusy(true)
    try { if (!demo) await remote(); setData(next); success(message) } catch (e) { failure(e) } finally { setBusy(false) }
  }
  const subjects = data.subjects.filter(s => user!.role !== 'teacher' || s.teacherId === user!.id)
  const completed = subjects.reduce((a, s) => a + s.topics.filter(t => t.completed).length, 0)
  const total = subjects.reduce((a, s) => a + s.topics.length, 0)
  const nav = <div className="mt-4 border-t border-[#e7e9ed] pt-4"><p className="px-3 text-xs font-semibold uppercase tracking-widest text-[#69717f]">{user!.role} workspace</p><nav className="mt-2 flex flex-wrap gap-1 lg:flex-col">{links.map(link => <NavLink end key={link} to={`/${user!.role}${link === 'overview' ? '' : `/${link}`}`} className={({ isActive }) => `flex min-h-11 items-center rounded-lg px-3 text-sm capitalize ${isActive ? 'bg-[#edf0fa] text-[#566eb4]' : 'text-[#69717f]'}`}>{link}</NavLink>)}</nav><button className="min-h-11 px-3 text-sm text-[#69717f]" onClick={async () => { const result = await Swal.fire({ title: 'Sign out of your workspace?', showCancelButton: true, confirmButtonColor: '#637bbe' }); if (result.isConfirmed) await logout() }}>Sign out</button></div>
  const panel = <div className="space-y-6"><div><p className="text-xs font-semibold uppercase tracking-widest text-[#69717f]">{user!.role} workspace {demo && '· preview data'}</p><h1 className="mt-2 text-3xl font-semibold capitalize tracking-tight">{view === 'overview' ? `Welcome back, ${user!.name.split(' ')[0]}.` : view}</h1><p className="mt-2 text-sm text-[#68717f]">{demo ? 'Changes are temporary and reset on sign out. No backend is connected.' : 'Connected to your academic workspace.'}</p></div>
    {loading ? <p role="status">Loading academic records…</p> : error ? <div role="alert" className={card}>{error}<button className={`${button} ml-3`} onClick={load}>Retry</button></div> : <>
    {['overview', 'progress', 'reports'].includes(view) && <><div className="grid gap-4 sm:grid-cols-3">{[['Overall progress', `${total ? Math.round(completed / total * 100) : 0}%`], ['Subjects in focus', subjects.length], ['Topics completed', `${completed} / ${total}`]].map(([label, value]) => <div key={label} className={card}><p className="text-sm text-[#68717f]">{label}</p><p className="mt-3 text-3xl font-semibold">{value}</p></div>)}</div><div className={card}><h2 className="mb-5 font-semibold">Subject-wise completion</h2>{subjects.map(s => <div key={s.id} className="mb-5"><div className="mb-2 flex justify-between text-sm"><span>{s.name}</span><span>{s.topics.filter(t => t.completed).length}/{s.topics.length}</span></div><div className="h-2 rounded bg-[#e7edff]"><div className="h-2 rounded bg-[#637bbe]" style={{ width: `${s.topics.length ? s.topics.filter(t => t.completed).length / s.topics.length * 100 : 0}%` }} /></div></div>)}{!subjects.length && <p className="text-sm">No subjects assigned yet.</p>}</div>{user!.role === 'hod' && <div className={card}><h2 className="mb-4 font-semibold">Teacher-wise report</h2>{data.users.filter(u => u.role === 'teacher').map(u => { const topics = data.subjects.filter(s => s.teacherId === u.id).flatMap(s => s.topics); return <p className="flex justify-between border-b border-[#eef0f3] py-3 text-sm" key={u.id}><span>{u.name}</span><span>{topics.filter(t => t.completed).length}/{topics.length} completed</span></p> })}</div>}</>}
    {['overview', 'subjects', 'syllabus', 'pending', 'progress', 'reports'].includes(view) && <SyllabusManager key={view} subjects={subjects} teachers={data.users.filter(u => u.role === 'teacher')} role={user!.role} busy={busy} pending={view === 'pending'} save={(subject, action, topicId) => {
      const topic = subject.topics.find(t => t.id === topicId)
      const remote = () => action === 'delete' ? service.deleteSubject(subject.id) : action === 'create' ? service.createSubject(subject) : action === 'revision' && topic ? service.revision(subject.id, topic) : action === 'coverage' && topic ? service.progress(subject.id, topic) : service.saveSubject(subject)
      const next = action === 'delete' ? data.subjects.filter(s => s.id !== subject.id) : action === 'create' ? [...data.subjects, subject] : data.subjects.map(s => s.id === subject.id ? subject : s)
      return mutate(remote, { ...data, subjects: next }, action === 'revision' ? 'Revision progress saved' : action === 'coverage' ? 'Coverage updated' : action === 'delete' ? 'Subject deleted' : 'Syllabus saved')
    }} />}
    {view === 'announcements' && <><div className="space-y-4">{data.announcements.map(a => <article key={a.id} className={card}><h2 className="font-semibold">{a.title}</h2><p className="mt-2 whitespace-pre-wrap text-sm text-[#68717f]">{a.body}</p></article>)}{!data.announcements.length && <p>No announcements yet.</p>}</div>{user!.role !== 'student' && <form className={`${card} space-y-4`} onSubmit={e => { e.preventDefault(); const f = e.currentTarget; const values = new FormData(f); const item = { id: crypto.randomUUID(), title: String(values.get('title')).trim(), body: String(values.get('body')).trim() }; if (!item.title || !item.body) return; void mutate(() => service.announce(item), { ...data, announcements: [item, ...data.announcements] }, 'Announcement published').then(() => f.reset()) }}><h2 className="font-semibold">Publish announcement</h2><label className="block text-sm">Title<input name="title" required className={`${input} mt-2`} /></label><label className="block text-sm">Message<textarea name="body" required className={`${input} mt-2`} /></label><button disabled={busy} className={button}>Publish</button></form>}</>}
    {view === 'people' && user!.role === 'hod' && <div className={`${card} space-y-4`}><h2 className="font-semibold">Students & teachers</h2>{data.users.filter(u => u.role !== 'hod').map(u => <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef0f3] py-3" key={u.id}><div><p className="text-sm font-medium">{u.name} · {u.role}</p><p className="break-all text-sm text-[#68717f]">{u.email}</p></div><button disabled={busy} className="min-h-11 px-3 text-sm text-[#9b4141]" onClick={async () => { const result = await Swal.fire({ title: `Remove ${u.name}?`, showCancelButton: true, confirmButtonColor: '#637bbe' }); if (result.isConfirmed) void mutate(() => service.deleteUser(u.id), { ...data, users: data.users.filter(x => x.id !== u.id) }, 'User removed') }}>Remove</button></div>)}<form className="grid gap-3" onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const u: User = { id: crypto.randomUUID(), name: String(f.get('name')).trim(), email: String(f.get('email')), role: f.get('role') as Role }; if (!u.name) return; if (data.users.some(x => x.email.toLowerCase() === u.email.toLowerCase())) return failure(new Error('This email is already registered.')); void mutate(() => service.addUser(u), { ...data, users: [...data.users, u] }, 'User added') }}><h3 className="font-medium">Add a department member</h3><input className={input} name="name" aria-label="Member name" placeholder="Full name" required /><input className={input} name="email" type="email" aria-label="Member email" placeholder="Email" required /><select name="role" className={input} aria-label="Member role"><option value="student">Student</option><option value="teacher">Teacher</option></select><button disabled={busy} className={button}>Add member</button></form></div>}
    {view === 'profile' && <form className={`${card} max-w-xl space-y-4`} onSubmit={async e => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get('name')).trim(); if (!name) return; setBusy(true); try { login(demo ? { ...user!, name } : await service.profile(name)); success('Profile updated') } catch (e) { failure(e) } finally { setBusy(false) } }}><h2 className="font-semibold">Personal profile</h2><label className="block text-sm">Full name<input className={`${input} mt-2`} name="name" defaultValue={user!.name} required /></label><p className="text-sm">{user!.email} · {user!.role}</p><button disabled={busy} className={button}>Save profile</button></form>}
    {!links.includes(view) && <div className={card}>This page is not available for your role.<button className={`${button} ml-3`} onClick={() => navigate(`/${user!.role}`)}>Go to dashboard</button></div>}
    </>}
  </div>
  return <Dashboard roleNavigation={nav}>{panel}</Dashboard>
}
function SubjectCard({ subject, pending, canEdit, canTrack, busy, onChange }: { subject: Subject; pending: boolean; canEdit: boolean; canTrack: boolean; busy: boolean; onChange: (subject: Subject, topicId?: string) => Promise<void> }) {
  const topics = subject.topics.filter(t => !pending || !t.completed)
  return <article className={card}><h2 className="mb-4 text-lg font-semibold">{subject.name}</h2>{topics.map(t => <div key={t.id} className="flex items-center justify-between gap-3 border-b border-[#eef0f3] py-2"><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" disabled={!canTrack || busy} checked={t.completed} onChange={() => void onChange({ ...subject, topics: subject.topics.map(x => x.id === t.id ? { ...x, completed: !x.completed } : x) }, t.id)} className="h-5 w-5 accent-[#637bbe]" />{t.title}</label>{canEdit && <button disabled={busy} className="min-h-11 px-2 text-sm text-[#5268a4]" onClick={async () => { const result = await Swal.fire({ title: 'Edit topic', input: 'text', inputValue: t.title, showCancelButton: true, inputValidator: v => !v.trim() ? 'Enter a topic title.' : undefined, confirmButtonColor: '#637bbe' }); if (result.isConfirmed) void onChange({ ...subject, topics: subject.topics.map(x => x.id === t.id ? { ...x, title: result.value.trim() } : x) }) }}>Edit</button>}</div>)}{!topics.length && <p className="text-sm text-[#68717f]">No {pending ? 'pending ' : ''}topics.</p>}{canEdit && <button disabled={busy} className={`${button} mt-4`} onClick={async () => { const result = await Swal.fire({ title: 'Add syllabus topic', input: 'text', showCancelButton: true, inputValidator: v => !v.trim() ? 'Enter a topic title.' : undefined, confirmButtonColor: '#637bbe' }); if (result.isConfirmed) void onChange({ ...subject, topics: [...subject.topics, { id: crypto.randomUUID(), title: result.value.trim(), completed: false }] }) }}>Add topic</button>}</article>
}
