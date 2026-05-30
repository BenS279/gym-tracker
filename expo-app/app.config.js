const appJson = require("./app.json");

/** Subpath hosting (e.g. DO route /gym-tracker-expo-app). Leave unset for "/". */
const basePath = process.env.EXPO_BASE_PATH?.trim() || "";

/** Expo config — reads .env so API URL updates after restart. */
module.exports = {
  ...appJson,
  expo: {
    ...appJson.expo,
    experiments: {
      ...appJson.expo.experiments,
      ...(basePath ? { baseUrl: basePath.startsWith("/") ? basePath : `/${basePath}` } : {}),
    },
    extra: {
      apiBaseUrl:
        process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:3000",
    },
  },
};
