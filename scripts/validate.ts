import { loadReferenceCases, loadReferenceSeries } from "@/server/data/references";
import { runValidation } from "@/server/validationService";

/** pnpm validate — runs the 3 published references from the files; exit 1 if any misses its tolerance. */
async function main(): Promise<void> {
  const results = await runValidation(await loadReferenceCases(), (file) => loadReferenceSeries(file));
  for (const { reference, outcome, details } of results) {
    const extra = Object.entries(details).map(([k, v]) => ` ${k}=${v.toFixed(4)}`).join("");
    console.log(
      `${outcome.ok ? "PASS" : "FAIL"}  ${reference.id.padEnd(14)} reference ${outcome.referenceValue} ${reference.unit}  engine ${outcome.engineValue.toFixed(3)}  deviation ${(outcome.deviation * 100).toFixed(2)} % (limit ±${(outcome.tolerance * 100).toFixed(0)} %)${extra}`,
    );
  }
  if (results.some((r) => !r.outcome.ok)) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
