import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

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

export const uploadScanImage = async (
    objectKey: string,
    image: Buffer,
    contentType: string
) => {
    await getClient().send(new PutObjectCommand({
        Bucket: getBucket(),
        Key: objectKey,
        Body: image,
        ContentType: contentType
    }));
};
