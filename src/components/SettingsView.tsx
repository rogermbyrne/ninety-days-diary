import { Download, HardDrive, Info, RotateCcw, Share, Upload, User, Zap } from 'lucide-react'
import { useRef, useState } from 'react'
import { allZones, formatWatts } from '../lib/zones'
import { completedActivityCount } from '../lib/stats'
import { exportPayload, isHomeScreenApp, validateData, type AppData } from '../lib/storage'
import type { Diary } from '../lib/useDiary'
import { ConfirmDialog } from './ConfirmDialog'
import { Card, SectionTitle } from './ui'

export function SettingsView({ diary, onToast, ftpFocus }: { diary: Diary; onToast: (msg: string) => void; ftpFocus?: boolean }) {
  const { data } = diary
  const [name, setName] = useState(data.displayName)
  const [ftp, setFtp] = useState(String(data.workingFtp))
  const [pendingImport, setPendingImport] = useState<AppData | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const completedCount = completedActivityCount(data)
  const homeScreen = isHomeScreenApp()
  const zones = allZones(data.workingFtp)

  const doExport = () => {
    try {
      const blob = new Blob([exportPayload(data)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      const d = new Date()
      a.href = url
      a.download = `ninety-days-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 2000)
      onToast('Backup file downloaded')
    } catch {
      onToast('Sorry, the export did not work on this device')
    }
  }

  const onFile = async (file: File | undefined) => {
    setImportError(null)
    if (!file) return
    try {
      if (file.size > 5_000_000) throw new Error('That file is too large to be a diary backup.')
      const text = await file.text()
      let json: unknown
      try { json = JSON.parse(text) } catch { throw new Error('That file is not a valid backup (it is not JSON).') }
      setPendingImport(validateData(json))
    } catch (e) {
      setImportError((e as Error).message)
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const saveFtp = () => {
    const n = Number(ftp)
    if (!Number.isFinite(n)) { onToast('Please enter a Working FTP in watts'); return }
    diary.setFtp(n)
    setFtp(String(Math.min(500, Math.max(80, Math.round(n)))))
    onToast('Working FTP saved. Watt targets updated.')
  }

  return (
    <div className="pt-safe px-4">
      <h1 className="pt-6 text-[1.7rem] font-extrabold text-forest">Settings</h1>

      <SectionTitle>Your name</SectionTitle>
      <Card className="p-4">
        <label htmlFor="name" className="flex items-center gap-2 text-sm font-semibold text-forest"><User size={16} /> Display name</label>
        <div className="mt-2 flex gap-2">
          <input id="name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper px-3" />
          <button type="button" onClick={() => { diary.setName(name.trim() || 'Roger'); onToast('Name saved') }}
            className="h-12 shrink-0 rounded-xl bg-forest px-5 font-semibold text-white">Save</button>
        </div>
      </Card>

      <SectionTitle>Working FTP</SectionTitle>
      <Card className={`p-4 ${ftpFocus ? 'ring-2 ring-leaf' : ''}`}>
        <label htmlFor="ftp" className="flex items-center gap-2 text-sm font-semibold text-forest"><Zap size={16} /> Working FTP (watts)</label>
        <p className="mt-1 text-sm text-ink/65">Default 240 W. Previous FTP was 295 W. Every ride target updates from this number.</p>
        <div className="mt-2 flex gap-2">
          <input id="ftp" inputMode="numeric" value={ftp} onChange={(e) => setFtp(e.target.value)}
            className="h-12 min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper px-3 text-lg font-bold" />
          <button type="button" onClick={saveFtp} className="h-12 shrink-0 rounded-xl bg-forest px-5 font-semibold text-white">Save</button>
        </div>
        <ul className="mt-3 space-y-1 text-sm text-ink/75">
          <li>Dec/Jan easy 50–65%: <strong>{formatWatts(zones.decJanEasy)}</strong></li>
          <li>Feb Z2 60–70%: <strong>{formatWatts(zones.febZ2)}</strong></li>
          <li>Feb Thursday tempo 75–80%: <strong>{formatWatts(zones.febTempo)}</strong></li>
          <li>Mar tempo 75–85%: <strong>{formatWatts(zones.marTempo)}</strong></li>
        </ul>
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card className="p-4">
        <div className="flex gap-3 rounded-2xl bg-sage/60 p-3 text-sm text-forest">
          <HardDrive className="mt-0.5 shrink-0" size={18} />
          <p>Your diary is saved automatically <strong>on this device, in this browser</strong>. It is not uploaded anywhere. Export a backup now and then.</p>
        </div>
        <p className="mt-3 text-sm text-ink/70">{completedCount} completed {completedCount === 1 ? 'activity' : 'activities'} saved{data.updatedAt ? `, last change ${new Date(data.updatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}` : ''}.</p>
        {!homeScreen && (
          <p className="mt-3 text-sm text-ink/70">This browser keeps its own copy. Open the diary from the home-screen icon so ticks stay in one place. Export and Import move a copy between them.</p>
        )}
        {diary.blocked && (
          <p className="mt-3 rounded-xl bg-amber-soft p-3 text-sm text-amber-ink">The saved diary could not be read, so changes are not being written over it. Download the saved copy from the message at the top, or import a backup.</p>
        )}
        <div className="mt-4 flex flex-col gap-2">
          <button type="button" onClick={doExport} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-forest font-semibold text-white">
            <Download size={18} /> Export backup (JSON)
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl font-semibold text-forest ring-1 ring-forest/25">
            <Upload size={18} /> Import backup
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          {importError && <p role="alert" className="rounded-xl bg-amber-soft p-3 text-sm font-medium text-amber-ink">{importError}</p>}
          <button type="button" onClick={() => setConfirmReset(true)} className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl font-semibold text-red-700 ring-1 ring-red-700/30">
            <RotateCcw size={18} /> Reset all data
          </button>
        </div>
      </Card>

      <SectionTitle>Put it on your home screen</SectionTitle>
      <Card className="p-4 text-sm text-ink/80">
        <p className="flex gap-2"><Share className="mt-0.5 shrink-0 text-leaf" size={18} /><span>In Safari, tap the <strong>Share</strong> button, then <strong>Add to Home Screen</strong>. The diary then opens full-screen like an app and works offline.</span></p>
        <p className="mt-2 flex gap-2"><Info className="mt-0.5 shrink-0 text-leaf" size={18} /><span>Always open it the same way so you see the same saved data.</span></p>
      </Card>

      <p className="mt-8 mb-4 text-center text-xs text-ink/50">90 Days · No ads, no tracking, no account.</p>

      {pendingImport && (
        <ConfirmDialog
          title="Replace your diary?"
          message={`This backup has ${completedActivityCount(pendingImport)} completed activities. Importing will replace everything currently saved on this device.`}
          confirmLabel="Yes, import backup"
          onConfirm={() => { diary.replaceAll(pendingImport); setName(pendingImport.displayName); setFtp(String(pendingImport.workingFtp)); setPendingImport(null); onToast('Backup imported') }}
          onCancel={() => setPendingImport(null)}
        />
      )}
      {confirmReset && (
        <ConfirmDialog
          title="Reset all data?"
          message="This deletes every completed session, review and setting on this device. Consider exporting a backup first. This cannot be undone."
          confirmLabel="Delete everything"
          danger
          onConfirm={() => { diary.reset(); setName('Roger'); setFtp('240'); setConfirmReset(false); onToast('All data reset') }}
          onCancel={() => setConfirmReset(false)}
        />
      )}
    </div>
  )
}
