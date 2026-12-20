import { randomUUID } from "node:crypto";
import type { ConfirmChannel, Options } from "amqplib";

export const publishConfirmed = (
    channel: ConfirmChannel,
    exchange: string,
    routingKey: string,
    content: Buffer,
    options: Options.Publish
) => new Promise<void>((resolve, reject) => {
    const messageId = randomUUID();
    let returnReason: string | undefined;
    const onReturn = (message: {
        properties: { messageId?: string };
        fields: { replyText: string };
    }) => {
        if (message.properties.messageId === messageId) {
            returnReason = message.fields.replyText;
        }
    };

    channel.on("return", onReturn);
    try {
        channel.publish(exchange, routingKey, content, {
            ...options,
            mandatory: true,
            messageId
        }, (error) => {
            channel.removeListener("return", onReturn);
            if (error) {
                reject(error);
            } else if (returnReason) {
                reject(new Error(`Retry publish was unroutable: ${returnReason}`));
            } else {
                resolve();
            }
        });
    } catch (error) {
        channel.removeListener("return", onReturn);
        reject(error);
    }
});
