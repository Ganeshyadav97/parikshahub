import { randomUUID } from "node:crypto";
import { getRabbitChannel } from "../config/rabbitmq.js";

const EXCHANGE_NAME = "parikshahub.events";

interface ApplicationSubmittedData {
    applicationId: string;
    candidateId: string;
    applicationNumber: string;
    examShiftId: string;
    submittedAt: Date;
}

export const publishApplicationSubmitted = async (
    data: ApplicationSubmittedData
) => {
    const channel = getRabbitChannel();

    const event = {
        eventId: randomUUID(),
        eventType: "application.submitted",
        occurredAt: new Date().toISOString(),
        data: {
            ...data,
            submittedAt: data.submittedAt.toISOString()
        }
    };

    await new Promise<void>((resolve, reject) => {
        channel.publish(
            EXCHANGE_NAME,
            "application.submitted",
            Buffer.from(JSON.stringify(event)),
            {
                persistent: true,
                contentType: "application/json"
            },
            (error) => {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });

    console.log("Event published: application.submitted", event.eventId);

    return event;
};