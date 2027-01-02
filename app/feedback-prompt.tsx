"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { cloudRpc, useAuth } from "./cloud";
import { dict } from "./i18n";
import { pinLockedNow } from "./pin";
import { SUPPORT_EMAIL } from "./store";

// Ask once the app has been opened on this many different days.
const DAYS_NEEDED = 3;
// Wait this long after the page loads, so the prompt does not land on the first screen.
const FIRST_DELAY_MS = 4000;
// If the app is locked or another panel is open, look again after this long.
const RETRY_MS = 5000;
// "Not now" (or closing the prompt) hides it for this long.
const LATER_MS = 30 * 24 * 60 * 60 * 1000;

const DAYS_KEY = "aw-active-days";
const STATE_KEY = "aw-feedback";

type Stage = "ask" | "thanks";
type FeedbackState = { done?: boolean; laterUntil?: number };
type T = (typeof dict)["en"];

function readLang(): "en" | "ha" {
  try {
    return localStorage.getItem("arewawear-lang") === "ha" ? "ha" : "en";
  } catch {
    return "en";
  }
}

// Notes that the app was opened today, and returns how many different days it has been opened.
function countActiveDays(): number {
  try {
    const days: string[] = JSON.parse(localStorage.getItem(DAYS_KEY) || "[]");
    const d = new Date();
    const today = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    if (!days.includes(today)) {
      days.push(today);
      localStorage.setItem(DAYS_KEY, JSON.stringify(days.slice(-30)));
    }
    return days.length;
  } catch {
    return 0;
  }
}

function readState(): FeedbackState {
  try {
    return JSON.parse(localStorage.getItem(STATE_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeState(state: FeedbackState) {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    // Storage is unavailable, so the prompt may come back on a later visit. That is harmless.
  }
}

export default function FeedbackPrompt() {
  const { ready, isAdmin, email } = useAuth();
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<"en" | "ha">("en");
  const [stage, setStage] = useState<Stage>("ask");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Once auth is known: show after a few active days, unless the user already answered or postponed.
  useEffect(() => {
    if (!ready || isAdmin) return;
    const days = countActiveDays();
    const state = readState();
    if (state.done || days < DAYS_NEEDED) return;
    if (state.laterUntil && state.laterUntil > Date.now()) return;

    let timer = 0;
    const tryOpen = () => {
      // Never on top of the PIN lock or another open panel; look again shortly instead.
      const elsewhere = document.querySelector(".modal-backdrop:not(.fb-backdrop), .drawer-backdrop.show");
      if (pinLockedNow() || elsewhere) {
        timer = window.setTimeout(tryOpen, RETRY_MS);
        return;
      }
      setLang(readLang());
      setOpen(true);
    };
    timer = window.setTimeout(tryOpen, FIRST_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [ready, isAdmin]);

  if (!open) return null;

  const t: T = dict[lang];
  const signedOut = !email;
  const text = message.trim();
  const emailLink = <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;

  const later = () => {
    writeState({ laterUntil: Date.now() + LATER_MS });
    setOpen(false);
  };

  const finish = () => {
    writeState({ done: true });
    setStage("thanks");
  };

  const send = async () => {
    if (!rating || busy) return;
    if (signedOut) {
      // Signed out: hand the feedback to the email app, addressed to support.
      const body = `Rating: ${rating}/5${text ? `\n\n${text}` : ""}`;
      window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("ArewaWear app feedback")}&body=${encodeURIComponent(body)}`;
      finish();
      return;
    }
    setBusy(true);
    setFailed(false);
    try {
      await cloudRpc("submit_feedback", { p_rating: rating, p_message: text || null });
      finish();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop fb-backdrop" role="dialog" aria-modal="true" aria-labelledby="fb-title">
      <div className={stage === "thanks" ? "request-modal fb-modal fb-thanks" : "request-modal fb-modal"}>
        <button type="button" className="modal-close" onClick={later} aria-label={t.fbClose}>
          <X />
        </button>

        {stage === "ask" ? (
          <>
            <h2 id="fb-title">{t.fbTitle}</h2>
            <p>{t.fbText}</p>
            <p className="fb-note" id="fb-rate">{t.fbRate}</p>
            <div className="stars fb-stars" role="radiogroup" aria-labelledby="fb-rate">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={n === rating}
                  aria-label={`${n} / 5`}
                  className={n <= rating ? "st on" : "st"}
                  onClick={() => setRating(n)}
                >
                  ★
                </button>
              ))}
            </div>
            <label>
              {t.fbMsgLabel}
              <textarea value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} />
            </label>
            {signedOut && (
              <p className="fb-note">
                {t.fbEmailIntro} {emailLink}
              </p>
            )}
            {failed && <p className="au-err">{t.fbFail}</p>}
            <button type="button" className="primary-btn full" disabled={!rating || busy} onClick={send}>
              {t.fbSend}
            </button>
            <button type="button" className="text-btn center" onClick={later}>
              {t.fbLater}
            </button>
          </>
        ) : (
          <>
            <h2 id="fb-title">{t.fbThanksTitle}</h2>
            <p>{t.fbThanksText}</p>
            {signedOut && (
              <p className="fb-note">
                {t.fbThanksEmail} {emailLink}
              </p>
            )}
            <button type="button" className="primary-btn full" onClick={() => setOpen(false)}>
              {t.fbClose}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
