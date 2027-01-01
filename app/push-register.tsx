"use client";

import { useEffect } from "react";
import { useAuth } from "./cloud";
import { registerPush } from "./push";

/** Registers this phone for order and sewing updates once someone is signed in. Does nothing on the website. */
export default function PushRegister() {
  const { uid, isAdmin } = useAuth();
  useEffect(() => {
    registerPush(isAdmin ? null : uid || null);
  }, [uid, isAdmin]);
  return null;
}
