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
    ])).toBe('Components:\n- [c1] API Gateway (rectangle)\n- [c2] Cache (ellipse)\nConnections:\n- API Gateway -> Cache: "read"');
  });
  it("renders an empty canvas as nothing", () => expect(serializeCanvas([{ id: "gone", type: "rectangle", isDeleted: true }])).toBe(""));
});
