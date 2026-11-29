import axios from 'axios'

export type Role = 'student' | 'teacher' | 'hod'
export type User = { id: string; name: string; email: string; role: Role }
export type Topic = { id: string; title: string; completed: boolean; unitId?: string; plannedDate?: string; actualDate?: string; revised?: boolean }
export type Unit = { id: string; title: string }
export type Subject = { id: string; name: string; teacherId: string; units?: Unit[]; topics: Topic[] }
export type Announcement = { id: string; title: string; body: string }
export type Records = { subjects: Subject[]; announcements: Announcement[]; users: User[] }
export const backendURL = (import.meta as unknown as { env: Record<string, string> }).env.VITE_API_BASE_URL
export const api = axios.create({ baseURL: backendURL || '/api', timeout: 15000, withCredentials: true })
let token: string | null = null
export function setToken(value: string | null) { token = value }
api.interceptors.request.use(config => {
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401) window.dispatchEvent(new Event('auth:expired'))
  return Promise.reject(error)
})
export const service = {
  login: async (email: string, password: string) => (await api.post<{ user: User; accessToken: string }>('/auth/login', { email, password })).data,
  me: async () => (await api.get<User>('/auth/me')).data,
  logout: () => api.post('/auth/logout'),
  records: async () => (await api.get<Records>('/dashboard')).data,
  profile: async (name: string) => (await api.patch<User>('/users/me', { name })).data,
  saveSubject: (subject: Subject) => api.put(`/subjects/${subject.id}`, subject),
  createSubject: (subject: Subject) => api.post('/subjects', subject),
  deleteSubject: (id: string) => api.delete(`/subjects/${id}`),
  progress: (subjectId: string, topic: Topic) => api.patch(`/subjects/${subjectId}/topics/${topic.id}/progress`, { completed: topic.completed, actualDate: topic.actualDate || null }),
  revision: (subjectId: string, topic: Topic) => api.patch(`/subjects/${subjectId}/topics/${topic.id}/revision`, { revised: Boolean(topic.revised) }),
  announce: (item: Announcement) => api.post('/announcements', item),
  addUser: (user: User) => api.post('/users', user),
  deleteUser: (id: string) => api.delete(`/users/${id}`),
}
