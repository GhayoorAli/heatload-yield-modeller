import { loadProcessedData } from "@/server/data/processed";
import { connect } from "@/server/db/connect";
import { seedProcessedData } from "@/server/seed";
import { seedReferenceCases } from "@/server/validationService";
import { loadReferenceCases } from "@/server/data/references";

/** pnpm db:seed — loads data/processed/*.csv and data/references/*.json (idempotent). */
async function main(): Promise<void> {
  const connection = await connect();
  try {
    const summary = await seedProcessedData(connection.db, await loadProcessedData());
    const references = await seedReferenceCases(connection.db, await loadReferenceCases());
    console.log(`Seeded ${connection.kind}: ${summary.cities} cities, ${summary.buildings} buildings, ${summary.weatherHourly} weather rows, ${summary.profileShapes} profile rows, ${references} reference cases.`);
  } finally {
    await connection.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
