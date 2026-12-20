import assert from "node:assert/strict";
import { test } from "node:test";
import QRCode from "qrcode";
import { generateAdmitCardPdf } from "./pdfGenerator.js";

test("generates a PDF with the candidate photo and verification QR", async () => {
    const photo = await QRCode.toBuffer("test candidate photo", { width: 64 });
    const pdf = await generateAdmitCardPdf({
        candidateName: "Test Candidate",
        applicationNumber: "APP-1001",
        examDate: new Date("2026-12-20T00:00:00.000Z"),
        shiftCode: "MORNING",
        startTime: "09:00",
        endTime: "12:00",
        centreName: "Test Centre",
        centreAddress: "1 Test Road, Sample District",
        seatNumber: "A-12",
        photo,
        verificationUrl: "https://example.test/api/admit-cards/verify?token=sample"
    });

    assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
    assert.ok(pdf.length > 1000);
});
