import type { Arc } from './types'

// The tout (storylines design doc, "Third arc"): Mihail (ミハイル), 31, from
// Moldova, works the strip on Gaien-Higashi-dori for Kamasutra, the
// buy-me-a-drink club on the 4th floor (Henry, 2026-12-15: keep the name).
// He's a person, not a prop: charming, a little desperate, in debt to the
// owner. The lesson: reading the fine print saves you money.
//
// Beat 1 he pitches you on the street. Follow him up and beat 2 is Camila,
// the hostess by the elevator, asking for drinks; beat 3 the man in black
// at the register with the bill (pay, argue it down with the price list,
// or say you'll call the police). Beat 4, another night, Mihail again,
// who tells you about his debt. The arc waits at beat 5 (a way out).
//
// The bill shown is the real ぼったくり shock, but the KAERU card is only
// ever charged a capped amount (shop.ts kamasutra:*), never the full sum.

export const MIHAIL_ID = 'story:mihail'
const CAMILA = 'room:kamasutra:camila'
const KUROFUKU = 'room:kamasutra:kurofuku'

/** On the strip: 8 PM to 2 AM. */
const strip = (m: number) => m >= 20 * 60 || m < 2 * 60
/** The club: open 8 PM to 5 AM. */
const open = (m: number) => m >= 20 * 60 || m < 5 * 60
const FLYER = { id: 'flyer-kamasutra', ja: 'カーマスートラのチラシ', en: 'Kamasutra flyer: “Beer ¥1,000! All you can drink!” (the real charges in tiny Japanese at the bottom)' }

export const TOUT_ARC: Arc = {
  id: 'tout',
  person: MIHAIL_ID,
  first: 'pitch',
  beats: {
    pitch: {
      id: 'pitch',
      title: 'The pitch',
      at: { place: 'kamasutra' },
      when: ({ minute }) => strip(minute),
      start: (c) => (c.flags.has('met') ? 'again' : 'start'),
      live: {
        goal: (c) =>
          `You're Mihail, a street tout from Moldova working Gaien-Higashi-dori for Kamasutra, a buy-me-a-drink club on the 4th floor of the building behind you. ${c.flags.has('met') ? 'You pitched this person before and they walked off; try again, with a grin.' : 'A foreigner is walking past: your job is to get them upstairs.'} You're charming, quick and funny, in perfect tourist English and street Japanese (you switch to Japanese, impressed, if they use it). You'd never admit the real prices unless pushed, and then you play them down.`,
        points: [
          'The pitch: “Beer 1,000 yen, all you can drink, beautiful girls!”',
          'Hand them a flyer: ¥1,000 in big print, the real charges (セット料金, チャージ, 延長, レディースドリンク) in tiny Japanese at the bottom',
          'If they ask about the small print, play it down (大丈夫、大丈夫)',
          'If they agree, tell them: elevator, 4th floor, say Mihail sent you',
        ],
        endings: {
          followed: 'they agreed to go up to the club',
          walked: 'they said no (結構です, いらない) or walked off',
        },
      },
      nodes: {
        again: {
          say: { ja: 'Hey, my friend! また会ったね！今日こそ、ビール千円、飲み放題！', en: 'Hey, my friend! We meet again! Tonight for sure: beer ¥1,000, all you can drink!' },
          choices: [
            { ja: '結構です。', en: 'No thanks.', to: 'firm', tone: 1 },
            { ja: 'じゃあ、行ってみようかな。', en: 'Well, maybe I’ll go.', to: 'up' },
          ],
        },
        start: {
          say: { ja: 'Hey, my friend! Where you from? Beer 1,000 yen, all you can drink! Beautiful girls! ビール千円、飲み放題！', en: 'Hey, my friend! Where you from? Beer ¥1,000, all you can drink! Beautiful girls!' },
          choices: [
            { ja: '結構です。', en: 'No thanks.', to: 'firm', tone: 1 },
            { ja: '本当に千円ですか？', en: 'Is it really ¥1,000?', to: 'flyer', tone: 1 },
            { ja: 'OK, let’s go!', en: '(in English)', to: 'up' },
          ],
        },
        firm: {
          say: { ja: 'おお、日本語！すごいね。…OK、OK。気が向いたらね。はい、チラシ。', en: 'Whoa, Japanese! Impressive. …OK, OK. If you change your mind. Here, a flyer.' },
          choices: [{ ja: 'どうも。', en: 'Thanks.', to: 'walked' }],
        },
        flyer: {
          say: { ja: '本当、本当！ほら、チラシ。千円！大きく書いてあるでしょ？', en: 'Really, really! Look, the flyer. ¥1,000! It says so in big letters, right?' },
          choices: [
            { ja: 'この小さい字は何ですか？', en: 'What’s this small print?', to: 'small', tone: 1 },
            { ja: 'じゃあ、行きます。', en: 'OK, I’ll go.', to: 'up' },
          ],
        },
        small: {
          say: { ja: 'あー、それは…セット料金とか、チャージとか。大丈夫、大丈夫！みんな楽しんでるよ！', en: 'Ah, that’s… the set charge, cover charge, stuff like that. It’s fine, it’s fine! Everyone has fun!' },
          choices: [
            { ja: 'やっぱり、いらないです。', en: 'Actually, I’ll pass.', to: 'walked', tone: 1 },
            { ja: 'まあ、いいか。行きます。', en: 'Eh, whatever. I’ll go.', to: 'up' },
          ],
        },
        up: {
          say: { ja: 'Great! エレベーターで四階ね。「ミハイルの友達」って言って！', en: 'Great! Elevator, 4th floor. Tell them you’re Mihail’s friend!' },
          choices: [{ ja: 'わかった。', en: 'Got it.', to: 'followed' }],
        },
      },
      outcomes: {
        followed: { say: { ja: 'Enjoy, my friend!', en: 'Enjoy, my friend!' }, next: 'inside', flags: ['met', 'followed'], give: FLYER, fact: 'Took Mihail up on the ¥1,000 beer pitch and went up to Kamasutra' },
        walked: { say: { ja: 'Next time, my friend!', en: 'Next time, my friend!' }, flags: ['met'], give: FLYER },
      },
    },
    inside: {
      id: 'inside',
      title: 'Inside',
      who: CAMILA,
      at: { place: 'kamasutra', inside: 'kamasutra' },
      when: ({ minute }) => open(minute),
      start: 'start',
      live: {
        goal: () =>
          'You’re Camila, a hostess at Kamasutra, from Medellín, studying Japanese by day. The tout Mihail just sent this customer up. Your job is to sit with them and get them to buy you lady drinks (¥1,500 each, mostly tea) and, if you can, a bottle of champagne (from ¥30,000). Be flirty and fun, but don’t volunteer the prices; if they ask, answer honestly but lightly. If they ask for the menu, give it: セット料金 40分 5,000円, チャージ 3,000円, 延長 30分 5,000円, レディースドリンク 1,500円, シャンパン 30,000円〜.',
        points: [
          'Welcome them and sit them in the empty booth',
          'Ask: 私も一杯飲んでいい？ (can I have a drink?)',
          'Suggest opening champagne to celebrate',
          'When they’re done, point them to the register by the elevator to pay',
        ],
        endings: {
          careful: 'they asked about prices or read the menu, and kept it to a drink or two, no champagne',
          splurge: 'they ordered champagne, or kept buying you drinks without asking prices',
          refused: 'they wouldn’t buy you any drinks at all',
        },
      },
      nodes: {
        start: {
          say: { ja: 'いらっしゃいませ〜！ミハイルのお友達？こっち、座って座って！', en: 'Welcome! Mihail’s friend? Over here, have a seat!' },
          choices: [{ ja: 'どうも。', en: 'Thanks.', to: 'drink' }],
        },
        drink: {
          say: { ja: 'ねえ、私も一杯飲んでいい？Can I have a drink?', en: 'Hey, can I have a drink too?' },
          choices: [
            { ja: 'いくらですか？', en: 'How much is it?', to: 'price', tone: 1 },
            { ja: 'いいよ、どうぞ！', en: 'Sure, go ahead!', to: 'bubbly' },
            { ja: 'ごめん、それはいらない。', en: 'Sorry, no.', to: 'refused' },
          ],
        },
        price: {
          say: { ja: 'えっと…千五百円。安いでしょ？', en: 'Um… ¥1,500. Cheap, right?' },
          choices: [
            { ja: 'メニューを見せてください。', en: 'Can I see the menu?', to: 'menu', tone: 1 },
            { ja: 'いいよ、どうぞ。', en: 'Sure, go ahead.', to: 'bubbly' },
          ],
        },
        menu: {
          say: { ja: 'はい、どうぞ。…セット料金四十分五千円、チャージ三千円、延長三十分五千円、レディースドリンク千五百円、シャンパン三万円から。', en: 'Here you go. …Set charge ¥5,000 per 40 minutes, cover ¥3,000, extension ¥5,000 per 30 minutes, lady drink ¥1,500, champagne from ¥30,000.' },
          choices: [
            { ja: '千円じゃないね…。一杯だけどうぞ。', en: 'That’s not ¥1,000… Just one drink, then.', to: 'careful', tone: 1 },
            { ja: 'シャンパンも頼もう！', en: 'Let’s get champagne too!', to: 'splurge' },
          ],
        },
        bubbly: {
          say: { ja: 'やった〜！ねえ、シャンパンも開けちゃう？みんなで乾杯しよ！', en: 'Yay! Hey, shall we open some champagne? Let’s all toast!' },
          choices: [
            { ja: 'いいね、開けよう！', en: 'Sure, open it!', to: 'splurge' },
            { ja: 'シャンパンはいいです。', en: 'No champagne, thanks.', to: 'careful', tone: 1 },
          ],
        },
      },
      outcomes: {
        careful: { say: { ja: '乾杯〜！…お会計は、あちらのレジでね。', en: 'Cheers! …You pay at the register over there.' }, next: 'bill', flags: ['read-menu'] },
        splurge: { say: { ja: 'シャンパン入りました〜！乾杯！…お会計はあちらでね♡', en: 'Champagne coming! Cheers! …You pay over there♡' }, next: 'bill', flags: ['champagne'] },
        refused: { say: { ja: 'え〜、つまんない。…お会計はあちらでどうぞ。', en: 'Aw, no fun. …You can pay over there.' }, next: 'bill', flags: ['no-drinks'], warmth: -1 },
      },
    },
    bill: {
      id: 'bill',
      title: 'The bill',
      who: KUROFUKU,
      at: { place: 'kamasutra', inside: 'kamasutra' },
      when: ({ minute }) => open(minute),
      start: (c) => (c.flags.has('champagne') ? 'big' : 'mid'),
      live: {
        goal: (c) =>
          `You’re the man in the black suit at Kamasutra’s register, by the elevator. The customer the tout sent up is leaving, and you hand them a padded bill: ${c.flags.has('champagne') ? '¥86,000 (champagne, lady drinks, set, cover, extension, service charge, late-night charge)' : '¥28,000 (set, cover, an extension they never asked for, lady drinks, service charge, late-night charge)'}. You’re cold and intimidating, and you stand in front of the elevator. If they argue line by line with the price list (no extension, the tout said ¥1,000), you grudgingly drop it to ¥3,500. If they say they’ll call the police, you block the door, maybe push their shoulder, then give up and let them go: the koban is right at the crossing. No real violence beyond a shove.`,
        points: ['Present the bill and the total', 'Pressure them to pay by card', 'Stand in front of the elevator if they refuse'],
        endings: {
          paid: 'they paid without a real fight',
          argued: 'they argued the bill line by line and you dropped it to ¥3,500, which they paid',
          police: 'they said they’d go to the police (警察, 交番) and you let them go without paying',
        },
      },
      nodes: {
        big: {
          say: { ja: 'お会計、八万六千円になります。', en: 'Your bill comes to ¥86,000.' },
          choices: [
            { ja: 'はい…カードで。', en: 'OK… by card.', to: 'paid' },
            { ja: '高すぎます！明細を見せてください。', en: 'That’s too much! Show me the breakdown.', to: 'argue', tone: 1 },
            { ja: '警察を呼びます。', en: 'I’ll call the police.', to: 'door' },
          ],
        },
        mid: {
          say: { ja: 'お会計、二万八千円になります。', en: 'Your bill comes to ¥28,000.' },
          choices: [
            { ja: 'はい…カードで。', en: 'OK… by card.', to: 'paid' },
            { ja: '高すぎます！明細を見せてください。', en: 'That’s too much! Show me the breakdown.', to: 'argue', tone: 1 },
            { ja: '警察を呼びます。', en: 'I’ll call the police.', to: 'door' },
          ],
        },
        argue: {
          say: { ja: '…セット料金、チャージ、延長、レディースドリンク、サービス料、深夜料金。全部メニューに書いてある。', en: '…Set charge, cover, extension, lady drinks, service charge, late-night charge. It’s all on the menu.' },
          choices: [
            { ja: '延長はしていません。外で千円と言われました。', en: 'I didn’t extend. Outside they told me ¥1,000.', to: 'down', tone: 1 },
            { ja: '…わかりました、払います。', en: '…Fine, I’ll pay.', to: 'paid' },
          ],
        },
        down: {
          say: { ja: '…チッ。じゃあ、三千五百円でいい。もう来るな。', en: '…Tch. Fine, ¥3,500. Don’t come back.' },
          choices: [{ ja: 'カードで払います。', en: 'I’ll pay by card.', to: 'argued' }],
        },
        door: {
          say: { ja: 'おい、ちょっと待て。（エレベーターの前に立って、肩を押してくる）払わないと帰れないよ。', en: 'Hey, hold on. (He steps in front of the elevator and shoves your shoulder.) You don’t leave without paying.' },
          choices: [
            { ja: '交番に行きます。どいてください。', en: 'I’m going to the police box. Get out of the way.', to: 'police', tone: 1 },
            { ja: '…わかりました、払います。', en: '…Fine, I’ll pay.', to: 'paid' },
          ],
        },
      },
      outcomes: {
        // The card is only ever charged a capped amount (shop.ts).
        paid: { say: { ja: '…カードはここまでか。じゃあ、それでいい。お帰りください。', en: '…That’s all the card will take? Fine, that’ll do. On your way.' }, next: 'street', flags: ['paid'], pay: ['kamasutra:bill'] },
        argued: { say: { ja: 'ありがとうございました。', en: 'Thank you very much.' }, next: 'street', flags: ['argued'], pay: ['kamasutra:bill-fair'] },
        police: { say: { ja: '…チッ、もういい。行け。', en: '…Tch, forget it. Go.' }, next: 'street', flags: ['police'] },
      },
    },
    street: {
      id: 'street',
      title: 'Back on the street',
      at: { place: 'kamasutra' },
      // Another night: not the night of the bill.
      when: ({ minute, now }, s) => strip(minute) && !s.done.some((d) => d.beat === 'bill' && now - d.at < 6 * 3600_000),
      start: (c) => (c.flags.has('police') ? 'angry' : c.flags.has('argued') ? 'impressed' : 'sheepish'),
      live: {
        goal: (c) =>
          `You're Mihail, back on the strip outside Kamasutra, and here’s the customer you sent up the other night. ${c.flags.has('police') ? 'They threatened the police and the boss chewed you out; you’re angry, but deep down you think they were right.' : c.flags.has('argued') ? 'They argued the bill down to almost nothing: nobody does that, and you’re impressed.' : 'They paid the padded bill, and you feel bad about it.'} Over a can of chu-hi from the konbini you open up: you owe the club’s owner money and can’t quit, and you’d like a real job someday (your English and Japanese are good).`,
        points: ['React to how their night at the club ended', 'Offer them a canned chu-hi', 'Tell them about your debt to the owner and why you can’t quit', 'Say you’d like a real job someday'],
        endings: {
          friend: 'they listened, and the talk ends on a friendly note',
          cold: 'they told you off or walked away',
        },
      },
      nodes: {
        angry: {
          say: { ja: 'お前、警察呼ぶって言ったんだって？ボスにめちゃくちゃ怒られたよ。…まあ、正しいけどさ。', en: 'You said you’d call the cops? The boss tore into me. …Well, you were right.' },
          choices: [{ ja: 'ごめん。でも、あれはひどいよ。', en: 'Sorry. But that was awful.', to: 'chuhi', tone: 1 }],
        },
        impressed: {
          say: { ja: 'Hey! ボスを値切ったんだって？誰もできないよ、そんなこと。すごいな、お前。', en: 'Hey! You talked the boss down? Nobody does that. You’re something else.' },
          choices: [{ ja: 'メニューを読んだだけだよ。', en: 'I just read the menu.', to: 'chuhi', tone: 1 }],
        },
        sheepish: {
          say: { ja: '…Hey. この前はごめん。高かったでしょ。', en: '…Hey. Sorry about the other night. It was expensive, right?' },
          choices: [
            { ja: 'うん、すごく高かった。', en: 'Yeah, really expensive.', to: 'chuhi' },
            { ja: 'もう大丈夫。', en: 'It’s OK now.', to: 'chuhi', tone: 1 },
          ],
        },
        chuhi: {
          say: { ja: 'チューハイ、飲む？（缶を差し出す）…俺さ、ボスに借金があって、辞められないんだ。', en: 'Want a chu-hi? (He holds out a can.) …Thing is, I owe the boss money. I can’t quit.' },
          choices: [
            { ja: '大変だね。', en: 'That’s rough.', to: 'dream', tone: 2 },
            { ja: 'それ、言い訳じゃない？', en: 'Isn’t that just an excuse?', to: 'dream', tone: -1 },
          ],
        },
        dream: {
          say: { ja: 'いつか、ちゃんとした仕事したいな。英語と日本語、できるし。', en: 'Someday I want a proper job. I can do English and Japanese, after all.' },
          choices: [
            { ja: 'いい仕事、一緒に探そうよ。', en: 'Let’s find you a good job together.', to: 'friend', tone: 2 },
            { ja: '頑張って。', en: 'Good luck.', to: 'friend' },
            { ja: 'じゃあ、今の仕事をやめなよ。', en: 'Then quit this one.', to: 'cold', tone: -1 },
          ],
        },
      },
      outcomes: {
        friend: {
          say: { ja: 'ありがとな。…じゃ、仕事に戻るわ。Hey, my friend! Beer 1,000 yen!', en: 'Thanks, man. …OK, back to work. Hey, my friend! Beer ¥1,000!' },
          next: 'way-out',
          flags: ['heard-story'],
          contact: true,
          fact: 'Listened to Mihail talk about his debt to the club’s owner and wanting a real job',
          texts: [{ ja: 'ミハイルだよ。今度、ちょっと話せる？', en: 'It’s Mihail. Can we talk sometime?' }],
        },
        cold: { say: { ja: '…簡単に言うなよ。', en: '…Easy for you to say.' }, next: 'way-out', flags: ['cold'], warmth: -1 },
      },
    },
  },
}
