import "dotenv/config";
import { emailProviderDescription } from "../src/lib/email-config.js";
import { sendEmail } from "../src/services/email.js";

const to = process.argv[2]?.trim();
if (!to) {
  console.error("Usage: npm run email:test -- <recipient@example.com>");
  process.exit(1);
}

try {
  console.log(`Email provider: ${emailProviderDescription()}`);
  const result = await sendEmail({
    to,
    subject: "YourPT.app test email",
    text: [
      "This is a test email from YourPT.app.",
      "",
      "If you received this, your email provider is configured correctly.",
    ].join("\n"),
  });
  console.log("Result:", result);
} catch (err) {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
}
