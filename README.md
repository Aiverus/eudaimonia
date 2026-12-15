# Eudaimonia — Personal Growth RPG

**Eudaimonia** is a mobile-first web RPG for personal growth (built to expand cleanly into a native mobile app) designed for young adults & students (18–25). It pairs a **Cozy Dark Tavern / Campfire** aesthetic with low-friction AI build forging, hardcore accountability mechanics, and an evidence-driven Growth Log.

## Key Features
- **5-Year Vision → Character Build Forge (`/onboarding`):** Enter your 5-year vision, baseline, Day 1 Oath, and safe comfort-zone boundaries to generate your RPG Class, 5 Core Attributes, learnable Skills, Year 1–5 Skill Tree, and phased 90-day Chapters.
- **Daily Tavern Hub (`/tavern`):** Morning Briefing oath lock-in, mandatory Daily Quests (1-line proof note required), Weekly Challenges, Chapter Boss Quests (deeper proof / link / photo upload), Optional Side Quests, and earned **Inn Rest Tokens** (1 per 10 disciplined days, scheduled in advance).
- **Hardcore Discipline Loop (`/campfire`):** Strict local midnight deadlines, multi-day **Skill / XP Decay** (including de-leveling), and **Progression-Locked Punishment Quests** calibrated to your safe comfort-zone boundaries.
- **Skill Tree & Character Sheet (`/tree`):** Live 5-Attribute Radar Chart, Skill XP & decay status monitors, and a Year 1–5 Phased Chapters progression tree.
- **Growth Log (`/log`):** **Then vs. Now** Day 1 vs. Today overlaid Attribute Radar, Day 1 Oath vs. Latest Campfire Reflection, 56-day Consistency Heatmap, XP vs. Decay curve, and proof/decay archive.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Works immediately in **Instant Guest Mode** (and includes a 1-click **14-Day Veteran Demo**).

### Optional AI & Cloud Sync Setup
Copy `.env.example` to `.env.local`:
- **AI Build / Punishment / Campfire Verdict:** Add `GEMINI_API_KEY` or `OPENAI_API_KEY` (if omitted, the Smart Archetype Fallback Engine runs automatically).
- **Supabase Cloud Sync:** Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then apply `supabase/schema.sql` in your Supabase project.

## Testing & Architecture
- **Pure RPG Engine (`src/lib/engine/`):** Zero React/DOM/Next.js dependencies — ready to share with React Native / Capacitor when expanding to mobile.
- Run unit tests: `npm test`
- Run production build: `npm run build`
