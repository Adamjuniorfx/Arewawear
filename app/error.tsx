"use client";

import { useEffect } from "react";

// Shown in place of the blank "Application error" screen when a page crashes.
// Retry re-renders the page without a full reload. The error is also logged to the console.
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div style={{ minHeight: "60vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center" }}>
      <h2 style={{ margin: 0 }}>Something went wrong</h2>
      <p style={{ margin: 0, maxWidth: 420 }}>Tap Retry to try again. If it keeps happening, call us.</p>
      <p style={{ margin: 0, maxWidth: 420 }}>Akwai matsala. Latsa Retry don sake gwadawa. Idan matsalar ta ci gaba, ka kira mu.</p>
      <button type="button" className="primary-btn" onClick={() => reset()}>Retry · Sake gwadawa</button>
    </div>
  );
}
