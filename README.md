# Isai Flow – Tamil Internet Radio Aggregator

![Vibe Coding](https://img.shields.io/badge/Vibe-Coding-FF69B4?style=for-the-badge&logo=rocket)
[![Build Status](https://github.com/gurubaladhinesh/isai-flow/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/gurubaladhinesh/isai-flow/actions/workflows/build.yml)
![GitHub stars](https://img.shields.io/github/stars/gurubaladhinesh/isai-flow?style=for-the-badge&color=FFD700)
![GitHub forks](https://img.shields.io/github/forks/gurubaladhinesh/isai-flow?style=for-the-badge&color=blue)
![GitHub issues](https://img.shields.io/github/issues/gurubaladhinesh/isai-flow?style=for-the-badge)
![Built with Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=next.js&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)


Isai Flow is a single-page **Tamil internet radio** web app built with **Next.js (App Router)**, **Tailwind CSS**, and **Lucide Icons**. It aggregates Tamil radio stations from the Radio Browser API and provides a Spotify-like listening experience.

**Live at: [https://www.isaiflow.in/](https://www.isaiflow.in/)**

## Tech Stack

- **Framework**: Next.js 16 (App Router), React 19
- **UI**: Tailwind CSS 4, Lucide Icons
- **Language**: TypeScript
- **Playback**: HTML5 audio, with [hls.js](https://github.com/video-dev/hls.js) loaded only for HLS streams
- **Data Source**: [Radio Browser API](https://www.radio-browser.info/), with mirror fallback

## Features

- A home page that follows the listener's clock: bakthi at dawn, FM and news in the morning, film songs in the afternoon, hits in the evening and old melodies at night (`src/lib/day-parts.ts`), above an A–Z directory of every station.
- The whole Tamil catalogue (~210 stations, found by language, tag and name) loads with the page: instant search, filters by genre and country, and a **Surprise me** button. The app never picks religious stations other than Hindu ones by itself (`canSuggest` in `src/lib/categories.ts`); they play when chosen from the list.
- Genre pages (film songs, FM, retro, devotional, Carnatic, news, comedy) and location pages, matched on station names as well as tags.
- Persistent player with:
  - Play / pause, next / previous station, volume, and a heart to favorite the station that is playing. Until a station is chosen, play on the home page starts one of the six suggested at the top, and next / previous stay with those; after picking one from the A–Z list or a station page they stay in its genre
  - Lock-screen, notification, car-display and headphone-button controls (Media Session API)
  - Shuffle: **Surprise me** turns it on, and until you pick a station yourself, ⏭ (in the app, the phone notification, a car's controls or headphones) plays another surprise station; ⏮ goes back
  - Reconnects by itself when the internet drops: it checks for a connection every half second and resumes as soon as it is back. A short tone plays if the radio goes quiet. During an outage an inaudible loop keeps the page running, so a phone can reconnect in the background
  - Cast / AirPlay button to play on a TV or speaker, where the browser supports it
  - Automatic fallback to a station's other stream URL, https upgrade for http streams, and a 20 s limit to start playing, with a message after 5 s (a surprise tries up to 10 stations, waiting 5 s for the first and 0.2 s less for each further one)
  - A station that only streams over http, which browsers block on a secure page, opens in a new tab when played, also by next / previous (but not from the lock screen). Surprises pass over it. If its server also has https, save that address in `src/data/stations.json` and it plays here
  - Plays are reported to Radio Browser so its popularity ranking stays accurate
- Favorites and recently played, saved on the device.
- Station pages with share buttons, FAQs, structured data and related stations.
- Short station URLs (`/station/hello-fm`) that never change: `src/data/stations.json` fixes each station's URL and name, whatever Radio Browser does. Older URLs with an ID redirect to them. A weekly workflow (`stations.yml`) opens a pull request with new stations, IDs and stream addresses; edit a new station's `slug` there before merging, never after.
- Old links to stations that have left the directory show similar stations instead of a dead end.
- Google Analytics events: `station_play`, `stream_open_new_tab`.
- Installable as an app (web manifest with PNG and maskable icons, a small service worker with an offline page). An **Install app** button in the menu and a dismissable banner keep offering it after the browser's own one-time prompt; on iPhone/iPad they show the Add to Home Screen steps.

## Local Development

```bash
git clone https://github.com/gurubaladhinesh/isai-flow.git
cd isai-flow

npm install
npm run dev
```

Then open `http://localhost:3000` in your browser.

Optional settings are listed in `.env.example` (Google Analytics and Search Console).

## Android app

The Google Play app is a small wrapper around the live site. See [`android/README.md`](android/README.md).

## Tests

```bash
npm test            # run once
npm run test:watch  # re-run on save
```

Tests use [Vitest](https://vitest.dev/) with jsdom. The player tests
(`src/context/PlayerContext.test.tsx`) drive a fake `<audio>` element and
fake timers, so they cover link fallback, retries, timeouts, HLS, Surprise
me, reconnecting and lock-screen controls without any network access.
CI runs them on every push and pull request.