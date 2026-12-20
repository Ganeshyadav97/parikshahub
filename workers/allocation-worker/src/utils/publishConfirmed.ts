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
    let returnedMessage: string | undefined;
    const onReturn = (message: { properties: { messageId?: string }; fields: { replyText: string } }) => {
        if (message.properties.messageId === messageId) {
            returnedMessage = message.fields.replyText;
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
            } else if (returnedMessage) {
                reject(new Error(`Retry publish was unroutable: ${returnedMessage}`));
            } else {
                resolve();
            }
        });
    } catch (error) {
        channel.removeListener("return", onReturn);
        reject(error);
    }
});
