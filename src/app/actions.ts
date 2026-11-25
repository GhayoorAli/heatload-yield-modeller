"use server";

import { revalidatePath } from "next/cache";
import { UpstreamError, ValidationError } from "@/server/errors";
import { getIrrCheckerService, getPortfolioService, getValidationService } from "@/server/services";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

function failure(error: unknown): { ok: false; error: string } {
  if (error instanceof ValidationError) return { ok: false, error: error.issues.map((i) => `${i.path || "input"}: ${i.message}`).join("; ") };
  if (error instanceof UpstreamError) return { ok: false, error: error.message };
  console.error(error);
  return { ok: false, error: "Something went wrong. Please try again." };
}

export async function saveAssumptionsAction(buildingId: number, assumptions: Record<string, number>): Promise<ActionResult<{ updatedAt: string }>> {
  try {
    const saved = await (await getPortfolioService()).saveAssumptions(String(buildingId), { assumptions });
    revalidatePath("/");
    revalidatePath(`/buildings/${buildingId}`);
    return { ok: true, data: { updatedAt: saved.updatedAt } };
  } catch (error) {
    return failure(error);
  }
}

export async function savePortfolioAssumptionsAction(assumptions: Record<string, number>): Promise<ActionResult<{ updatedAt: string }>> {
  try {
    const saved = await (await getPortfolioService()).savePortfolioAssumptions({ assumptions });
    revalidatePath("/", "layout");
    return { ok: true, data: { updatedAt: saved.updatedAt } };
  } catch (error) {
    return failure(error);
  }
}

export async function sendToIrrCheckerAction(buildingId: number): Promise<ActionResult<{ url: string; defaultsSource: string }>> {
  try {
    const result = await (await getIrrCheckerService()).send(String(buildingId));
    return { ok: true, data: { url: result.url, defaultsSource: result.defaultsSource } };
  } catch (error) {
    return failure(error);
  }
}

export async function runValidationAction(): Promise<void> {
  await (await getValidationService()).run();
  revalidatePath("/validation");
}
