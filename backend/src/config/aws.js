import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'
import { S3Client } from '@aws-sdk/client-s3'
import { BedrockRuntimeClient } from '@aws-sdk/client-bedrock-runtime'
import { SNSClient } from '@aws-sdk/client-sns'
import { PollyClient } from '@aws-sdk/client-polly'

export const useMockAws = process.env.USE_MOCK_AWS !== 'false'
const region = process.env.AWS_REGION || 'ap-south-1'
const config = { region }

// In Lambda, AWS SDK v3 uses the function's execution role. No access keys are accepted here.
export const dynamo = useMockAws ? null : DynamoDBDocumentClient.from(new DynamoDBClient(config))
export const s3 = useMockAws ? null : new S3Client(config)
export const bedrock = useMockAws ? null : new BedrockRuntimeClient(config)
export const sns = useMockAws ? null : new SNSClient(config)
export const polly = useMockAws ? null : new PollyClient(config)
