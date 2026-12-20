import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyApplicationOwnership } from "./applicationOwnership.service.js";

const originalFetch = globalThis.fetch;

const configure = () => {
    process.env.ALLOCATION_SERVICE_URL = "http://allocation.example.test/";
    process.env.ALLOCATION_INTERNAL_API_KEY = "test-internal-key";
};

test("payment creation ownership check accepts the matching candidate", async () => {
    configure();
    let requestUrl = "";
    let authorization = "";
    globalThis.fetch = async (input, init) => {
        requestUrl = String(input);
        authorization = new Headers(init?.headers).get("authorization") ?? "";
        return new Response(
            JSON.stringify({ success: true, data: { candidateId: "candidate-1" } }),
            { status: 200 }
        );
    };
    try {
        await verifyApplicationOwnership("application-1", "candidate-1");
        assert.equal(
            requestUrl,
            "http://allocation.example.test/api/allocations/applications/application-1/owner"
        );
        assert.equal(authorization, "Bearer test-internal-key");
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("payment creation ownership check rejects another candidate's application", async () => {
    configure();
    globalThis.fetch = async () => new Response(
        JSON.stringify({ success: true, data: { candidateId: "candidate-2" } }),
        { status: 200 }
    );
    try {
        await assert.rejects(
            verifyApplicationOwnership("application-1", "candidate-1"),
            { message: "APPLICATION_NOT_OWNED_BY_CANDIDATE" }
        );
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("payment creation fails closed when the allocation API is unavailable", async () => {
    delete process.env.ALLOCATION_SERVICE_URL;
    delete process.env.ALLOCATION_INTERNAL_API_KEY;

    await assert.rejects(
        verifyApplicationOwnership("application-1", "candidate-1"),
        { message: "APPLICATION_OWNERSHIP_VERIFICATION_UNAVAILABLE" }
    );
});
