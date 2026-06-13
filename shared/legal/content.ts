export const LEGAL = {
  productName: "YourPT.app",
  operatorName: "YourPT.app",
  contactEmail: "support@yourpt.app",
  lastUpdated: "13 June 2026",
} as const;

export type LegalSection = {
  title: string;
  paragraphs: string[];
};

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: "Introduction",
    paragraphs: [
      `${LEGAL.productName} ("we", "us", "our") provides fitness tracking and coaching software for members and coaches.`,
      "This Privacy Policy explains what personal data we collect, how we use it, and your choices. It applies when you use our member app, coach portal, admin tools, and related websites.",
    ],
  },
  {
    title: "Data we collect",
    paragraphs: [
      "Account data: username, display name, email address, password (stored as a secure hash), and role (member, coach, or administrator).",
      "Fitness and coaching data you enter: daily check-ins, workouts, nutrition logs, supplements, habits, progress photos, and coaching notes shared between you and your coach.",
      "Usage data: sign-in times, last activity timestamps, and technical logs needed to operate and secure the service.",
      "Coach branding: logos and theme settings you upload for white-label client apps.",
    ],
  },
  {
    title: "How we use your data",
    paragraphs: [
      "To provide the service: authenticate you, store your logs, sync data between your devices, and let coaches manage assigned clients.",
      "To communicate with you: account emails such as password reset and important service notices (when enabled).",
      "To keep the service safe: detect abuse, enforce our terms, and maintain audit logs for administrative actions.",
      "We do not sell your personal data.",
    ],
  },
  {
    title: "Coaches and clients",
    paragraphs: [
      "If you are a coached client, your coach can access the fitness and check-in data needed to deliver coaching through the coach portal.",
      "If you are a solo member without a coach, your fitness data is visible only to you and platform administrators where required for support and safety.",
      "Coaches are responsible for handling client data in line with applicable law and their own professional obligations.",
    ],
  },
  {
    title: "Cookies and local storage",
    paragraphs: [
      "On web versions of the app we use essential cookies and browser storage for sign-in sessions, security, and your preferences (such as theme and units).",
      "We may use a cookie-consent preference stored locally so we do not show the notice repeatedly.",
      "See our cookie notice in the app footer for more detail.",
    ],
  },
  {
    title: "Retention",
    paragraphs: [
      "We keep your data while your account is active. If a coach account is suspended for non-payment, coach and client access may be blocked but data is retained until the account is restored or deleted in line with our Terms.",
      "You may request account deletion by contacting us. Administrators may delete accounts in accordance with our data retention procedures.",
    ],
  },
  {
    title: "Security",
    paragraphs: [
      "We use industry-standard measures including encrypted connections (HTTPS), hashed passwords, and access controls based on user role.",
      "No online service can guarantee absolute security. Please use a strong, unique password and keep it confidential.",
    ],
  },
  {
    title: "Your rights",
    paragraphs: [
      "Depending on where you live, you may have rights to access, correct, delete, or export your personal data, and to object to or restrict certain processing.",
      `To exercise these rights, contact us at ${LEGAL.contactEmail}. We will respond within a reasonable time.`,
    ],
  },
  {
    title: "Changes and contact",
    paragraphs: [
      "We may update this policy from time to time. We will post the revised version with an updated date.",
      `Questions about privacy: ${LEGAL.contactEmail}.`,
    ],
  },
];

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: "Agreement",
    paragraphs: [
      `These Terms of Service ("Terms") govern your use of ${LEGAL.productName}. By creating an account or using the service, you agree to these Terms and our Privacy Policy.`,
      "If you do not agree, do not use the service.",
    ],
  },
  {
    title: "The service",
    paragraphs: [
      `${LEGAL.productName} is fitness tracking and coaching software. It is not medical advice, diagnosis, or treatment.`,
      "Always consult a qualified health professional before starting or changing an exercise or nutrition programme, especially if you have a medical condition.",
      "You are responsible for exercising safely and using the app in a manner appropriate to your health and abilities.",
    ],
  },
  {
    title: "Accounts",
    paragraphs: [
      "You must provide accurate account information and keep your credentials secure.",
      "Members and coaches may both register for accounts. Coaches receive access to the coach portal; members use the client app.",
      "We may suspend or terminate accounts that violate these Terms or pose a security risk.",
    ],
  },
  {
    title: "Coach subscriptions",
    paragraphs: [
      "Coach accounts may be offered on a free trial and/or paid subscription basis. Pricing and trial length will be shown at signup or in the coach portal.",
      "If a coach subscription lapses or payment fails, we may suspend the coach account and block access for that coach and their linked clients until payment is restored. Client and coach data will be retained during suspension unless otherwise required by law or requested deletion.",
      "We may change pricing with reasonable notice. Continued use after a price change constitutes acceptance where permitted by law.",
    ],
  },
  {
    title: "Acceptable use",
    paragraphs: [
      "You may not misuse the service, attempt unauthorised access, scrape or overload our systems, upload malware, harass others, or use the platform for unlawful purposes.",
      "Coaches must only access client data for clients assigned to them through the platform.",
      "Content you submit (including photos and text) must be yours to share or you must have permission to use it.",
    ],
  },
  {
    title: "Intellectual property",
    paragraphs: [
      "We own the platform, branding, and software. You retain ownership of content you submit.",
      "You grant us a licence to host, process, and display your content as needed to operate the service and provide coaching features.",
    ],
  },
  {
    title: "Disclaimer and liability",
    paragraphs: [
      'The service is provided "as is" to the fullest extent permitted by law. We do not guarantee uninterrupted or error-free operation.',
      "To the maximum extent permitted by law, we are not liable for indirect, incidental, or consequential damages, or for injuries or health outcomes related to your training.",
      "Nothing in these Terms excludes liability that cannot be excluded under applicable law.",
    ],
  },
  {
    title: "Termination",
    paragraphs: [
      "You may stop using the service at any time. We may suspend or terminate access for breach of these Terms or non-payment (for coach accounts).",
      "Provisions that by nature should survive termination (including liability limits where permitted) will survive.",
    ],
  },
  {
    title: "Changes and contact",
    paragraphs: [
      "We may update these Terms. Material changes will be posted with an updated date.",
      `Questions: ${LEGAL.contactEmail}.`,
    ],
  },
];

export const COOKIE_NOTICE_TEXT =
  "We use essential cookies and local storage to keep you signed in, remember preferences, and protect the service. See our Privacy Policy for details.";

export const COOKIE_CONSENT_KEY = "yourpt_cookie_consent_v1";
