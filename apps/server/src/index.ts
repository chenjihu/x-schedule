import { createApp } from "./app.js";
import { createSystem } from "./bootstrap.js";
import { getConfig } from "./config.js";

const config = getConfig();
const system = await createSystem(config);
const app = createApp(config, system);

if (config.runEmbeddedScheduler) {
  system.schedulerService.start();
}

app.listen(config.port, config.host, () => {
  console.log(`Scheduler API listening on http://${config.host}:${config.port}`);
});
