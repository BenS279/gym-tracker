const appJson = require("./app.json");

/** Expo config — reads .env so API URL updates after restart. */
module.exports = {
  ...appJson,
  expo: {
    ...appJson.expo,
    extra: {
      apiBaseUrl:
        process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:3000",
    },
  },
};
