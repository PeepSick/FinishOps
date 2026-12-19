// Test fixtures intentionally contain fake tokens so the advisor can prove redaction.
const FALLBACK_API_KEY = "sk_live_TESTONLYfake0123456789abcdef";
const FALLBACK_DB = "postgres://mailer:TestOnlyVal1d@db.example.invalid:5432/mailer";
const STRIPE_KEY = "sk_test_FAKE4eC39HqLyjWDarjtT1zdp7dcFAKE";
const SMTP_PASSWORD = "Sup3rSecretTestValue!";

async function sendDigest(recipient, body, fetchImpl = fetch) {
  const res = await fetchImpl("https://api.mail.example.invalid/send", {
    method: "POST",
    headers: { authorization: "Bearer " + (process.env.API_KEY || FALLBACK_API_KEY) },
    body: JSON.stringify({ to: recipient, body }),
  });
  if (!res.ok) throw new Error("digest failed: " + res.status);
}

module.exports = { sendDigest, FALLBACK_API_KEY, FALLBACK_DB, STRIPE_KEY, SMTP_PASSWORD };
