import { createSystem } from "./bootstrap.js";
import { getConfig } from "./config.js";

const config = getConfig();
const system = await createSystem(config);

system.schedulerService.start();

console.log(`Scheduler worker started. Poll interval: ${config.schedulerPollSeconds}s`);
