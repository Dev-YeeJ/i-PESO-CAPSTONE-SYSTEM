import { useEffect, useState } from 'react'
import { Download, FileWarning, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { parseCsv } from '@/utils/parseCsv'

const MAX_ROWS = 200

const kindOf = (blob, filename = '') => {
  const name = filename.toLowerCase()
  if (blob.type === 'application/pdf' || name.endsWith('.pdf')) return 'pdf'
  if (['text/csv', 'application/vnd.ms-excel', 'text/plain'].includes(blob.type) || name.endsWith('.csv')) return 'csv'
  return 'other'
}

const readText = (blob) => (typeof blob.text === 'function'
  ? blob.text()
  : new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = reject
    reader.readAsText(blob)
  }))

/**
 * Shows a report exactly as it would download — `load` is the page's own export call —
 * so the admin can check it first. Download saves that same file; nothing is fetched twice.
 */
export default function ReportPreviewDialog({ open, title, filename, load, onClose }) {
  const [attempt, setAttempt] = useState(0)

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[92vh] max-w-5xl flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="truncate">Preview of {filename}</DialogDescription>
        </DialogHeader>
        {/* A fresh body per opening (and per retry) loads the report anew and cleans up on close. */}
        {open && <PreviewBody key={attempt} title={title} filename={filename} load={load} onRetry={() => setAttempt((value) => value + 1)} />}
      </DialogContent>
    </Dialog>
  )
}

function PreviewBody({ title, filename, load, onRetry }) {
  const [state, setState] = useState({ status: 'loading' })

  useEffect(() => {
    let active = true
    let url = null
    Promise.resolve()
      .then(load)
      .then(async (blob) => {
        const kind = kindOf(blob, filename)
        url = URL.createObjectURL(blob)
        const rows = kind === 'csv' ? parseCsv(await readText(blob)) : null
        if (active) setState({ status: 'ready', blob, url, kind, rows })
      })
      .catch(() => { if (active) setState({ status: 'error' }) })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [load, filename])

  const download = () => {
    const link = document.createElement('a')
    link.href = state.url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return (
    <>
      <div className="flex min-h-[55vh] flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        {state.status === 'loading' && (
          <p className="m-auto flex items-center gap-2 text-sm text-slate-600"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Preparing preview…</p>
        )}
        {state.status === 'error' && (
          <div className="m-auto text-center">
            <p className="flex items-center justify-center gap-2 text-sm font-semibold text-red-700"><FileWarning className="h-4 w-4" aria-hidden /> We couldn&apos;t prepare this report.</p>
            <Button size="sm" variant="outline" icon={RotateCcw} className="mt-3" onClick={onRetry}>Try again</Button>
          </div>
        )}
        {state.status === 'ready' && state.kind === 'pdf' && (
          <iframe src={state.url} title={`${title} preview`} className="h-[70vh] w-full flex-1 bg-white" />
        )}
        {state.status === 'ready' && state.kind === 'csv' && <CsvTable rows={state.rows} />}
        {state.status === 'ready' && state.kind === 'other' && (
          <p className="m-auto text-sm text-slate-600">Preview isn&apos;t available for this file type.</p>
        )}
      </div>

      <div className="flex justify-end">
        <Button variant="navy" icon={Download} disabled={state.status !== 'ready'} onClick={download}>Download</Button>
      </div>
    </>
  )
}

function CsvTable({ rows }) {
  const [header = [], ...body] = rows
  const shown = body.slice(0, MAX_ROWS)

  if (!header.length) return <p className="m-auto text-sm text-slate-600">This report has no rows.</p>

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto bg-white">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 bg-slate-100 text-slate-700">
            <tr>{header.map((cell, index) => <th key={index} className="whitespace-nowrap border-b border-slate-200 px-3 py-2 font-semibold">{cell}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {shown.map((row, rowIndex) => (
              <tr key={rowIndex}>{header.map((_, cellIndex) => <td key={cellIndex} className="max-w-xs whitespace-pre-wrap break-words px-3 py-1.5 align-top">{row[cellIndex] ?? ''}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-slate-200 px-3 py-1.5 text-[11px] text-slate-500">
        {body.length > MAX_ROWS ? `Showing ${MAX_ROWS} of ${body.length} rows` : `${body.length} ${body.length === 1 ? 'row' : 'rows'}`}
      </p>
    </div>
  )
}
