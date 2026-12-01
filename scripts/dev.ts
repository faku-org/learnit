/**
 * `bun run dev`: the web app and the API together, one terminal.
 *
 * Each process gets a coloured prefix on every line. Ctrl+C (or SIGTERM) stops both; if either one dies on its
 * own the other is stopped too and the exit code is the one that failed. Kept to Bun.spawn: no extra dependency.
 */
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

type Service = { name: string; color: string; cmd: string[] };

const services: Service[] = [
  { name: "web", color: "\x1b[36m", cmd: ["bun", "run", "dev:web"] },
  { name: "api", color: "\x1b[35m", cmd: ["bun", "run", "api"] },
];

const RESET = "\x1b[0m";
const width = Math.max(...services.map((s) => s.name.length));
const tag = (s: Service) => `${s.color}[${s.name.padEnd(width)}]${RESET}`;

async function pipe(
  service: Service,
  stream: ReadableStream<Uint8Array> | null,
  out: (line: string) => void,
) {
  if (!stream) return;
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of stream) {
    rest += decoder.decode(chunk, { stream: true });
    const lines = rest.split(/\r?\n/);
    rest = lines.pop() ?? "";
    for (const line of lines) out(`${tag(service)} ${line}`);
  }
  if (rest) out(`${tag(service)} ${rest}`);
}

const procs = services.map((service) => {
  const proc = Bun.spawn(service.cmd, {
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, FORCE_COLOR: "1" },
  });
  void pipe(service, proc.stdout, (line) => console.log(line));
  void pipe(service, proc.stderr, (line) => console.error(line));
  return { service, proc };
});

let stopping = false;
/** Astro 7 detaches itself (and exits 0) when it thinks an agent launched it; it then has to be stopped by name. */
let webDetached = false;

function stopAll(signal: NodeJS.Signals = "SIGTERM") {
  if (stopping) return;
  stopping = true;
  for (const { proc } of procs) {
    try {
      // On Windows `kill` ends only the direct child, so take the tree down with it.
      if (process.platform === "win32") {
        Bun.spawnSync(["taskkill", "/pid", String(proc.pid), "/T", "/F"], {
          stdout: "ignore",
          stderr: "ignore",
        });
      } else {
        proc.kill(signal);
      }
    } catch {
      // Already gone.
    }
  }
  if (webDetached)
    Bun.spawnSync(["bun", "run", "dev:web", "stop"], {
      cwd: root,
      stdout: "ignore",
      stderr: "ignore",
    });
}

let requested = false;
const onSignal = (signal: NodeJS.Signals) => {
  requested = true;
  stopAll(signal);
};
process.on("SIGINT", () => onSignal("SIGINT"));
process.on("SIGTERM", () => onSignal("SIGTERM"));

const exits = procs.map(async ({ service, proc }) => {
  const code = await proc.exited;
  if (service.name === "web" && code === 0 && !stopping) {
    // Not a death: the web server moved to the background and is still serving.
    webDetached = true;
    console.log(
      `${tag(service)} running detached (Astro background mode); it stops together with the API.`,
    );
    return new Promise<never>(() => {});
  }
  return { service, code };
});

const first = await Promise.race(exits);
if (!stopping) {
  console.error(`${tag(first.service)} exited with code ${first.code}; stopping the rest.`);
}
stopAll();
await Promise.all(procs.map(({ proc }) => proc.exited));
process.exit(requested ? 0 : first.code || 1);
