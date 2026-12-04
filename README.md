# CHAOS VERSE — 3D Cyber Endless Runner & Full-Stack Platform

Original cross-platform 3D futuristic endless runner built with **React + TypeScript + Tailwind CSS + Three.js PBR/Bloom**, backed by a **Python FastAPI + Async SQLAlchemy + Alembic** server, and packaged natively for Android (**`.apk` / `.aab`**) via `WebViewAssetLoader`.

## Architecture Overview
- **`web/`** — React 19, TypeScript, Tailwind CSS v4, Three.js (`PMREMGenerator` IBL lighting, `EffectComposer` + `UnrealBloomPass` on High preset, procedural Sobel Normal Maps, articulated hero/train/drone 3D rigs, 6-state animation machine, object-pooled VFX).
- **`backend/`** — Python 3.12 FastAPI, Async SQLAlchemy 2.0, Alembic migrations, Argon2 password hashing, JWT access + rotating refresh tokens, server-side run telemetry validation, protected Owner Admin dashboard, and `.env.example` configuration.
- **`android/`** — Native Android Gradle project (`compileSdk 35`, `minSdk 23`, `targetSdk 34`) bundling `web/dist` via `WebViewAssetLoader`.

## Quick Start

### 1. Backend Setup (`backend/`)
```powershell
cd D:\CHOSGAME\backend
copy .env.example .env
pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- **PostgreSQL Production:** Set `DATABASE_URL=postgresql+asyncpg://user:pass@host:5432/chaosverse` in `.env` before running `alembic upgrade head`.
- **Owner Admin Account:** Set `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_USERNAME`, and `ADMIN_BOOTSTRAP_PASSWORD` in `.env` prior to first startup.

### 2. Frontend Setup (`web/`)
```powershell
cd D:\CHOSGAME\web
npm install
npm run dev
```
Production build:
```powershell
npm run build
```

### 3. Automated Backend Tests
```powershell
cd D:\CHOSGAME\backend
python -m pytest -v
```

### 4. Android APK & Google Play AAB Build (`android/`)
1. Build web bundle and sync into Android assets:
   ```powershell
   cd D:\CHOSGAME\web
   npm run build
   Remove-Item -Recurse -Force ..\android\app\src\main\assets\www\* -ErrorAction SilentlyContinue
   Copy-Item -Recurse -Force dist\* ..\android\app\src\main\assets\www
   ```
2. Compile signed release builds:
   ```powershell
   cd D:\CHOSGAME\android
   gradle assembleRelease bundleRelease --no-daemon
   ```
   Outputs: `android/app/build/outputs/apk/release/app-release.apk` and `android/app/build/outputs/bundle/release/app-release.aab`.
