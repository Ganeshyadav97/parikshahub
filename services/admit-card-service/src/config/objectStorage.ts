import {
    GetObjectCommand,
    PutObjectCommand,
    S3Client
} from "@aws-sdk/client-s3";

const required = (name: string) => {
    const value = process.env[name];
    if (!value) throw new Error(`${name} is not configured`);
    return value;
};

let client: S3Client | undefined;

const getClient = () => {
    if (!client) {
        client = new S3Client({
            endpoint: required("SILO_ENDPOINT"),
            region: process.env.SILO_REGION || "us-east-1",
            forcePathStyle: true,
            credentials: {
                accessKeyId: required("SILO_ACCESS_KEY"),
                secretAccessKey: required("SILO_SECRET_KEY")
            }
        });
    }

    return client;
};

const getBucket = () => required("SILO_BUCKET");

export const validateObjectStorageConfiguration = () => {
    getClient();
    getBucket();
};

export const putObject = async (
    key: string,
    body: Buffer,
    contentType: string
) => {
    await getClient().send(new PutObjectCommand({
        Bucket: getBucket(),
        Key: key,
        Body: body,
        ContentType: contentType
    }));
};

export const getObject = async (key: string) => {
    const response = await getClient().send(new GetObjectCommand({
        Bucket: getBucket(),
        Key: key
    }));
    if (!response.Body) throw new Error("SILO_OBJECT_BODY_MISSING");
    return Buffer.from(await response.Body.transformToByteArray());
};
