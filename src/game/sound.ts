/** Small synthesised sounds, so there are no audio files to load or license. */
import type { MatchEvent } from './match'

let context: AudioContext | null = null

/** Call from a click or key press: browsers only allow sound after one. */
export function unlockSound(): void {
  try {
    context ??= new AudioContext()
    if (context.state === 'suspended') void context.resume().catch(() => undefined)
  } catch {
    context = null
  }
}

function tone(from: number, to: number, seconds: number, volume: number, type: OscillatorType = 'sine', delay = 0): void {
  if (!context || context.state !== 'running') return
  const start = context.currentTime + delay
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, start)
  osc.frequency.exponentialRampToValueAtTime(to, start + seconds)
  gain.gain.setValueAtTime(volume, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  osc.connect(gain).connect(context.destination)
  osc.start(start)
  osc.stop(start + seconds)
}

function whistle(delay = 0): void {
  tone(2100, 2250, 0.22, 0.05, 'square', delay)
}

let lastKick = 0

export function playSound(event: MatchEvent): void {
  switch (event.type) {
    case 'serve':
      whistle()
      break
    case 'kick': {
      const now = performance.now()
      if (event.power < 90 || now - lastKick < 45) break
      lastKick = now
      tone(170 + event.power / 5, 70, 0.13, Math.min(0.22, event.power / 4500))
      break
    }
    case 'bounce':
      if (event.on === 'bar') tone(900, 620, 0.2, 0.09, 'triangle')
      else if (event.power > 160) tone(300, 160, 0.06, Math.min(0.09, event.power / 9000))
      break
    case 'goal':
      ;[523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 0.07, 'square', i * 0.09))
      break
    case 'golden':
      whistle()
      whistle(0.3)
      break
    case 'over':
      whistle()
      whistle(0.28)
      tone(2100, 1900, 0.6, 0.05, 'square', 0.56)
  }
}
