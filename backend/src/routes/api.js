import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { PublishCommand } from '@aws-sdk/client-sns'
import { dynamo, s3, sns, useMockAws } from '../config/aws.js'
import { getHourlyForecast } from '../services/weather/index.js'
import { assessForecast } from '../services/riskEngine/index.js'
import { assessLeaf } from '../services/ai/diagnosis.js'

const router = Router()
const records = new Map()
const alerts = new Map()
const table = process.env.DYNAMODB_TABLE_NAME
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data })
const fail = (res, status, error) => res.status(status).json({ success: false, error })
const validCoords = (lat, lon) => Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180
const putRecord = async (item) => {
  if (useMockAws) { records.set(item.id, item); return item }
  await dynamo.send(new PutCommand({ TableName: table, Item: item }))
  return item
}
const getRecord = async (id) => {
  if (useMockAws) return records.get(id)
  return (await dynamo.send(new GetCommand({ TableName: table, Key: { id } }))).Item
}
const listForFarmer = async (farmerId, kind) => {
  if (useMockAws) return (alerts.get(farmerId) ?? []).filter((item) => !kind || item.kind === kind)
  const result = await dynamo.send(new QueryCommand({ TableName: table, IndexName: 'farmerId-index', KeyConditionExpression: 'farmerId = :farmerId', ExpressionAttributeValues: { ':farmerId': farmerId } }))
  return (result.Items ?? []).filter((item) => !kind || item.kind === kind)
}
const saveAlert = async (farmerId, item) => {
  const row = { ...item, id: randomUUID(), farmerId, kind: 'alert', createdAt: new Date().toISOString() }
  if (useMockAws) alerts.set(farmerId, [row, ...(alerts.get(farmerId) ?? [])])
  else await dynamo.send(new PutCommand({ TableName: table, Item: row }))
  return row
}
const crops = new Set(['Potato', 'Wheat', 'Tomato', 'Mustard', 'Chickpea'])

router.post('/farmers', async (req, res) => {
  try {
    const { name, contact, language = 'English' } = req.body ?? {}
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) return fail(res, 400, 'A valid farmer name is required')
    if (typeof contact !== 'string' || contact.length > 40 || !/^[+\d][\d\s()-]{6,38}$/.test(contact)) return fail(res, 400, 'A valid contact number is required')
    if (!['English', 'Hindi', 'Telugu'].includes(language)) return fail(res, 400, 'Language must be English, Hindi, or Telugu')
    const farmer = { id: randomUUID(), name: name.trim(), contact: contact.trim(), language, kind: 'farmer', createdAt: new Date().toISOString() }
    await putRecord(farmer)
    return ok(res, farmer, 201)
  } catch { return fail(res, 500, 'Unable to save farmer') }
})

router.get('/farmers/:id', async (req, res) => {
  try { const farmer = await getRecord(req.params.id); return farmer?.kind === 'farmer' ? ok(res, farmer) : fail(res, 404, 'Farmer not found') }
  catch { return fail(res, 500, 'Unable to retrieve farmer') }
})

router.post('/farms', async (req, res) => {
  try {
    const { farmerId, name, latitude, longitude, crop, acreage, growthStage } = req.body ?? {}
    if (!farmerId || typeof name !== 'string' || !validCoords(latitude, longitude)) return fail(res, 400, 'Farmer, farm name, and valid coordinates are required')
    if (!crops.has(crop)) return fail(res, 400, 'Unsupported crop')
    if (!Number.isFinite(Number(acreage)) || Number(acreage) <= 0 || Number(acreage) > 10000) return fail(res, 400, 'Acreage must be greater than 0 and no more than 10,000')
    const farm = { id: randomUUID(), farmerId, name: name.trim().slice(0, 100), latitude: Number(latitude), longitude: Number(longitude), crop, acreage: Number(acreage), growthStage: String(growthStage || 'vegetative').slice(0, 40), kind: 'farm', createdAt: new Date().toISOString() }
    await putRecord(farm)
    return ok(res, farm, 201)
  } catch { return fail(res, 500, 'Unable to save farm') }
})

router.get('/weather', async (req, res) => {
  const { latitude, longitude } = req.query
  if (!validCoords(latitude, longitude)) return fail(res, 400, 'Valid latitude and longitude are required')
  try { return ok(res, await getHourlyForecast({ latitude, longitude })) }
  catch { return fail(res, 502, 'Weather forecast is temporarily unavailable') }
})

router.get('/risk/:farmId', async (req, res) => {
  try {
    const farm = await getRecord(req.params.farmId)
    if (!farm || farm.kind !== 'farm') return fail(res, 404, 'Farm not found')
    const weather = await getHourlyForecast(farm)
    const result = assessForecast(weather.hourly, farm)
    await putRecord({ id: randomUUID(), kind: 'risk', farmerId: farm.farmerId, farmId: farm.id, assessedAt: result.assessedAt, result })
    return ok(res, { ...result, weatherSource: weather.source, timezone: weather.timezone })
  } catch (error) {
    // Forecast service failure does not invoke or depend on AI; return an explicit unavailable state.
    return fail(res, 503, 'Risk estimate unavailable because the weather forecast could not be retrieved')
  }
})

router.post('/diagnosis', async (req, res) => {
  const { farmId, imageBase64, mimeType } = req.body ?? {}
  if (typeof imageBase64 !== 'string' || imageBase64.length > 6_990_508 || !['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) return fail(res, 400, 'A JPEG, PNG, or WebP image under 5 MB is required')
  try {
    const farm = await getRecord(farmId)
    if (!farm || farm.kind !== 'farm') return fail(res, 404, 'Farm not found')
    const weather = await getHourlyForecast(farm).catch(() => null)
    const metrics = weather?.hourly?.slice(0, 8) ?? []
    let imageReference = 'mock-mode'
    if (!useMockAws) {
      if (!process.env.S3_BUCKET_NAME) return fail(res, 503, 'Secure image storage is not configured')
      const ext = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1]
      const key = `leaf-images/${farm.farmerId}/${randomUUID()}.${ext}`
      await s3.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: key, Body: Buffer.from(imageBase64, 'base64'), ContentType: mimeType, ServerSideEncryption: 'AES256' }))
      imageReference = key
    }
    let assessment
    try { assessment = await assessLeaf({ imageBase64, mimeType, crop: farm.crop, growthStage: farm.growthStage, weather: metrics }) }
    catch { assessment = { visibleObservations: [], possibleConditions: [], weatherReasoning: 'The weather-risk engine operates independently of AI and remains available when a model call fails.', uncertaintyNote: 'AI assessment is unavailable. This is not a diagnosis.', safeNextSteps: ['Check several plants in natural light.', 'Ask a local agriculture expert before treatment.'] } }
    const diagnosis = { id: randomUUID(), kind: 'diagnosis', farmerId: farm.farmerId, farmId, imageReference, assessment, createdAt: new Date().toISOString() }
    await putRecord(diagnosis)
    return ok(res, diagnosis, 201)
  } catch { return fail(res, 502, 'Unable to process the leaf assessment') }
})

router.post('/advisory', async (req, res) => {
  const { crop, language = 'English', riskLevel = 'MEDIUM' } = req.body ?? {}
  if (!crops.has(crop) || !['English', 'Hindi', 'Telugu'].includes(language) || !['LOW', 'MEDIUM', 'HIGH'].includes(riskLevel)) return fail(res, 400, 'Valid crop, language, and risk level are required')
  const guidance = {
    English: `Forecast-based ${riskLevel.toLowerCase()} winter watch for ${crop}. Check several plants after fog clears. If frost is forecast, consider locally appropriate protective practices such as light irrigation before sunset; avoid waterlogging. Weather conditions alone do not confirm disease.`,
    Hindi: `${crop} के लिए सर्दी का ${riskLevel.toLowerCase()} पूर्वानुमान। कोहरा छंटने के बाद कई पौधों की जांच करें। पाले की आशंका में स्थानीय रूप से उपयुक्त सुरक्षा उपाय अपनाएं; जलभराव से बचें। केवल मौसम से रोग की पुष्टि नहीं होती।`,
    Telugu: `${crop} పంటకు శీతాకాల ${riskLevel.toLowerCase()} అంచనా. మంచు తొలగిన తర్వాత పలు మొక్కలను పరిశీలించండి. మంచు ప్రమాదం ఉంటే స్థానికంగా అనుకూలమైన రక్షణ చర్యలు తీసుకోండి; నీరు నిల్వ ఉండనివ్వకండి. వాతావరణం మాత్రమే వ్యాధిని నిర్ధారించదు.`,
  }
  return ok(res, { crop, language, riskLevel, text: guidance[language], generatedBy: 'deterministic-safe-guidance', disclaimer: 'General guidance, not a guaranteed diagnosis or pesticide recommendation.' })
})

router.get('/alerts/:farmerId', async (req, res) => {
  try { return ok(res, { alerts: await listForFarmer(req.params.farmerId, 'alert') }) }
  catch { return fail(res, 500, 'Unable to retrieve alerts') }
})

router.post('/alerts/test', async (req, res) => {
  const { farmerId, message = 'Winter Crop Shield test alert' } = req.body ?? {}
  if (typeof farmerId !== 'string' || farmerId.length > 100 || typeof message !== 'string' || message.length > 300) return fail(res, 400, 'A farmer ID and message under 300 characters are required')
  try {
    const farmer = await getRecord(farmerId)
    if (!farmer || farmer.kind !== 'farmer') return fail(res, 404, 'Farmer not found')
    let channel = 'in-app'
    if (!useMockAws && process.env.SNS_TOPIC_ARN) {
      await sns.send(new PublishCommand({ TopicArn: process.env.SNS_TOPIC_ARN, Message: message, Subject: 'Winter Crop Shield alert' }))
      channel = 'sns-topic'
    }
    const alert = await saveAlert(farmerId, { title: 'Test alert', message, channel })
    return ok(res, alert, 201)
  } catch { return fail(res, 502, 'Unable to send test alert') }
})

export default router
