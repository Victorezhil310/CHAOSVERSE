# CHAOS VERSE — Technical Audit Report & Target Architecture (Phases A & B)

> **Status:** Phase A (Inspection & Hardware Audit) and Phase B (Architecture & Plan) complete. No application source code was modified during Phase 0 inspection.

---

## 1. Hardware & Development Environment Audit

### System Hardware (Measured)
| Component | Observed Specification | Studio Assessment & Calibration |
|---|---|---|
| **CPU** | Intel(R) Core(TM) i5-10400 @ 2.90GHz (`6` cores / `12` threads, `2904 MHz`) | Ample concurrency for parallel Vite + FastAPI + Gradle builds and multi-lane game physics |
| **RAM** | `15.92 GB` physical (`5.31 GB` free at inspection) | Constrained free headroom while running browser + Android Gradle daemons; avoid heavy IDE stacks (Unity/Docker) simultaneously |
| **GPU** | NVIDIA GeForce GTX 1660 SUPER (**6 GB dedicated VRAM**, `6,442,450,944` bytes; Driver `32.0.16.1088`) | Strong 1080p Turing WebGL2 GPU; supports `1024–2048px` shadows, PBR normal/roughness maps, `PMREMGenerator` environment lighting, and selective `EffectComposer` bloom at 60+ FPS |
| **Storage** | `C:` (`121.84 GB` free / `354.06 GB` used) + `D:` (`1182.99 GB` free / `680.01 GB` used) (~2 TB total) | Large workspace capacity for builds, assets, and local database artifacts |
| **OS** | Microsoft Windows 11 Home Single Language (`10.0.26300`, 64-bit) | Full native PowerShell, Python, Node.js, and Android SDK support |

### Available Development Tools (Verified)
- **Node.js `v24.18.0`** & **`npm 11.16.0`** (React, TypeScript, Tailwind CSS, Vite, Three.js toolchain)
- **Python `3.12.10`** & **`pip 26.1.2`** — pre-installed production libraries: **`fastapi 0.110.0`**, **`uvicorn 0.28.0`**, **`SQLAlchemy 2.0.28`**, **`alembic 1.18.4`**, **`aiosqlite 0.22.1`**, **`asyncpg 0.31.0`**, **`argon2-cffi 25.1.0`**, **`bcrypt 5.0.0`**, **`slowapi 0.1.10`**, **`email-validator 2.3.0`**
- **Java JDK `21.0.11`**, **Android SDK** (`android-34`, `android-35`, `android-36`, `36.1`, `android-CANARY`; build-tools `34.0.0`–`37.0.0`), **Gradle `8.13`**, **Git `2.54.0`**
- **Not Installed Locally:** Unity Editor (`2022.3.20f1 LTS`), Blender, PHP / Composer, Docker, PostgreSQL server CLI (`psql`)

### Quality & Workflow Calibration
- **Desktop High Preset (`GTX 1660 SUPER`):** `min(dpr, 2)`, `ACESFilmicToneMapping`, `1024px` PCFSoft shadows, procedural normal/roughness PBR maps, `PMREMGenerator` procedural cubemap reflections, `UnrealBloomPass` (subtle threshold), instanced Cyber City geometry, and object pooling.
- **Mobile / Low & Medium Presets (`WebView` APK/AAB):** `dpr` `1.0` (`Low`) / `1.5` (`Medium`), shadows disabled on `Low`, post-processing bloom off on `Low`, simplified particle caps, and adaptive auto-quality fallback if sustained FPS drops.

---

## 2. Existing Repository Inspection (Phase 0 Findings)

### Git Repository
- **Remote:** `https://github.com/Victorezhil310/CHAOSVERSE.git` (`main` branch, latest commit `e9ec257`).
- **Active Top-Level Modules:**
  - `D:\CHOSGAME\web\` — Active Vite `6.4.6` + Three.js `0.170.0` game frontend.
  - `D:\CHOSGAME\android\` — Native Android Studio Gradle shell (`compileSdk 35`, `minSdk 23`, `targetSdk 34`) wrapping `web/dist` via `WebViewAssetLoader`, initializing Firebase Analytics, Google Play Games v2, and AdMob SDK (`MainActivity.java`).
  - `D:\CHOSGAME\CHAOSVERSE\` — Legacy Unity C# source tree (`v0.1.0` prototype; non-compilable locally without Unity Editor).
  - `D:\CHOSGAME\builds\` — Compiled outputs (`CHAOSVERSE-v1.0.apk`, `CHAOSVERSE-v1.0.aab`).

### Frontend, Backend, Database & Mechanics Audit
| Area | Current State | Issues / Broken / Missing Features |
|---|---|---|
| **Frontend Framework** | Vanilla JS DOM innerHTML injection (`web/src/pages/*.js`, `web/src/styles.css`) | Not yet using React + TypeScript + Tailwind CSS; lacks Login, Register, Dashboard, Profile, Inventory, Game History, Rewards, and Admin pages |
| **Backend API** | **None exists** | No server authentication, score verification, purchase validation, leaderboard persistence, or admin RBAC |
| **Database** | **None exists** (`localStorage` key `chaosverse_king_runner_user_v1` in `web/src/layers/dataLayer.js`) | User data lives only in browser storage; fake `INITIAL_RANKING` array (`lines 45–51`); resets on clear-site-data |
| **Fake / Broken UI Flows** | `web/src/pages/metaPages.js` (`#sh-bonus`, lines `216–221`) | "Watch Ad" immediately grants `+1,000 Coins` client-side without ad callback or server verification (violates Rules 4 & 10) |
| **3D Models & Animations** | `web/src/engine/models.js`, `animations.js` | Character/obstacle geometry uses coarse `Box`/`Cylinder`/`Sphere` primitives; missing proportioned multi-segment joints, proper rigging feel, landing/victory/defeat animations, normal maps, env maps, bloom, LOD, and object pooling |
| **Gameplay Systems** | `web/src/engine/physics.js`, `aiSystem.js`, `runner3dLayer.js` | Has 3 lanes, jump/slide/attack, crates, ramps, carts, drones, coins, 4 biomes. Missing **in-run player Health + Revive**, **in-run Diamond collectibles**, **animated billboards/neon signage**, and **server-verified Run Sessions** |
| **Unused Assets & Deps** | `web/package.json` + `web/public/assets/` | `firebase` (`^11.0.0`) is installed in `web/package.json` with **0** imports in `web/src/`. Three static `.jpg` files (`hero_character.jpg`, `impostor_scene.jpg`, `menu_castle.jpg`) are unused in `web/src/` |

---

## 3. Target Architecture & Stack Decisions (Phase B)

### Selected Unified Stack (1 Backend + 1 Modern Frontend)
1. **Frontend (`D:\CHOSGAME\web`):** Upgrade cleanly to **React 19 + TypeScript + Tailwind CSS + Three.js (`^0.170.0`)** inside the existing Vite app while preserving `base: './'` for `android/` `WebViewAssetLoader`.
2. **Backend (`D:\CHOSGAME\backend`):** **Python 3.12 + FastAPI (`0.110.0`) + SQLAlchemy (`2.0.28`) Async + Alembic (`1.18.4`) + Argon2 (`argon2-cffi`) + JWT (`PyJWT` / `cryptography`) + SlowAPI rate limiting**.
   - *Why FastAPI over PHP/Node mixing:* Python `3.12.10` with FastAPI, Uvicorn, SQLAlchemy, Alembic, Argon2, asyncpg, and aiosqlite is already installed on this workstation; provides automatic OpenAPI schemas, Pydantic v2 validation, async DB pooling, and one clean backend language without mixing PHP/C#/Java.
3. **Database Schema (PostgreSQL-compatible SQLAlchemy + Alembic):**
   - Configured via `DATABASE_URL` in `.env` (supports `postgresql+asyncpg://...` in production and zero-config `sqlite+aiosqlite:///./chaosverse.db` locally since `psql`/Docker are not installed).
   - **Tables (20 entities with FK/PK/Indexes):**
     `users`, `user_profiles`, `user_settings`, `refresh_tokens`, `email_verifications`, `password_resets`, `characters`, `inventory_items`, `user_inventory`, `user_characters`, `character_upgrades`, `game_sessions`, `game_history`, `scores`, `transactions`, `missions`, `user_missions`, `achievements`, `user_achievements`, `daily_bonuses`, `notifications`, `purchases`, `audit_logs`, `level_configs`.
4. **3D Graphics & Rendering Upgrades (`web/src/engine/`):**
   - Procedural multi-part articulated Cyber-Hero rig + proportioned futuristic clothing/visor/thrusters/weapons + 6 animation states (`run`, `jump`, `slide`, `land`, `victory`, `defeat`).
   - Detailed Cyber City, Mountain, Forest, and Neon City tracks with moving Maglev trains, road barriers, hazard pylons, emissive billboards, normal + roughness maps, `PMREMGenerator` environment lighting, `EffectComposer` + `UnrealBloomPass` (High preset), object pooling, and LOD switching.
5. **Security & Privacy Architecture:**
   - Passwords hashed with `Argon2id` (`argon2-cffi`).
   - Short-lived Access JWT (`15 min`) + rotating Refresh Token hash stored server-side.
   - Strict public vs private separation: leaderboards expose only public handle + avatar + rank/score; private email, stats, settings, transactions, and audit logs require verified JWT + ownership/Admin role checks (`require_admin` dependency in FastAPI).
   - Server-side run telemetry validation (duration vs distance/coins bounds) before persisting rewards or leaderboard scores.

---

## 4. Phased Execution Plan (Phases C – J)

| Phase | Scope | Key Deliverables | Verification Gate |
|---|---|---|---|
| **Phase A** | Existing project inspection & hardware audit | Hardware & repo audit (`TECH_AUDIT_AND_PLAN.md`) | Completed |
| **Phase B** | Architecture, DB schema & implementation roadmap | Stack choices, 20+ table ERD, API surface, execution plan | Completed |
| **Phase C** | Premium 3D Graphics, PBR, Post-Processing & Main Menu | Upgraded hero rig, vehicles/trains, billboards, normal maps, bloom, animated Cyber Main Menu | Live browser FPS & visual inspection |
| **Phase D** | Complete Core Gameplay Loop | 3-lane physics, health & shield, revive flow, diamonds, combo/missions, keyboard/mouse/touch | Live run collision, health, revive, & touch verification |
| **Phase E** | Real FastAPI Backend + Persistent Database + Alembic | Auth/JWT/email-reset/stats/sessions/inventory/missions/leaderboard/notifications/purchases APIs + `.env.example` | Automated `pytest` API + DB persistence tests |
| **Phase F** | Complete React + TS + Tailwind Frontend, Profile & Private Settings | Login/Register, Dashboard, Profile, Private Settings, Shop, Inventory, Missions, Rewards, Leaderboard, History | End-to-end auth, persistence across reloads |
| **Phase G** | Protected Owner Admin Dashboard | Server-enforced RBAC Admin UI & APIs (analytics, user ban/unban, item/mission/level config, audit logs) | Unauthorized `403` vs Admin `200` tests |
| **Phase H** | Monetization & Security Hardening | Server-verified reward grants, Play Billing / AdMob receipt hooks, Argon2, rate limits, CSRF/XSS headers | Security & rate-limit test suite |
| **Phase I** | Optimization & Full QA | Object pooling, LOD, unused asset/dep cleanup, Low/Med/High verification, full test pass | `npm run build`, `pytest`, headless browser E2E |
| **Phase J** | Android APK/AAB, Documentation & GitHub Push | Updated `README.md`, deployment docs, release `APK`/`AAB` build, clean `git push origin main` | Verified `APK`/`AAB` + `git status` clean |
