import { sharedConfig } from 'solid-js'
import { createMotion } from 'solid-motionone'
import { MOTION } from './constants'
import { prefersReducedMotion } from './scroll'

/**
 * True while Solid hydrates server HTML. That page is already on screen, so it must not animate in; read this while
 * the component is being created, since hydration has finished by the time onMount runs.
 */
export const isHydrating = () => !!sharedConfig.context

/**
 * Fades the elements in and lifts them into place one after another, once. Call it from onMount on a page the client
 * rendered (a navigation, not a first load); it does nothing under reduced motion. Only opacity and transform move.
 */
export const enterInOrder = (elements: Element[]) => {
  if (prefersReducedMotion()) return
  elements.forEach((element, i) =>
    createMotion(element, {
      initial: { opacity: 0, transform: MOTION.enterRise },
      animate: { opacity: 1, transform: 'none' },
      transition: { duration: MOTION.enterDuration, delay: i * MOTION.enterStagger, easing: MOTION.easeOut },
    }),
  )
}

/** Grows a bar out from its left end, once. Same rules as `enterInOrder`. */
export const growFromStart = (element: Element) => {
  if (prefersReducedMotion()) return
  createMotion(element, {
    initial: { transform: 'scaleX(0)' },
    animate: { transform: 'scaleX(1)' },
    transition: { duration: MOTION.meterDuration, delay: MOTION.meterDelay, easing: MOTION.easeOut },
  })
}
