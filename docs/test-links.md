# Testing cheat sheet: links to jump anywhere

Click a link to land somewhere in the game at a set time, ready to test a
place, a person or a storyline. Everything here is on **staging**
(`staging.nakanaka.app`, where `main` lands first; sign in with Cloudflare
Access). To try the same thing elsewhere, swap the host:

- Live site (after **Deploy production**): `https://nakanaka.app/...`
- A pull request's preview: `https://pr-<number>-nakanaka-staging.hearthewindsing0.workers.dev/...`
- Your own machine (`bun run dev`): `http://localhost:5173/...`

**Keep this file up to date.** Any PR that adds a walk-in place, a named
person, a storyline beat or a URL parameter adds its row here in the same PR
(see [How to add a row](#how-to-add-a-row)).

Spots marked † were worked out from map data but haven't been tried in the
game yet. If one drops you in a wall, the game moves you to the nearest open
ground; fix the numbers here when you find a better spot.

## The clock, in one line

The game runs on **real Tokyo time** (16 hours ahead of Denver). Two
parameters move it, and most links below set both to the same time:

| Parameter | Moves | Example |
|---|---|---|
| `time=HH:MM` | The game clock: sky, shop and bar hours, who's inside walk-ins, crowd size, trains. Keeps today's date. | `time=21:30` |
| `life=HH:MM` | People's day plans on the street, and **storyline beats** (who's waiting where). | `life=21:30` |
| `day=mon`…`sun` | The weekday for crowds, shop hours, trains and walk-in casts. Storylines still use the real weekday. | `day=sat` |

Storyline progress, people you've met and your phone are saved in your
browser. To start a storyline over, open the link in a **private window**.

## Places you can walk into

### Roppongi map

| Place | Who's there | Open (Tokyo) | Link | What you do |
|---|---|---|---|---|
| ALMOND corner (start) | The crossing crowd, everyone talkable | always | [go](https://staging.nakanaka.app/?play) | Where new players arrive. Hibiya exit 3 and the station are right there. |
| Roppongi Kōban † | Police officers | always | [go](https://staging.nakanaka.app/?at=1095.6,918.8&time=22:00&life=22:00) | Classic meeting spot on the crossing. |
| Roppongi Station, Hibiya platform (Naka-meguro side) | Riders, station staff | first to last train | [go](https://staging.nakanaka.app/?at=958.4,956.9,9.78&time=18:00&life=18:00) | Board a Hibiya Line train and ride inside the car (see [Rides](#rides)). |
| Ant 'n Bee (B1 bar) | **Tako-san** (bartender), four regulars | 17:00–6:00 | [go](https://staging.nakanaka.app/?at=1115.2,1037.6,11.73&time=21:00&life=21:00) | Craft beer bar, 20 taps; smoking OK anywhere (ashtrays out, a couple of regulars smoking). Tako-san's storyline starts here. |
| BrewDog (mid-2010s) | Two bartenders, after-work groups in booths | 17:00–24:00 (weekends from 15:00) | [go](https://staging.nakanaka.app/?at=1118.3,1106.6&yaw=90&time=20:00&life=20:00) | Brick bar, 2014 tap board, back room under the LOVE HOPS neon. |
| AFURI ramen | Crew in black at the open kitchen, counter diners | 11:00–5:00 | [lunch](https://staging.nakanaka.app/?at=1137.37,929.1,15.94&time=12:30&life=12:30) · [late night](https://staging.nakanaka.app/?at=1137.37,929.1,15.94&time=01:30&life=01:30) | Ticket machine, long counter, yuzu ramen. |
| Frijoles | **Claire** on the register (fluent English), two more staff, the burrito line | 11:00–21:00 | [lunch rush](https://staging.nakanaka.app/?at=934.5,1055.8&time=12:30&life=12:30) | Order a burrito down the line, pay Claire. Nobody inside after 21:00. |
| Frey's Famous Pizzeria | Pizzaiolo at the oven, counter staff | 11:30–14:30, 17:30–22:00, closed Mon | [go](https://staging.nakanaka.app/?at=1220.48,785.69,14.37&day=fri&time=19:00&life=19:00) | High counter facing the wood-fired oven. |
| Hard Rock Cafe | Staff, Rock Shop clerk, diners; stage upstairs | 11:30–2:00 (Fri/Sat to 4:00) | [street door](https://staging.nakanaka.app/?at=1147.2,1190.2&time=19:30&life=19:30) · [inside](https://staging.nakanaka.app/?at=1145.5,1185.5,14.2&time=19:30&life=19:30) | Giant neon guitar out front; two floors. |
| Feria (mid-2010s) | Doorman, reception, DJs on B1 and 2F, MC, VIP host | brasserie 18:00–23:00, club 21:00–5:00 | [dinner](https://staging.nakanaka.app/?at=995.6,793.9,15.10&time=19:00&life=19:00) · [club, Sat 1 AM](https://staging.nakanaka.app/?at=995.6,793.9,15.10&day=sat&time=01:00&life=01:00) | Five floors; the doorman checks ID. |
| Shamrock pub | Bar staff, regulars round the barrel and high table | 11:30–6:00 (weekends from 15:00) | [go](https://staging.nakanaka.app/?at=993.5,784.45,14.92&time=20:00&life=20:00) | Irish pub next to Feria, football on TV. |
| R2 Supperclub | Bartenders at the square bar, host, waiter; pianist, DJ Fri/Sat | 16:00–4:00 | [weeknight](https://staging.nakanaka.app/?at=992.2,833.7,15.12&day=wed&time=21:30&life=21:30) · [Fri DJ](https://staging.nakanaka.app/?at=992.2,833.7,15.12&day=fri&time=23:30&life=23:30) | Big square bar in one dim room. |
| ColoR. (restored building) | Host, waiter, bartender; doorman, reception, DJ at night | café 12:00–22:00, club 22:00–5:00 | [café](https://staging.nakanaka.app/?at=880.3,1331.0&yaw=227&time=15:00&life=15:00) · [club, Sat midnight](https://staging.nakanaka.app/?at=880.3,1331.0&yaw=227&day=sat&time=00:30&life=00:30) | Café by day, club by night. |
| Kamasutra (4F, by elevator) | Hostesses **Maria** (bar), **Elena**, **Miki**, **Camila** (by the elevator), the man in the black suit at the register, a dancer | 20:00–5:00 | [street door](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00) | Ride the elevator to 4F. Flirty hostesses, padded bill. Mihail's storyline. |
| Agave (B1 tequila and cigar bar) | **Mariana** and **Javier** behind the bar (Spanish speakers), guests with tequila and cigars | 18:30–2:00 (Fri/Sat to 4:00), closed Sun | [inside, Fri night](https://staging.nakanaka.app/?at=780.0,914.2,12.89&day=fri&time=21:30&life=21:30) | Long wood bar, about 450 tequilas; smoking OK. |
| El Café Latino (salsa, dance floor B1) | **Diego** (bartender), **Luis** (DJ), **Daniela** (teacher), dancers | happy hour 18:00, lesson 19:30, social from 21:00, peak Fri/Sat 22:00–2:00 | [B1 dance floor, Sat peak](https://staging.nakanaka.app/?at=1302.5,1163.5,9.74&day=sat&time=23:00&life=23:00) | Couples dancing salsa to a live-sounding band. |
| Pet Super WAN | Shop staff, puppies in the window cases | 12:00–20:00 | [go](https://staging.nakanaka.app/?at=1070.6,809&time=14:00&life=14:00) | Puppies come to the glass as you walk up. |
| Don Quijote † | Clerks, shoppers | 24 hours | [go](https://staging.nakanaka.app/?at=1218.4,1149.2&time=23:00&life=23:00) | Packed shelves, fish tanks by the door. |
| 7-Eleven (crossing, south) | Clerk at the register, shoppers | 24 hours | [inside](https://staging.nakanaka.app/?at=1143.7,1084.9,14.2&time=22:00&life=22:00) | Standard konbini: onigiri, hot snacks, ATM. |
| Ichiran (2F, mid-2010s) | Staff behind the blinds, solo-booth diners | 24 hours | [inside](https://staging.nakanaka.app/?at=1077.13,824.35,18.74&time=02:00&life=02:00) | Ticket machine, order sheet, solo booths. |
| The Ritz-Carlton, 45F Lobby Lounge & Bar (mid-2010s) | Doorman and bell captain downstairs; front desk, lounge host, servers, two bartenders, pianist (afternoon) and singer (night), guests | lounge 9:00–24:00, The Bar to 1:00 Fri/Sat | [entrance](https://staging.nakanaka.app/?at=1218.66,608.01&yaw=107&time=16:00&life=16:00) · [up top, tea time](https://staging.nakanaka.app/?at=1204.49,612.29,67.14&yaw=107&day=sat&time=15:30&life=15:30) · [Tokyo Tower window, night](https://staging.nakanaka.app/?at=1206.09,626.22,67.14&yaw=-163&time=20:30&life=20:30) | Ride the express elevator to the 45th floor. Walk up to the glass and the camera drops to eye level to look out over the city (Tokyo Tower, Skytree, Fuji by day). |
| Gonpachi Nishi-Azabu | Staff, grill cooks, diners | 11:30–3:30 | [inside](https://staging.nakanaka.app/?at=234.9,838.0,8.33&time=19:30&life=19:30) | The "Kill Bill" izakaya, balcony upstairs. |
| Starbucks Tokyo Midtown † | Two baristas, the line, two friends at a table | daytime | [go](https://staging.nakanaka.app/?at=1121.5,685.8&time=15:00&life=15:00) | Linh's study date happens here. |
| National Art Center † | Ticket staff, info desk, guard, visitors | 10:00–18:00, closed Tue | [go](https://staging.nakanaka.app/?at=733.3,534.3&day=wed&time=13:00&life=13:00) | Atrium with the two concrete cones. |
| UJS Language Institute | Office staff; teachers and classmates on 2F–5F | classes Mon–Fri 9:00–12:30, 13:20–16:50 | [class time](https://staging.nakanaka.app/?at=1400.0,1167.2&yaw=270&day=mon&time=10:00&life=10:00) | Walk upstairs to a class (2F N5, 3F N4, 4F N3, 5F N2–N1), sit with J, raise your hand to ask the teacher. |
| Residia Roppongi Hinokichokoen (apartment) | **Mori-san** (森 美咲, Hinoki Real Estate) in the windbreak; **Yamada-san**, the manager (weekdays 9–17, Sat 9–12); residents | viewings 10:00–19:00, closed Wed | [viewing](https://staging.nakanaka.app/?at=1436.9,550.5,6.23&yaw=270&day=tue&time=10:30&life=10:30) · [your flat, night](https://staging.nakanaka.app/?at=1436.65,546.87,9.23&time=21:00&life=21:00) | Ask for a viewing (J), ride the elevator to unit 212, apply, see the real move-in costs (free in game), get the keys. え？Huh? (or ?) under her lines: once = said again slowly, twice = English. The autolock only opens while viewing or once you rent; the "your flat" link only works after renting (otherwise you land inside anyway). To rent again, open in a private window. |
| SoftBank Roppongi (walk-in) | Reception clerk, counter clerks, customers waiting with numbers, Pepper by the door | 10:00–20:00 | [front](https://staging.nakanaka.app/?at=1111.8,936&time=14:00&life=14:00) · [inside, at reception](https://staging.nakanaka.app/?at=1114.18,929.34,15.04&time=14:00&life=14:00) | Walk in, go to the reception (受付) or a counter: take a number, get called to counter 3, buy a ¥500 prepaid phone or a ¥300 SIM for your own phone (KAERU card). Then you can swap numbers. Closed hours: nobody's in and you can't buy. |

### Ebisu map (Ebisu, Daikanyama, Naka-Meguro)

| Place | Who's there | Open (Tokyo) | Link | What you do |
|---|---|---|---|---|
| Ebisu start | The street crowd | always | [go](https://staging.nakanaka.app/?area=ebisu&play) | Where the Ebisu map starts. |
| Daikanyama Tsutaya Books (T-Site Bldg 2) | Booksellers, readers | 7:00–2:00 | [inside](https://staging.nakanaka.app/?area=ebisu&at=819.2,771.8,16.60&time=15:00&life=15:00) | Magazine Street, armchairs, stairs up to Anjin. |
| Anjin (upstairs at T-Site) | Bar staff; pianist at night | 11:00–22:00, bar from 18:00 | [evening](https://staging.nakanaka.app/?area=ebisu&at=815.2,771.9,21.00&time=20:00&life=20:00) | Long bar of stacked books, red sofas, grand piano. |
| Starbucks Reserve Roastery | Partners in black aprons, the line | 7:00–23:00 | [inside](https://staging.nakanaka.app/?area=ebisu&at=341.7,334.5,5.88&time=10:00&life=10:00) | Copper cask, main bar, Princi bakery. |
| Ebisu Yokocho | A master behind each of eight counters, diners | 17:00–5:00 | [inside](https://staging.nakanaka.app/?area=ebisu&at=1511.6,1510.1,6.2&time=21:00&life=21:00) | Lantern-lit alley of tiny counters. |
| Good Honest Grub | Servers, the Canadian chef, diners | Mon–Fri 11:30–15:00 and 18:00–22:30; Sat–Sun brunch 10:30–16:30 and dinner 18:00–22:30 | [lunch](https://staging.nakanaka.app/?area=ebisu&at=1787,992,7.52&day=wed&time=12:30&life=12:30) · [brunch](https://staging.nakanaka.app/?area=ebisu&at=1787,992,7.52&day=sat&time=11:00&life=11:00) | Red walls, booths, chalkboard specials; order brunch. |
| UNIT Daikanyama | Door staff, crew, a band (live 18:00–22:00), a DJ at Fri/Sat club nights | crew from 14:00; live 18:00–22:00; club Fri–Sat 23:00–5:00 | [live](https://staging.nakanaka.app/?area=ebisu&at=861.7,1115.4,13.85&time=19:30&life=19:30) · [club night](https://staging.nakanaka.app/?area=ebisu&at=861.7,1115.4,13.85&day=fri&time=23:30&life=23:30) | Live house on the B2 floor: watch the band, drink ticket at the counter. |
| YEBISU BREWERY TOKYO | Brewer, bartenders, a tour group on the hour | 12:00–20:00 (Sat–Sun 11:00–19:00); closed Tuesdays | [go](https://staging.nakanaka.app/?area=ebisu&at=1385.9,2171.4,14.99&day=thu&time=15:00&life=15:00) | Copper kettle, taproom bar, museum wall, gift shop. |
| Kyu Asakura House | Attendant, volunteer guide, visitors | 10:00–18:00 (Nov–Feb to 16:30); closed Mondays and Dec 29–Jan 3 | [go](https://staging.nakanaka.app/?area=ebisu&at=751.5,804.3,16.75&day=sat&time=11:00&life=11:00) | Shoes off at the genkan, tatami rooms, the engawa over the garden. |
| ONIBUS COFFEE Nakameguro | Baristas, the roaster, café guests | 9:00–18:00 | [go](https://staging.nakanaka.app/?area=ebisu&at=278.1,1170.5,5.94&time=10:00&life=10:00) | Order at the window, steep stairs to the room over the Toyoko Line tracks. |

## Locals point you to places

Walk up to anyone on the street and say what you're after: they recommend a
place nearby that's open, and a 📍 with its name and distance goes on your
compass until you get there. With live AI they bring it up in their own words
(and may ask a newcomer if they have a phone yet); without it, the stock line
for that place. List of places and what each is good for: `src/game/tips.ts`.

| Say | Try it at | They point you to |
|---|---|---|
| おなかがすきました | [ALMOND, Mon lunch](https://staging.nakanaka.app/?at=1063,970&time=12:30&life=12:30&day=mon) | Frijoles |
| 携帯を買いたいんですが | [ALMOND, Tue afternoon](https://staging.nakanaka.app/?at=1063,970&time=15:00&life=15:00&day=tue) | the SoftBank shop on the crossing |
| 友達を作りたいです | [ALMOND, Fri night](https://staging.nakanaka.app/?at=1063,970&time=21:00&life=21:00&day=fri) | a bar (Ant 'n Bee, BrewDog...) |
| 日本語を勉強したいです | [ALMOND, Mon lunch](https://staging.nakanaka.app/?at=1063,970&time=12:30&life=12:30&day=mon) | UJS Language Institute |
| フリホーレスはどこですか？ | anywhere | that place, by name |

## Storylines

Each storyline is a few meetings ("beats") with one person. Walk up to them
and talk (💬 over their head) while they're there.

Every beat has a link. The links use `beat=<storyline>:<beat>`, which jumps
the storyline to that beat and puts the person there right away, whatever
the time, weekday or meet-up the beat would normally wait for. Add
`flags=a,b` to set what happened earlier (some beats open differently).
Once that beat ends, the storyline carries on as normal and is saved in your
browser. Without `beat=`, a beat only happens in its real time window, and
later beats wait for the meet-up from the beat before (on the real date).

### Linh: the night-shift konbini clerk

Linh, 22, from Hanoi, works evenings at the 7-Eleven on the north side of
the crossing and studies at a language school. Polite Japanese, switches to
English to help a beginner.

| Beat | Where | When (Tokyo) | Link | What you do |
|---|---|---|---|---|
| 1. Break time | Outside the 7-Eleven (crossing, north) †, in her green striped uniform | 18:00–23:00, not Wednesdays | [first meeting](https://staging.nakanaka.app/?at=1010.8,831.4&time=19:00&life=19:00&beat=linh:break) · [she remembers you](https://staging.nakanaka.app/?at=1010.8,831.4&time=19:00&life=19:00&beat=linh:break&flags=met) | Trade stories about learning Japanese. If you have a phone you swap LINE; if not, she tells you to get one (SoftBank shop across the crossing). Friendly ends set a study date. |
| 2. Study date | At a table inside Starbucks Tokyo Midtown † | from the next day, 14:00–17:00, for about two days | [go](https://staging.nakanaka.app/?at=1121.5,685.8&time=15:00&life=15:00&beat=linh:study) | Walk in and find her at a table. Study together. Then the arc waits for beat 3 (not written yet). |

### Story mode: chapter one (the whole chapter plays, start to end)

| Scene | Where | Link | What you do |
|---|---|---|---|
| 0. The start of a new game | Title, New game, the taxi, then the pavement near Gonpachi | [go](https://staging.nakanaka.app/) (in a private window) | After "Welcome to Roppongi" the star (⭐) goes up on Gonpachi, about 100 m away round the corner, with a message that Sean is waiting. Any answer to the driver leads here. The phone's menu (P) has a ⭐ story row: show the way, "Not now" to hide the star, and start or replay the chapter. The star is still there when you come back another day. |
| 1–2. Dinner with Sean, and slipping away | A table in Gonpachi's hall, then its front door, 19:40 | [go](https://staging.nakanaka.app/?scene=dinner&time=19:40&life=19:40) | Sean waves you over and introduces Daiki, Aya and Chiemi. After the toast, talk to Chiemi (mic, typing or the suggested replies). When the others decide on a club, Chiemi quietly asks you to slip away. Outside, Sean starts to tell you something and gets pulled away. It runs straight on into scene 3 (so does Skip scene). |
| 3. Chiemi at Ant 'n Bee | The quiet table in the hall, 22:00 | [go](https://staging.nakanaka.app/?scene=chiemi-bar&time=22:00&life=22:00) | Tap or press Space through the recorded shots. When the black bars slide away, talk to her (mic, typing or the suggested replies): there's no limit on replies. Once she's mentioned Hamburg and ordered the German beer, the next natural pause (or 45 seconds of silence) sets off her phone, and then you talk again. Ask if she has a boyfriend: she dodges, never confirms, never denies. It then runs straight on into scene 4 (so does Skip scene). |
| 4. The midnight goodbye | The same table, the counter, then the pavement outside, 23:45 | [go](https://staging.nakanaka.app/?scene=chiemi-goodbye&time=23:45&life=23:45) | She has a last train to catch. You pay Tako-san ¥2,800 from your KAERU card (Skip scene takes you straight to the bill); if the card is short, it goes on your tab at the bar. At the counter she asks for your LINE: talk to her (mic, typing or the suggested replies) until you've settled on getting her contact from your friend. Then you see her off outside, and you're in the street, with a star (⭐ on the map, and over the door) to walk to: about 330 m down Gaien-Higashi-dori, where scene 5 starts. |
| 5. The touts, and Kamasutra | The pavement outside Kamasutra, then the club on 4F, 0:05 | [go](https://staging.nakanaka.app/?scene=touts&time=00:05&life=00:05) | Mihail and Yuna step out in front of you. Say no as often as you like (mic, typing or the suggested replies): Mihail always has another angle, and you end up in the elevator. Talk to Camila in the booth, who gets drinks and then champagne out of you. The bill is ¥86,000: your card can't cover it (nothing is charged for real), and you're thrown out into the street. It runs straight on into scene 6 (so does Skip scene). |
| 6. Coffee with Sean | Two beer crates on the pavement outside Kamasutra, 1:10 | [go](https://staging.nakanaka.app/?scene=coffee&time=01:10&life=01:10) | Your friend Sean turns up with two convenience store coffees. Talk (mic, typing or the suggested replies) about what happened, and then about how it went with Chiemi: that brings out that Chiemi has a boyfriend in Germany. Talk again until your friend brings up ramen; then Sean runs ahead to get seats and you follow the star (⭐), about 400 m to AFURI by the crossing, where scene 7 starts. |
| 7. Ramen with Sean | The counter at AFURI Roppongi Crossing, 1:50 | [go](https://staging.nakanaka.app/?scene=ramen&time=01:50&life=01:50) | Sean has the meal tickets. Once the bowls are up, talk (mic, typing or the suggested replies) about the ramen, why you really came to Tokyo, and tomorrow's phone. It runs straight on into scene 8 (so does Skip scene). |
| 8. Sean's sofa | Unit 212 at Residia Hinokichokoen, furnished as Sean's place, 2:40 | [go](https://staging.nakanaka.app/?scene=crash&time=02:40&life=02:40) | In at the door, then talk on the sofa about your first day, Chiemi, and bed. Lights out, and you're back outside the building with "End of chapter one". Outside the story the flat is still the empty one you can rent (or yours, if you have). |

### Tako-san: the bartender at Ant 'n Bee

Tako-san, 38, manager and main bartender. Super warm, only a few words of
English, slow simple Japanese and big gestures.

| Beat | Where | When (Tokyo) | Link | What you do |
|---|---|---|---|---|
| 1. First pint | Behind the bar at Ant 'n Bee | any time the bar's open (17:00–6:00) | [first visit](https://staging.nakanaka.app/?at=1115.2,1037.6,11.73&time=21:00&life=21:00&beat=takosan:pint) · [she remembers you](https://staging.nakanaka.app/?at=1115.2,1037.6,11.73&time=21:00&life=21:00&beat=takosan:pint&flags=met) | Order with her help, learn 乾杯 and おすすめ. She mentions the new keg on Thursday, which sets the meet-up. |
| 2. Keg night | Ant 'n Bee | the next Thursday, 17:00–2:00 | [go](https://staging.nakanaka.app/?at=1115.2,1037.6,11.73&day=thu&time=21:00&life=21:00&beat=takosan:keg) | Try the new keg. Then the arc waits for beat 3 (not written yet). |

### Mihail: the street tout outside Kamasutra

Mihail, 31, from Moldova, works Gaien-Higashi-dori for Kamasutra. Charming,
perfect tourist English, owes the club's owner money.

| Beat | Where | When (Tokyo) | Link | What you do |
|---|---|---|---|---|
| 1. The pitch | On the street outside Kamasutra | 20:00–2:00 | [first pitch](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00&beat=tout:pitch) · [he's pitched you before](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00&beat=tout:pitch&flags=met) | He pitches a ¥1,000 beer upstairs. He hands you a flyer either way. Follow him up, or walk off and he pitches you again on another (real) day. |
| 2. Inside | Kamasutra, 4F: **Camila** waits by the elevator | while the club's open (20:00–5:00) | [go](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00&beat=tout:inside&flags=met,followed), then ride the elevator | Camila angles for lady drinks and champagne. Read the menu, splurge, or refuse. |
| 3. The bill | The man in the black suit at the register by the elevator | right after beat 2 | [the ¥28,000 bill](https://staging.nakanaka.app/?at=1354.2,1271.5&time=23:00&life=23:00&beat=tout:bill&flags=met,followed) · [the ¥86,000 champagne bill](https://staging.nakanaka.app/?at=1354.2,1271.5&time=23:00&life=23:00&beat=tout:bill&flags=met,followed,champagne), then ride the elevator | A padded bill (¥28,000, or ¥86,000 with champagne). Pay (card charged, capped at ¥8,000), argue it line by line down to ¥3,500, or threaten the police (free, but he shoves you). |
| 4. Back on the street | Outside Kamasutra | another night, at least 6 hours after the bill | [you paid](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00&beat=tout:street&flags=met,followed,paid) · [you argued it down](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00&beat=tout:street&flags=met,followed,argued) · [you called the police](https://staging.nakanaka.app/?at=1354.2,1271.5&time=22:00&life=22:00&beat=tout:street&flags=met,followed,police) | Mihail reacts to how you handled it, then opens up about his debt over a chu-hi. Then the arc waits (next beat not written yet). |

## Rides

| Ride | Where to start | Link | What you do |
|---|---|---|---|
| Hibiya Line, inside the car | Roppongi Station, the Naka-meguro-bound platform (or walk down from ALMOND) | [go](https://staging.nakanaka.app/?at=958.4,956.9,9.78&time=18:00&life=18:00) | Board, ride through the tunnel and other stations with announcements, overheard chats and little moments. J sits or stands; "ride back" returns you to Roppongi. Get off at Naka-meguro (the only other open station) to arrive on the Ebisu map; the gate chip there takes the train back. |
| Taxi, back-seat view | Any curb, either map | [Roppongi](https://staging.nakanaka.app/?play&time=23:00&life=23:00) · [Ebisu](https://staging.nakanaka.app/?area=ebisu&play&time=23:00&life=23:00) | Stand still at a curb, press X to hail; the cab pulls in clear of crosswalks and guard rails. Pick a destination (11 on Roppongi, 10 on Ebisu, keys 1–9, 0, -, =; each shows its rough fare and your KAERU balance), chat with the driver (four drivers), pay by KAERU card. If paying fails, 払えません · I can't pay lets the driver waive it once. Night fares from 22:00. |
| Between the maps | Roppongi ↔ Naka-meguro / Ebisu | [by taxi](https://staging.nakanaka.app/?play&time=20:00&life=20:00) | Taxi: pick Naka-meguro / Ebisu (or Roppongi from Ebisu); the ride carries on onto the other map with the meter running. Train: Hibiya Line from Roppongi to Naka-meguro. `time`, `day`, `quality` and the other test settings carry over, with the clock moved on by the trip. |

## Test settings

Add these to any link (`&name=value`).

| Parameter | What it does | Example |
|---|---|---|
| `hair` | Selects a cut in `/characters/`. Use `gender=man` with short, buzz, spiky, side, slick or wolf. Use `gender=woman` with bob, long, ponytail, bun, pixie or waves. | [Wolf cut](https://staging.nakanaka.app/characters/?style=pocket&gender=man&hair=wolf&shot=face) · [Pixie](https://staging.nakanaka.app/characters/?style=pocket&gender=woman&hair=pixie&shot=face) |
| `play` | Skips the title screen (any `at=` does too). Uses your saved character, or the default one. | `?play` |
| `at=x,y` | Starts at that spot (map meters). A third number is the floor height, to start inside or underground. | `at=1118.6,1035.1,14.33` |
| `area=ebisu` | Which map: `roppongi` (default) or `ebisu`. | `area=ebisu&play` |
| `resume` | With `play`: starts where you last were on this map (what つづける Continue does; it loads the right map with `area=` first). `at=` wins over it. Plain `?play` still starts at the spawn. | `area=ebisu&play&resume` |
| `yaw=deg` | Turns the camera (0 = north up). | `yaw=90` |
| `dist=m` | Camera distance. | `dist=12` |
| `labels=1` | Shows the floating place-name tags over the city (off by default). | `labels=1` |
| `camera=behind` / `above` | Camera low behind you, turning as you turn (←→ turn, ↑↓ walk; G or Menu switches back). Saved in your browser. `dist=` sets how far back. | [behind you](https://staging.nakanaka.app/?play&camera=behind) |
| `time`, `life`, `day` | See [The clock](#the-clock-in-one-line). | `day=sat&time=01:00&life=01:00` |
| `beat=story:beat` | Jumps a storyline to that beat; the person is there right away. Storylines: `linh` (break, study), `takosan` (pint, keg), `tout` (pitch, inside, bill, street). | `beat=tout:bill` |
| `flags=a,b` | With `beat=`: what already happened in that storyline (e.g. `met`, `champagne`, `police`). | `beat=tout:street&flags=met,police` |
| `weather=` | Forces weather: `clear`, `cloudy`, `overcast`, `fog`, `drizzle`, `rain`, `snow`, `storm` (or a WMO code). | `weather=rain` |
| `month=1`…`12` | Season for the trees (cherry blossom in 4, autumn leaves in 11). | `month=4` |
| `crowd=` | Crowd density multiplier. | `crowd=1.5` |
| `quality=low` / `high` | Forces the phone or desktop render budget. | `quality=low` |
| `perf=1` | Shows a readout in the bottom-left corner: frame rate, frame time (average and worst of the last 2 s), draw calls, triangles per frame (and how many of them were the shadow pass), pixel ratio, quality level, compiled shaders and memory. Use it on a real phone or laptop to check rendering speed. The same numbers are on `window.nakanakaPerf`. The top lines time the start: when the first frame came, when frames last settled under 100 ms (`smooth`), the total time lost to long frames in the first minute, how much of it was compiling shaders (`shd` seconds / programs) and uploading textures, and the three worst frames (`window.nakanakaStartup`). Open the link in a fresh tab to time a start. | [street, 8 PM](https://staging.nakanaka.app/?play&perf=1&time=20:00&life=20:00) |
| `detailshadows=0` / `1` | Turns shadows from small details (facade parts like AC units and roof tanks, planter hedges) off or on. Default: on for desktop, off for phones (`quality=low`). | [phone budget with them on](https://staging.nakanaka.app/?play&quality=low&detailshadows=1&time=14:00&life=14:00) |
| `fx=0` | Turns off post effects (bloom, AO). | `fx=0` |
| `voicelog` | Shows on screen what each voice line tried and what happened (for phones). | `voicelog` |
| `prologue=plane` / `taxi` | Which opening a **new game** plays (from the title screen, so don't add `play`). The taxi is the default; `plane` plays the old seatmate opening. | [plane opening](https://staging.nakanaka.app/?prologue=plane) |

Only on `bun run dev`: `devtools=0` hides the data devtools button,
`hide=a,b` hides parts of the prologue scene. `card=` and `code=` are set by
the KAERU card checkout and OpenRouter sign-in when they send you back; don't
use them by hand.

**Continue puts you back where you left off.** While you play, your spot
(map, place, floor, camera turn) is kept in your browser every few seconds
and when the tab is hidden or closed (`nakanaka.spot` in localStorage), but
never in a taxi, on a train, in an elevator, in a class seat or mid-chat, so
Continue lands on the last calm spot. Every `?at=` link you open also counts
as playing there. To test: open any walk-in link, wait a few seconds, then
open the [title](https://staging.nakanaka.app/play/) and press Continue. A new
character starts at the usual spawn.

## Other pages

/playground/ and /looks/ are dev pages: `bun run dev` serves them, and
staging and PR previews build them (`NAKANAKA_DEV_PAGES=1`), but the live
site doesn't have them.

| Page | What it's for | Parameters |
|---|---|---|
| [/characters/](https://staging.nakanaka.app/characters/) | Character playground (also the creator) | `seed=` random person, `expr=` neutral/happy/laughing/annoyed/embarrassed/surprised/sad/angry/thinking/confused, `shot=` face/torso/styles/bodies/looks, `style=`, `material=`, `talk=1`, `walk=1`, `turn=deg`, `pose=Bow&t=0.5`, `ui=0` |
| [/playground/](https://staging.nakanaka.app/playground/) | UI kit stories (dev, staging, previews) | `#<story id>` |
| [/looks/](https://staging.nakanaka.app/looks/) | Art direction samples (dev, staging, previews) | `look=` cel/diorama/watercolor/miniature/neon, `focus=lineup` or `people`, `ui=0` |
| [/privacy/](https://staging.nakanaka.app/privacy/) | Privacy policy (draft; also linked from the landing footer and the in-game Credits) | none |
| [/terms/](https://staging.nakanaka.app/terms/) | Terms of use (draft) | none |

## How to add a row

- **New walk-in:** add it to `data/places/walk-ins.json` with a tested
  `start`, then add a row above: who's there, hours, a link at a good time,
  what you do.
- **New named person or storyline beat:** add the person, place, time window,
  what you do, and a `beat=<storyline>:<beat>` link (with `flags=` for each
  way the beat can open). New storylines go in the `beat=` row of Test
  settings too.
- **New URL parameter:** add it to [Test settings](#test-settings).
- To turn a latitude/longitude into map meters, use the projection in
  `scripts/build-map.mjs` (`proj`) with the area's `areas/<id>.json`, or read
  the spot in the game (`window.japango.focus` on `bun run dev`).
