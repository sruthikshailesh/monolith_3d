"use client";

import dynamic from "next/dynamic";

const LivingRoomDynamic = dynamic(() => import("./LivingRoom"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <span className="text-sm" style={{ color: "#8a94a6" }}>
        Loading room…
      </span>
    </div>
  ),
});

export default function LivingRoomSection() {
  return (
    <section className="mt-14">
      <h2 className="text-xl font-semibold tracking-tight">Living room</h2>
      <div
        className="mt-6 h-[420px] overflow-hidden rounded-2xl"
        style={{ border: "1px solid rgba(255, 255, 255, 0.12)" }}
      >
        <LivingRoomDynamic />
      </div>
    </section>
  );
}
