import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import project, { getFloorByLevel } from "@/lib/project";

type Params = { level: string };

// The page reads params directly, so let the route render in a blocking pass.
export const instant = false;

export function generateStaticParams() {
  return project.floors.map((floor) => ({ level: String(floor.level) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { level } = await params;
  return { title: `Level ${level} · Monolith` };
}

export default async function FloorPage({ params }: { params: Promise<Params> }) {
  const { level } = await params;
  const floor = getFloorByLevel(Number(level));

  if (!floor) notFound();

  const available = floor.apartments.filter((unit) => unit.available).length;

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-neutral-800">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
          <Link
            href="/"
            className="text-sm font-semibold tracking-widest text-neutral-100 uppercase"
          >
            {project.name}
          </Link>
          <Link href="/#floors" className="text-sm text-neutral-300 hover:text-neutral-100">
            Back to building
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{floor.label}</h1>
        <p className="mt-3 text-sm" style={{ color: "#8a94a6" }}>
          {`${available} of ${floor.apartments.length} apartments available on this floor.`}
        </p>

        <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {floor.apartments.map((apartment) => (
            <li key={apartment.id}>
              <Link
                href={`/floors/${floor.level}/${apartment.id}`}
                className={`block h-full rounded-2xl border border-white/10 bg-[rgba(14,16,22,0.55)] p-6 transition-all hover:-translate-y-0.5 hover:border-white/30 ${
                  apartment.available ? "" : "opacity-60"
                }`}
              >
                <p className="text-[11px] tracking-[0.18em]" style={{ color: "#8a94a6" }}>
                  {apartment.id}
                </p>
                <h2 className="mt-1 text-lg font-medium text-[#f2f3f5]">{apartment.type}</h2>
                <p className="mt-3 text-sm text-neutral-300">
                  {`${apartment.area.toLocaleString("en-US")} sq ft`}
                </p>
                <p className="mt-1 text-xs" style={{ color: "#8a94a6" }}>
                  {`${apartment.bedrooms} bed · ${apartment.bathrooms} bath · ${apartment.balconies} ${
                    apartment.balconies === 1 ? "balcony" : "balconies"
                  }`}
                </p>
                <p className="mt-4 flex items-center gap-2 text-xs">
                  <span
                    aria-hidden
                    className="inline-block size-2 rounded-full"
                    style={{ background: apartment.available ? "#5ec8ff" : "#8a94a6" }}
                  />
                  <span style={{ color: apartment.available ? "#5ec8ff" : "#8a94a6" }}>
                    {apartment.available ? "Available" : "Sold"}
                  </span>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
