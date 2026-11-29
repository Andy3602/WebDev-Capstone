import axios from 'axios'

export type Role = 'student' | 'teacher' | 'hod'
export type User = { id: string; name: string; email: string; role: Role }
export type Topic = { id: string; title: string; completed: boolean; unitId?: string; plannedDate?: string; actualDate?: string; revised?: boolean }
export type Unit = { id: string; title: string }
export type Subject = { id: string; name: string; teacherId: string; units?: Unit[]; topics: Topic[] }
export type Announcement = { id: string; title: string; body: string }
export type Records = { subjects: Subject[]; announcements: Announcement[]; users: User[] }

const env = (import.meta as unknown as { env: Record<string, string | undefined> }).env
export const backendURL = env.VITE_API_BASE_URL || '/api'
export const api = axios.create({ baseURL: backendURL, timeout: 15000, withCredentials: true })
let token: string | null = null
export function setToken(value: string | null) { token = value }
api.interceptors.request.use(config => { if (token) config.headers.Authorization = `Bearer ${token}`; return config })
api.interceptors.response.use(response => response, error => { if (error.response?.status === 401) window.dispatchEvent(new Event('auth:expired')); return Promise.reject(error) })

const idOf = (value: any) => String(value?._id ?? value?.id ?? value ?? '')
const roleOf = (value: string): Role => value?.toLowerCase() as Role
const normalizeUser = (value: any): User => ({ id: idOf(value), name: value.name, email: value.email, role: roleOf(value.role) })
const toDate = (value: any) => value ? String(value).slice(0, 10) : undefined

function mapSubject(value: any, revisedIds: string[] = []): Subject {
  const units: Unit[] = (value.units || []).map((unit: any) => ({ id: idOf(unit), title: unit.name || unit.title || 'Untitled unit' }))
  const topics: Topic[] = (value.units || []).flatMap((unit: any) => (unit.topics || []).map((topic: any) => ({
    id: idOf(topic), title: topic.name || topic.title || 'Untitled topic', unitId: idOf(unit),
    completed: Boolean(topic.isCovered ?? topic.completed), plannedDate: toDate(topic.plannedDate), actualDate: toDate(topic.actualDate), revised: revisedIds.includes(idOf(topic)),
  })))
  return { id: idOf(value), name: value.subjectName || value.name || 'Untitled subject', teacherId: idOf(value.assignedTeacher), units, topics }
}

function subjectPayload(subject: Subject) {
  return {
    subjectName: subject.name,
    subjectCode: (subject as Subject & { code?: string }).code || subject.name.slice(0, 6).toUpperCase(),
    semester: (subject as Subject & { semester?: string }).semester || 'Current semester',
    assignedTeacher: subject.teacherId || undefined,
    units: (subject.units || []).map(unit => ({ name: unit.title, topics: subject.topics.filter(topic => topic.unitId === unit.id).map(topic => ({ name: topic.title, plannedDate: topic.plannedDate, actualDate: topic.actualDate, isCovered: topic.completed })) })),
  }
}

export const service = {
  login: async (email: string, password: string) => { const result = (await api.post<{ user: any; token: string }>('/auth/login', { email, password })).data; return { user: normalizeUser(result.user), accessToken: result.token } }, register: async (name: string, email: string, password: string) => { const result = (await api.post<{ user: any; token: string }>('/auth/register', { name, email, password })).data; return { user: normalizeUser(result.user), accessToken: result.token } },
  me: async () => normalizeUser((await api.get<{ user: any }>('/auth/profile')).data.user),
  logout: () => api.post('/auth/logout'),
  records: async () => {
    const raw = (await api.get<any[]>('/subjects')).data
    const subjects = await Promise.all(raw.map(async item => { let revised: string[] = []; try { revised = ((await api.get<{ revisedTopics?: string[] }>(`/progress/${idOf(item)}`)).data.revisedTopics || []).map(String) } catch {} return mapSubject(item, revised) }))
    let me: User | null = null; try { me = await service.me() } catch {}
    let users: User[] = me ? [me] : []
    if (me?.role === 'hod') { try { users = (await api.get<any[]>('/users')).data.map(normalizeUser) } catch {} }
    return { subjects, announcements: [], users } as Records
  },
  profile: async (name: string) => normalizeUser((await api.patch<{ user: any }>('/auth/profile', { name })).data.user),
  saveSubject: (subject: Subject) => api.put(`/subjects/${subject.id}`, subjectPayload(subject)),
  createSubject: async (subject: Subject) => { const created = (await api.post('/subjects', subjectPayload(subject))).data; subject.id = idOf(created); return created },
  deleteSubject: (id: string) => api.delete(`/subjects/${id}`),
  progress: (subjectId: string, topic: Topic) => api.patch(`/topics/${topic.id}/cover`, { isCovered: topic.completed, actualDate: topic.completed ? (topic.actualDate || new Date().toISOString()) : null, subjectId }),
  revision: async (subjectId: string, topic: Topic) => { const current = (await api.get<{ revisedTopics?: string[] }>(`/progress/${subjectId}`)).data.revisedTopics || []; const next = topic.revised ? [...new Set([...current.map(String), topic.id])] : current.filter(id => String(id) !== topic.id); return api.patch(`/progress/${subjectId}/revise`, { revisedTopics: next }) },
  announce: async (_item: Announcement) => Promise.resolve(),
  addUser: async (_user: User) => Promise.resolve(),
  deleteUser: async (_id: string) => Promise.resolve(),
}
