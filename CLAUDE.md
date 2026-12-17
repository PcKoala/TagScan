# TagScan: project guide

TagScan is a **mobile app** (Expo / React Native, iOS-first, Android supported) that estimates the secondhand value of an item: photo → category → description and defects → price reference. Slogan: "Scan. Compare. Know."
It gives a **price reference, never a guaranteed price**, and it is **not a marketplace** (no buying or selling).
Price estimates use **real listings** found online (`analyze-scan` action `research`: Tavily + Gemini); no demo prices. **Supabase** is live: email auth (login on demand), profiles/preferences sync, and **scans stored per user in `public.scans` + private `scan-photos` bucket**, created only by the `analyze-scan` Edge Function.

More detail: `docs/ARCHITECTURE.md` (decisions) and `AGENTS.md` (Expo rules: use `npx expo install`, never edit `ios/` or `android/`).

## Workflow rules
- **Don't read or analyze the whole codebase.** Open only the files the task touches and their direct imports. Use this file to find them.
- Before editing, state briefly which files change and why.
- Reuse existing components, tokens and architecture. Don't rebuild working features or refactor unasked.
- Preserve Concept A (Clean Blue). Don't redesign unless asked.
- After a task: `npx tsc --noEmit` and `npx expo lint` (add `npx expo-doctor` after dependency changes).
- Install packages only with `npx expo install`, and avoid new dependencies.
- Update this file only when feature status or key decisions change. Keep it short.
- Verification: Expo Web screenshots are **not** device verification, so say which one was used. On iPhone, text size (`fontScale`) and Display Zoom (320pt) matter.

## Stack
Expo SDK 58 · React Native 0.88 · React 19 · TypeScript (strict) · Expo Router (`src/app`, typed routes) · Reanimated 4 · react-native-svg · lucide-react-native · Inter (`@expo-google-fonts`, 4 weights) · expo-camera · expo-image-picker · AsyncStorage. Styling is plain `StyleSheet` with typed tokens (no Tailwind). Path alias `@/*` → `src/*`.

## Folder map
```
src/app/                 routes only
  _layout.tsx            fonts, providers (Auth, Preferences, ScanDraft), root Stack + Stack.Protected
  auth.tsx               Sign in / Create account modal (Chip toggle)
  (tabs)/                index (Home), history, saved, profile; custom BottomNav (Scan centered)
  scan/                  index (Choose Category) → camera → review → details → scanning → result
  result/[id].tsx        stored result (from Home, History, Saved)
  foundation.tsx (design reference, not linked)
src/theme/               colors, typography, layout (spacing, radius, shadows, breakpoints), motion
src/components/ui/       Text, Button, Card, Input, Chip, Badge, IconButton, EmptyState, Skeleton,
                         SectionHeader, ListGroup/ListRow, Toast, GradientFill, PressableScale
src/components/{brand,layout,navigation,dashboard,scan,result,profile,motion}/
src/domain/              categories/ (configs + types), scan.ts (ScanRecord, PriceResult, ItemSubmission)
src/data/                scanRepository.ts → supabaseScanRepository.ts (cloud, per user), localScanStore.ts (interface + legacy cleanup), profileRepository/profileSync, market/ (research, priceStats, conditionRules, estimator)
supabase/                migrations/ (deployed), functions/analyze-scan (deployed), config.toml, tests/ (pgTAP, local only)
src/state/               AuthContext (session, signIn/signUp/signOut, pendingHref), ScanDraftContext, PreferencesContext
src/hooks/               useScans/useScan, useRequireAuth (login on demand), useResponsive (width, textWidth, gutter)
src/lib/                 supabase (client), uploadScanPhotos (≤1600 px JPEG → Storage), format (Rp5.400.000), dates, pickImage
```

## Design system (Concept A, Clean Blue)
- Colors: navy `#102A56`, primary `#2563EB`, light `#60A5FA`, pale `#DBEAFE`, background `#F8FAFC`, white, text `#1E293B`, muted `#64748B`. Use semantic `colors.*`, never raw hex.
- Light surfaces. **One navy gradient "hero"** per screen (Home scan card, Result price card). Blue only for actions and highlights.
- Inter only. Set `fontFamily` per weight, never `fontWeight`. All text goes through `<Text variant color>`.
- Rounded cards (radius 14–24) with soft navy-tinted `boxShadow`. Shadowed cards with `overflow:hidden` need an outer shadow wrapper.
- Motion tokens (150/250/400ms, `bezier(.2,.8,.2,1)`), press scale 0.97, `Reveal` fade-up stagger, infinity loader. Always respect reduce motion.
- Layout rules: no fixed heights on text containers (use `minHeight`). Breakpoints use `textWidth` (width ÷ fontScale). Dense cards cap `maxFontSizeMultiplier` at 1.2. Prices never shrink: rows stack instead.

## Main flows
- **Home**: greeting, scan hero (Take photo / Upload), stat cards (→ History / Saved), recent scans (→ result).
- **Scan**: Choose Category (nothing pre-selected unless a Profile default is set; `mode=gallery`, `change=1`) → Camera (permissions, flip, torch, gallery) or library → Review (retake, replace, remove) → Item Description (shared fields + category `itemForm.extraFields`; defects required) → Scanning (simulated 5.5–7.5 s, stages, %) → Result.
- **Result**: range / average / recommended, product info, condition (rule-based, not AI), simulated Tokopedia-first listings (no URLs; "View listing" opens a demo sheet), data transparency, Save (dedup) / Done.
- **History**: filters by category, grouped by date, swipe right to delete (5 s Undo). **Saved**: the same list, filtered. **Profile**: name and email, notifications, default category, reset (AsyncStorage).

## Key decisions
- **Categories are config** (`domain/categories/*`: `itemForm`, `productTypes`, `research`). Adding one = a new file + register in `index.ts`.
- The category is **chosen by the user and never inferred**. The estimator matches only within it.
- Screens use `scanRepository` / `PriceEstimator` interfaces only, so real backend or AI can drop in.
- **Never invent prices or marketplace URLs.** Old simulated scans keep their demo labels.
- `ScanDraft.id` = record id. Re-runs upsert, so History gets no duplicates.
- **Logo** is the original box illustration. `assets/images/logo.png` is a transparent cut-out of `logo.jpg` (only the flat backdrop connected to the edge removed). Shown via `LogoMark`/`Logo` with `contain`. Never redraw it. App icons are generated from it.
- **Animated intro** (`components/brand/AnimatedSplash.tsx`) plays over Home on every cold start (~2.7 s, blue `#60A5FA`): pop → shrink → keyframe bounce → hold → a circle in `colors.background` grows from the centre over the whole screen. Hands over from the native splash (same blue, same tiny logo).
- **History delete**: swipe a card right → red Delete (`ui/SwipeToDeleteRow`, gesture-handler v3 pan with `failOffsetY`). `scanRepository.remove/restore` persist at once (seed scans via `deletedSeedIds`); `useScanDeletion` adds optimistic hide + 5 s Undo snackbar (`Toast` `action`). Saved is the same record's flag, so it syncs automatically.
- `GradientFill` measures its parent (`onLayout`) because `100%` SVG sizing didn't resize on iOS.
- Deploy functions: `npx supabase@3.4.0 functions deploy <name> --use-api --yes` (no Docker). `supabase/functions` is excluded from the app tsconfig (Deno).
- **Auth = login on demand.** Guests get Home and the tabs (History/Saved/Profile show a sign-in prompt) with **no Supabase session** (anonymous sign-ins stay off). `useRequireAuth().requireAuth(href, reason)` opens `/auth` and continues to `href` after sign-in; closing the modal drops it. `scan` and `result/[id]` sit in `Stack.Protected guard={signedIn}`. Real enforcement is the DB: `anon` has no table/function/storage access. Env: `.env.local` with `EXPO_PUBLIC_SUPABASE_URL` + publishable key only (template `.env.example`); never a secret/service_role key. CLI: `npx supabase@3.4.0 db push --remote` (v3 defaults to local).
- **Preferences sync** (`PreferencesContext` → `data/profileRepository` + pure rules in `data/profileSync`): guests on-device; signed in = `public.profiles` (name, default category, notifications), cached per user, optimistic with queued retry. One-time guest → account copy only into fields still at default, flagged per account in `user_metadata.tagscan_prefs_migrated`. Reset while signed in resets the account (all devices).

## Status
**Done:** design system, Home, Choose Category, camera and upload, review, Item Description (category-driven), infinity loading, mock estimator, Result, Save, History, Saved, Profile/Settings, responsive and Dynamic Type handling, Supabase schema (Cloud), email auth with guest mode, cloud scan history (A/B isolation verified 39/39 + Stage A 11/11, 2026-11-26), preferences sync to `profiles` (Reset Preferences manually verified on Expo Go iOS + DB, 2026-11-26).
**Pending / known issues:**
- Item Description "+" adds up to 5 extra photos from the library (multi-select). Gemini identifies the item from the photos (`action: recognize`).
- The notifications toggle only stores the setting.
- Not yet verified on a physical iPhone by the assistant (web screenshots only).
- Price research: `research` returns verified listings (price text must be on the source page; URLs from Tavily only), cached 7 days in `market_cache`; daily limits per user in `api_usage` (research 15, recognize 30). Electronics drop other variants (storage, iBox/ex-inter, Pro/Max/Plus/mini/Ultra/FE; multi-size titles; "8/128" = 128 GB). Product links on search pages are followed with Tavily /extract (≤10 pages, ≤2 extra credits; any failure falls back to the search pages). Photo only for one listing on a single product page; 3+ photo listings = show only those. Gemini 429/5xx: backoff 2 s, 5 s, then fallback; fallbacks after temporary errors are not cached. Two-step matching: exact variant first; under 3 → same model with other storage/RAM/year/iBox (tier must match), extra brand+model search; result `match: similar` → low confidence + "Similar variants" badge. Listing titles are the source's own. Cache key `v7|`; logs `research {links, extract_ok, verified, with_photo, fallback}`. Fewer than 3 listings = no estimate. Tests: `npx deno@2 test supabase/functions/analyze-scan/`, `node --test src/data/market/priceStats.test.ts`. Secrets: `TAVILY_API_KEY`, `GEMINI_API_KEY`.
- Scan creation: upload photos → recognize → research → estimate in the app → `analyze-scan` (`claim_scan` → `finish_scan`; keeps URLs only for known marketplaces).
- Listings are asking prices, often from Tokopedia search pages.
- Test scans of the test accounts are soft-deleted; their 3 photos stay in Storage until a purge/orphan clean-up job exists (needs service role; not built). Old device-only scan stores (`tagscan.scans.v2.*`) are no longer read.
- No password reset yet.
- Next: verify on device; separate iBox / ex-inter and storage variants better.
