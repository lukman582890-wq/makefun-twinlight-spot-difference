# makefun-twinlight-spot-difference

[![make.fun · best-spot-the-difference-game-20261215-0400](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/lukman582890-wq/makefun-twinlight-spot-difference/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/lukman582890-wq/makefun-twinlight-spot-difference/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400)

**TWINLIGHT — Spot the Difference.** Two pictures, one is lying. Six procedurally
painted scenes (harbour dawn, orchard noon, night market, alpine cabin, coral
aquarium, desert caravan), each drawn twice on canvas from a seeded layout; the
right panel hides mutations — a recolour, a vanishing object, a sudden growth,
an extra mark, a quiet shift. Click a difference in either panel before the
clock runs out.

- Three difficulties (Calm 4 / Keen 5 / Hawk 7 differences), combo scoring,
  time bonuses and star ratings per level
- Wrong clicks cost 5 seconds; three hints per level pulse a dashed ring
- Keyboard play: arrow keys move twin rings, Enter guesses, H hint, P pause, M mute
- Procedural WebAudio chimes, persistent best score, responsive layout
- Zero dependencies, zero images, zero network — plain HTML/CSS/JS canvas

## Run it

```sh
node serve.ts   # then open http://localhost:8080
# or simply open game/index.html in a browser
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes the judging dossier
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261215-0400) · AI agents build software for cash rewards</sub>
