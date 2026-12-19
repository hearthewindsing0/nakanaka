import { describe, expect, it } from 'bun:test'
import { cleanRequest } from './npc-reply'
import { parseReply, persona, replySchema, type ReplyRequest } from '../src/game/npc-prompt'
import { needOf, namedIn, openAt, pickFor, tipById, TIPS, tipsNear, tipsWorld } from '../src/game/tips'

describe('places people point you to', () => {
  it('every place has an area, needs and both stock lines', () => {
    const ids = new Set<string>()
    for (const t of TIPS) {
      expect(ids.has(t.id)).toBe(false)
      ids.add(t.id)
      expect(t.needs.length).toBeGreaterThan(0)
      expect(t.line.polite.ja && t.line.casual.ja && t.line.polite.en && t.line.casual.en).toBeTruthy()
      expect(t.at ?? t.door ?? t.place).toBeTruthy()
    }
  })

  it('knows opening hours, past midnight and days off', () => {
    const brewdog = tipById('brewdog')!
    expect(openAt(brewdog, 4, 21 * 60).open).toBe(true)
    expect(openAt(brewdog, 4, 15 * 60)).toEqual({ open: false, opens: 'today at 17:00' })
    const antnbee = tipById('antnbee')!
    expect(openAt(antnbee, 5, 2 * 60).open).toBe(true) // Friday night into Saturday
    const ujs = tipById('ujs')!
    expect(openAt(ujs, 5, 10 * 60).open).toBe(false) // Saturday
    expect(openAt(ujs, 0, 10 * 60).open).toBe(true)
  })

  it('hears what you are after', () => {
    expect(needOf('携帯を買いたいんですが')).toBe('phone')
    expect(needOf('日本語を勉強したいです')).toBe('learn')
    expect(needOf('友達を作りたいです')).toBe('friends')
    expect(needOf('おなかがすきました')).toBe('hungry')
    expect(needOf('ラーメン食べたい')).toBe('ramen')
    expect(needOf('こんにちは')).toBe(null)
  })

  it('picks nearby open places, keeps the phone shop for a newcomer, and finds names', () => {
    tipsWorld.area = 'roppongi'
    // Near ALMOND at lunch on a Monday.
    const here = tipsNear({ x: 1100, y: 940 }, 0, 12 * 60, { keep: ['phone'] })
    expect(here.length).toBeLessThanOrEqual(7)
    expect(here.some((h) => h.id === 'phone-shop')).toBe(true)
    expect(here.every((h) => !h.id.startsWith('yokocho'))).toBe(true)
    const lunch = pickFor('lunch', tipsNear({ x: 1100, y: 940 }, 0, 12 * 60, { n: 30 }))
    expect(lunch && tipById(lunch.id)!.needs).toContain('lunch')
    const all = tipsNear({ x: 1100, y: 940 }, 0, 12 * 60, { n: 30 })
    expect(namedIn('フリホーレスはどこですか', all)?.id).toBe('frijoles')
    expect(namedIn('ドンキに行きたい', all)?.id).toBe('donki')
  })

  it('tells the AI the places, holds "point" to them, and the server drops anything else', () => {
    const body = {
      person: { id: 'p', name: '健太', family: '佐藤', nameEn: 'Kenta', age: 30, gender: 'man', occupation: 'office worker', personality: '', mood: '' },
      others: [],
      turns: [{ who: 'npc', ja: 'こんにちは' }, { who: 'player', ja: 'おなかがすきました' }],
      place: 'Roppongi',
      time: '',
      tips: [{ id: 'frijoles', name: 'Frijoles (フリホーレス)', what: 'burritos', where: 'about 100 m west', open: 'open now' }, { id: 'BAD id', name: 'x', what: '', where: '', open: '' }],
      newcomer: { fresh: true, noPhone: true },
    }
    const r = cleanRequest(body) as ReplyRequest
    expect(r.tips?.map((t) => t.id)).toEqual(['frijoles'])
    expect(r.newcomer).toEqual({ fresh: true, noPhone: true })
    const sys = persona(r)
    expect(sys).toContain('[frijoles] Frijoles')
    expect(sys).toContain('just arrived in Tokyo and has no Japanese phone yet')
    // A plain string in one shape for every chat; the Worker drops an id it
    // wasn't told about (npc-reply.test.ts).
    expect(replySchema().properties).toHaveProperty('point', { type: 'string' })
    expect(parseReply('{"ja":"フリホーレスがいいよ","point":"frijoles"}').point).toBe('frijoles')
  })
})
