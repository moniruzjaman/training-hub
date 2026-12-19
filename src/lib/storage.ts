import type { TrainingSession } from '../types'
const KEY = 'training-hub:sessions:v1'
export function loadSessions(): TrainingSession[] {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]') as TrainingSession[] } catch { return [] }
}
export function saveSessions(items: TrainingSession[]) { localStorage.setItem(KEY, JSON.stringify(items)) }
export function exportSessions(items: TrainingSession[]) {
  const blob = new Blob([JSON.stringify({ schema: 1, exported_at: new Date().toISOString(), sessions: items }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob); const a = document.createElement('a')
  a.href = url; a.download = 'training-hub-sessions.json'; a.click(); URL.revokeObjectURL(url)
}
export async function importSessions(file: File): Promise<TrainingSession[]> {
  const parsed = JSON.parse(await file.text()) as { sessions?: TrainingSession[] }
  if (!Array.isArray(parsed.sessions)) throw new Error('Invalid session backup file')
  return parsed.sessions
}
