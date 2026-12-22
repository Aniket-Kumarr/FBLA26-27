# CLT CommunityHub

**Charlotte's digital resource hub: one searchable, mapped directory of the clubs, non-profits, events, and services people need.**

Built by **Aniket Kumar** and **Abhiram** for the FBLA **Website Coding & Development** event, 2026–27.
Topic: *Digital Resource Management Website*.

---

## The problem and who it's for

Charlotte has hundreds of student clubs, non-profits, classes and community services, but they are scattered across Instagram pages, school flyers and word of mouth. A teen looking for a STEM tutoring group, a volunteer opportunity or a mental-health community has no single place to look, and small organizations have no easy way to be found.

- **Audience:** Charlotte teens and families, and the organizations that want to reach them.
- **Purpose:** turn scattered community information into one shared resource people can search, map, ask questions about and join.

The statistics behind this framing (Charlotte's population, teen mental health, volunteering rates, smartphone access) are cited inline on the site and listed in APA 7 format on the **Sources** page (`lib/sources.ts`).

## How the site answers the topic

| Topic word | What the site does |
|---|---|
| **Shared resources** | A directory of real Charlotte listings stored in Supabase, grouped into Classes, STEM, Health & Wellness, Community & Service, and Other |
| **Information** | Each listing's description, location and meeting time; a 3D map of where everything is; cited facts on every page |
| **Requests** | A Join Us page that sends people and organizations to a registration form; accounts with email/password or Google sign-in |
| **Services** | An AI assistant (Google Gemini) that answers questions using the hub's own listings; star ratings and reviews on each listing |

## Features

- **Forgiving search** (`lib/search.ts`): ignores case, accents and punctuation, matches words in any order, and allows small typos using an edit-distance algorithm we wrote ("tutring" finds "tutoring"). Results are ranked, with name matches first.
- **Search from the first screen** (`components/home/HeroSearch.tsx`): picking a result in the hero takes the visitor to that listing's building in the mini Charlotte. Anything else is passed on to the full directory. The hero and the dashboard share one accessible search box (`components/SearchBox.tsx`).
- **3D map** (`components/objects/CharlotteMap3D.tsx`): MapLibre GL with 3D buildings. Picking a listing flies the camera to it. Browsers that can't use WebGL get a 2D Leaflet map instead (`CharlotteMap.tsx`), so the map works everywhere.
- **AI assistant** (`app/api/chat/route.ts`, `components/ChatbotButton.tsx`): Gemini answers from a knowledge base built from our listings, plus the current rows in Supabase, and stays on topic. If the assistant is unavailable, people see a plain-language message and can keep using search and the map.
- **Accounts** (`lib/auth.ts`): NextAuth with Google OAuth and email/password. Passwords are hashed with bcrypt. Account helper routes only act on the signed-in user's own account.
- **Saved listings and skyline:** each listing has its own small building, drawn in code from its name and category. Saving a listing lights the building's windows and adds it to the member's skyline, where it works as a shortcut (saved in the browser).
- **Works without the database:** if Supabase can't be reached, the dashboard shows the team's written copy of all 58 listings and says so.
- **Reviews:** 1–5 star ratings and comments on each listing (currently saved in the browser).
- **Mini Charlotte** (`components/three/mini-charlotte/`, `components/home/CityExplorer.tsx`): a 3D model city where every building is one of our listings. Colour shows the category and the roof shape shows the type (club, non-profit, service, event or class). Every shape is generated in our own code, with no 3D model files. The same listings appear underneath as a plain list, so keyboards, screen readers and browsers without WebGL miss nothing
- **3D graphics:** a Three.js staircase hero, a network graph, and a night-to-day Charlotte skyline. All of them respect the Reduce motion setting.

## Accessibility

Designed against WCAG 2.2:

- Skip link, full keyboard navigation and visible focus styles
- ARIA labels, roles and live regions (search results, chat messages and form errors are announced to screen readers)
- An accessibility menu on every page: **Larger text, Reduce motion, High contrast, Underline links, Readable font**. Choices are saved and applied before the page first paints, so there's no flash.
- Night-navy background (`#0B1020`) with text and accent colors at 9.5:1 to 18.9:1 contrast, beyond WCAG AAA (7:1)
- Atkinson Hyperlegible body font, designed by the Braille Institute for low-vision readers

## Tech stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router), React 18, TypeScript |
| Styling | Tailwind CSS + `app/globals.css` |
| Database | Supabase (Postgres) with Row-Level Security |
| Auth | NextAuth.js v4 (Google OAuth + credentials), bcryptjs |
| AI | Google Gemini via `@google/generative-ai` |
| Maps | MapLibre GL JS **v5** (3D), Leaflet + React Leaflet (fallback), CARTO Dark Matter basemap, OpenStreetMap data |
| Graphics & motion | Three.js, Framer Motion |
| Icons & fonts | Heroicons (via React Icons), Nunito, Atkinson Hyperlegible |

## Project structure

```
app/                     Pages (Next.js App Router)
  page.tsx               Home page
  about/ resources/ join-us/ sources/    Public pages
  dashboard/             Signed-in directory: search, map, reviews, assistant
  signin/ get-started/   Sign-in and sign-up
  not-found.tsx          Custom 404
  api/
    auth/[...nextauth]/  NextAuth handler
    signup/              Email/password sign-up
    chat/                Gemini assistant
    check-user-age/      "Was this account just created?" (signed-in user only)
    delete-user/         Delete your own account (signed-in user only)
components/
  a11y/                  Accessibility menu and provider
  dashboard/             Filters, listing cards, saved skyline, review and guide dialogs
  objects/               3D map, GPS, signposts, route steps
  home/                  Home page sections (hero search, city explorer)
  three/                 Three.js scenes, including the mini Charlotte
  fx/                    Motion and visual effects
lib/
  auth.ts                NextAuth configuration
  search.ts              Typo-tolerant search
  sources.ts             Cited sources and software credits
  communityData.ts       Curated listing data for the marketing pages
  listings.ts            Turns database rows or written text into listings
  listingText.ts         The written copy of all 58 listings (also feeds the assistant)
  useDirectory.ts        Loads the dashboard's listings, with the written copy as backup
  useSavedListings.ts    Saved listings, kept in the browser
  useReviews.ts          Reviews, kept in the browser
  useListings.ts         Listing loader for the home page map
*.sql                    Supabase setup scripts (see below)
```

## Running it locally

**Requirements:** Node.js 18+ and npm.

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create `.env.local` in the project root with these variables. **Never commit this file.**

   | Variable | What it's for |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable (anon) key |
   | `SUPABASE_SERVICE_ROLE_KEY` | *Optional.* Server-side key for auth; otherwise run `supabase_auth_functions.sql` |
   | `NEXTAUTH_URL` | e.g. `http://localhost:3000` |
   | `NEXTAUTH_SECRET` | Random string used to sign sessions |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | *Optional.* Enables Google sign-in |
   | `GEMINI_API_KEY` | Enables the AI assistant (free key from Google AI Studio) |
   | `GEMINI_MODEL` | *Optional.* Overrides the default model, `gemini-3.5-flash` |

3. Set up Supabase. In the Supabase SQL Editor, run these in order:
   1. `supabase_setup.sql` creates the `users` table
   2. `supabase_auth_functions.sql` adds auth lookup functions (skip if you use the service role key)
   3. `fix_signup_rls.sql` sets the sign-up insert policy
   4. `supabase_listings_rls.sql` allows public read access to listings
   5. `add_classes.sql` and `update_charlotte_coordinates.sql` are data helpers for listings
   - `check_lisitngs_schema.sql` is a read-only check of the table's columns

   > The listings table is spelled `lisitngs` in the database. The code uses that name on purpose. Renaming it needs a migration.

4. For Google sign-in, add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI in Google Cloud Console (see `AUTH_SETUP.md`).
5. Start the dev server:
   ```bash
   npm run dev
   ```
   Then open http://localhost:3000.

Other scripts: `npm run build` (production build), `npm run start` (serve the build), `npm run lint`.

## Originality and credits

All pages, components, styles and logic were written by our team. **No website templates, themes or starter layouts were used.** Open-source libraries are used as building blocks and credited below. The full list is also shown on the site's **Sources** page (`CREDITS` in `lib/sources.ts`).

| Library / asset | Used for | License |
|---|---|---|
| Next.js, React | Application framework and UI | MIT |
| Tailwind CSS | Styling and responsive layout | MIT |
| Supabase JS | Database client | MIT |
| NextAuth.js | Sign-in | ISC |
| bcryptjs | Password hashing | BSD-3-Clause |
| Google Gemini API (`@google/generative-ai`) | AI assistant | Apache-2.0 (SDK); Gemini API terms |
| MapLibre GL JS | 3D map | BSD-3-Clause |
| Leaflet, React Leaflet | Fallback map | BSD-2-Clause, Hippocratic-2.1 |
| CARTO Dark Matter | Basemap style | CC BY 3.0 |
| OpenStreetMap | Map data and fallback tiles | ODbL |
| Three.js | 3D graphics | MIT |
| Framer Motion | Animation | MIT |
| Heroicons (via React Icons) | Icons | MIT |
| Nunito, Atkinson Hyperlegible (Google Fonts) | Typefaces | SIL Open Font License |

Research sources (U.S. Census Bureau, CDC YRBS, Pew Research Center, AmeriCorps, Eccles & Barber, W3C WCAG 2.2, Nielsen Norman Group) are cited in APA 7 on the Sources page.

## Team

- **Aniket Kumar**
- **Abhiram**

Ardrey Kell High School, Charlotte, NC.
