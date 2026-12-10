"use client";

import { useCallback, useEffect, useRef } from "react";

import RoomInterior from "./RoomInterior";

type RoomData = {
  kind: "living" | "kitchen" | "bedroom" | "bath" | "entry" | "balcony";
  name: string;
  w: number;
  d: number;
  h: number;
};

type RoomModalProps = {
  room: RoomData | null;
  onClose: () => void;
};

export default function RoomModal({ room, onClose }: RoomModalProps) {
  const previousFocus = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (room) {
      previousFocus.current = document.activeElement as HTMLElement | null;
      // Focus the close button when the modal opens.
      const t = window.setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 0);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [room]);

  const handleClose = useCallback(() => {
    if (previousFocus.current) {
      previousFocus.current.focus();
    }
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!room) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [room, onClose, handleClose]);

  if (!room) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${room.name} interior`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="flex h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0a0b0e]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="text-lg font-semibold">{room.name}</h2>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleClose}
            aria-label="Back to plan"
            className="rounded-full border border-white/20 px-4 py-1.5 text-sm hover:border-white/40"
          >
            Back to plan
          </button>
        </div>
        <div className="flex-1">
          <RoomInterior kind={room.kind} w={room.w} d={room.d} h={room.h} />
        </div>
      </div>
    </div>
  );
}
