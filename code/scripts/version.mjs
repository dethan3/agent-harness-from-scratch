import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const codeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [command, version, ...extraArgs] = process.argv.slice(2);
const versionRoot = version ? path.join(codeRoot, version) : "";
const sharedEnvPath = path.join(codeRoot, ".env");

function usage() {
  console.error("Usage: npm run <dev|typecheck|build|test|verify> -- <version> [args]");
  console.error("Example: npm run verify -- v0.5");
}

if (!command || !version || !existsSync(path.join(versionRoot, "tsconfig.json"))) {
  usage();
  process.exit(1);
}

const tscEntry = path.join(codeRoot, "node_modules", "typescript", "bin", "tsc");
const tsxLoader = pathToFileURL(
  path.join(codeRoot, "node_modules", "tsx", "dist", "loader.mjs"),
).href;

function runNode(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: versionRoot,
      env: {
        ...process.env,
        DOTENV_CONFIG_PATH: process.env.DOTENV_CONFIG_PATH ?? sharedEnvPath,
      },
      stdio: "inherit",
    });

    child.once("error", reject);
    child.once("exit", (exitCode, signal) => {
      if (signal) {
        reject(new Error(`Command terminated by ${signal}`));
        return;
      }

      resolve(exitCode ?? 1);
    });
  });
}

function testFiles(directory, extension) {
  if (!existsSync(directory)) {
    return [];
  }

  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      return testFiles(entryPath, extension);
    }

    return entry.name.endsWith(`.test.${extension}`) ? [entryPath] : [];
  });
}

async function typecheck() {
  return runNode([tscEntry, "--noEmit", "-p", "tsconfig.json"]);
}

async function build() {
  return runNode([tscEntry, "-p", "tsconfig.json"]);
}

async function test(source = true) {
  const directory = source
    ? path.join(versionRoot, "test")
    : path.join(versionRoot, "dist", "test");
  const files = testFiles(directory, source ? "ts" : "js");

  if (files.length === 0) {
    console.log(`No ${source ? "source" : "compiled"} tests in ${version}.`);
    return 0;
  }

  const loaderArgs = source ? ["--import", tsxLoader] : [];
  return runNode([...loaderArgs, "--test", ...files]);
}

let exitCode;

switch (command) {
  case "dev":
    exitCode = await runNode(["--import", tsxLoader, "src/main.ts", ...extraArgs]);
    break;
  case "typecheck":
    exitCode = await typecheck();
    break;
  case "build":
    exitCode = await build();
    break;
  case "test":
    exitCode = await test();
    break;
  case "verify":
    exitCode = await typecheck();
    if (exitCode === 0) exitCode = await build();
    if (exitCode === 0) exitCode = await test(false);
    break;
  default:
    usage();
    process.exit(1);
}

process.exit(exitCode);
