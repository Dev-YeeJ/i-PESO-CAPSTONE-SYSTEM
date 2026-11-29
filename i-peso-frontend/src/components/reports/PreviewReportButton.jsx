import { Eye } from 'lucide-react'
import { Button } from '@/components/ui'
import { useReportPreview } from '@/hooks/useReportPreview'

/** "Preview" beside an export button: shows the exact file before it is saved. */
export default function PreviewReportButton({ title, filename, load, label = 'Preview', size, variant = 'outline', className }) {
  const { openPreview, previewDialog } = useReportPreview()

  return (
    <>
      <Button type="button" size={size} variant={variant} icon={Eye} className={className} onClick={() => openPreview({ title, filename, load })}>
        {label}
      </Button>
      {previewDialog}
    </>
  )
}
