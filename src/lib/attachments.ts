import type { UploadedAttachment } from '../types'

const DB_NAME = 'training-hub-files'
const STORE = 'attachments'
const API_BASE = '/api'
const HEALTH_TIMEOUT_MS = 3500

/** Metadata returned by the Python file-processing service. */
export type PythonAttachmentMeta = {
  id: string; name: string; type: string; size: number
  processed_by: 'python'; processor: string
  slide_count: number; slide_titles: string[]; slide_notes: string[]
  slide_image_urls: string[]; download_url: string
}

/** Probe the optional Python backend once per page load; false = not running, use local fallback. */
export function pythonBackendAvailable(): Promise<boolean> {
  if (!pythonBackendAvailable.cached) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS)
    pythonBackendAvailable.cached = fetch(`${API_BASE}/health`, { signal: controller.signal })
      .then(response => { clearTimeout(timer); return response.ok })
      .catch(() => false)
  }
  return pythonBackendAvailable.cached
}
pythonBackendAvailable.cached = null as Promise<boolean> | null

/** Upload a file to the Python service: python-pptx + LibreOffice + PyMuPDF process it into slide images. */
export async function saveAttachmentViaPython(file: File): Promise<UploadedAttachment> {
  const body = new FormData()
  body.append('file', file, file.name)
  const response = await fetch(`${API_BASE}/attachments`, { method: 'POST', body })
  if (!response.ok) {
    let detail = `Upload failed (${response.status})`
    try { const payload = await response.json(); if (payload?.detail) detail = payload.detail } catch { /* keep default */ }
    throw new Error(detail)
  }
  const meta = await response.json() as PythonAttachmentMeta
  return {
    id: meta.id, name: meta.name, type: meta.type, size: meta.size,
    processed_by: 'python',
    slide_count: meta.slide_count,
    slide_titles: meta.slide_titles,
    slide_notes: meta.slide_notes
  }
}

/** Fetch stored metadata for a Python-processed attachment (used on participant links). */
export async function loadPythonAttachmentMeta(id: string): Promise<PythonAttachmentMeta | null> {
  try {
    const response = await fetch(`${API_BASE}/attachments/${id}`)
    if (!response.ok) return null
    return await response.json() as PythonAttachmentMeta
  } catch { return null }
}

export const slideImageUrl = (id: string, slide: number): string => `${API_BASE}/attachments/${id}/slides/${slide}`
export const attachmentDownloadUrl = (id: string): string => `${API_BASE}/attachments/${id}/original`

export async function deleteAttachmentViaPython(id: string): Promise<void> {
  try { await fetch(`${API_BASE}/attachments/${id}`, { method: 'DELETE' }) } catch { /* local record is removed regardless */ }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveAttachment(file: File): Promise<UploadedAttachment> {
  const item: UploadedAttachment = { id: crypto.randomUUID(), name: file.name, type: file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.presentationml.presentation'), size: file.size, processed_by: 'browser' }
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ ...item, blob: file })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
  return item
}

export async function loadAttachment(id: string): Promise<File | null> {
  const db = await openDb()
  const item = await new Promise<any>((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).get(id)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  db.close()
  return item?.blob ? new File([item.blob], item.name, { type: item.type }) : null
}

export async function deleteAttachment(id: string): Promise<void> {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}
