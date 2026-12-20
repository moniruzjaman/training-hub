import { useEffect, useRef, useState } from 'react'
import { loadAttachment, loadPythonAttachmentMeta, slideImageUrl, attachmentDownloadUrl, type PythonAttachmentMeta } from '../lib/attachments'
import { formatFileSize } from '../lib/format'
import type { UploadedAttachment } from '../types'
import { PptxRenderer } from 'pptx-browser'

const isPdf = (name: string) => name.toLowerCase().endsWith('.pdf')

/** Slide viewer for files processed by the Python service: renders the server-generated
 *  slide images (python-pptx + LibreOffice + PyMuPDF) and works on participant links too. */
function PythonSlides({ attachment }: { attachment: UploadedAttachment }) {
  const [meta, setMeta] = useState<PythonAttachmentMeta | null>(
    attachment.slide_count ? {
      id: attachment.id, name: attachment.name, type: attachment.type, size: attachment.size,
      processed_by: 'python', processor: 'python backend',
      slide_count: attachment.slide_count,
      slide_titles: attachment.slide_titles ?? [],
      slide_notes: attachment.slide_notes ?? [],
      slide_image_urls: [], download_url: attachmentDownloadUrl(attachment.id)
    } : null
  )
  const [unreachable, setUnreachable] = useState(false)
  const [slide, setSlide] = useState(0)

  useEffect(() => {
    if (meta) return
    let active = true
    loadPythonAttachmentMeta(attachment.id).then(value => {
      if (!active) return
      if (value) setMeta(value)
      else setUnreachable(true)
    })
    return () => { active = false }
  }, [attachment.id, meta])

  if (unreachable) return <div className="python-slide-view">
    <p className="muted">This file was processed by the Python file service, which is not reachable right now. Start it with the instructions in <code>server/README.md</code>, or ask the trainer for a shared file URL.</p>
  </div>
  if (!meta) return <div className="python-slide-view"><p>Loading processed slides…</p></div>

  const total = meta.slide_count
  const title = meta.slide_titles[slide] || ''
  const notes = meta.slide_notes[slide] || ''
  return <div className="python-slide-view">
    <div className="processing-badge" title="Slides were converted server-side with python-pptx, LibreOffice and PyMuPDF">⚙ Processed by Python service</div>
    {isPdf(attachment.name)
      ? <iframe className="pdf-frame" src={attachmentDownloadUrl(attachment.id)} title={attachment.name} />
      : <>
          <img className="slide-image" src={slideImageUrl(attachment.id, slide + 1)} alt={`Slide ${slide + 1} of ${total}${title ? `: ${title}` : ''}`} />
          <div className="slide-controls">
            <button className="secondary" disabled={slide === 0} onClick={() => setSlide(s => Math.max(0, s - 1))}>Previous</button>
            <span>Slide {slide + 1} of {total}</span>
            <button className="secondary" disabled={slide >= total - 1} onClick={() => setSlide(s => Math.min(total - 1, s + 1))}>Next</button>
          </div>
          {title && <p className="slide-title"><b>{title}</b></p>}
          {notes && <p className="slide-notes"><b>Trainer notes:</b> {notes}</p>}
        </>}
    <a className="text-link" href={attachmentDownloadUrl(attachment.id)} download={attachment.name}>Download original file</a>
  </div>
}

/** Legacy fully-local viewer for files stored in this browser's IndexedDB (no backend involved). */
function LocalAttachment({ attachment }: { attachment: UploadedAttachment }) {
  const [file, setFile] = useState<File | null>(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const [slide, setSlide] = useState(0)
  const [slideCount, setSlideCount] = useState(0)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<PptxRenderer | null>(null)

  useEffect(() => {
    let active = true
    loadAttachment(attachment.id).then(value => {
      if (!active) return
      if (!value) setMissing(true)
      else setFile(value)
    }).catch(() => active && setMissing(true))
    return () => { active = false; if (fileUrl) URL.revokeObjectURL(fileUrl); rendererRef.current?.destroy() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachment.id])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setFileUrl(url)
    if (isPdf(attachment.name)) {
      return () => { URL.revokeObjectURL(url); setFileUrl(null) }
    }
    let active = true
    const render = async () => {
      try {
        const renderer = new PptxRenderer()
        rendererRef.current = renderer
        await renderer.load(file)
        if (!active) { renderer.destroy(); return }
        setSlideCount(renderer.slideCount)
        await renderer.renderSlide(0, canvasRef.current!, 1280)
      } catch (e) { setError(e instanceof Error ? e.message : 'Could not render this PowerPoint file.') }
    }
    render()
    return () => { active = false; rendererRef.current?.destroy(); rendererRef.current = null; URL.revokeObjectURL(url); setFileUrl(null) }
  }, [file, attachment.name])

  const goTo = async (next: number) => {
    const renderer = rendererRef.current
    if (!renderer || !canvasRef.current || next < 0 || next >= slideCount) return
    try { await renderer.renderSlide(next, canvasRef.current, 1280); setSlide(next) }
    catch { setError('This slide could not be rendered. Download the original file to view it in PowerPoint.') }
  }

  return <>
    {missing ? <p className="muted">This file is stored on the trainer's device and is not included in this participant link. Ask the trainer for a shared file URL.</p>
      : !file ? <p>Loading attachment…</p>
      : isPdf(attachment.name)
        ? <iframe className="pdf-frame" src={fileUrl ?? undefined} title={attachment.name} />
        : <><canvas ref={canvasRef} className="pptx-canvas" /><div className="slide-controls"><button className="secondary" disabled={slide===0} onClick={()=>goTo(slide-1)}>Previous</button><span>Slide {slide+1} of {slideCount || '…'}</span><button className="secondary" disabled={slide>=slideCount-1} onClick={()=>goTo(slide+1)}>Next</button></div>{error&&<p className="muted">{error}</p>}</>}
    {file&&<a className="text-link" href={fileUrl ?? undefined} download={file.name}>Download original file</a>}
  </>
}

export default function AttachmentViewer({ attachment }: { attachment: UploadedAttachment }) {
  return <section className="attachment-viewer">
    <div className="attachment-heading"><b>{attachment.name}</b><span>{formatFileSize(attachment.size)}</span></div>
    {attachment.processed_by === 'python'
      ? <PythonSlides attachment={attachment} />
      : <LocalAttachment attachment={attachment} />}
  </section>
}
