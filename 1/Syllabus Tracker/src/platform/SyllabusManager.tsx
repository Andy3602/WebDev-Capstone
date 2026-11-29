import { useState } from 'react'
import Swal from 'sweetalert2'
import { type Subject, type User, type Topic, type Role } from '../services/api'

const card = 'rounded-xl border border-[#e2e6ed] bg-white p-5'
const button = 'min-h-11 rounded-lg border border-[#dce1ea] px-3 py-2 text-sm font-medium text-[#5268a4] hover:bg-[#edf0fa] disabled:opacity-50'
const input = 'min-h-11 w-full rounded-lg border border-[#dce1ea] bg-white px-3 text-sm'
export function localDay() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const overdue = (t: Topic) => !t.completed && Boolean(t.plannedDate && t.plannedDate < localDay())
async function text(title: string, value = '') {
  const result = await Swal.fire({ title, input: 'text', inputValue: value, showCancelButton: true, confirmButtonColor: '#637bbe', inputValidator: v => !v.trim() ? 'Please enter a name.' : undefined })
  return result.isConfirmed ? String(result.value).trim() : null
}
async function confirm(kind: string) {
  return (await Swal.fire({ title: `Delete this ${kind}?`, text: 'This also removes its nested content and cannot be undone.', icon: 'warning', showCancelButton: true, confirmButtonColor: '#a44545', confirmButtonText: 'Delete' })).isConfirmed
}
type Props = {
  subjects: Subject[]; teachers: User[]; role: Role; busy: boolean; pending: boolean;
  save: (subject: Subject, action?: 'create' | 'delete' | 'coverage' | 'revision', topicId?: string) => Promise<void>
}
export default function SyllabusManager({ subjects, teachers, role, busy, pending, save }: Props) {
  const [filter, setFilter] = useState(pending ? 'behind' : 'all')
  const [query, setQuery] = useState('')
  const allTopics = subjects.flatMap(s => s.topics)
  const revised = allTopics.filter(t => t.revised).length
  const visible = subjects.filter(s => s.name.toLowerCase().includes(query.toLowerCase()) && (filter !== 'behind' || s.topics.some(overdue)))
  return <section className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Subjects & syllabus</h2>{role === 'hod' && <button disabled={busy} className={button} onClick={async () => { const name = await text('Create subject'); if (name) await save({ id: crypto.randomUUID(), name, teacherId: '', units: [], topics: [] }, 'create') }}>+ Create subject</button>}</div>
    {role === 'student' && <div className={card}><h3 className="font-semibold">Your personal revision</h3><p className="mt-2 text-sm text-[#68717f]">{revised} of {allTopics.length} topics revised · {allTopics.length ? Math.round(revised / allTopics.length * 100) : 0}%</p><Meter value={revised} total={allTopics.length} /></div>}
    <div className="flex flex-wrap gap-3"><input aria-label="Search syllabus subjects" className={`${input} max-w-xs`} placeholder="Search subjects" value={query} onChange={e => setQuery(e.target.value)} /><select aria-label="Schedule filter" className={`${input} max-w-xs`} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">All subjects</option><option value="behind">Behind schedule</option></select></div>
    <div className="grid items-start gap-4 xl:grid-cols-2">{visible.map(subject => {
      const done = subject.topics.filter(t => t.completed).length
      const late = subject.topics.filter(overdue).length
      const units = [...(subject.units || [])]
      if (subject.topics.some(t => !t.unitId || !units.some(u => u.id === t.unitId))) units.push({ id: '', title: 'General topics' })
      const changeTopic = (topic: Topic) => save({ ...subject, topics: subject.topics.map(t => t.id === topic.id ? topic : t) }, role === 'student' ? 'revision' : 'coverage', topic.id)
      return <article key={subject.id} className={`${card} space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-semibold">{subject.name}</h3>{late > 0 && <span className="rounded-md bg-[#fff0db] px-2 py-1 text-xs font-medium text-[#86571f]">{late} overdue · Behind schedule</span>}</div>
        <p className="text-sm text-[#68717f]">{subject.topics.length} total · {done} completed · {subject.topics.length - done} pending</p>
        <p className="text-sm font-medium">{subject.topics.length ? Math.round(done / subject.topics.length * 100) : 0}% syllabus coverage</p><Meter value={done} total={subject.topics.length} />
        {role === 'student' && <p className="text-sm text-[#5268a4]">Personal revision: {subject.topics.filter(t => t.revised).length}/{subject.topics.length} topics · {subject.topics.length ? Math.round(subject.topics.filter(t => t.revised).length / subject.topics.length * 100) : 0}%</p>}
        {role === 'hod' ? <><label className="block text-sm">Assigned teacher<select aria-label={`Teacher for ${subject.name}`} disabled={busy} className={`${input} mt-2`} value={subject.teacherId} onChange={e => void save({ ...subject, teacherId: e.target.value })}><option value="">Unassigned</option>{teachers.map(t => <option value={t.id} key={t.id}>{t.name}</option>)}</select></label><div className="flex flex-wrap gap-2"><button disabled={busy} className={button} onClick={async () => { const name = await text('Rename subject', subject.name); if (name) await save({ ...subject, name }) }}>Rename</button><button disabled={busy} className={button} onClick={async () => { const title = await text('Add unit'); if (title) await save({ ...subject, units: [...(subject.units || []), { id: crypto.randomUUID(), title }] }) }}>+ Add unit</button><button disabled={busy} className={button} onClick={async () => { if (await confirm('subject')) await save(subject, 'delete') }}>Delete subject</button></div></> : <p className="text-sm text-[#68717f]">Teacher: {teachers.find(t => t.id === subject.teacherId)?.name || (subject.teacherId ? 'Assigned teacher' : 'Unassigned')}</p>}
        {!units.length && <p className="text-sm text-[#68717f]">No units yet.</p>}
        {units.map(unit => {
          const topics = subject.topics.filter(t => unit.id ? t.unitId === unit.id : !t.unitId || !subject.units?.some(u => u.id === t.unitId))
          return <section key={unit.id} className="rounded-lg border border-[#e5e8ef] p-4"><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold">{unit.title}</h4>{role === 'hod' && <div className="flex flex-wrap gap-2">{unit.id && <><button disabled={busy} className={button} onClick={async () => { const title = await text('Rename unit', unit.title); if (title) await save({ ...subject, units: subject.units!.map(u => u.id === unit.id ? { ...u, title } : u) }) }}>Edit</button><button disabled={busy} className={button} onClick={async () => { if (await confirm('unit')) await save({ ...subject, units: subject.units!.filter(u => u.id !== unit.id), topics: subject.topics.filter(t => t.unitId !== unit.id) }) }}>Delete unit</button></>}<button disabled={busy} className={button} onClick={async () => { const title = await text('Add topic'); if (title) await save({ ...subject, topics: [...subject.topics, { id: crypto.randomUUID(), title, unitId: unit.id || undefined, completed: false, revised: false }] }) }}>+ Topic</button></div>}</div>
          {!topics.length && <p className="text-sm text-[#68717f]">No topics in this unit.</p>}
          {topics.map(topic => <div className="space-y-2 border-t border-[#eef0f3] py-4" key={topic.id}><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium">{topic.title}</p><span className={`text-xs font-medium ${overdue(topic) ? 'text-[#9b4141]' : 'text-[#516b59]'}`}>{topic.completed ? 'Covered' : overdue(topic) ? 'Overdue' : 'Pending'}</span></div>
            <p className="text-sm text-[#68717f]">Planned: {topic.plannedDate || 'Not set'} · Actual: {topic.actualDate || 'Not completed'}</p>
            {role === 'hod' && <><label className="block text-sm">Planned completion<input type="date" aria-label={`Planned date for ${topic.title}`} disabled={busy} value={topic.plannedDate || ''} className={`${input} mt-2`} onChange={e => void save({ ...subject, topics: subject.topics.map(t => t.id === topic.id ? { ...t, plannedDate: e.target.value } : t) })} /></label><div className="flex gap-2"><button disabled={busy} className={button} onClick={async () => { const title = await text('Edit topic', topic.title); if (title) await save({ ...subject, topics: subject.topics.map(t => t.id === topic.id ? { ...t, title } : t) }) }}>Edit topic</button><button disabled={busy} className={button} onClick={async () => { if (await confirm('topic')) await save({ ...subject, topics: subject.topics.filter(t => t.id !== topic.id) }) }}>Delete topic</button></div></>}
            {role === 'teacher' && <><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" disabled={busy} checked={topic.completed} onChange={e => void changeTopic({ ...topic, completed: e.target.checked, actualDate: e.target.checked ? localDay() : undefined })} className="h-5 w-5 accent-[#637bbe]" />Mark as covered</label>{topic.completed && <label className="block text-sm">Actual completion date<input aria-label={`Actual completion date for ${topic.title}`} className={`${input} mt-2`} type="date" required max={localDay()} disabled={busy} value={topic.actualDate || ''} onChange={e => { if (e.target.value && e.target.value <= localDay()) void changeTopic({ ...topic, actualDate: e.target.value }) }} /></label>}</>}
            {role === 'student' && <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" disabled={busy} checked={Boolean(topic.revised)} onChange={e => void changeTopic({ ...topic, revised: e.target.checked })} className="h-5 w-5 accent-[#637bbe]" />I have revised this topic</label>}
          </div>)}</section>
        })}
      </article>
    })}</div>{!visible.length && <p className={card}>No subjects match this filter.</p>}
  </section>
}
function Meter({ value, total }: { value: number; total: number }) {
  return <div role="progressbar" aria-label="Completion percentage" aria-valuemin={0} aria-valuemax={100} aria-valuenow={total ? Math.round(value / total * 100) : 0} className="mt-3 h-2 overflow-hidden rounded bg-[#e7edff]"><div className="h-full rounded bg-[#637bbe]" style={{ width: `${total ? value / total * 100 : 0}%` }} /></div>
}
