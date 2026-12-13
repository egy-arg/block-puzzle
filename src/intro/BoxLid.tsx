import { LidMark } from '../components/LidMark'
import { motion, useAnimationControls } from 'motion/react'
import { useRef, useState } from 'react'
import { IconMove } from '../icons'
import { haptic } from '../feel/haptics'
import { play } from '../feel/sound'
import { GAME_NAME } from '../components/Wordmark'

/**
 * The board starts inside a closed box. Slide the lid off in any direction, flick it,
 * or tap it to lift it off. A short drag springs back onto the box.
 */
export function BoxLid({ onOpen }: { onOpen: () => void }) {
  const controls = useAnimationControls()
  const ref = useRef<HTMLDivElement>(null)
  const [gone, setGone] = useState(false)
  const opening = useRef(false)

  /** Sends the lid off the table along (dx, dy); with no direction it lifts straight up. */
  const open = async (dx = 0, dy = -1) => {
    if (opening.current) return
    opening.current = true
    play('pick')
    haptic('thud')
    const el = ref.current
    const w = el?.offsetWidth ?? 400
    const h = el?.offsetHeight ?? 400
    const len = Math.hypot(dx, dy) || 1
    const lifted = dx === 0 && dy === -1
    await controls.start({
      x: (dx / len) * w * 1.4,
      y: (dy / len) * h * 1.4,
      rotate: (dx / len) * 6,
      scale: lifted ? 1.06 : 1,
      opacity: lifted ? 0 : 1,
      transition: { type: 'spring', stiffness: 240, damping: 32 },
    })
    setGone(true)
    play('lock')
    onOpen()
  }

  if (gone) return null
  return (
    <motion.div
      ref={ref}
      className="box-lid"
      drag
      dragConstraints={{ top: 0, left: 0, right: 0, bottom: 0 }}
      dragElastic={0.85}
      animate={controls}
      onDragEnd={(_, info) => {
        const w = ref.current?.offsetWidth ?? 400
        const dist = Math.hypot(info.offset.x, info.offset.y)
        const speed = Math.hypot(info.velocity.x, info.velocity.y)
        if (dist > w / 3) void open(info.offset.x, info.offset.y)
        else if (speed > 700) void open(info.velocity.x, info.velocity.y)
      }}
      onTap={() => void open()}
      role="button"
      aria-label="Open the box"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          void open()
        }
      }}
    >
      <div className="box-lid-stamp">
        <span className="lid-lockup">
          <LidMark />
          <span className="box-lid-name">{GAME_NAME}</span>
        </span>
        <span className="box-lid-tagline">Think inside the box</span>
      </div>
      <span className="box-lid-hint">
        <IconMove /> Slide the lid off
      </span>
    </motion.div>
  )
}
