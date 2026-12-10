"use client";

import ApartmentPlan from "./ApartmentPlan";
import { rooms } from "./rooms-l2a";

export default function ApartmentPlanSection() {
  return (
    <section className="mt-14">
      <h2 className="text-xl font-semibold tracking-tight">Floor plan</h2>
      <div className="mt-6 mx-auto max-w-[720px]">
        <ApartmentPlan rooms={rooms} title="Floor plan" />
      </div>
    </section>
  );
}
