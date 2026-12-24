// app.json holds the config. This file only drops experiments.baseUrl on EAS native builds:
// "/InterSki" is the GitHub Pages path for the web build, and on iOS it would put the bundled
// assets under InterSki.app/InterSki/, which is the app binary, so the archive fails.
module.exports = ({ config }) => {
  // Simulator test: without this the app would download the real published update.
  if (process.env.EXPO_PUBLIC_USE_EMULATORS === '1') config = { ...config, updates: { enabled: false } };
  if (process.env.EAS_BUILD_PLATFORM && config.experiments) {
    const experiments = { ...config.experiments };
    delete experiments.baseUrl;
    return { ...config, experiments };
  }
  return config;
};
