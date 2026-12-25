import QuizGame from "@/components/QuizGame";
import FloatingHearts from "@/components/FloatingHearts";
import LogoutLink from "@/components/LogoutLink";
import SiteNav from "@/components/SiteNav";
import seedQuestions from "@/data/questions.json";
import { listLevels, listQuestions } from "@/lib/db/quizService";

export const dynamic = "force-dynamic";

const FALLBACK_LEVELS = [
  { levelNumber: 1, name: "Cute Beginner" },
  { levelNumber: 2, name: "You Better Know This" },
  { levelNumber: 3, name: "Memory Master" },
  { levelNumber: 4, name: "Certified Us Historian" },
  { levelNumber: 5, name: "Final Boss" }
];

export default async function QuizPage() {
  let levels = FALLBACK_LEVELS;
  let questions = seedQuestions;

  try {
    const [dbLevels, dbQuestions] = await Promise.all([listLevels(), listQuestions()]);
    if (dbLevels.length > 0) levels = dbLevels;
    if (dbQuestions.length > 0) questions = dbQuestions;
  } catch {
    levels = FALLBACK_LEVELS;
    questions = seedQuestions;
  }

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-6 py-16 overflow-hidden">
      <FloatingHearts />
      <LogoutLink />
      <div className="relative z-10 mb-8">
        <SiteNav />
      </div>
      <QuizGame initialLevels={levels} bank={questions} />
    </main>
  );
}
