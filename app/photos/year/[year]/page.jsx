import Link from "next/link";
import { notFound } from "next/navigation";
import FloatingHearts from "@/components/FloatingHearts";
import LogoutLink from "@/components/LogoutLink";
import SiteNav from "@/components/SiteNav";
import YearPhotosClient from "@/components/YearPhotosClient";
import seedEvents from "@/data/events.json";
import seedAlbums from "@/data/albums.json";
import { buildCategoriesFromEvents, buildYearIndex } from "@/lib/photoIndex";
import { listEvents } from "@/lib/db/eventService";
import { listYears } from "@/lib/db/yearService";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function YearPage({ params }) {
  const year = Number(params.year);
  if (!Number.isInteger(year) || year < 1900 || year > 2099) {
    notFound();
  }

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

  const index = buildYearIndex(categories);
  const items = index[year] || [];

  return (
    <main className="relative min-h-screen flex flex-col items-center px-6 py-16 overflow-hidden">
      <FloatingHearts />
      <LogoutLink />
      <div className="relative z-10 mb-6">
        <SiteNav />
      </div>

      <h1 className="font-display italic text-3xl text-wine mb-2 relative z-10">{year}</h1>
      <p className="text-inkrose/60 text-sm mb-8 relative z-10">Everything from this year, across every category.</p>

      <YearPhotosClient year={year} initialItems={items} years={years} categories={categories} />

      <Link href="/home#timeline" className="text-xs text-inkrose/50 uppercase tracking-widest mt-10 hover:text-inkrose relative z-10">
        ← Back to Photos
      </Link>
    </main>
  );
}
