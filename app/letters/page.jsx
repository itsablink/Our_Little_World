import { Suspense } from "react";
import LettersSection from "@/components/LettersSection";
import seedLetters from "@/data/letters.json";
import driveRoot from "@/data/driveRoot.json";
import { listLetters } from "@/lib/db/letterService";

export const dynamic = "force-dynamic";

export default async function LettersPage() {
  let letters = seedLetters;
  try {
    letters = await listLetters();
  } catch {
    letters = seedLetters;
  }

  return (
    <Suspense fallback={null}>
      <LettersSection letters={letters} lettersFolderUrl={driveRoot.letters} />
    </Suspense>
  );
}
