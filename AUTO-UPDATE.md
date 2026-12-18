# Auto-update: change once, website and Android app both update

## One-time setup
1. Create a free account on https://github.com and make a new private repository (e.g. `arewawear`).
2. Upload your project to it (do NOT upload `node_modules`, `out`, `.next`, `android/build`). With Git installed:
   ```
   git init
   git add .
   git commit -m "first version"
   git branch -M main
   git remote add origin https://github.com/YOUR-NAME/arewawear.git
   git push -u origin main
   ```
3. Create a free account on https://vercel.com, click **Add New > Project**, import the repository and press **Deploy**. You get a link like `https://arewawear.vercel.app`. That is your live website.
4. Open `capacitor.config.ts` and set `LIVE_SITE_URL` to that link (or run `set CAP_SERVER_URL=https://arewawear.vercel.app` in the terminal before the next step).
5. Build the APK ONE more time: `npm run build:android`, then Build APK in Android Studio, and install it.

## Every change after that
1. Change the code, then `git add .`, `git commit -m "what changed"`, `git push`.
2. Vercel rebuilds in about a minute.
3. Reopen the app (or refresh the website). The change is there. No new APK.

## When you still need a new APK
Changes to the app icon, splash screen, app name, permissions, or Capacitor plugins. These are part of the Android shell, not the website.

## Notes
- The app needs internet to load the first time. After that, the built-in cache can open the last version offline.
- Shop data (products, orders, chat) is still saved per device until a backend is connected. Updating the code does not change the data customers already saved.
