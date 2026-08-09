# CardGames — CLAUDE.md

## Project
A cross-platform mobile app (iOS + Android) for scoring card games. Built with Expo (managed workflow) + TypeScript.

Three games, each with its own types/scoring/store/screens:
- **Declare** — lowest hand wins
- **Judgement** — bid exactly right to score
- **3 of Spades** — auction, trump, secret partners

## Stack
- **Expo SDK 54** (managed), **Expo Router** (file-based navigation)
- **TypeScript** — strict mode
- **Zustand** + **AsyncStorage** — local-only state, persisted to device
- **React Native StyleSheet** — no NativeWind/Tailwind (peer dep conflict)
- **react-native-svg** — only used by the score chart
- **expo-haptics** — haptic feedback on key interactions
- **jest** + **ts-jest** — unit tests for the pure scoring/recompute logic
- No backend, no auth, no cloud sync — everything lives on device

## Commands
- `npm start` — Expo dev server
- `npm test` — jest (pure `lib/` logic only; no RN renderer)
- `npm run typecheck` — `tsc --noEmit`

## Testing on device
- Primary: iPhone via **Expo Go** (scan QR from `npm start`, no Xcode required)
- Secondary: Android via Expo Go

## Project structure
```
app/                          # Expo Router screens
  _layout.tsx                 # Root stack; gates render on fonts + theme hydration
  index.tsx                   # Home hub (settings gear)
  settings.tsx                # Theme: System / Light / Dark
  history.tsx, stats.tsx, rules.tsx
  declare/index.tsx           # Declare hub
  game/new.tsx                # Declare setup (+ scoring options)
  game/[id]/index.tsx         # Scoreboard + chart + history + undo
  game/[id]/round.tsx         # Round entry; ?roundId= puts it in edit mode
  game/[id]/players.tsx       # Rename / add / remove / reorder
  judgement/…, three-of-spades/…   # Same shape per game
lib/
  types.ts, scoring.ts, store.ts               # Declare
  judgement-*.ts, three-of-spades-*.ts         # Judgement, 3 of Spades
  dealer.ts        # Dealer rotation + seating order, keyed by player id
  chart.ts         # Builds cumulative-score series for ScoreChart
  theme.ts         # darkColors / lightColors / ThemeColors, radius, spacing, fonts
  use-theme.ts     # useTheme(), useThemedStyles(makeStyles)
  settings-store.ts, confirm.ts, export.ts
components/
  Button.tsx, Stepper.tsx, ScoreChart.tsx
```

## Theming
Every screen's styles are a factory: `const makeStyles = (colors: ThemeColors) => StyleSheet.create({…})`,
consumed via `const styles = useThemedStyles(makeStyles)`. Colors used in JSX come from
`const { colors } = useTheme()`. **Never import `colors` statically into a component** — it
freezes the palette at module load and breaks light mode. Use `colors.onAccent` for text/icons
sitting on a filled `primary`/`danger`/`accent` background.

## Editing past scores
All three stores bake `cumulativeScore` into each round at write time, so any edit or delete must
re-derive the whole chain. Use the recompute helpers rather than patching totals in place:
`recomputeRounds` (`lib/scoring.ts`), `recomputeJudgementGames`, `recomputeTOSGames`. Judgement
only supports deleting the **last** game — its card counts are positional in a fixed sequence.

Persisted stores are at `version: 1` with migrations that backfill `declarerWon` and the
dealer ids. Bump the version and add a migration whenever a stored shape changes.

## Declare — game rules (canonical source of truth)

### Card values
- Jack = **0**
- Ace = **1**
- 2–10 = face value
- Q, K = **10**

### A round
1. Each player holds cards; sum = hand total.
2. Any player can **declare** when they think they have the lowest total.
3. All players reveal.

### Scoring algorithm (`lib/scoring.ts`)
```
declarerWins = (declarerTotal === 0) OR (declarerTotal < min(all other totals))

For each player:
  if declarer:
    if declarerWins: score = declareWinBonus ? -declarerTotal : 0
    else:            score = lossMultiplier × max(all hand totals this round)
  else if declarerWins:
    score = player.handTotal   // everyone pays their total
  else:
    // declarer lost — non-declarers tied for the LOWEST among non-declarers get 0
    score = (player.handTotal === min(non-declarer totals)) ? 0 : player.handTotal
```

**Special rules:**
- A declarer with total **0 can never lose**, even if another player also has 0.
- When the declarer loses, the declarer is **excluded** from the lowest-total comparison — only non-declarers compete for the 0.
- Multiple non-declarers tied for lowest all get 0.

**Per-game options (set at setup, stored on `Game`):**
- `declareWinBonus` — on by default for new games; a winning declarer scores **minus their hand total**
  instead of 0. A winning 0 hand still scores 0. Games created before this existed have it `undefined`
  and keep the classic rule.
- `lossMultiplier` — defaults to 2.

### Game end
- Open-ended (manual). Lowest cumulative total wins — negatives are normal and win.
- 6+ players: use 2 decks (app shows a hint, doesn't enforce).

## Coding conventions
- **No comments** unless the why is genuinely non-obvious.
- **No unnecessary abstractions** — if something is used once, inline it.
- **No error handling for impossible states** — trust TypeScript and internal invariants.
- Screens own their layout; shared UI goes in `components/`.
- Theme values always come from `lib/theme.ts` — no magic numbers, no raw hex in screens.
- Haptic feedback: `Light` for taps, `Success`/`Warning` for confirmations.
- Destructive actions go through `confirmAction` (`lib/confirm.ts`) — `Alert.alert` is a no-op on web.

## User preferences
- Concise responses — no trailing summaries of what was done.
- Efficient implementation — no padding, verbosity, or over-engineering.
- No agent hooks needed for this project.
