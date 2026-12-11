import { startMarketingAnalytics } from "./lib/heycatch-runtime";

// Even the download waits for consent on an eligible public page.
startMarketingAnalytics(() => import("@heycatch/sdk").then(module => module.analytics), window);
