import { describe, expect, it } from "vitest";
import { getApiErrorMessage } from "./apiClient.js";

describe("API error messages", () => {
    it("surfaces backend errors instead of success-shaped fallbacks", () => {
        expect(getApiErrorMessage({
            response: { data: { message: "Invalid or expired token" } }
        })).toBe("Invalid or expired token");
    });

    it("reports timeouts and unavailable services", () => {
        expect(getApiErrorMessage({ code: "ECONNABORTED" })).toContain("too long");
        expect(getApiErrorMessage({ request: {} })).toContain("unreachable");
    });
});
