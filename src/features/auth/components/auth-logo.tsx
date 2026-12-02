"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { VraMark } from "@/components/common/vra-mark";

/** The flat mark stands in while three.js loads, and wherever WebGL is missing. */
const VraMark3d = dynamic(() => import("./vra-mark-3d"), {
  ssr: false,
  loading: () => <VraMark className="size-full p-3" />,
});

const reducedMotion = "(prefers-reduced-motion: reduce)";
const subscribe = (change: () => void) => {
  const query = window.matchMedia(reducedMotion);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

/** The sign-in page's logo: the woven mark in 3D. */
export function AuthLogo() {
  const still = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(reducedMotion).matches,
    () => true,
  );
  return (
    <div role="img" aria-label="VRA Land Inc." className="size-24 -translate-x-3">
      <VraMark3d still={still} />
    </div>
  );
}
