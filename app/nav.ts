"use client";

/** Go to another page of the app (works in the browser and inside the Android app). */
export function go(path: string) {
  const a = document.createElement("a");
  a.href = path;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
