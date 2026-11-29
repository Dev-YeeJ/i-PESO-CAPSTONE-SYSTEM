import { useCallback, useState } from 'react'
import ReportPreviewDialog from '@/components/reports/ReportPreviewDialog'

/**
 * For pages whose buttons are plain config (e.g. PageHeader actions): call
 * openPreview({ title, filename, load }) and render previewDialog once.
 */
export function useReportPreview() {
  const [preview, setPreview] = useState(null)
  const openPreview = useCallback((next) => setPreview({ ...next, opened: Date.now() }), [])

  const previewDialog = (
    <ReportPreviewDialog
      key={preview?.opened ?? 'closed'}
      open={Boolean(preview)}
      title={preview?.title ?? ''}
      filename={preview?.filename ?? ''}
      load={preview?.load ?? null}
      onClose={() => setPreview(null)}
    />
  )

  return { openPreview, previewDialog }
}
