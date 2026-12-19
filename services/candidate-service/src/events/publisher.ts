import { getRabbitChannel } from "../config/rabbitmq.js";

export const publishEvent = (
    routingKey: string,
    data: object
) => {
    const channel = getRabbitChannel();

    const message = {
        eventId: crypto.randomUUID(),
        eventType: routingKey,
        occurredAt: new Date().toISOString(),
        data
    };

    const published = channel.publish(
        "parikshahub.events",
        routingKey,
        Buffer.from(JSON.stringify(message)),
        {
            persistent: true,
            contentType: "application/json"
        }
    );

    if (!published) {
        console.warn("RabbitMQ write buffer is full");
    }

    console.log(`Event published: ${routingKey}`);

    return message;
};