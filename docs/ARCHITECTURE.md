# TagScan architecture

TagScan is a mobile app built with Expo SDK 58, React Native 0.88, TypeScript and Expo Router. It targets iOS first (tested in Expo Go) and also supports Android. Expo Web is only used for quick layout previews.

## Folder structure

```
src/
  app/                  Routes only (Expo Router). Every file is a screen.
    _layout.tsx         Root stack: fonts, splash screen, status bar
    (tabs)/             Tab shell: Home · History · Profile
    scan/               Scan flow modal stack (camera → details → scanning → result)
    saved.tsx           Pushed screen (not a tab)
  theme/                Design tokens: colors, typography, layout (spacing, radius, shadow, breakpoints), motion
  components/
    ui/                 Generic primitives: Text, Button, Card, Input, Chip, Badge, EmptyState, Skeleton…
    brand/              Logo (SVG)
    navigation/         BottomNav (custom tab bar)
    layout/             Screen, ScreenHeader, PlaceholderScreen
    scan/               TagScan-specific pieces: ScanListItem, CategoryTile
  domain/
    categories/         Category configs (electronics, vehicles) and their types
    scan.ts             ScanRecord, PriceResult, ComparableListing…
  data/                 ScanRepository interface + mock implementation and data
  hooks/                useScans, useResponsive
  lib/                  Formatting (Rp, dates)
```

## Decisions

1. **Categories are configuration, not code paths.** A `CategoryConfig` declares:
   - the identity fields (AI pre-fills them)
   - the condition sections (shared fields first, then category-specific ones)
   - the research strategy (match keys and numeric bands such as mileage ±10.000 km)
   - a spec summarizer

   The condition form, research step and result screen will render from these configs. To add a category, add one file in `domain/categories/` and register it in `index.ts`.
2. **One record model through the whole flow.** A `ScanRecord` moves through the statuses `draft → recognizing → awaiting_condition → researching → completed`. Each future screen reads or writes one part of the record (photos, identity, condition, result). `PriceResult` carries the transparency fields from the brief: sources, retrieval date and data-quality notes.
3. **Repository boundary.** Screens use `scanRepository` through hooks and never touch mock data directly. The interface is already async, so a real backend can replace the mock without UI changes. To preview empty states, set `MOCK_EMPTY = true` in `data/scanRepository.ts`.
4. **The scan flow is its own modal stack** (`app/scan/`). The Home call-to-action and the center nav button both `router.push('/scan')`. Later milestones add screens inside that folder only.
5. **Profile and Settings are one screen** (approved). The Home gear icon opens `/profile`. Saved is a pushed screen, reached from the dashboard card and from Profile.
6. **Styling uses plain `StyleSheet` with typed tokens.**
   - Text always goes through `<Text variant color>`.
   - Shadows use the cross-platform `boxShadow` style (New Architecture), so iOS and Android match.
   - Gradients use `react-native-svg`, which ships in Expo Go, so there's no extra native dependency.
7. **Motion.**
   - Durations, easing curve, springs and press scale (0.97) all come from `theme/motion.ts`.
   - Animations run on the UI thread with Reanimated 4.
   - `ReduceMotion.System` and `useReducedMotion()` follow the OS reduce-motion setting. Ambient loops (nav glow, shimmer) switch off when it's on.
8. **Fonts.** Inter loads with `useFonts`, which works in Expo Go. Only 4 weights are imported, one path per weight. Each weight is a separate font family, so components set `fontFamily` and never `fontWeight`.
9. **Responsive layout.** All sizing goes through `useResponsive()`. The tablet breakpoint is 700 dp and the wide breakpoint is 1024 dp. Content sits in a centered max-width column (560, 760 or 960) with a larger gutter on tablet.

10. **Shared state.** There are two small React contexts in `src/state/`, both mounted in the root layout:
    - `ScanDraftContext` holds the scan in progress (its photos for now), shared by every screen in the scan flow.
    - `PreferencesContext` holds the display name, email, notifications switch and default category, saved on the device with AsyncStorage.

    There's no account and no backend yet.
11. **Scan flow.** Six screens live in `app/scan/`:
    - `index` is **Choose Category**, the first step from every entry point. Nothing is pre-selected unless the user set a Default category in Profile. `mode=gallery` sends Continue to the photo library, otherwise to the camera. `change=1` reopens it from Item Description to switch category.
    - `camera` → `review` → `details` → `scanning` → `result` follow.
    - `details` (Item Description) renders from the selected category's `itemForm`: shared fields plus its own optional `extraFields`, placeholders and defect shortcuts.

    The category is stored in the scan draft and on `ItemSubmission.categoryId`. The estimator only matches products and baselines inside that category and never infers it.
    To add a category: add a config in `domain/categories/` (with `itemForm`), register it in `index.ts`, and optionally add baselines in `data/market/catalog.ts`. Choose Category, History filters and Profile pick it up automatically.
12. **Mock market research.** `data/market/` contains:
    - `catalog.ts`: demo reference prices for about 30 popular products, plus category baselines.
    - `conditionRules.ts`: transparent keyword rules (English and Indonesian) that turn the defects text into a price multiplier.
    - `estimator.ts`: the `PriceEstimator` interface. It matches the text, adjusts for storage or year, and generates *simulated* Tokopedia-first listings.

    Listings carry `simulated: true` and **no URLs**: we never invent marketplace links. Items that aren't in the catalog fall back to a category baseline flagged as limited data. A real API replaces `mockPriceEstimator` behind the same interface.
13. **Persistence.** `data/scanRepository.ts` stores completed scans and saved flags on the device (AsyncStorage) on top of the seed demo history.
    - `upsert` is keyed by the draft id, so re-running a scan never duplicates it.
    - `setSaved` refuses to save a second copy of the same item.
    - `subscribe` lets screens refresh after Save.

## Commands

```bash
npx expo start          # then scan the QR code with Expo Go on iPhone
npx tsc --noEmit        # typecheck
npx expo lint           # lint
npx expo-doctor         # dependency health
```
