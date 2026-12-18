# ArewaWear — website + Android app

## 1. Run the website
    npm install
    npm run dev          # http://localhost:3000

Set your WhatsApp number at the top of `app/page.tsx` (`const WHATSAPP = "234..."`).

## 2. Build the Android app (Capacitor)
Needs: Node 20+, Android Studio (with an Android SDK), Java 17 (bundled with Android Studio).

    npm install
    npm run build            # creates the static site in /out
    npx cap add android      # first time only: creates the /android project
    npm run assets           # first time (and when icon changes): app icon + splash from /resources
    npm run build:android    # every time you change the site: build + copy into Android
    npm run android:open     # opens Android Studio

In Android Studio:
- Run on a phone/emulator with the green ▶ button, or
- Build ▸ Build Bundle(s)/APK(s) ▸ Build APK(s) to get a file you can install and share, or
- Build ▸ Generate Signed Bundle (AAB) to upload to Google Play.

Before publishing change `appId` in `capacitor.config.ts` (currently `com.arewawear.app`).

## 3. Or install as a PWA (no Android Studio)
Deploy the site (Vercel/Netlify, HTTPS) → open it in Chrome on Android → menu ▸ "Install app".
`public/manifest.webmanifest` and `public/sw.js` are already set up.

## Admin page
Open `/admin/` (there is an "Admin" link in the shop footer). Default PIN: `arewa2026` — change it in Admin ▸ Settings.
You can add/edit/hide products, manage tailors, see orders and custom requests (set their status), change the WhatsApp number and the top announcement, and back up / restore everything.
Data is stored on the device/browser for now (`app/store.ts`). To share one admin across all customers' phones, connect it to Supabase (see `SUPABASE-SETUP.md`).

## Notes
- Product photos load from Pexels, so they need internet. For a Play Store app, download them into `public/images/` and point `image:` in `app/page.tsx` at them.
- Language (English/Hausa) is in `app/i18n.ts`.
- `preview.html` = standalone preview of the website.

## Tailor page and sewing flow

Tap a tailor to open their page. It shows:
- how many clothes are in the queue, the average days per cloth, and an estimated ready date
- ratings, comments and a review form (sample reviews are marked and can be deleted in Admin)
- sewing prices, plus contact by WhatsApp, phone call, or in-app chat

"Give this tailor my cloth" starts a 5-step wizard:
cloth details -> measurements (or "tailor measures me") -> payment (transfer / cash, 50% deposit or full) -> pickup or delivery -> confirm.

### Admin additions
- **Sewing jobs**: status, paid, WhatsApp the customer, delete
- **Messages**: chat threads per tailor, with replies
- **Reviews**: delete any review
- **Tailors**: phone, address, queue, average days, workers, accepting work, 4 prices
- **Settings**: bank name / account name / number and delivery fee. Fill these in, and set the real WhatsApp number.

Note: chat, reviews, and jobs are stored on each device until the Supabase backend is connected via `app/store.ts`.

## Supabase (shared online data)
See `SUPABASE-SETUP.md`. Leave `.env.local` empty to keep using device-only storage.

## Accounts (sign in / create account)
The header account icon (and the menu) opens sign-in. "Create account" first asks the user type (Buyer, Seller, Tailor), then username, email, phone number, date of birth, address, country and a password. Details are filled in automatically in the tailor order form, custom form and reviews. Admin has a new **Users** tab. Accounts are saved on the device until a backend is connected (`app/auth.ts`).

## Tailor shop ("My Shop")
A **tailor** account goes to `/tailor/` after sign-up or sign-in (menu: "Open my shop"). Tabs: Orders (status, paid, WhatsApp), My work (post finished clothes with photo and price; shown on the public tailor page), Chats (customers who wrote to the shop, reply), Payments (own bank details, cash on/off, deposit %), Profile (shop name, days per cloth, workers, price for each outfit, open/closed). **Buyer** and **seller** accounts return to the main page (seller profile comes next).


## Seller store (new)

Choose **Seller** when you create an account and you get **My Store** at `/seller/`:

- **Products** – add photo, name, price, category, sizes, stock, description. Edit, mark sold out, delete. Products show on the main page straight away (and hide if you close the store).
- **Orders** – orders from buyers that contain your products. Change status, WhatsApp the buyer.
- **Chats** – buyers chat with your store from the product page ("Chat with seller").
- **Payments** – bank details, cash on delivery/pickup, delivery on/off and delivery fee.
- **Store** – store name, about, city, phone, address, open/closed.

Like the tailor side, this data is saved on the device until a backend is connected.
