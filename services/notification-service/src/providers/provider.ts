import type { Notification } from "../../node_modules/.prisma/notification-client/index.js";

export interface DeliveryProvider {
    send(notification: Notification): Promise<string>;
}

type FetchImplementation = typeof fetch;

class MockDeliveryProvider implements DeliveryProvider {
    constructor(private readonly channel: "EMAIL" | "SMS") {}

    async send(notification: Notification) {
        console.info(
            `Mock ${this.channel.toLowerCase()} delivery recorded:`,
            notification.id,
            notification.recipient
        );
        return `mock:${this.channel.toLowerCase()}:${notification.id}`;
    }
}

class SendGridEmailProvider implements DeliveryProvider {
    constructor(
        private readonly apiKey: string,
        private readonly fromEmail: string,
        private readonly request: FetchImplementation
    ) {}

    async send(notification: Notification) {
        const response = await this.request(
            "https://api.sendgrid.com/v3/mail/send",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${this.apiKey}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    personalizations: [{ to: [{ email: notification.recipient }] }],
                    from: { email: this.fromEmail },
                    subject: notification.subject,
                    content: [{ type: "text/plain", value: notification.message }],
                    custom_args: { notification_id: notification.id }
                }),
                signal: AbortSignal.timeout(10000)
            }
        );
        if (response.status !== 202) {
            throw new Error(`SENDGRID_DELIVERY_FAILED:${response.status}`);
        }
        return response.headers.get("x-message-id") ??
            `sendgrid:${notification.id}`;
    }
}

class TwilioSmsProvider implements DeliveryProvider {
    constructor(
        private readonly accountSid: string,
        private readonly authToken: string,
        private readonly fromNumber: string,
        private readonly request: FetchImplementation
    ) {}

    async send(notification: Notification) {
        const endpoint =
            `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(this.accountSid)}/Messages.json`;
        const response = await this.request(endpoint, {
            method: "POST",
            headers: {
                Authorization: `Basic ${Buffer.from(
                    `${this.accountSid}:${this.authToken}`
                ).toString("base64")}`,
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                To: notification.recipient,
                From: this.fromNumber,
                Body: notification.message
            }),
            signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) {
            throw new Error(`TWILIO_DELIVERY_FAILED:${response.status}`);
        }
        const result: unknown = await response.json();
        if (
            typeof result !== "object" ||
            result === null ||
            typeof (result as { sid?: unknown }).sid !== "string"
        ) {
            throw new Error("TWILIO_DELIVERY_RESPONSE_INVALID");
        }
        return `twilio:${(result as { sid: string }).sid}`;
    }
}

const required = (env: NodeJS.ProcessEnv, name: string) => {
    const value = env[name];
    if (!value) throw new Error(`${name} is required for the selected provider`);
    return value;
};

export const createDeliveryProviders = (
    env: NodeJS.ProcessEnv = process.env,
    request: FetchImplementation = fetch
) => {
    const emailProvider = env.EMAIL_PROVIDER ?? "mock";
    const smsProvider = env.SMS_PROVIDER ?? "mock";

    const email: DeliveryProvider = emailProvider === "mock"
        ? new MockDeliveryProvider("EMAIL")
        : emailProvider === "sendgrid"
            ? new SendGridEmailProvider(
                required(env, "SENDGRID_API_KEY"),
                required(env, "EMAIL_FROM"),
                request
            )
            : (() => {
                throw new Error(`Unsupported EMAIL_PROVIDER: ${emailProvider}`);
            })();

    const sms: DeliveryProvider = smsProvider === "mock"
        ? new MockDeliveryProvider("SMS")
        : smsProvider === "twilio"
            ? new TwilioSmsProvider(
                required(env, "TWILIO_ACCOUNT_SID"),
                required(env, "TWILIO_AUTH_TOKEN"),
                required(env, "TWILIO_FROM_NUMBER"),
                request
            )
            : (() => {
                throw new Error(`Unsupported SMS_PROVIDER: ${smsProvider}`);
            })();

    return { email, sms };
};
