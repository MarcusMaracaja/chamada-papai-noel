const BASE = import.meta.env.BASE_URL

export const SANTA_IMAGES = {
  idle: `${BASE}santa/santa-idle.jpg`,
  blink: `${BASE}santa/santa-blink.jpg`,
  talk1: `${BASE}santa/santa-talk1.jpg`,
  talk2: `${BASE}santa/santa-talk2.jpg`,
  laugh: `${BASE}santa/santa-laugh.jpg`,
} as const
