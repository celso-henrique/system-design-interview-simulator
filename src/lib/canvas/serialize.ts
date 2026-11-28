type Element = { id?: string; type?: string; x?: number; y?: number; width?: number; height?: number; points?: readonly (readonly number[])[]; isDeleted?: boolean; text?: string; name?: string; containerId?: string | null; frameId?: string | null; startBinding?: { elementId?: string } | null; endBinding?: { elementId?: string } | null; startArrowhead?: unknown; endArrowhead?: unknown };

const SHAPES: Record<string, true> = { rectangle: true, ellipse: true, diamond: true };
const UNREAD: Record<string, string> = { freedraw: "freehand stroke", image: "image" };
/** How far (px) an unbound arrow end may fall outside a shape and still count as touching it. */
const SNAP = 24;

const inside = (shape: Element, px: number, py: number, margin: number) => {
  const x = shape.x ?? 0, y = shape.y ?? 0, w = shape.width ?? 0, h = shape.height ?? 0;
  return px >= x - margin && px <= x + w + margin && py >= y - margin && py <= y + h + margin;
};
const area = (e: Element) => (e.width ?? 0) * (e.height ?? 0);

/** Text description of the whiteboard for the model; "" when nothing is drawn. */
export function serializeCanvas(elements: readonly unknown[]): string {
  const all = elements.filter((e): e is Element => !!e && typeof e === "object" && !(e as Element).isDeleted);
  const texts = all.filter((e) => e.type === "text");
  const shapes = all.filter((e) => SHAPES[e.type ?? ""]).sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  // Smallest shape containing the point, so a box drawn inside a group box wins.
  const shapeAt = (px: number, py: number, margin: number) => shapes.filter((s) => inside(s, px, py, margin)).sort((a, b) => area(a) - area(b))[0];

  // Free text typed on top of a shape labels it, exactly like text bound to the shape.
  const labelText = new Map<string | undefined, string[]>();
  const notes: string[] = [];
  for (const t of texts) {
    const owner = t.containerId ?? shapeAt((t.x ?? 0) + (t.width ?? 0) / 2, (t.y ?? 0) + (t.height ?? 0) / 2, 0)?.id;
    if (owner) labelText.set(owner, [...(labelText.get(owner) ?? []), (t.text ?? "").trim()]);
    else notes.push(`- ${JSON.stringify(t.text ?? "")}`);
  }

  const ids = new Map(shapes.map((e, i) => [e.id, `c${i + 1}`]));
  const label = (e: Element) => labelText.get(e.id)?.filter(Boolean).join(" / ") || `unlabeled ${e.type}`;
  const components = shapes.map((e) => {
    const frame = all.find((f) => f.id === e.frameId && f.type === "frame");
    return `- [${ids.get(e.id)}] ${label(e)} (${e.type})${frame?.name ? ` [group: ${frame.name}]` : ""}`;
  });

  const endpoint = (arrow: Element, bound: string | undefined, end: "start" | "end") => {
    let shape = shapes.find((s) => s.id === bound);
    const points = arrow.points ?? [];
    const point = end === "start" ? points[0] : points[points.length - 1];
    if (!shape && point) shape = shapeAt((arrow.x ?? 0) + (point[0] ?? 0), (arrow.y ?? 0) + (point[1] ?? 0), SNAP);
    return shape ? `${label(shape)} [${ids.get(shape.id)}]` : "(nothing)";
  };
  const connections = all.filter((e) => e.type === "arrow" || e.type === "line").map((e) => {
    const operator = e.startArrowhead ? (e.endArrowhead ? "<->" : "<-") : (e.endArrowhead ? "->" : "--");
    const annotation = labelText.get(e.id)?.join(" ");
    return `- ${endpoint(e, e.startBinding?.elementId, "start")} ${operator} ${endpoint(e, e.endBinding?.elementId, "end")}${annotation ? `: ${JSON.stringify(annotation)}` : ""}`;
  });

  const unread = Object.entries(UNREAD).map(([type, noun]) => {
    const count = all.filter((e) => e.type === type).length;
    return count ? `- ${count} ${noun}${count > 1 ? "s" : ""} (not readable as text; ask the candidate what it shows)` : "";
  }).filter(Boolean);

  const sections: [string, string[]][] = [["Components:", components], ["Connections:", connections], ["Notes:", notes], ["Other marks:", unread]];
  const result = sections.filter(([, lines]) => lines.length).map(([heading, lines]) => `${heading}\n${lines.join("\n")}`).join("\n");
  const suffix = "… (truncated)";
  return result.length > 6000 ? result.slice(0, 6000 - suffix.length) + suffix : result;
}
