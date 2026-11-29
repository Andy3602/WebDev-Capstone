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
function failure(error: unknown) { const responseMessage = (error as { response?: { data?: { message?: string } } })?.response?.data?.message; void Swal.fire({ icon: 'error', title: 'Unable to complete request', text: responseMessage || (error instanceof Error ? error.message : 'Please try again.'), confirmButtonColor: '#637bbe' }) }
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
  const [registering, setRegistering] = useState(false)
  const [selectedRole, setSelectedRole] = useState<Role>('student')
  const navigate = useNavigate()
  if (user) return <Navigate to={`/${user.role}`} replace />

  const roleOptions: [Role, string, string][] = [['student', 'Student', 'Track course progress'], ['teacher', 'Teacher', 'Manage curriculum'], ['hod', 'HOD', 'Department oversight']]

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      if (registering) {
        const result = await service.register(String(data.get('name')), String(data.get('email')), String(data.get('password')))
        setToken(result.accessToken)
        login(result.user)
        navigate(`/${result.user.role}`)
        success('Account created successfully')
      } else if (demo) {
        login(demoUsers.find(candidate => candidate.role === selectedRole)!)
        navigate(`/${selectedRole}`)
      } else {
        const result = await service.login(String(data.get('email')), String(data.get('password')))
        if (!roles.includes(result.user.role)) throw new Error('Unsupported account role.')
        setToken(result.accessToken)
        login(result.user)
        navigate(`/${result.user.role}`)
      }
    } catch (err) {
      failure(err)
    } finally {
      setBusy(false)
    }
  }

  return <div className="min-h-screen bg-[#fbfcfe] text-[#172033]">
    <header className="border-b border-[#e6eaf0] bg-white"><div className="mx-auto flex h-16 max-w-[1180px] items-center px-6"><button type="button" className="flex items-center gap-2 text-base font-semibold" onClick={() => navigate('/login')}><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#eaf0ff] text-[#2764e8]">▱</span>SyllabusTracker</button></div></header>
    <main className="mx-auto grid min-h-[calc(100vh-64px)] max-w-[1180px] items-center gap-12 px-6 py-12 lg:grid-cols-[1fr_440px] lg:gap-20">
      <section className="max-w-xl"><p className="text-xs font-bold tracking-[.18em] text-[#2764e8]">ACADEMIC PROGRESS, SIMPLIFIED</p><h1 className="mt-5 text-5xl font-semibold leading-tight tracking-[-1.5px]">Make every study<br className="hidden sm:block" /> session count.</h1><p className="mt-6 max-w-lg text-lg leading-8 text-[#59667b]">One clear view of your syllabus, coverage and revision progress.</p><p className="mt-48 text-base italic text-[#718096]">“Small progress is still progress.”</p></section>
      <section className="rounded-xl border border-[#dfe5ee] bg-white p-5 shadow-[0_12px_35px_rgba(35,55,90,0.10)] sm:p-6"><h2 className="text-lg font-semibold">{registering ? 'Create Your Account' : 'Login to Your Workspace'}</h2>{registering ? <p className="mt-2 text-sm text-[#69768a]">Create a Student account to begin tracking your academic progress.</p> : <div className="mt-5 grid grid-cols-3 rounded-lg bg-[#f0f3f8] p-1">{roleOptions.map(([role, label]) => <button type="button" key={role} onClick={() => setSelectedRole(role)} className={`rounded-md px-2 py-2 text-xs font-medium transition ${selectedRole === role ? 'bg-[#2764e8] text-white shadow-sm' : 'text-[#4f5e73] hover:text-[#2764e8]'}`}>{role === 'student' ? '♟ ' : role === 'teacher' ? '▣ ' : '♟ '}{label}</button>)}</div>}{demo ? <div className="mt-6 grid gap-3">{roleOptions.map(([role, label]) => <button type="button" key={role} className="min-h-11 rounded-lg bg-[#2764e8] px-4 text-sm font-semibold text-white" onClick={() => { login(demoUsers.find(candidate => candidate.role === role)!); navigate(`/${role}`) }}>Preview {label} Workspace</button>)}</div> : <form className="mt-5 space-y-4" onSubmit={submit}>{registering && <label className="block text-xs font-medium">Full name<input className={`${input} mt-2`} type="text" name="name" autoComplete="name" placeholder="Your full name" required /></label>}<label className="block text-xs font-medium">Institutional Email / Student ID<input className={`${input} mt-2`} type="email" name="email" autoComplete="username" placeholder="e.g., student@university.edu" required /></label><label className="block text-xs font-medium">Password<input className={`${input} mt-2`} type="password" name="password" autoComplete={registering ? 'new-password' : 'current-password'} placeholder="••••••••" minLength={registering ? 8 : undefined} required /></label><button className="min-h-11 w-full rounded-lg bg-[#2764e8] px-4 text-sm font-semibold text-white hover:bg-[#1e55c8]" disabled={busy}>{busy ? (registering ? 'Creating account…' : 'Logging in…') : (registering ? 'Create new account' : 'Login to Workspace')}<span className="float-right text-base">→</span></button></form>}<div className="mt-5 text-center text-xs text-[#69768a]">{registering ? 'Already have an account?' : 'Need a new Student account?'} <button type="button" className="font-semibold text-[#2764e8]" onClick={() => setRegistering(value => !value)}>{registering ? 'Sign in' : 'Create a new account'}</button></div></section>
    </main>
  </div>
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
  const links = user!.role === 'student' ? ['overview', 'syllabus', 'announcements', 'progress'] : user!.role === 'teacher' ? ['overview', 'subjects', 'announcements', 'progress'] : ['overview', 'subjects', 'people', 'reports', 'pending', 'announcements', 'progress']
  async function load() { setLoading(true); setError(''); try { setData(await service.records()) } catch { setError('Could not load academic records. Check your backend connection.'); } finally { setLoading(false) } }
  useEffect(() => { if (!demo) void load() }, [demo])
  async function mutate(remote: () => Promise<unknown>, next: Records, message: string) {
    setBusy(true)
    try { if (!demo) await remote(); setData(next); success(message) } catch (e) { failure(e) } finally { setBusy(false) }
  }
  async function openProfile() {
    const result = await Swal.fire({
      title: 'Personal profile',
      input: 'text',
      inputLabel: `${user!.email} · ${user!.role.toUpperCase()}`,
      inputValue: user!.name,
      showCancelButton: true,
      confirmButtonText: 'Save profile',
      confirmButtonColor: '#637bbe',
      inputValidator: value => !value?.trim() ? 'Enter your name.' : undefined,
    })
    if (!result.isConfirmed) return
    const name = String(result.value).trim()
    setBusy(true)
    try { login(demo ? { ...user!, name } : await service.profile(name)); success('Profile updated') } catch (e) { failure(e) } finally { setBusy(false) }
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
    {!links.includes(view) && <div className={card}>This page is not available for your role.<button className={`${button} ml-3`} onClick={() => navigate(`/${user!.role}`)}>Go to dashboard</button></div>}
    </>}
  </div>
  return <Dashboard roleNavigation={nav} onProfileClick={() => void openProfile()} profileName={user!.name} profileEmail={`${user!.email} · ${user!.role.toUpperCase()}`} profileRole={user!.role}>{panel}</Dashboard>
}
function SubjectCard({ subject, pending, canEdit, canTrack, busy, onChange }: { subject: Subject; pending: boolean; canEdit: boolean; canTrack: boolean; busy: boolean; onChange: (subject: Subject, topicId?: string) => Promise<void> }) {
  const topics = subject.topics.filter(t => !pending || !t.completed)
  return <article className={card}><h2 className="mb-4 text-lg font-semibold">{subject.name}</h2>{topics.map(t => <div key={t.id} className="flex items-center justify-between gap-3 border-b border-[#eef0f3] py-2"><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" disabled={!canTrack || busy} checked={t.completed} onChange={() => void onChange({ ...subject, topics: subject.topics.map(x => x.id === t.id ? { ...x, completed: !x.completed } : x) }, t.id)} className="h-5 w-5 accent-[#637bbe]" />{t.title}</label>{canEdit && <button disabled={busy} className="min-h-11 px-2 text-sm text-[#5268a4]" onClick={async () => { const result = await Swal.fire({ title: 'Edit topic', input: 'text', inputValue: t.title, showCancelButton: true, inputValidator: v => !v.trim() ? 'Enter a topic title.' : undefined, confirmButtonColor: '#637bbe' }); if (result.isConfirmed) void onChange({ ...subject, topics: subject.topics.map(x => x.id === t.id ? { ...x, title: result.value.trim() } : x) }) }}>Edit</button>}</div>)}{!topics.length && <p className="text-sm text-[#68717f]">No {pending ? 'pending ' : ''}topics.</p>}{canEdit && <button disabled={busy} className={`${button} mt-4`} onClick={async () => { const result = await Swal.fire({ title: 'Add syllabus topic', input: 'text', showCancelButton: true, inputValidator: v => !v.trim() ? 'Enter a topic title.' : undefined, confirmButtonColor: '#637bbe' }); if (result.isConfirmed) void onChange({ ...subject, topics: [...subject.topics, { id: crypto.randomUUID(), title: result.value.trim(), completed: false }] }) }}>Add topic</button>}</article>
}
