import { randomUUID } from 'node:crypto'
import { PutCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { dynamo, useMockAws } from '../config/aws.js'
import { getHourlyForecast } from './weather/index.js'
import { assessForecast } from './riskEngine/index.js'

export async function handler() {
  if (useMockAws) return { status: 'skipped', reason: 'Mock mode does not run scheduled AWS scans' }
  if (!process.env.DYNAMODB_TABLE_NAME) throw new Error('DYNAMODB_TABLE_NAME is required')
  let cursor
  let scanned = 0
  let evaluated = 0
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
      } catch (error) {
        failed += 1
        console.error('Scheduled farm risk evaluation failed', { farmId: farm.id, message: error instanceof Error ? error.message : 'unknown error' })
      }
    }
  } while (cursor && scanned < 1000)
  return { status: failed ? 'partial' : 'complete', scanned, evaluated, failed }
}
