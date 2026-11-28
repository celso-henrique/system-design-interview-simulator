import { describe, expect, it } from "vitest";
import { serializeCanvas } from "./serialize";

describe("serializeCanvas", () => {
  it("renders components and labeled connections", () => {
    expect(serializeCanvas([
      { id: "a", type: "rectangle", x: 0, y: 0 }, { id: "at", type: "text", containerId: "a", text: "API Gateway" },
      { id: "b", type: "ellipse", x: 10, y: 0 }, { id: "bt", type: "text", containerId: "b", text: "Cache" },
      { id: "arrow", type: "arrow", startBinding: { elementId: "a" }, endBinding: { elementId: "b" }, endArrowhead: "arrow" },
      { id: "label", type: "text", containerId: "arrow", text: "read" },
      { id: "deleted", type: "rectangle", isDeleted: true },
    ])).toBe('Components:\n- [c1] API Gateway (rectangle)\n- [c2] Cache (ellipse)\nConnections:\n- API Gateway [c1] -> Cache [c2]: "read"');
  });

  it("reads unsnapped arrows, text typed over shapes and unreadable marks by geometry", () => {
    expect(serializeCanvas([
      { id: "api", type: "rectangle", x: 0, y: 0, width: 100, height: 50 },
      { id: "t1", type: "text", x: 20, y: 15, width: 40, height: 20, text: "API" },
      { id: "db", type: "rectangle", x: 300, y: 0, width: 100, height: 50 },
      { id: "t2", type: "text", x: 320, y: 15, width: 40, height: 20, text: "DB" },
      { id: "arrow", type: "arrow", x: 110, y: 25, points: [[0, 0], [180, 0]], endArrowhead: "arrow" },
      { id: "loose", type: "arrow", x: 0, y: 500, points: [[0, 0], [50, 0]], endArrowhead: "arrow" },
      { id: "note", type: "text", x: 0, y: 300, width: 80, height: 20, text: "1M QPS" },
      { id: "f1", type: "freedraw" }, { id: "f2", type: "freedraw" },
    ])).toBe([
      "Components:", "- [c1] API (rectangle)", "- [c2] DB (rectangle)",
      "Connections:", "- API [c1] -> DB [c2]", "- (nothing) -> (nothing)",
      "Notes:", '- "1M QPS"',
      "Other marks:", "- 2 freehand strokes (not readable as text; ask the candidate what it shows)",
    ].join("\n"));
  });

  it("renders an empty canvas as nothing", () => expect(serializeCanvas([{ id: "gone", type: "rectangle", isDeleted: true }])).toBe(""));
});
