// Sends a phone notification when a customer's order or sewing job changes status.
// Only the database trigger `push_on_status_change` calls this, through pg_net. Every call must carry
// the shared secret kept in Vault as `push_trigger_secret`. The record is read again here, so the
// status and the owner come from the database, never from the request.
// Deployed with JWT checks off: the secret check below is the gate.

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Note = { title: string; body: string };
type ServiceAccount = { project_id: string; client_email: string; private_key: string };

const ORDER_NOTES: Record<string, Note> = {
  new: { title: "Order received", body: "We have received your order." },
  confirmed: { title: "Order confirmed", body: "Your order has been confirmed." },
  processing: { title: "Order being prepared", body: "Your order is being prepared." },
  shipped: { title: "Order on its way", body: "Your order has been shipped." },
  delivered: { title: "Order delivered", body: "Your order has been delivered." },
  cancelled: { title: "Order cancelled", body: "Your order has been cancelled." },
};

const JOB_NOTES: Record<string, Note> = {
  new: { title: "Sewing order received", body: "Your sewing order has been received." },
  "cloth received": { title: "Cloth received", body: "The tailor has received your cloth." },
  cutting: { title: "Cutting started", body: "Your cloth is being cut." },
  sewing: { title: "Sewing started", body: "Your garment is being sewn." },
  ready: { title: "Garment ready", body: "Your garment is ready." },
  delivered: { title: "Garment delivered", body: "Your garment has been delivered." },
  cancelled: { title: "Sewing cancelled", body: "Your sewing order has been cancelled." },
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function serviceHeaders(extra: Record<string, string> = {}): Record<string, string> {
  return { apikey: SERVICE_KEY, Authorization: `Bearer ${SERVICE_KEY}`, ...extra };
}

// Reads rows from the docs table with the service role, which is not limited by the row rules.
async function readDocs(filter: string): Promise<any[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/docs?${filter}`, { headers: serviceHeaders() });
  if (!res.ok) throw new Error(`docs read ${res.status}`);
  return res.json();
}

// Asks the database whether the secret matches the one in Vault. The secret is never logged.
async function secretMatches(given: string): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/push_secret_matches`, {
    method: "POST",
    headers: serviceHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ p: given }),
  });
  if (!res.ok) throw new Error(`secret check ${res.status}`);
  return (await res.json()) === true;
}

function serviceAccount(): ServiceAccount {
  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON");
  if (!raw) throw new Error("firebase_not_configured");
  const sa = JSON.parse(raw);
  if (!sa.project_id || !sa.client_email || !sa.private_key) throw new Error("firebase_bad_config");
  return sa as ServiceAccount;
}

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function pemToBytes(pem: string): Uint8Array {
  const b64 = pem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

let cachedAccess: { token: string; expiresAt: number } | null = null;

// Gets a Google access token for Firebase Cloud Messaging, signed with the service account key.
async function googleAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccess && cachedAccess.expiresAt - 60 > now) return cachedAccess.token;

  const enc = new TextEncoder();
  const header = base64url(enc.encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claims = base64url(enc.encode(JSON.stringify({
    iss: sa.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })));
  const unsigned = `${header}.${claims}`;
  const key = await crypto.subtle.importKey(
    "pkcs8",
    pemToBytes(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, enc.encode(unsigned)),
  );

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${base64url(signature)}`,
    }),
  });
  if (!res.ok) throw new Error(`google token ${res.status}`);
  const data = await res.json();
  cachedAccess = { token: data.access_token, expiresAt: now + Number(data.expires_in ?? 3600) };
  return data.access_token;
}

// Returns "sent", "stale" (the app is gone from that phone, so its record should go) or "failed".
async function sendToPhone(
  sa: ServiceAccount,
  accessToken: string,
  token: string,
  note: Note,
  data: Record<string, string>,
): Promise<"sent" | "stale" | "failed"> {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: { token, notification: note, data, android: { priority: "HIGH" } },
    }),
  });
  if (res.ok) return "sent";
  if (res.status === 404 || (await res.text()).includes("UNREGISTERED")) return "stale";
  console.error("fcm send failed:", res.status);
  return "failed";
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const given = req.headers.get("x-push-secret") ?? "";
    if (!given || !(await secretMatches(given))) return json({ error: "forbidden" }, 403);

    let input: { collection?: unknown; id?: unknown } | null;
    try {
      input = await req.json();
    } catch {
      return json({ error: "bad_request" }, 400);
    }
    const collection = input?.collection;
    const id = input?.id;
    if ((collection !== "orders" && collection !== "jobs") || typeof id !== "string" || !id || id.length > 200) {
      return json({ error: "bad_request" }, 400);
    }

    const [record] = await readDocs(`collection=eq.${collection}&id=eq.${encodeURIComponent(id)}&select=uid,data`);
    if (!record || typeof record.uid !== "string" || !UUID.test(record.uid)) {
      return json({ sent: 0, reason: "no_owner" });
    }

    const table = collection === "orders" ? ORDER_NOTES : JOB_NOTES;
    const status = String(record.data?.status ?? "");
    if (!Object.prototype.hasOwnProperty.call(table, status)) {
      return json({ sent: 0, reason: "no_message" });
    }
    const note = table[status];

    const devices = await readDocs(`collection=eq.devices&uid=eq.${record.uid}&select=id,data`);
    if (devices.length === 0) return json({ sent: 0, reason: "no_devices" });

    const sa = serviceAccount();
    const accessToken = await googleAccessToken(sa);
    const data = { collection, id, status };

    let sent = 0;
    let removed = 0;
    for (const device of devices) {
      const token = typeof device.data?.token === "string" ? device.data.token : device.id;
      const result = await sendToPhone(sa, accessToken, token, note, data);
      if (result === "sent") sent++;
      if (result === "stale") {
        removed++;
        await fetch(`${SUPABASE_URL}/rest/v1/docs?collection=eq.devices&id=eq.${encodeURIComponent(device.id)}`, {
          method: "DELETE",
          headers: serviceHeaders(),
        });
      }
    }
    return json({ sent, removed });
  } catch (err) {
    console.error("push-status failed:", (err as Error).message);
    return json({ error: "failed" }, 500);
  }
});
