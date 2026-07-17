import webpush from "web-push";

const keys = webpush.generateVAPIDKeys();

console.log("Add these to your server environment (e.g. DigitalOcean app env vars):\n");
console.log(`WEB_PUSH_VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`WEB_PUSH_VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("WEB_PUSH_VAPID_SUBJECT=mailto:support@yourpt.app");
