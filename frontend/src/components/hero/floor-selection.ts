"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny external store for the hero floor selection.
 * The 3D scene reads the getters inside useFrame, so scrolling and picking
 * never go through React state.
 */

type Listener = () => void;

let selectedLevel: number | null = null;
let hoveredLevel: number | null = null;

const listeners = new Set<Listener>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getSelectedLevel(): number | null {
  return selectedLevel;
}

export function getHoveredLevel(): number | null {
  return hoveredLevel;
}

export function setSelectedLevel(level: number | null): void {
  if (selectedLevel === level) return;
  selectedLevel = level;
  emit();
}

export function setHoveredLevel(level: number | null): void {
  if (hoveredLevel === level) return;
  hoveredLevel = level;
  emit();
}

export function toggleSelectedLevel(level: number): void {
  setSelectedLevel(selectedLevel === level ? null : level);
}

function getServerLevel(): number | null {
  return null;
}

export function useSelectedLevel(): number | null {
  return useSyncExternalStore(subscribe, getSelectedLevel, getServerLevel);
}

export function useHoveredLevel(): number | null {
  return useSyncExternalStore(subscribe, getHoveredLevel, getServerLevel);
}
