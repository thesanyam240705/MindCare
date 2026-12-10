# MindCare Mobile App (Expo + React Native + TypeScript)

Mobile companion for **MindCare**, matching the web frontend's sage/cream palette (`#f7f8f4`, `#2e6e56`, `#e8f1e8`) and connecting to the shared Flask backend.

## Features
- **Check-in (`HomeScreen`)**: 5-question reflection check-in wired to `POST /api/check-in` + emergency Safety Modal (`112` / `14416`).
- **Dashboard (`DashboardScreen`)**: Live affirmation (`GET /api/affirmation`) + 7-day mood trend bar chart from on-device `AsyncStorage`.
- **Mood Journal (`JournalScreen`)**: Local mood & reflection entries + optional **Research NLP Language Indicator** calling `POST /api/language-signal` with automatic crisis resource alert on high-risk flags.
- **Self-Care Planner (`PlannerScreen`)**: Daily Nourishment Foundations (hydration, movement, mindful pause, wind-down) + categorized intentions checklist.
- **Calm Toolkit (`ToolkitScreen`)**: Animated guided breathing circle, 5-4-3-2-1 grounding exercise, and self-compassion prompt.
- **Support & Server Config (`SupportScreen`)**: Direct `tel:112` / `tel:14416` links and an editable Flask Backend URL tester for physical phones.

## Run on Your iPhone or Android ($0)

1. Start the Flask backend from the repo root:
   ```bash
   backend/.venv/bin/python backend/app.py
   ```
   *(Flask binds to `0.0.0.0:5001` by default so devices on the same Wi-Fi/hotspot can reach it.)*

2. Start Expo in `mobile/`:
   ```bash
   cd mobile
   npx expo start
   ```

3. Open **Expo Go** on your iPhone or Android phone (free on App Store / Play Store) and scan the QR code.
   - If your campus Wi-Fi blocks local device connections, switch to a mobile hotspot or run `npx expo start --tunnel`.
   - Inside the app, tap **Support** (top-right) -> **Flask Backend URL**, enter `http://<YOUR_LAPTOP_LAN_IP>:5001`, and tap **Save & Test Connection**.

## Build a Standalone Android `.apk` (Free via EAS Build)
```bash
npm install -g eas-cli
eas login
cd mobile
eas build --platform android --profile preview
```
Download the generated `.apk` link onto any Android phone (no Google Play fee required).
