"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteBuildingAction } from "@/app/actions";
import { Button } from "./ui";

/** Two-step delete for a building the user added: the first click only asks. */
export function DeleteBuildingButton({ buildingId, name }: { buildingId: number; name: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!confirming) {
    return (
      <Button variant="danger" onClick={() => setConfirming(true)}>
        Delete building
      </Button>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label={`Delete ${name}`}>
      <span className={error ? "text-critical" : "text-ink-2"}>{error ?? "Delete this building and its saved assumptions?"}</span>
      <Button
        variant="danger"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const response = await deleteBuildingAction(buildingId);
            if (response.ok) router.push("/");
            else setError(response.error);
          })
        }
      >
        {pending ? "Deleting…" : "Yes, delete"}
      </Button>
      <Button disabled={pending} onClick={() => setConfirming(false)}>
        Cancel
      </Button>
    </div>
  );
}
