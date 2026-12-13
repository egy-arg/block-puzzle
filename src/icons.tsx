import type { ComponentProps, ComponentType } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FlipH,
  HelpCircle,
  Lightbulb,
  Logout,
  Hand,
  Pause,
  Play,
  Redo,
  RotateRight,
  Share,
  Trophy,
  Undo,
  VolumeHigh,
  VolumeSlash,
} from 'reicon-react'
// Reicon has no pointing hand, so this one stays from Phosphor (react-icons), the previous set.
import { PiHandPointingFill } from 'react-icons/pi'

/**
 * The app's icons, from Reicon (reicon.dev). Every icon is named for what it does here, sized
 * to the text around it (1em) like the old set, and drawn a little heavier than Reicon's default
 * stroke so it holds up next to the bold type.
 */
type Props = Omit<ComponentProps<typeof Pause>, 'ref'>
type Weight = 'Outline' | 'Filled'

const STROKE = 2

function make(Icon: ComponentType<Props>, weight: Weight = 'Outline') {
  const Wrapped = (props: Props) => <Icon size="1em" weight={weight} strokeWidth={STROKE} aria-hidden {...props} />
  return Wrapped
}

export const IconPause = make(Pause, 'Filled')
export const IconPlay = make(Play)
export const IconHint = make(Lightbulb, 'Filled')
export const IconUndo = make(Undo)
export const IconRedo = make(Redo)
export const IconRotate = make(RotateRight)
export const IconFlip = make(FlipH)
export const IconCopy = make(Copy)
export const IconCheck = make(Check)
export const IconTrophyFilled = make(Trophy, 'Filled')
export const IconSoundOn = make(VolumeHigh)
export const IconSoundOff = make(VolumeSlash)
export const IconHelp = make(HelpCircle)
export const IconQuit = make(Logout)
export const IconHand = (props: ComponentProps<typeof PiHandPointingFill>) => <PiHandPointingFill aria-hidden {...props} />
/** Slide the lid off: an open hand, as in grab it. */
export const IconMove = make(Hand)
export const IconArrowRight = make(ArrowRight)
export const IconPrev = make(ChevronLeft)
export const IconNext = make(ChevronRight)
export const IconShare = make(Share)
