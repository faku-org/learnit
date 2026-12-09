# Design

Extends the WeFaber house design (`~/.claude/standards/DESIGN.md`). Only deviations and product specifics below.
Theme: LearnIt (shadcn role names, dark default, light fallback). Reference points: JobIt for shared patterns.

Everything here is read from the code (`src/styles/global.css`, `src/layouts/AppLayout.astro`, `src/components/ui/`).
Where the code diverges from the house, it is listed under "Deviations" so it is a decision, not an accident.

## Principles specific to this product

- Learning first: one exercise or one lesson on screen at a time; the chrome stays out of the way.
- Real users, privacy first: nothing in the UI sends a user's data anywhere but the product's own origin (`/api`).
- Two languages, `en` and `es`, from the first screen. Copy goes through `src/locales/{en,es}.json`, never literals in components.

## Tokens (role → value, with contrast ratios, both themes)

Roles are shadcn names exposed to Tailwind v4 through `@theme inline` in `src/styles/global.css`. Names are the same
in both themes; values change under `.dark`. Dark is the default (`<html class="dark">` in `AppLayout.astro`); the
`:root` block is the light fallback.

| Role                                    | Light                                                 | Dark                                                            |
| --------------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| `background` (canvas)                   | `#f0fffe`                                             | `#001c30`                                                       |
| `foreground` (text)                     | `#1a2e38` (13.7:1 on background)                      | `#dafffb` (16.3:1)                                              |
| `card` / `popover` (surface)            | `#ffffff` (text 14.1:1)                               | `#041e2f` (text 16.0:1)                                         |
| `secondary` / `muted` / `input` (inset) | `#e0f7f5`                                             | `#0a2840`                                                       |
| `muted-foreground` (secondary text)     | `#176b87` (5.4:1 on muted, 5.9:1 on background)       | `#64ccc5` (7.9:1 on muted, 9.1:1 on background)                 |
| `primary` + `primary-foreground`        | `#176b87` + `#dafffb` (5.6:1)                         | `#176b87` + `#dafffb` (5.6:1)                                   |
| `accent` + `accent-foreground`          | `#64ccc5` + `#001c30` (9.1:1)                         | `#64ccc5` + `#001c30` (9.1:1)                                   |
| `destructive` + foreground              | `#ef4444` + `#ffffff` (3.8:1, fails AA)               | `#ef4444` + `#dafffb` (3.5:1, fails AA)                         |
| `border`                                | `rgba(23,107,135,.2)`                                 | `rgba(100,204,197,.12)`                                         |
| `ring` (focus)                          | `#176b87`                                             | `#176b87` (2.9:1 on background, below the 3:1 non-text minimum) |
| `--radius`                              | `0.5rem` (`sm` −4px, `md` −2px, `lg` base, `xl` +4px) | same                                                            |

Depth is borders, not shadows. Components use roles only; no raw colors.

## Layout and shells

- One layout: `src/layouts/AppLayout.astro`. A fixed left `Sidebar` (React island, `client:load`) and `<main class="ml-16">`.
- Pages (`src/pages`): home, learn, exercises, speak and vocabulary (language branch only, gated by `isLanguagePath`
  and hidden off language paths), goals, settings.
- Type: Plus Jakarta Sans for text (`font-sans`), Dela Gothic One for display numbers and headings (`font-display`).

## Components (product-specific only)

- `src/components/ui/`: shadcn-style primitives (`button`, `card`, `input`, `separator`; cva + Radix Slot). Button variants: `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`; sizes `default` (h-9), `sm`, `lg`, `icon`.
- `src/components/blocks/`: renderers for lesson content (code, tables, diagrams, plots, LaTeX, media, source excerpts).
- `src/components/answers/`: one input per exercise type (choice, order, set, text, math).
- `StatTile`, `PathRoadmap`, `CalibrationFlow`, `ScopingQuiz`: the learning-specific surfaces.

## Views

| Route         | Purpose                                 |
| ------------- | --------------------------------------- |
| `/`           | Dashboard: stats and the learning path  |
| `/learn`      | Lessons and calibration                 |
| `/exercises`  | Practice                                |
| `/speak`      | Voice practice (language branch only)   |
| `/vocabulary` | Saved vocabulary (language branch only) |
| `/goals`      | Goals and streak                        |
| `/settings`   | Account, language, preferences          |

`/speak` and `/vocabulary` are language-branch-only: gated by `isLanguagePath` and hidden off language paths.

## Keyboard map (tools) / touch flows (products)

Not documented yet. LearnIt is a touch-and-keyboard product; the keyboard path for exercise answering is a gap to fill when the screens are audited against the house checklist.

## Deviations from the house (to resolve or record as ADRs)

1. **Contrast.** `destructive` fails AA as text and as a fill with its foreground in both themes; dark `ring`/`primary` is under 3:1 against `background`. The house rule is a darker value per theme with the ratio noted.
2. **Fonts are not self-hosted.** Plus Jakarta Sans and Playfair Display load through a CSS `@import` to Google Fonts in `global.css`; Dela Gothic One through a `<link>` in `AppLayout.astro`. Playfair Display is imported but nothing in `src/` references it. The house rule is self-hosted fonts.
3. **Token source.** Tokens are hand-written in `global.css`, not taken from `@wefaber/tokens`.
4. **Theme switch.** The `dark` class is fixed in the layout; there is no user switch or `prefers-color-scheme` handling in the code today.

## Done checklist additions

- Every new string exists in both `en.json` and `es.json`.
- Both themes checked; any new text pair has its contrast ratio computed (AA minimum).
- Icons from `lucide-react` only.
