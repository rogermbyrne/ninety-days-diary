export function ConfirmDialog({ title, message, confirmLabel, danger, onConfirm, onCancel }: {
  title: string
  message: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  return (
    <div className="anim-fade fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center" onClick={onCancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-lg rounded-3xl bg-white p-5 shadow-soft" onClick={(e) => e.stopPropagation()}>
        <h2 id="confirm-title" className="text-xl font-extrabold text-forest">{title}</h2>
        <p className="mt-2 text-sm text-ink/75">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={onCancel} className="min-h-[52px] rounded-2xl font-semibold text-forest ring-1 ring-forest/20">Cancel</button>
          <button type="button" onClick={onConfirm} className={`min-h-[52px] rounded-2xl font-semibold text-white ${danger ? 'bg-red-700' : 'bg-forest'}`}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  )
}
