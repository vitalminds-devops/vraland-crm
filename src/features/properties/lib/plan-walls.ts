import { footprint, isDoor, type RoomKind, type UnitDesign } from "./floor-layout";

/** A straight wall: along x (`across`) at depth `at`, or along the depth at x = `at`. */
export type WallSegment = { across: boolean; at: number; from: number; to: number; outer: boolean };

/** Spaces a plan leaves open to each other, as condos are sold: no wall between them. */
const OPEN: ReadonlySet<RoomKind> = new Set(["living", "dining", "kitchen", "foyer", "hallway"]);
const EPS = 0.02;
/** A door's clear width, in metres. */
const DOOR = 0.9;

type Rect = { id: string; kind: RoomKind; x0: number; y0: number; x1: number; y1: number };
type Piece = WallSegment & { rooms: string[]; open: boolean };

const rectOf = (room: UnitDesign["rooms"][number]): Rect => {
  const [w, h] = footprint(room);
  return { id: room.id, kind: room.kind, x0: room.x, y0: room.y, x1: room.x + w, y1: room.y + h };
};

/** `[from, to]` less the parts `cuts` cover. */
function subtract(from: number, to: number, cuts: readonly [number, number][]) {
  let parts: [number, number][] = [[from, to]];
  for (const [a, b] of cuts)
    parts = parts.flatMap(([p, q]) =>
      b <= p || a >= q
        ? [[p, q] as [number, number]]
        : (
            [
              [p, Math.max(p, a)],
              [Math.min(q, b), q],
            ] as [number, number][]
          ).filter(([s, e]) => e - s > EPS),
    );
  return parts;
}

/**
 * A unit's walls for its plan: its outer walls with an entrance, and one wall wherever two
 * rooms (or a room and the open floor) meet, drawn once. Living, dining, kitchen, foyer and
 * hallway stay open to each other; a door placed on the plan cuts its wall; and every other room
 * gets a door onto a shared space (else onto a neighbour) when none was placed, so no room is
 * sealed shut.
 */
export function planWalls(design: UnitDesign): WallSegment[] {
  const { width, depth } = design;
  const inside = (r: Rect) =>
    r.x0 > -EPS && r.y0 > -EPS && r.x1 < width + EPS && r.y1 < depth + EPS;
  const rooms = design.rooms
    .filter((room) => !isDoor(room.kind))
    .map(rectOf)
    .filter(inside);
  const doors = design.rooms.filter((room) => isDoor(room.kind)).map(rectOf);
  const isOpen = (id: string | null) =>
    id === null || OPEN.has(rooms.find((room) => room.id === id)!.kind);

  // Each room's sides, split where a neighbour (or open floor) changes; each shared stretch once.
  const pieces: Piece[] = [];
  rooms.forEach((room, index) => {
    const sides = [
      {
        across: true,
        at: room.y0,
        from: room.x0,
        to: room.x1,
        facing: (o: Rect) => Math.abs(o.y1 - room.y0) < EPS,
      },
      {
        across: true,
        at: room.y1,
        from: room.x0,
        to: room.x1,
        facing: (o: Rect) => Math.abs(o.y0 - room.y1) < EPS,
      },
      {
        across: false,
        at: room.x0,
        from: room.y0,
        to: room.y1,
        facing: (o: Rect) => Math.abs(o.x1 - room.x0) < EPS,
      },
      {
        across: false,
        at: room.x1,
        from: room.y0,
        to: room.y1,
        facing: (o: Rect) => Math.abs(o.x0 - room.x1) < EPS,
      },
    ];
    for (const side of sides) {
      const onOuter = side.across
        ? side.at < EPS || side.at > depth - EPS
        : side.at < EPS || side.at > width - EPS;
      if (onOuter) continue;
      const span = (o: Rect): [number, number] =>
        side.across
          ? [Math.max(side.from, o.x0), Math.min(side.to, o.x1)]
          : [Math.max(side.from, o.y0), Math.min(side.to, o.y1)];
      const touching = rooms
        .map((other, otherIndex) => ({ other, otherIndex, span: span(other) }))
        .filter(({ other, span: [a, b] }) => other !== room && side.facing(other) && b - a > EPS);
      for (const {
        other,
        otherIndex,
        span: [a, b],
      } of touching) {
        // A shared stretch is drawn by the first of its two rooms only.
        if (otherIndex < index) continue;
        pieces.push({
          across: side.across,
          at: side.at,
          from: a,
          to: b,
          outer: false,
          rooms: [room.id, other.id],
          open: isOpen(room.id) && isOpen(other.id),
        });
      }
      // What no room touches faces the open floor.
      for (const [a, b] of subtract(
        side.from,
        side.to,
        touching.map(({ span }) => span),
      ))
        pieces.push({
          across: side.across,
          at: side.at,
          from: a,
          to: b,
          outer: false,
          rooms: [room.id],
          open: isOpen(room.id),
        });
    }
  });
  const walls = pieces.filter((piece) => !piece.open);

  // Gaps: the doors placed on the plan, then a door for every room still shut in.
  const gaps = new Map<Piece, [number, number][]>();
  const cut = (piece: Piece, a: number, b: number) =>
    gaps.set(piece, [...(gaps.get(piece) ?? []), [a, b]]);
  for (const door of doors)
    for (const piece of walls) {
      const across = piece.across
        ? piece.at > door.y0 - EPS && piece.at < door.y1 + EPS
        : piece.at > door.x0 - EPS && piece.at < door.x1 + EPS;
      const [a, b] = piece.across
        ? [Math.max(piece.from, door.x0), Math.min(piece.to, door.x1)]
        : [Math.max(piece.from, door.y0), Math.min(piece.to, door.y1)];
      if (across && b - a > EPS) cut(piece, a, b);
    }
  for (const room of rooms) {
    if (isOpen(room.id)) continue;
    const own = pieces.filter((piece) => piece.rooms.includes(room.id));
    // Already reachable: an open edge, or a wall with a door in it.
    if (own.some((piece) => piece.open || gaps.has(piece))) continue;
    const fits = (piece: Piece) => piece.to - piece.from >= DOOR + 0.2;
    const onShared = (piece: Piece) =>
      piece.rooms.every((id) => id === room.id || isOpen(id)) || piece.rooms.length === 1;
    const longest = (list: Piece[]) =>
      list.sort((p, q) => q.to - q.from - (p.to - p.from))[0] as Piece | undefined;
    const piece = longest(own.filter((p) => fits(p) && onShared(p))) ?? longest(own.filter(fits));
    if (!piece) continue;
    const middle = (piece.from + piece.to) / 2;
    cut(piece, middle - DOOR / 2, middle + DOOR / 2);
  }

  // Outer walls, with the entrance at the foyer (else the living room) on the front if it can.
  const outer: Piece[] = [
    { across: true, at: 0, from: 0, to: width, outer: true, rooms: [], open: false },
    { across: false, at: 0, from: 0, to: depth, outer: true, rooms: [], open: false },
    { across: false, at: width, from: 0, to: depth, outer: true, rooms: [], open: false },
    { across: true, at: depth, from: 0, to: width, outer: true, rooms: [], open: false },
  ];
  const entry = rooms.find((r) => r.kind === "foyer") ?? rooms.find((r) => r.kind === "living");
  if (entry) {
    const touching = outer
      .map((wall) => {
        const on = wall.across
          ? Math.abs((wall.at === 0 ? entry.y0 : entry.y1) - wall.at) < EPS
          : Math.abs((wall.at === 0 ? entry.x0 : entry.x1) - wall.at) < EPS;
        const [a, b] = wall.across ? [entry.x0, entry.x1] : [entry.y0, entry.y1];
        return { wall, a, b, on };
      })
      .filter(({ on, a, b }) => on && b - a >= DOOR);
    // The front (bottom edge) first, as the floor plan faces the corridor there.
    const front = touching.find(({ wall }) => wall.across && wall.at === depth) ?? touching[0];
    if (front) {
      const middle = (front.a + front.b) / 2;
      cut(front.wall, middle - DOOR / 2, middle + DOOR / 2);
    }
  }

  return [...walls, ...outer].flatMap((piece) =>
    subtract(piece.from, piece.to, gaps.get(piece) ?? []).map(([from, to]) => ({
      across: piece.across,
      at: piece.at,
      from,
      to,
      outer: piece.outer,
    })),
  );
}
