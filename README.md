# 🌊 Last Floor

**A daily stickman brawler you play right inside Reddit.** Built with [Devvit](https://developers.reddit.com/) and [Phaser](https://phaser.io/) for the Reddit Game of the Day 2026 hackathon.

> Creatures have cracked the city open. Your building is torn apart, the floodwater is rising from the streets, and the only way out is up. Fight your way through ten floors, beat the beast on the roof, and grab the rope of the rescue chopper before the water takes you.

**Play it:** [r/LastFloorGame](https://www.reddit.com/r/LastFloorGame/)

---

## Contents

- [The goal](#the-goal)
- [How a run works](#how-a-run-works)
- [Controls](#controls)
- [Creatures and bosses](#creatures-and-bosses)
- [Hazards](#hazards)
- [Combat](#combat)
- [Supply crates (upgrades)](#supply-crates-upgrades)
- [How a run ends](#how-a-run-ends)
- [Scoring](#scoring)
- [Daily challenge](#daily-challenge)
- [Leaderboard, streaks and stars](#leaderboard-streaks-and-stars)
- [Diamonds and the Wardrobe](#diamonds-and-the-wardrobe)
- [Practice mode](#practice-mode)
- [Presentation](#presentation)
- [Tech and project structure](#tech-and-project-structure)
- [Running it yourself](#running-it-yourself)

---

## The goal

Climb from **Level 1** to the **rooftop helipad (Level 10)**, defeat **the Beast**, and grab the **rescue chopper's rope**. Do it as fast as you can, without drowning or being overrun.

## How a run works

1. **Open the post.** The feed card shows the poster, today's twist, the top survivors and your streak. Tap **▶ PLAY**.
2. **Read today's twist.** A card shows the day number, the twist and how to play. The run starts when you tap or press a key.
3. **Clear the flyers.** Every ladder is sealed with creature goo, guarded by flying creatures. Kill them and the ladder opens.
4. **Pick an upgrade.** Each opened ladder drops a **Supply Crate**: choose one of three perks.
5. **Climb.** Walk to the ladder and climb to the next level, before the water catches up.
6. **Optional fights.** Crawlers and brutes don't lock ladders. Kill them for bonus 💎 diamonds, or skip them to save time.
7. **Level 5:** the **Alpha Brute** mini-boss.
8. **The roof:** fight **the Beast**. When it falls, the chopper arrives. **Grab the rope** to win.

## Controls

| | Phone | Laptop |
|---|---|---|
| Move | Drag anywhere on the left half (floating joystick) | ← → or A / D |
| Climb ladders | Push the joystick up / down | ↑ / ↓ or W / S |
| Jump | **JUMP** button | Space |
| Punch | **👊** button | J, K, X or F |
| Pick an upgrade | Tap a card | Tap, or press 1 / 2 / 3 |
| Mute | 🔊 button (remembered on your device) | same |

**Smart punch:** punching turns you toward the nearest creature, and punching under a hovering flyer does an automatic **jump-kick**.

## Creatures and bosses

| Creature | What it does |
|---|---|
| 🦇 **Flyer** | Hovers at head height, out of reach of ground punches. Dives at you after a screech. **Guards every ladder.** Jump-kick it down. |
| 🐛 **Crawler** | Fast, spiky, weak. Swarms you on the ground. |
| 🦏 **Brute** | Slow and tough. Only flinches from **kicks**, not jabs. |
| 💪 **Alpha Brute** (Level 5 mini-boss) | Three times a brute's health, bigger, only flinches from kicks. Knock it into a crack for a quick kill. |
| 👹 **The Beast** (rooftop boss) | 850 HP, heavy swipes and a ground **slam** (shouts **JUMP!** first, jump to dodge). Below 40% HP it becomes **ENRAGED**: bigger, faster, quicker wind-ups and a slam every second attack. |

## Hazards

- **🌊 Rising flood.** The water climbs from the street and speeds up the higher you get. If it reaches you, you drown fast. The HUD shows how far below you it is and flashes **WATER RISING!** when it's close.
- **🕳️ Cracks.** Gaps punched through the floors. Walk into one and you drop a level (−15 HP). Jump over them.
- **🧱 Crumbling tiles.** Look solid, then shake and give way half a second after you step on them.

## Combat

- **Combo:** punch, punch, **kick**. The kick launches creatures across the room.
- **Jump-kick:** attack in the air for a stronger kick, the only way to hit hovering flyers.
- **Ragdoll knockback:** launched creatures spin, bounce off walls (**SLAM**) and bowl over others (**STRIKE!**).
- **Pit kills:** kick a ground creature into a crack and it falls through for an instant kill (**INTO THE PIT!**).
- **Pickups:** 🩹 med kits (+25 HP) drop from creatures, and always from the Beast.

## Supply crates (upgrades)

Each opened ladder offers three of these (same choices for everyone on the same day):

| Perk | Effect |
|---|---|
| 🔧 Steel Pipe | +30% hit damage |
| 🔥 Flare Gun | Auto-fires at nearby creatures |
| 🪓 Fire Axe | Longer reach, more damage |
| 👟 Jump Boots | Higher jumps, harder air kicks |
| ⚡ Shock Stomp | Periodic shockwave around you |
| 💉 Adrenaline | +12% move speed |
| 🩹 Med Kit | +25 max HP and heal |
| 🦺 Armor Vest | −10% damage taken |

## How a run ends

| Ending | How |
|---|---|
| 🚁 **RESCUED!** (win) | Defeat the Beast, then reach the rope under the chopper. You're flown out over the city. |
| 🌊 **SWEPT AWAY** | The flood catches you. |
| 💀 **OVERRUN** | The creatures bring your health to zero. |

The results screen shows your score, level reached, kills, diamonds, time and stars, then saves your run and shows the all-time leaderboard. **Share Result** copies a Wordle-style line to paste in the comments:

```
Last Floor #7 🧱
🟦🟦🟦🟦🟦🟦🟦🟦🟦🟦🚁
💎112 ⏱3:41 ⭐⭐☆
```

## Scoring

| Action | Points |
|---|---|
| Kill: crawler / flyer / brute / Alpha Brute / Beast | 80 / 120 / 200 / 800 / 1500 |
| Each 💎 diamond | +50 |
| Ladder unlocked | +300 |
| New level reached | +250 |
| Rescued | +5000 |
| Speed bonus when rescued | +50 per second under 5:00 |

## Daily challenge

Every day has a **twist**, the same for everyone, rotating in this order:

| Twist | Effect |
|---|---|
| 💥 Glass Cannon | Everyone hits twice as hard, you too |
| 🧱 Crumbling Tower | Many more floors give way under you |
| 🌊 Flash Flood | The water rises 50% faster |
| 🦇 Swarm | Twice the flyers guard every ladder |
| 🌑 Blackout | The power is out: you only see a circle around you |

The **tower layout** (ladders, cracks, creature positions) and the **upgrade offers** are generated from the day, so everyone climbs the same tower each day. The day number counts from Day #1 on December 1.

## Leaderboard, streaks and stars

- **All-time leaderboard**, one entry per player (their best run ever), ranked by:
  1. **Highest level reached** (Rescued ranks above Level 10)
  2. **Fastest time to reach that level**
  3. Points are shown alongside
- Every run counts, but your entry only changes when you beat your best.
- Scrollable top 100 on the menu and results screen, your own row highlighted and your rank pinned at the bottom.
- **🔥 Streak:** play on consecutive days to grow it.
- **⭐⭐⭐ Stars per run:** rescued, no falls, under 4:00.

## Diamonds and the Wardrobe

💎 Diamonds drop from every creature (crawler 1, flyer 2, brute 3, Alpha Brute 15, Beast 20) and are **saved to your account**. Spend them in the **👕 Wardrobe**; items are yours forever and your stickman wears them in every run.

| Scarves | Hats |
|---|---|
| Red (free), Gold 60, Toxic 120, Violet 180, Ghost 250 | Rescue Cap 80, Hard Hat 150, Beast Crown 400 |

## Practice mode

On the menu press **B** (laptop) or **tap the LAST FLOOR title five times** (phone). You start on **Level 9** with a typical set of upgrades: one flyer guards the last ladder, then the rooftop fight. **Practice runs don't save scores or earn diamonds.**

## Presentation

- **Everything drawn in code:** stickman poses, creatures, the cracked tower, storm skyline, fire glows, embers, rain, flood and the chopper are all generated on canvas. No image files except the feed poster (a captured game frame).
- **Sharp on every screen:** renders at the device's real pixel density, art drawn at 2×.
- **All sound synthesized** with Web Audio: hits, kicks, splats, diamond chimes, cracks, thunder, the Beast's roar and slam, the chopper rotor, plus menu, climb and boss music. No audio files.
- **Montserrat** typography, bundled with the app.
- **Juice:** screen shake, hit sparks, dust puffs, kick trails, landing squash, flickering lamps and lightning.

## Tech and project structure

- **Devvit Web** (Reddit's developer platform): interactive post, server endpoints and Redis storage
- **Phaser 4** for the game, **Vite** and **TypeScript**
- **Hono** server on Devvit

```
src/
  client/
    splash.*            feed card (poster, twist, top survivors, PLAY)
    game.ts             Phaser setup (hi-DPI canvas, scenes)
    scenes/             Boot, Preloader, MainMenu, Game, Hud, GameOver, Wardrobe
    game/               art (textures, layout), audio, leaderboard panel, perks, fonts
  server/
    routes/api.ts       /api/init, /api/score, /api/shop (leaderboard, wallet, wardrobe)
  shared/               API types, daily twists, cosmetics catalog
```

**Storage (Redis, per installation):** an all-time sorted set ranks players by level, then time; a hash stores each player's best run; a per-user hash stores diamonds, owned items, equipped items and streak.

## Running it yourself

Requires Node 24+.

```bash
npm install
npm run login        # authenticate the Devvit CLI
npm run dev          # playtest on your test subreddit
npm run deploy       # type-check, lint and upload a new version
```
