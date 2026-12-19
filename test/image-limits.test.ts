import { expect, it } from 'vitest'
import { imageLimitMessage } from '../lib/image-limits.ts'

const model = { provider: 'faux', modelId: 'faux-1' }
const image = { data: 'AQ==', mimeType: 'image/png' }

it('returns no refusal for no images, a missing model or absent limits', () => {
  expect(imageLimitMessage(model, { maxRequestBytes: 1 }, undefined)).toBeUndefined()
  expect(imageLimitMessage(model, { maxRequestBytes: 1 }, [])).toBeUndefined()
  expect(imageLimitMessage(model, undefined, [image])).toBeUndefined()
  expect(imageLimitMessage(undefined, { images: { maxPerMessage: 1 } }, [image])).toBeUndefined()
})

it('returns the limit message for the first limit the images exceed', () => {
  expect(imageLimitMessage(model, { images: { maxPerMessage: 1 } }, [image, image])).toBe(
    'faux/faux-1 accepts at most 1 images per message (maxPerMessage)',
  )
  expect(imageLimitMessage(model, { images: { maxPerRequest: 1 } }, [image, image])).toBe(
    'faux/faux-1 accepts at most 1 images in one request (maxPerRequest)',
  )
  expect(imageLimitMessage(model, { maxRequestBytes: 1 }, [image])).toBe(
    'faux/faux-1 accepts images up to 1 bytes (maxRequestBytes)',
  )
  expect(
    imageLimitMessage(model, { images: { maxPerMessage: 2 }, maxRequestBytes: 1 }, [image]),
  ).toBe('faux/faux-1 accepts images up to 1 bytes (maxRequestBytes)')
})
