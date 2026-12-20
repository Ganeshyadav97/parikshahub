import assert from "node:assert/strict";
import { test } from "node:test";
import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { requireCandidate } from "./candidateAuth.middleware.js";

const secret = "result-candidate-test-secret-with-sufficient-length";

test("candidate result auth rejects tokens without a candidate identity", () => {
    process.env.JWT_SECRET = secret;
    const token = jwt.sign({ adminId: "admin-1", role: "ADMIN" }, secret);
    let statusCode = 0;
    let nextCalled = false;
    const req = {
        header: () => `Bearer ${token}`
    } as unknown as Request;
    const res = {
        locals: {},
        status(code: number) {
            statusCode = code;
            return this;
        },
        json() {
            return this;
        }
    } as unknown as Response;

    requireCandidate(req, res, () => { nextCalled = true; });

    assert.equal(nextCalled, false);
    assert.equal(statusCode, 401);
});
