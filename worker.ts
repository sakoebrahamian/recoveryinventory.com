import handler from "vinext/server/fetch-handler";
import { sendAnnualRenewalReminders } from "./lib/renewal-reminders";

export default {
  ...handler,
  async scheduled(_controller, env) {
    await sendAnnualRenewalReminders(env);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
