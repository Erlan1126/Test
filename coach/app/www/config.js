// Filled in at release time. api: the deployed server's /api address. rcKey: RevenueCat's
// public Apple API key (safe to ship in the app). Empty rcKey = no paywall (testing builds).
window.APP_CONFIG = {
  brand: "Sately",
  api: "https://sately.vercel.app/api",
  rcKey: "appl_ynHDTeonFUBdZBKlFFxNuZvutSR",
  site: "https://sately.vercel.app",
  price: "$9.99/month",
  // The iPhone build has the Home Screen widget (spec 08), so Today's setup list offers it.
  widget: true,
};
