import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, X } from 'lucide-react'
import { BottomNav, type Tab } from './components/BottomNav'
import { PlanView } from './components/PlanView'
import { ProgressView } from './components/ProgressView'
import { SessionSheet } from './components/SessionSheet'
import { SettingsView } from './components/SettingsView'
import { TodayView } from './components/TodayView'
import { SESSION_BY_ID } from './lib/plan'
import { useDiary, useToday } from './lib/useDiary'

export default function App() {
  const diary = useDiary()
  const today = useToday()
  const [tab, setTab] = useState<Tab>('today')
  const [openId, setOpenId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [ftpFocus, setFtpFocus] = useState(false)

  const showToast = useCallback((msg: string) => setToast(msg), [])
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 2200)
    return () => window.clearTimeout(t)
  }, [toast])

  const changeTab = (t: Tab) => { setTab(t); setFtpFocus(false); window.scrollTo({ top: 0 }) }
  const closeSheet = useCallback(() => setOpenId(null), [])

  return (
    <>
      <div className="nav-pad mx-auto min-h-screen w-full max-w-lg overflow-x-hidden">
        {diary.error && (
          <div role="alert" className="pt-safe sticky top-0 z-20 flex items-start gap-2 bg-amber-soft p-3 text-sm text-amber-ink">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div className="flex-1">
              <p>{diary.error}</p>
              {diary.blocked && (
                <button type="button" onClick={() => diary.downloadRescue()} className="mt-2 min-h-[40px] rounded-xl bg-white px-3 text-sm font-semibold text-forest">
                  Download the saved copy
                </button>
              )}
            </div>
            <button type="button" aria-label="Dismiss" onClick={() => diary.setError(undefined)} className="-m-2 p-2"><X size={18} /></button>
          </div>
        )}
        <main>
          {tab === 'today' && (
            <TodayView diary={diary} today={today} onOpen={setOpenId} onGoPlan={() => changeTab('plan')}
              onEditFtp={() => { setFtpFocus(true); changeTab('settings'); setFtpFocus(true) }} />
          )}
          {tab === 'plan' && <PlanView diary={diary} today={today} onOpen={setOpenId} />}
          {tab === 'progress' && <ProgressView diary={diary} today={today} />}
          {tab === 'settings' && <SettingsView diary={diary} onToast={showToast} ftpFocus={ftpFocus} />}
        </main>
      </div>
      <BottomNav tab={tab} onChange={changeTab} />
      {openId && SESSION_BY_ID[openId] && <SessionSheet key={openId} id={openId} diary={diary} today={today} onClose={closeSheet} />}
      {toast && (
        <div role="status" className="anim-fade fixed inset-x-0 bottom-24 z-50 mx-auto w-fit max-w-[90%] rounded-full bg-forest px-5 py-3 text-sm font-semibold text-white shadow-soft">
          {toast}
        </div>
      )}
    </>
  )
}
