import Link from "next/link";
import { notFound } from "next/navigation";
import FloatingHearts from "@/components/FloatingHearts";
import LogoutLink from "@/components/LogoutLink";
import SiteNav from "@/components/SiteNav";
import CategoryPhotosClient from "@/components/CategoryPhotosClient";
import seedEvents from "@/data/events.json";
import seedAlbums from "@/data/albums.json";
import { buildCategoriesFromEvents, getCategoryById } from "@/lib/photoIndex";
import { listEvents } from "@/lib/db/eventService";
import { listYears } from "@/lib/db/yearService";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function CategoryPage({ params }) {
  let categories = seedEvents;
  let years = seedAlbums;

  try {
    const [dbEvents, dbYears] = await Promise.all([listEvents(), listYears()]);
    categories = buildCategoriesFromEvents(dbEvents);
    years = dbYears;
  } catch {
    categories = seedEvents;
    years = seedAlbums;
  }

  const category = getCategoryById(categories, params.id);
  if (!category) notFound();

  return (
    <main className="relative min-h-screen flex flex-col items-center px-6 py-16 overflow-hidden">
      <FloatingHearts />
      <LogoutLink />
      <div className="relative z-10 mb-6">
        <SiteNav />
      </div>

      <p className="text-3xl mb-2 relative z-10">{category.emoji}</p>
      <h1 className="font-display italic text-3xl text-wine mb-2 relative z-10">{category.label}</h1>
      <p className="text-inkrose/60 text-sm mb-2 relative z-10">{category.subtitle}</p>
      {category.driveUrl && (
        <a
          href={category.driveUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-rose font-semibold uppercase tracking-widest mb-6 relative z-10"
        >
          Open full {category.label} folder →
        </a>
      )}

      <CategoryPhotosClient initialCategory={category} years={years} />

      <Link href="/home#timeline" className="text-xs text-inkrose/50 uppercase tracking-widest mt-10 hover:text-inkrose relative z-10">
        ← Back to Photos
      </Link>
    </main>
  );
}
