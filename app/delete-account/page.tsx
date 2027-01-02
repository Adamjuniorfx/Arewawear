import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Delete your account · ArewaWear",
  description: "How to delete your ArewaWear account and personal details, in the app or by email.",
};

const EMAIL = "arewawearsupport@gmail.com";

export default function DeleteAccountPage() {
  return (
    <main className="legal-page">
      <a className="legal-back" href="/">← ArewaWear</a>
      <h1>Delete your ArewaWear account</h1>
      <p className="legal-meta">Applies to the ArewaWear website and Android app</p>

      <h2>Delete it in the app or on the website</h2>
      <ol>
        <li>Sign in to ArewaWear.</li>
        <li>
          Open <em>My account</em> and go to the last section, <em>DELETE MY ACCOUNT</em>.
        </li>
        <li>
          Tap <em>Delete my account</em>, read the warning, then tap <em>Yes, delete my account</em>.
        </li>
      </ol>
      <p>
        Deletion takes effect straight away. The phone you deleted from is signed out, and any PIN lock saved on that phone is
        removed.
      </p>

      <h2>If you cannot sign in</h2>
      <p>
        Email <a href={`mailto:${EMAIL}?subject=Delete%20my%20account`}>{EMAIL}</a> with the subject “Delete my account”.
        Include the username and phone number on your account so we can find it. We may ask a question or two to confirm it is
        you before we delete anything.
      </p>

      <h2>What is deleted</h2>
      <ul>
        <li>Your login, profile, email address, phone number and address.</li>
        <li>ID photos and ID checks.</li>
        <li>Your messages, reviews, feedback and custom requests.</li>
        <li>Notification device details.</li>
        <li>Any shop, store, product or post you own.</li>
      </ul>

      <h2>What is kept</h2>
      <p>
        Past orders and sewing jobs stay on record so that payment and payout records stay accurate. Your name, phone number,
        address, measurements, notes and photos are removed from them, and they are no longer linked to your account. We keep
        these records only as long as accounting, tax or legal duties require.
      </p>

      <h2>Orders still in progress</h2>
      <p>
        We cannot delete an account while an order, sewing job or request is still in progress. Wait until it is delivered or
        cancelled, then try again.
      </p>

      <p>
        For more detail, read the <a href="/privacy/">privacy policy</a>.
      </p>
    </main>
  );
}
