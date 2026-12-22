import { createHash } from "node:crypto";
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const patches = JSON.parse(
  readFileSync(join(projectRoot, "scripts/security-patches.json"), "utf8"),
);
const sha256 = (content) => createHash("sha256").update(content).digest("hex");

function omitsDevDependencies(env) {
  const hasDev = (value) => value?.split(/[\s,]+/).includes("dev");
  if (hasDev(env.npm_config_include)) return false;
  if (env.npm_config_omit) return hasDev(env.npm_config_omit);
  // npm can leave its default omit list unset when NODE_ENV is already production.
  return (
    env.NODE_ENV === "production" &&
    env.npm_lifecycle_event === "postinstall" &&
    (env.npm_command === "ci" || env.npm_command === "install")
  );
}

// Check every installed copy listed by npm, including nested copies. Unknown
// versions/source fail closed so an upgrade requires reviewing these backports.
export function checkSecurityPatches({
  apply = false,
  root = projectRoot,
  env = process.env,
} = {}) {
  const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
  const omitDev = omitsDevDependencies(env);
  let checked = 0;
  for (const patch of patches) {
    const installs = Object.entries(lock.packages).filter(
      ([path]) =>
        path.endsWith(`/node_modules/${patch.package}`) || path === `node_modules/${patch.package}`,
    );
    if (installs.length === 0) throw new Error(`Missing security dependency: ${patch.package}`);
    for (const [path, record] of installs) {
      const versionError = `Review security backport for ${path}: expected ${patch.version}`;
      if (record.version !== patch.version) throw new Error(versionError);
      // A partial install (even an empty directory or dangling link) must still fail.
      if (
        omitDev &&
        record.dev === true &&
        !lstatSync(join(root, path), { throwIfNoEntry: false })
      ) {
        continue;
      }
      const installed = JSON.parse(readFileSync(join(root, path, "package.json"), "utf8"));
      if (installed.version !== patch.version) throw new Error(versionError);
      const target = join(root, path, patch.file);
      const content = readFileSync(target, "utf8");
      if (sha256(content) !== patch.afterSha256) {
        if (!apply || sha256(content) !== patch.beforeSha256) {
          throw new Error(`Security patch missing or unexpected source: ${path}/${patch.file}`);
        }
        let patched = content;
        for (const replacement of patch.replacements) {
          patched = patched.replaceAll(replacement.before, replacement.after);
        }
        if (sha256(patched) !== patch.afterSha256) throw new Error(`Invalid patch: ${target}`);
        writeFileSync(target, patched);
      }
      checked++;
    }
  }
  return checked;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(`Verified ${checkSecurityPatches({ apply: true })} dependency security patches.`);
}
