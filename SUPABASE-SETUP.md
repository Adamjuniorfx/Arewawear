# Connect ArewaWear to Supabase (shared database)

**Status:** the project `arewawear` is created in London (eu-west-2) and the database rules are applied. The keys are already in `.env.local`. A few steps are left in the Supabase dashboard (see "Still to do" at the end).

Until you do this, the app saves everything on each phone only. After it, tailors, sellers, buyers and admins on different phones share the same orders, chats and products.

## 1. Create the project
1. Go to https://supabase.com, sign up, and click **New project**.
2. Pick a name (for example `arewawear`), a database password (save it somewhere safe), and the region closest to Nigeria.
3. Wait for it to finish setting up (a couple of minutes).

## 2. Create the database tables
1. In the project, open **SQL Editor** > **New query**.
2. Open `supabase/schema.sql` from this folder, copy all of it, paste it, and click **Run**.
3. You should see "Success. No rows returned".
   - If you ran an older version of this file before, run this new one too. It updates the rules and keeps your data.

## 3. Allow visitors and sign-ups
1. Open **Authentication** > **Sign In / Providers** (or **Providers**).
2. Turn on **Anonymous sign-ins**. This lets a visitor place an order or chat without making an account.
3. Open the **Email** provider and turn **off** "Confirm email". Otherwise new buyers, tailors and sellers can't sign in until they click a link in an email. (Turning it off means anyone can sign up with an email address they don't own. For a launch, you can turn it back on later and set up your own email sending.)
4. Save.

## 4. Make yourself the admin
1. Open **Authentication** > **Users** > **Add user** > **Create new user**.
2. Enter your email and a strong password, then tick **Auto Confirm User** and create the user.
3. Click that user and copy its **UID**.
4. Back in **SQL Editor**, run this with your UID in place of the example:
   `insert into public.admins (uid) values ('PASTE-YOUR-UID-HERE');`
5. In the app's Admin page, sign in with that email and password (the Admin page asks for an email in cloud mode).

## 5. Connect the app
1. In **Project Settings** > **API**, copy the **Project URL** and the **anon public** key.
2. In the project folder, copy `.env.example` to `.env.local` and paste the two values:
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
3. Run `npm run build` (or `npm run build:android`). The values are built into the app, so run it again after any change to `.env.local`.

## Verification and PIN sign-in
- Each profile has four checks: email confirmed, phone confirmed by an SMS code, an admin-approved badge, and an ID photo (for example a NIN slip).
- The SMS code needs **Authentication** > **Sign In / Providers** > **Phone** turned on, with an SMS provider set up there. SMS costs money.
- ID photos are saved in the database. Only the account owner and admins can see them. Admins review ID photos and give badges in the Admin page's Users tab.
- On the Android app, signing out can keep the sign-in on the phone, unlocked by a 4-digit PIN. The PIN is a convenience lock, not a strong password.

## Accounts
- Buyers, tailors and sellers sign up with an email, phone, username and password. Login works with any of the three.
- To look up a username or phone, the database reveals the matching email to whoever types it. This is needed for login without an email, and is a known trade-off.
- Deleting an account in the Admin page removes its profile, but not its login. To remove the login too, delete the user in **Authentication** > **Users**.

## Notes
- The **anon** key is meant to be public. Never put the **service_role** key in this app.
- Live updates check for changes every 4 seconds.
- Photos for products and posts are saved in the database record for now.
- Free-plan projects pause after about a week without activity. Open the dashboard to wake them.

## Still to do (in the Supabase dashboard)
1. **Authentication > Sign In / Providers:** turn on **Anonymous sign-ins**.
2. **Authentication > Providers > Email:** turn **off** "Confirm email".
3. **Authentication > Users > Add user:** create your admin user (email and password, auto confirm). Then tell the app's developer the email, and the admin role will be added to that user.
4. **Authentication > Sign In / Providers > Phone:** turn on Phone and set up an SMS provider. Needed only for the SMS code check.
5. **SQL Editor:** run `supabase/schema.sql` again. It adds the verification rules.
