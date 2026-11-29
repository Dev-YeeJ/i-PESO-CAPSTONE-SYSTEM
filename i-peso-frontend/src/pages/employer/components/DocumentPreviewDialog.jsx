import { useEffect, useState } from 'react'
import { ExternalLink, FileWarning, Loader2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import * as employerService from '@/services/employerService'

/**
 * Shows an uploaded requirement (the employer's own file) so they can check it before
 * submitting. The file sits behind an authenticated route, so it's fetched as a blob;
 * the blob URL is released when the dialog closes.
 */
export default function DocumentPreviewDialog({ open, documentType, label, fileName, onClose }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[92vh] max-w-3xl flex-col">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription className="truncate">{fileName}</DialogDescription>
        </DialogHeader>
        {/* Mounted per opening, so every view starts fresh and cleans up on close. */}
        {open && <PreviewBody documentType={documentType} label={label} />}
      </DialogContent>
    </Dialog>
  )
}

function PreviewBody({ documentType, label }) {
  const [file, setFile] = useState({ status: 'loading', url: null, type: '' })

  useEffect(() => {
    let active = true
    let url = null
    employerService.viewDocument(documentType)
      .then((blob) => {
        url = URL.createObjectURL(blob)
        if (active) setFile({ status: 'ready', url, type: blob.type })
      })
      .catch(() => { if (active) setFile({ status: 'error', url: null, type: '' }) })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [documentType])

  return (
    <>
      <div className="flex min-h-[50vh] flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {file.status === 'loading' && (
          <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Opening file…</p>
        )}
        {file.status === 'error' && (
          <p className="flex items-center gap-2 text-sm font-semibold text-red-700"><FileWarning className="h-4 w-4" aria-hidden /> We couldn&apos;t open this file.</p>
        )}
        {file.status === 'ready' && (file.type === 'application/pdf'
          ? <iframe src={file.url} title={`${label} preview`} className="h-[70vh] w-full bg-white" />
          : <img src={file.url} alt={label} className="max-h-[70vh] max-w-full object-contain" />)}
      </div>

      {file.status === 'ready' && (
        <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 self-end text-sm font-semibold text-brand-navy underline-offset-2 hover:underline">
          Open in new tab <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      )}
    </>
  )
}
