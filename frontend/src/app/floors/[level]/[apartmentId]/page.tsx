import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import ApartmentPlanSection from "@/components/apartment/ApartmentPlanSection";
import FloorPlan from "@/components/apartment/FloorPlan";
import LivingRoomSection from "@/components/apartment/LivingRoomSection";
import { layoutForBedrooms, metresPerUnit, planUnitArea } from "@/components/apartment/layouts";
import RoomTour from "@/components/apartment/RoomTour";
import project, { getFloorByLevel } from "@/lib/project";

type Params = { level: string; apartmentId: string };

// The page reads params directly, so let the route render in a blocking pass.
export const instant = false;

export function generateStaticParams() {
  return project.floors.flatMap((floor) =>
    floor.apartments.map((apartment) => ({
      level: String(floor.level),
      apartmentId: apartment.id,
    }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { apartmentId } = await params;
  return { title: `${apartmentId} · Monolith` };
}

export default async function ApartmentPage({ params }: { params: Promise<Params> }) {
  const { level, apartmentId } = await params;
  const floor = getFloorByLevel(Number(level));
  const apartment = floor?.apartments.find((unit) => unit.id === apartmentId);

  if (!floor || !apartment) notFound();

  // The plan is drawn at the apartment's real scale, from its area in project.json.
  const planRooms = layoutForBedrooms(apartment.bedrooms);
  const planScale = metresPerUnit(planRooms, apartment.area);
  const planArea = planUnitArea(planRooms) * planScale * planScale;

  const facts = [
    { label: "Area", value: `${apartment.area.toLocaleString("en-US")} sq ft` },
    { label: "Bedrooms", value: String(apartment.bedrooms) },
    { label: "Bathrooms", value: String(apartment.bathrooms) },
    {
      label: "Balconies",
      value: String(apartment.balconies),
    },
  ];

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
          <Link
            href={`/floors/${floor.level}`}
            className="text-sm text-neutral-300 hover:text-neutral-100"
          >
            {`Back to ${floor.label}`}
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-16">
        <p className="text-[11px] tracking-[0.22em] uppercase" style={{ color: "#8a94a6" }}>
          {floor.label}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {`${apartment.id} · ${apartment.type}`}
        </h1>
        <p className="mt-3 flex items-center gap-2 text-sm">
          <span
            aria-hidden
            className="inline-block size-2 rounded-full"
            style={{ background: apartment.available ? "#5ec8ff" : "#8a94a6" }}
          />
          <span style={{ color: apartment.available ? "#5ec8ff" : "#8a94a6" }}>
            {apartment.available ? "Available" : "Sold"}
          </span>
        </p>

        <dl className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="rounded-xl border border-white/10 bg-[rgba(14,16,22,0.55)] px-4 py-3"
            >
              <dt className="text-[11px] tracking-[0.16em] uppercase" style={{ color: "#8a94a6" }}>
                {fact.label}
              </dt>
              <dd className="mt-1 text-sm text-[#f2f3f5]">{fact.value}</dd>
            </div>
          ))}
        </dl>

        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-tight">Floor plan</h2>
          <p className="mt-2 text-sm" style={{ color: "#8a94a6" }}>
            {`${apartment.bedrooms} ${
              apartment.bedrooms === 1 ? "bedroom" : "bedrooms"
            } · drawn at 1 unit = ${planScale.toFixed(2)} m · ${planArea.toFixed(
              1
            )} m²`}
          </p>
          <div className="mt-6 rounded-2xl border border-white/10 bg-[rgba(14,16,22,0.55)] p-4 sm:p-6">
            <FloorPlan apartment={apartment} />
          </div>
        </section>

        <section className="mt-14">
          <h2 className="text-xl font-semibold tracking-tight">360° tour</h2>
          <p className="mt-2 text-sm" style={{ color: "#8a94a6" }}>
            Drag to look around.
          </p>
          <div className="mt-6">
            <RoomTour bedrooms={apartment.bedrooms} />
          </div>
        </section>

        {apartment.id === "L2-A" ? <LivingRoomSection /> : null}
        {apartment.id === "L2-A" ? <ApartmentPlanSection /> : null}

        <div className="mt-14 flex flex-wrap items-center gap-4 border-t border-white/10 pt-8">
          <Link
            href="/#contact"
            className="rounded-full border px-5 py-2 text-sm text-[#f2f3f5] transition-colors"
            style={{ borderColor: "rgba(255,255,255,0.2)" }}
          >
            Book a viewing
          </Link>
          <Link
            href={`/floors/${floor.level}`}
            className="text-sm hover:text-neutral-100"
            style={{ color: "#8a94a6" }}
          >
            {`Back to ${floor.label}`}
          </Link>
        </div>
      </main>
    </div>
  );
}
