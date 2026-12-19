import { useEffect, useRef, useState } from 'react'
import { loadAttachment } from '../lib/attachments'
import type { UploadedAttachment } from '../types'
import { PptxRenderer } from 'pptx-browser'

export default function AttachmentViewer({ attachment }: { attachment: UploadedAttachment }) {
  const [file, setFile] = useState<File | null>(null)
  const [missing, setMissing] = useState(false)
  const [error, setError] = useState('')
  const [slide, setSlide] = useState(0)
  const [slideCount, setSlideCount] = useState(0)
  const [fileUrl, setFileUrl] = useState<string | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<PptxRenderer | null>(null)
  const pdfUrl = useRef<string | null>(null)

  useEffect(() => {
    let active = true
    loadAttachment(attachment.id).then(value => {
      if (!active) return
      if (!value) setMissing(true)
      else setFile(value)
    }).catch(() => active && setMissing(true))
    return () => { active = false; if (pdfUrl.current) URL.revokeObjectURL(pdfUrl.current); rendererRef.current?.destroy() }
  }, [attachment.id])

  useEffect(() => {
    if (!file) return
    if (attachment.name.toLowerCase().endsWith('.pdf')) {
      const url = URL.createObjectURL(file)
      pdfUrl.current = url
      setFileUrl(url)
      return () => { URL.revokeObjectURL(url); pdfUrl.current = null; setFileUrl(null) }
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
    return () => { active = false; rendererRef.current?.destroy(); rendererRef.current = null }
  }, [file, attachment.name])

  const goTo = async (next: number) => {
    const renderer = rendererRef.current
    if (!renderer || !canvasRef.current || next < 0 || next >= slideCount) return
    try { await renderer.renderSlide(next, canvasRef.current, 1280); setSlide(next) }
    catch { setError('This slide could not be rendered. Download the original file to view it in PowerPoint.') }
  }

  return <section className="attachment-viewer">
    <div className="attachment-heading"><b>{attachment.name}</b><span>{(attachment.size / 1024 / 1024).toFixed(1)} MB</span></div>
    {missing ? <p className="muted">This file is stored on the trainer's device and is not included in this participant link. Ask the trainer for a shared file URL.</p>
      : !file ? <p>Loading attachment…</p>
      : attachment.name.toLowerCase().endsWith('.pdf')
        ? <iframe className="pdf-frame" src={fileUrl ?? undefined} title={attachment.name} />
        : <><canvas ref={canvasRef} className="pptx-canvas" /><div className="slide-controls"><button className="secondary" disabled={slide===0} onClick={()=>goTo(slide-1)}>Previous</button><span>Slide {slide+1} of {slideCount || '…'}</span><button className="secondary" disabled={slide>=slideCount-1} onClick={()=>goTo(slide+1)}>Next</button></div>{error&&<p className="muted">{error}</p>}</>}
    {file&&<a className="text-link" href={fileUrl ?? undefined} download={file.name}>Download original file</a>}
  </section>
}
