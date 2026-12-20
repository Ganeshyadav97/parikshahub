import test from "node:test";
import assert from "node:assert/strict";
import type { Notification } from "../../node_modules/.prisma/notification-client/index.js";
import { createDeliveryProviders } from "./provider.js";

const notification = (channel: "EMAIL" | "SMS"): Notification => ({
    id: `notification-${channel}`,
    candidateId: "candidate",
    eventId: "event",
    eventType: "candidate.registered",
    channel,
    recipient: channel === "EMAIL" ? "candidate@example.test" : "+15555550123",
    subject: channel === "EMAIL" ? "Welcome" : "",
    message: "Registration confirmed",
    status: "PENDING",
    attemptCount: 0,
    lastError: null,
    sentAt: null,
    providerReference: null,
    queuedAt: null,
    deadLetterEnqueuedAt: null,
    createdAt: new Date(),
    updatedAt: new Date()
});

test("mock email and SMS adapters return persisted delivery references", async () => {
    const providers = createDeliveryProviders({
        EMAIL_PROVIDER: "mock",
        SMS_PROVIDER: "mock"
    });

    assert.equal(
        await providers.email.send(notification("EMAIL")),
        "mock:email:notification-EMAIL"
    );
    assert.equal(
        await providers.sms.send(notification("SMS")),
        "mock:sms:notification-SMS"
    );
});

test("SendGrid adapter sends configured email using injected transport", async () => {
    let requestBody = "";
    const providers = createDeliveryProviders(
        {
            EMAIL_PROVIDER: "sendgrid",
            SENDGRID_API_KEY: "test-key",
            EMAIL_FROM: "noreply@example.test",
            SMS_PROVIDER: "mock"
        },
        async (_input, init) => {
            requestBody = String(init?.body);
            return new Response(null, {
                status: 202,
                headers: { "x-message-id": "provider-email-id" }
            });
        }
    );

    assert.equal(
        await providers.email.send(notification("EMAIL")),
        "provider-email-id"
    );
    assert.match(requestBody, /candidate@example\.test/);
});

test("Twilio adapter sends configured SMS using injected transport", async () => {
    let requestBody = "";
    const providers = createDeliveryProviders(
        {
            EMAIL_PROVIDER: "mock",
            SMS_PROVIDER: "twilio",
            TWILIO_ACCOUNT_SID: "account",
            TWILIO_AUTH_TOKEN: "token",
            TWILIO_FROM_NUMBER: "+15555550999"
        },
        async (_input, init) => {
            requestBody = String(init?.body);
            return Response.json({ sid: "provider-sms-id" }, { status: 201 });
        }
    );

    assert.equal(
        await providers.sms.send(notification("SMS")),
        "twilio:provider-sms-id"
    );
    assert.match(requestBody, /Registration\+confirmed/);
});

test("temporary provider failures are surfaced so BullMQ can retry", async () => {
    let attempts = 0;
    const providers = createDeliveryProviders(
        {
            EMAIL_PROVIDER: "sendgrid",
            SENDGRID_API_KEY: "test-key",
            EMAIL_FROM: "noreply@example.test",
            SMS_PROVIDER: "mock"
        },
        async () => {
            attempts++;
            return new Response("temporarily unavailable", { status: 503 });
        }
    );

    await assert.rejects(
        providers.email.send(notification("EMAIL")),
        /SENDGRID_DELIVERY_FAILED:503/
    );
    assert.equal(attempts, 1);
});
