const { getDefaultConfig } = require("expo/metro-config");

/** Default Metro config. Dev admin redirect lives at app/admin-dev, not /admin. */
module.exports = getDefaultConfig(__dirname);
