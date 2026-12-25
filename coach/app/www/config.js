// Filled in at release time. api: the deployed server's /api address. rcKey: RevenueCat's
// public Apple API key (safe to ship in the app). Empty rcKey = no paywall (testing builds).
window.APP_CONFIG = {
  // The product name. To change it everywhere, run: node scripts/rename.mjs "New name"
  brand: "Goodserving",
  // Crash reports (Platform, Dec 17): Sentry project sately-app. A DSN is a public client key.
  sentryDsn: "https://e11c192f32cc2c522a8dbd7ba1f3d624@o4512614306807808.ingest.us.sentry.io/4512614316572672",
  api: "https://goodserving.app/api",
  rcKey: "appl_ynHDTeonFUBdZBKlFFxNuZvutSR",
  rcKeyAndroid: "goog_EauSKgiIbkWxGmsHGQmwSqkLmQn", // RevenueCat's public Google key, safe to ship
  // Sign in with Google (row 40). Public client ids, not keys. Empty = no Google button. Fill them in only once the server
  // knows them too. The iPhone one also needs its reversed form as a URL scheme in Info.plist (tests/google.test.mjs checks).
  googleIos: "764083294596-gmmn82n4cs5gpom3al6dd8629qj3ha65.apps.googleusercontent.com", googleWeb: "764083294596-erge4g2h5qihc95bmrjq5o4agbpqq6gr.apps.googleusercontent.com",
  site: "https://goodserving.app", // the pages people open: privacy, terms, support. Versions up to 1.1.0 call sately.vercel.app/api, so that address has to keep answering.
  share: "https://goodserving.app/?src=share", // the link in "Share my week"
  // 1.1.0 prices (his pick, Dec 21). The paywall always shows the store's own price; these keep our texts honest.
  price: "$12.99/month", priceYear: "$79.99/year",
  // The iPhone build has the Home Screen widget (spec 08), so Today's setup list offers it.
  widget: true,
  // When the phone says the person is under 18: true shows one calm "for adults" screen, false lets them in.
  adultsOnly: true,
};
