const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
// Keep Android packaging usable on 8 GB development machines.
config.maxWorkers = 2;
module.exports = config;
