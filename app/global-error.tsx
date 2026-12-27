"use client";

import { useEffect } from "react";

// Last-resort screen for a crash in the root layout, such as the PIN gate.
// It replaces the whole page, so the global CSS is not loaded here and it sets its own <html> and <body>.
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 24, textAlign: "center", fontFamily: "system-ui, sans-serif" }}>
          <h2 style={{ margin: 0 }}>Something went wrong</h2>
          <p style={{ margin: 0, maxWidth: 420 }}>Tap Retry to try again. If it keeps happening, call us.</p>
          <p style={{ margin: 0, maxWidth: 420 }}>Akwai matsala. Latsa Retry don sake gwadawa. Idan matsalar ta ci gaba, ka kira mu.</p>
          <button type="button" onClick={() => reset()} style={{ padding: "12px 22px", borderRadius: 10, border: 0, background: "#0b5d1e", color: "#fff", fontSize: 16, fontWeight: 600, cursor: "pointer" }}>Retry · Sake gwadawa</button>
        </div>
      </body>
    </html>
  );
}
