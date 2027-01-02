import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy policy · ArewaWear",
  description: "What ArewaWear collects, why we collect it, who sees it, and how to delete your account.",
};

const EMAIL = "arewawearsupport@gmail.com";

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <a className="legal-back" href="/">← ArewaWear</a>
      <h1>Privacy policy</h1>
      <p className="legal-meta">Last updated 2 January 2027</p>

      <div className="legal-box">
        <p>
          This policy explains what personal information the ArewaWear website and Android app collect, why we collect it,
          who we share it with, and how you can delete it. ArewaWear is run by{" "}
          <span className="legal-ph">[legal business name and registered address]</span>. Questions? Email{" "}
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
        </p>
      </div>

      <h2>1. What we collect</h2>
      <ul>
        <li>
          <strong>Account details:</strong> username, email address, phone number, date of birth, address, city, state and
          country, and the role you signed up as (buyer, seller or tailor). Passwords are never stored in readable form, only
          as a one-way hash.
        </li>
        <li>
          <strong>Verification:</strong> whether your email and phone number are confirmed. If you choose to verify your
          identity, the ID photo you send and its review status.
        </li>
        <li>
          <strong>Payment details:</strong> the bank name, account name and account number you save for payments or payouts.
          The app does not currently collect card numbers.
        </li>
        <li>
          <strong>Orders and sewing jobs:</strong> items, sizes, garment details, measurements you give a tailor, the delivery
          or drop-off choice, delivery address, notes, payment amounts and status, and the progress updates and finished-cloth
          photos a tailor adds.
        </li>
        <li>
          <strong>Messages and requests:</strong> chats with sellers and tailors, and custom requests you send, which can
          include your name, phone number, location, garment, measurements and details.
        </li>
        <li>
          <strong>Reviews:</strong> the name, rating and comment you post.
        </li>
        <li>
          <strong>Feedback:</strong> the star rating and any message you send from the feedback prompt. If you are signed in,
          it is saved to your account. If you are not, it reaches us by email.
        </li>
        <li>
          <strong>Notifications:</strong> once push notifications are switched on, a device token that lets us send you order
          updates.
        </li>
        <li>
          <strong>On your device:</strong> your sign-in session, your language choice and, if you set one, a PIN lock. These
          stay on your phone or browser.
        </li>
      </ul>

      <h2>2. Why we use it</h2>
      <ul>
        <li>To create and run your account, and to take, track and deliver your orders and sewing jobs.</li>
        <li>To take payments to ArewaWear and pay out tailors and sellers after our fee.</li>
        <li>To check accounts and identities, which protects buyers, tailors and sellers and helps prevent fraud.</li>
        <li>To send order and sewing updates, and push notifications you have allowed.</li>
        <li>To answer support requests and to meet our accounting, tax and legal duties.</li>
      </ul>

      <h2>3. Who we share it with</h2>
      <ul>
        <li>
          <strong>Tailors and sellers:</strong> the order, sewing and delivery details they need to make or deliver what you
          ordered.
        </li>
        <li>
          <strong>ArewaWear staff:</strong> the people who run orders, payments and payouts.
        </li>
        <li>
          <strong>Service providers:</strong> Supabase (database and sign-in, hosted in its London, UK region), Vercel (website
          hosting) and, once enabled, Google Firebase (push notifications). They process data on our instructions.
        </li>
        <li>
          <strong>Authorities:</strong> where the law requires it.
        </li>
      </ul>
      <p>We do not sell your personal information.</p>

      <h2>4. How long we keep it, and how to delete it</h2>
      <p>We keep your details for as long as your account exists. You can delete your account yourself:</p>
      <ul>
        <li>
          In the app, sign in, open <em>My account</em> and go to <em>DELETE MY ACCOUNT</em> at the bottom of the list.
        </li>
        <li>
          If you cannot use the app, see <a href="/delete-account/">how to request deletion</a>.
        </li>
      </ul>
      <p>
        When you delete your account, we remove your login, profile, ID photos and checks, messages, reviews, feedback, custom
        requests, notification device details, and any shop, store, product or post you own.
      </p>
      <p>
        Orders and sewing jobs are kept as payment and accounting records, but we remove your name, phone number, address,
        measurements, notes and photos and cut the link to your account. We keep these records for as long as accounting, tax
        or legal duties require.
      </p>
      <p>
        You cannot delete your account while an order, sewing job or request is still in progress. Wait until it is delivered
        or cancelled, then try again.
      </p>

      <h2>5. Security</h2>
      <p>
        Information travels between your device and our servers over HTTPS. Passwords are stored only as hashes. Access to
        customer data is limited to the people and services that need it to run ArewaWear.
      </p>

      <h2>6. Children</h2>
      <p>
        ArewaWear is not designed for children. If you believe a child has given us their details, contact us and we will
        delete them.
      </p>

      <h2>7. Your rights</h2>
      <p>
        You can ask us for a copy of your personal information, ask us to correct it, ask us to delete it, or object to how we
        use it. If you live in Nigeria, the Nigeria Data Protection Act 2023 gives you these rights. Email{" "}
        <a href={`mailto:${EMAIL}`}>{EMAIL}</a> to use them. We may ask you to confirm who you are first.
      </p>

      <h2>8. Changes to this policy</h2>
      <p>If we change this policy, we will post the new version here and update the date at the top.</p>

      <h2>9. Contact</h2>
      <p>
        Email <a href={`mailto:${EMAIL}`}>{EMAIL}</a> or write to{" "}
        <span className="legal-ph">[business address]</span>.
      </p>
    </main>
  );
}
