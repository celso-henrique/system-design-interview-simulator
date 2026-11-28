import { describe, expect, it } from "vitest";
import { isAllowedRequest } from "./security";

describe("localhost request guard", () => {
  const request = { method: "POST", host: "127.0.0.1:3210", origin: "http://127.0.0.1:3210", pathname: "/api/settings" };
  it("rejects cross-origin requests", () => expect(isAllowedRequest({ ...request, origin: "http://evil.com" })).toBe(false));
  it("rejects external hosts", () => expect(isAllowedRequest({ ...request, host: "evil.com" })).toBe(false));
  it("allows same-origin writes", () => expect(isAllowedRequest(request)).toBe(true));
  it("allows local reads without origin", () => expect(isAllowedRequest({ ...request, method: "GET", origin: null })).toBe(true));
});
