# Last Floor

A daily stickman brawler for Reddit, built with [Devvit](https://developers.reddit.com/) and [Phaser](https://phaser.io/).

Creatures have cracked the city open and the floodwater is rising. Fight your way up a ten-level tower, beat the beast on the roof and grab the rope of the rescue chopper.

## How it plays

- **Climb:** clear the flyers guarding each ladder, then climb before the water reaches you.
- **Fight:** punch, punch, kick combos with knockback. Punching near a flyer jump-kicks it. Kick creatures into the cracks for instant kills.
- **Watch your step:** cracked floors drop you a level and crumbling tiles give way.
- **Level 5:** the Alpha Brute mini-boss. **Roof:** the beast, which enrages below 40% HP.
- **Supply crates:** pick one upgrade after each cleared level.

## Daily hooks

- A new twist every day (Glass Cannon, Crumbling Tower, Flash Flood, Swarm, Blackout), the same for everyone.
- An all-time leaderboard ranked by highest level reached, then fastest time.
- Streaks, three-star runs and a shareable result line.
- Diamonds saved per player, spent in the Wardrobe on scarves and hats.

## Controls

- **Phone:** drag the left side to move (push up to climb), tap 👊 to punch and JUMP to jump.
- **Laptop:** ← → or A / D to move, ↑ / W to climb, Space to jump, J / K / X / F to punch.
- **Practice:** press B on the menu (or tap the title five times) to start near the top.

## Development

Requires Node 24+.

```bash
npm install
npm run login        # authenticate the Devvit CLI
npm run dev          # playtest on your test subreddit
npm run deploy       # type-check, lint and upload a new version
```

All art and audio are generated in code (canvas drawing and Web Audio). Montserrat is bundled via `@fontsource/montserrat`.
