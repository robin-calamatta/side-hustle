// Runs the whole game on this computer for everyone on the same Wi-Fi. No account needed.
import { networkInterfaces } from "node:os";
import { spawn } from "node:child_process";
const ips = Object.values(networkInterfaces()).flat().filter((i) => i && i.family === "IPv4" && !i.internal).map((i) => i.address);
const best = ips.find((i) => i.startsWith("192.168.")) || ips.find((i) => i.startsWith("10.")) || ips[0] || "localhost";
console.log(`\n  SIDE HUSTLE\n\n  Open this on the TV or the computer plugged into it:\n\n      http://${best}:1002/tv\n\n  Phones must be on the same Wi-Fi. They just scan the code.\n  (If phones can't connect, allow Node.js through your firewall.)\n`);
if (process.platform === "linux" && process.getuid() !== 0) console.log("  Linux reserves ports below 1024. If the next step says permission denied, run:\n      sudo sysctl net.ipv4.ip_unprivileged_port_start=1002\n");
spawn("npx", ["wrangler", "dev", "--ip", "0.0.0.0", "--port", "1002"], { stdio: "inherit", shell: true, env: { ...process.env, WRANGLER_HIDE_BANNER: "true" } });
