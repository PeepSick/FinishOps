require("dotenv").config({ path: ["env.local", ".env"] });
module.exports = {
  databaseUrl: process.env.DATABASE_URL,
  apiKey: process.env.API_KEY,
  smtpPassword: process.env.SMTP_PASSWORD,
  githubToken: process.env.GITHUB_TOKEN,
};
