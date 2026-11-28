type Element = { id?: string; type?: string; x?: number; y?: number; isDeleted?: boolean; text?: string; name?: string; containerId?: string | null; frameId?: string | null; startBinding?: { elementId?: string } | null; endBinding?: { elementId?: string } | null; startArrowhead?: unknown; endArrowhead?: unknown };

/** Text description of the whiteboard for the model; "" when nothing is drawn. */
export function serializeCanvas(elements: readonly unknown[]): string {
  const all = elements.filter((e): e is Element => !!e && typeof e === "object" && !(e as Element).isDeleted);
  const text = (id?: string) => all.find((e) => e.type === "text" && e.containerId === id)?.text;
  const shapes = all.filter((e) => ["rectangle", "ellipse", "diamond"].includes(e.type ?? "")).sort((a, b) => (a.y ?? 0) - (b.y ?? 0) || (a.x ?? 0) - (b.x ?? 0));
  const label = (e: Element) => text(e.id) || `unlabeled ${e.type}`;
  const labels = new Map(shapes.map((e) => [e.id, label(e)]));
  const components = shapes.map((e, i) => {
    const frame = all.find((f) => f.id === e.frameId && f.type === "frame");
    return `- [c${i + 1}] ${label(e)} (${e.type})${frame?.name ? ` [group: ${frame.name}]` : ""}`;
  });
  const connections = all.filter((e) => e.type === "arrow" || e.type === "line").map((e) => {
    const operator = e.startArrowhead ? (e.endArrowhead ? "<->" : "<-") : (e.endArrowhead ? "->" : "--");
    const annotation = text(e.id);
    return `- ${labels.get(e.startBinding?.elementId) ?? "(unconnected)"} ${operator} ${labels.get(e.endBinding?.elementId) ?? "(unconnected)"}${annotation ? `: ${JSON.stringify(annotation)}` : ""}`;
  });
  const notes = all.filter((e) => e.type === "text" && !e.containerId).map((e) => `- ${JSON.stringify(e.text ?? "")}`);
  const result = [["Components:", components], ["Connections:", connections], ["Notes:", notes]].filter(([, lines]) => (lines as string[]).length).map(([heading, lines]) => `${heading}\n${(lines as string[]).join("\n")}`).join("\n");
  const suffix = "… (truncated)";
  return result.length > 6000 ? result.slice(0, 6000 - suffix.length) + suffix : result;
}
