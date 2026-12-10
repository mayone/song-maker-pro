import { Group } from '@tweenjs/tween.js'

// The tweens of the whole app. tween.js 25 does not add a new tween to a global
// group, so each tween joins this group with .group(tweens).
export const tweens = new Group()

// all of the animation frame callbacks
const callbacks = []

function loop(t) {
    // preserve = false removes each finished tween, as tween.js 18 did. tween.js 25
    // defaults to true and keeps every tween forever. false also auto-starts a tween
    // that is in the group but not started; every tween here starts when it joins.
    tweens.update(t, false)
    requestAnimationFrame(loop)
    callbacks.forEach(cb => cb(t))
}
requestAnimationFrame(loop)


export function rAF(cb) {
    callbacks.push(cb)
}
