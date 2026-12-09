# MOODIFY — Android Health Connect Setup Guide

Because MOODIFY is built with Next.js, a standard web browser cannot access Android Health Connect directly. To connect real Android Health Connect data, wrap the app in **Capacitor** for Android and run the Supabase migration for `health_connections` and `health_records`.

## 1. Run the Supabase Migration
1. Open the **SQL Editor** in your Supabase Dashboard.
2. Run [`supabase/migrations/002_health_connections_and_records.sql`](supabase/migrations/002_health_connections_and_records.sql) (after `001_auth_profiles_and_mood_entries.sql`).
3. Confirm `public.health_connections` and `public.health_records` exist with **Row Level Security** enabled and the `health_records_dedup_idx` unique index active.

## 2. Install Capacitor for Android
In your project root:
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
```
`capacitor.config.ts` is already configured with `appId: "app.moodify.journal"` and `appName: "MOODIFY"`.

## 3. Configure Android Health Connect
1. In `android/app/build.gradle`, ensure `minSdkVersion` is at least **26** (Android 8.0+) and add the Jetpack Health Connect client dependency:
   ```gradle
   implementation "androidx.health.connect:connect-client:1.1.0-alpha11"
   ```
2. In `android/app/src/main/AndroidManifest.xml`, declare only the permissions MOODIFY requests:
   ```xml
   <uses-permission android:name="android.permission.health.READ_SLEEP" />
   <uses-permission android:name="android.permission.health.READ_STEPS" />
   <uses-permission android:name="android.permission.health.READ_EXERCISE" />
   <uses-permission android:name="android.permission.health.READ_HEART_RATE" />
   ```
   Also add the Health Connect intent filter / privacy rationale activity required by Android 14+.
3. Register a Capacitor `HealthConnect` plugin (`@CapacitorPlugin(name = "HealthConnect")`) implementing:
   - `checkAvailability()` → `{ available: boolean }`
   - `requestPermissions({ read: string[] })` → `{ granted: string[], denied: string[] }`
   - `readRecords({ types: string[], startDate: string, endDate: string })` → `{ records: { id, type, value, unit, startTime, endTime }[] }`
   - `revokeAllPermissions()` → `{}`

## 4. Build and Sync to Android
1. Build or point `capacitor.config.ts` (`server.url`) to your deployed HTTPS MOODIFY URL (or static export).
2. Sync and open Android Studio:
   ```bash
   npx cap sync android
   npx cap open android
   ```
3. Test on a physical Android device or Android emulator with the **Health Connect** app installed.

> Note: **Apple HealthKit** is not included in this integration and requires a separate native iOS Capacitor plugin and Apple Developer HealthKit entitlement.
