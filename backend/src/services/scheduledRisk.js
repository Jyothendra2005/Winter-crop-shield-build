import { randomUUID } from 'node:crypto'
import { PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { PublishCommand } from '@aws-sdk/client-sns'
import { dynamo, sns, useMockAws } from '../config/aws.js'
import { getHourlyForecast } from './weather/index.js'
import { assessForecast } from './riskEngine/index.js'

async function saveHighRiskAlert(farm, result) {
  const frostHigh = result.frostRisk.level === 'HIGH'
  const diseaseHigh = result.diseaseConduciveRisk.level === 'HIGH'
  if (!frostHigh && !diseaseHigh) return false

  const day = new Date().toISOString().slice(0, 10)
  const alert = {
    id: `risk-alert:${farm.id}:${day}`,
    kind: 'alert',
    farmerId: farm.farmerId,
    farmId: farm.id,
    title: 'High winter risk forecast',
    message: 'A high winter crop risk is in the forecast. Open your farm summary and review the safe next steps.',
    frostRisk: result.frostRisk.level,
    diseaseConduciveRisk: result.diseaseConduciveRisk.level,
    channel: 'in-app',
    status: 'in-app',
    createdAt: new Date().toISOString(),
  }

  try {
    await dynamo.send(new PutCommand({
      TableName: process.env.DYNAMODB_TABLE_NAME,
      Item: alert,
      ConditionExpression: 'attribute_not_exists(id)',
    }))
  } catch (error) {
    if (error?.name === 'ConditionalCheckFailedException') return false
    throw error
  }

  if (farm.receiveAlerts && process.env.SNS_TOPIC_ARN) {
    try {
      await sns.send(new PublishCommand({
        TopicArn: process.env.SNS_TOPIC_ARN,
        Subject: 'Winter Crop Shield high-risk alert',
        Message: alert.message,
      }))
      await dynamo.send(new UpdateCommand({
        TableName: process.env.DYNAMODB_TABLE_NAME,
        Key: { id: alert.id },
        UpdateExpression: 'SET #channel = :channel, #status = :status',
        ExpressionAttributeNames: { '#channel': 'channel', '#status': 'status' },
        ExpressionAttributeValues: { ':channel': 'sns-topic', ':status': 'sent' },
      }))
    } catch (error) {
      console.error('Scheduled SNS alert could not be confirmed; in-app alert remains available', { farmId: farm.id, message: error instanceof Error ? error.message : 'unknown error' })
    }
  }
  return true
}

export async function handler() {
  if (useMockAws) return { status: 'skipped', reason: 'Mock mode does not run scheduled AWS scans' }
  if (!process.env.DYNAMODB_TABLE_NAME) throw new Error('DYNAMODB_TABLE_NAME is required')
  let cursor
  let scanned = 0
  let evaluated = 0
  let alertsCreated = 0
  let failed = 0
  do {
    const page = await dynamo.send(new ScanCommand({
      TableName: process.env.DYNAMODB_TABLE_NAME,
      FilterExpression: '#kind = :farm',
      ExpressionAttributeNames: { '#kind': 'kind' },
      ExpressionAttributeValues: { ':farm': 'farm' },
      ExclusiveStartKey: cursor,
      Limit: 100,
    }))
    cursor = page.LastEvaluatedKey
    for (const farm of page.Items ?? []) {
      scanned += 1
      try {
        const weather = await getHourlyForecast(farm)
        const result = assessForecast(weather.hourly, farm)
        await dynamo.send(new PutCommand({
          TableName: process.env.DYNAMODB_TABLE_NAME,
          Item: { id: `risk:${farm.id}:${randomUUID()}`, kind: 'risk', farmerId: farm.farmerId, farmId: farm.id, assessedAt: result.assessedAt, result },
        }))
        evaluated += 1
        if (await saveHighRiskAlert(farm, result)) alertsCreated += 1
      } catch (error) {
        failed += 1
        console.error('Scheduled farm risk evaluation failed', { farmId: farm.id, message: error instanceof Error ? error.message : 'unknown error' })
      }
    }
  } while (cursor && scanned < 1000)
  return { status: failed ? 'partial' : 'complete', scanned, evaluated, alertsCreated, failed }
}
