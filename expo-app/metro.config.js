const { getDefaultConfig } = require("expo/metro-config");

/** Default Metro config. /admin is handled by expo-router (app/admin), not proxied here. */
module.exports = getDefaultConfig(__dirname);
