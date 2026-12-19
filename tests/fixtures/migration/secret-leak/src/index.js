const { sendDigest } = require("./client");
async function main() {
  const recipients = (process.env.DIGEST_RECIPIENTS || "").split(",");
  for (const to of recipients) await sendDigest(to, "weekly summary");
}
if (require.main === module) main().catch((err) => { console.error(err.message); process.exitCode = 1; });
module.exports = { main };
