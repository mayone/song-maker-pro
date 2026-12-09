import { Group } from '@tweenjs/tween.js'

// The tweens of the whole app. tween.js 25 does not add a new tween to a global
// group, so each tween joins this group with .group(tweens).
export const tweens = new Group()

// all of the animation frame callbacks
const callbacks = []

function loop(t) {
    tweens.update(t)
    requestAnimationFrame(loop)
    callbacks.forEach(cb => cb(t))
}
requestAnimationFrame(loop)


export function rAF(cb) {
    callbacks.push(cb)
}
