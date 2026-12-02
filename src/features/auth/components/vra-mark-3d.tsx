"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import {
  VRA_BAR_WIDTH,
  VRA_BARS,
  VRA_COLORS,
  VRA_MARK_CENTER,
} from "@/components/common/vra-mark-bars";
import { VraMark } from "@/components/common/vra-mark";

/** Logo pixels per scene unit; the mark is about 15 units across. */
const SCALE = 100;
/** How deep each bar is, as a share of its width: enough to read as a solid block. */
const DEPTH = (VRA_BAR_WIDTH * 0.42) / SCALE;
/** The resting pose: tipped back and turned a little, so the sides show like the flat logo's. */
const REST = { x: -0.32, y: 0.3 };

function Mark({ still }: { still: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock, pointer }, delta) => {
    const mark = group.current;
    if (!mark || still) return;
    // A slow sway, leaning toward the pointer; eased so it never snaps.
    const sway = Math.sin(clock.elapsedTime * 0.45) * 0.22;
    const targetY = REST.y + sway + pointer.x * 0.35;
    const targetX = REST.x - pointer.y * 0.25;
    const ease = 1 - Math.exp(-delta * 3);
    mark.rotation.y += (targetY - mark.rotation.y) * ease;
    mark.rotation.x += (targetX - mark.rotation.x) * ease;
  });
  return (
    <group ref={group} rotation={[REST.x, REST.y, 0]}>
      {VRA_BARS.map((bar, index) => (
        <mesh
          key={index}
          position={[(bar.x - VRA_MARK_CENTER.x) / SCALE, -(bar.y - VRA_MARK_CENTER.y) / SCALE, 0]}
          rotation={[0, 0, bar.direction === "\\" ? -Math.PI / 4 : Math.PI / 4]}
        >
          <boxGeometry args={[bar.length / SCALE, VRA_BAR_WIDTH / SCALE, DEPTH]} />
          <meshStandardMaterial color={VRA_COLORS[bar.tone].top} roughness={0.5} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

/**
 * The woven mark as solid blocks, turning slowly and leaning toward the pointer. With reduced
 * motion it holds its resting pose and draws once.
 */
export default function VraMark3d({ still }: { still: boolean }) {
  return (
    <Canvas
      frameloop={still ? "demand" : "always"}
      dpr={[1, 2]}
      camera={{ position: [0, 0, 34], fov: 30 }}
      gl={{ antialias: true, alpha: true }}
      aria-hidden="true"
      fallback={<VraMark className="size-full p-3" />}
    >
      <ambientLight intensity={0.85} />
      <directionalLight position={[-6, 10, 12]} intensity={2.4} color="#fff6ec" />
      <directionalLight position={[8, -6, 6]} intensity={0.5} color="#dcd6ff" />
      <Mark still={still} />
    </Canvas>
  );
}
