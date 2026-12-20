import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { requireCandidate } from "./candidateAuth.middleware.js";

const secret = "payment-candidate-test-secret-with-sufficient-length";

const invoke = (token: string | undefined) => {
    let statusCode = 0;
    let responseBody: unknown;
    let nextCalled = false;
    const req = {
        header: (name: string) => name.toLowerCase() === "authorization" && token
            ? `Bearer ${token}`
            : undefined
    } as unknown as Request;
    const res = {
        locals: {} as Record<string, unknown>,
        status(code: number) {
            statusCode = code;
            return this;
        },
        json(body: unknown) {
            responseBody = body;
            return this;
        }
    } as unknown as Response;
    requireCandidate(req, res, () => { nextCalled = true; });
    return { statusCode, responseBody, nextCalled, locals: res.locals };
};

test("candidate middleware derives candidate identity from a valid JWT", () => {
    process.env.JWT_SECRET = secret;
    const token = jwt.sign({ candidateId: "candidate-1" }, secret);

    const result = invoke(token);

    assert.equal(result.nextCalled, true);
    assert.equal(result.locals.candidateId, "candidate-1");
});

test("candidate middleware rejects an invalid signature", () => {
    process.env.JWT_SECRET = secret;
    const token = jwt.sign({ candidateId: "candidate-1" }, "wrong-secret");

    const result = invoke(token);

    assert.equal(result.nextCalled, false);
    assert.equal(result.statusCode, 401);
});
