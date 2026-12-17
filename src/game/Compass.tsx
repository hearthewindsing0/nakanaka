import { useEffect } from 'react'
import { toast } from '../ui'
import { clearGuide, GUIDE_MS, GUIDE_REACHED, useGuide } from './tips'

/** Watches for getting where someone pointed you (or the pointer going
 *  stale), and says so. */
export function GuideWatch({ focus }: { focus: { current: { x: number; y: number } } }) {
  const guide = useGuide((g) => g.guide)
  useEffect(() => {
    if (!guide) return
    const timer = window.setInterval(() => {
      const f = focus.current
      if (Math.hypot(guide.x - f.x, guide.y - f.y) < GUIDE_REACHED) {
        clearGuide()
        toast({ kind: 'celebrate', title: `${guide.ja}に着きました`, body: `You found ${guide.en}, the place ${guide.by} told you about.`, duration: 6000 })
      } else if (Date.now() - guide.at > GUIDE_MS) clearGuide()
    }, 500)
    return () => window.clearInterval(timer)
  }, [guide, focus])
  return null
}
