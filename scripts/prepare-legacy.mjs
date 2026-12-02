import { build } from "esbuild";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
fs.mkdirSync(".local-data", { recursive: true });
await build({
  stdin: {
    contents: `export {legacyPlan,commitLegacy} from './src/legacy';export {initialState} from './src/domain';export {validateBackup} from './src/repository';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: ".local-data/migration.mjs",
});
const { legacyPlan, initialState, commitLegacy, validateBackup } = await import(
  pathToFileURL(process.cwd() + "/.local-data/migration.mjs").href
);
const XLSX = await import("xlsx");
const filename = process.argv[2];
if (!filename) throw new Error("Informe o caminho da planilha.");
const workbook = XLSX.read(fs.readFileSync(filename), { cellStyles: true });
const plan = legacyPlan(
  workbook,
  filename.split(/[\\/]/).at(-1),
  initialState(),
);
const dryRun = initialState();
const result = commitLegacy(dryRun, plan);
validateBackup(dryRun);
const again = commitLegacy(dryRun, plan);
if (again.added !== 0) throw new Error("Reimportação não é idempotente.");
fs.mkdirSync("public", { recursive: true });
fs.writeFileSync("public/importacao-preparada.json", JSON.stringify(plan));
fs.writeFileSync(
  ".local-data/gestao-importada-backup.json",
  JSON.stringify(
    {
      format: "escolinha-backup",
      createdAt: new Date().toISOString(),
      state: dryRun,
    },
    null,
    2,
  ),
);
console.log(
  JSON.stringify(
    {
      sourceRows: plan.sourceRows,
      sheets: plan.sourceSheets,
      athletes: plan.athletes.length,
      withIssues: plan.athletes.filter((a) => a.legacy.issues.length).length,
      financialMarks: plan.athletes.reduce(
        (n, a) => n + a.legacy.financial.filter((f) => f.value).length,
        0,
      ),
      categories: dryRun.categories.length,
      charges: dryRun.charges.length,
      payments: dryRun.payments.length,
      reimport: again,
    },
    null,
    2,
  ),
);
