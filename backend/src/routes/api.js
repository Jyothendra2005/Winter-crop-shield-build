import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { PublishCommand, SubscribeCommand } from '@aws-sdk/client-sns'
import { SynthesizeSpeechCommand } from '@aws-sdk/client-polly'
import { dynamo, polly, s3, sns, useMockAws } from '../config/aws.js'
import { getHourlyForecast } from '../services/weather/index.js'
import { assessForecast } from '../services/riskEngine/index.js'
import { assessLeaf } from '../services/ai/diagnosis.js'

const router = Router()
const records = new Map()
const alerts = new Map()
const table = process.env.DYNAMODB_TABLE_NAME
const ok = (res, data, status = 200) => res.status(status).json({ success: true, data })
const fail = (res, status, error) => res.status(status).json({ success: false, error })
const validCoords = (lat, lon) => String(lat ?? '').trim() !== '' && String(lon ?? '').trim() !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lon)) <= 180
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
    const { name, contact, language = 'English', receiveAlerts = false } = req.body ?? {}
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 100) return fail(res, 400, 'A valid farmer name is required')
    const cleanContact = typeof contact === 'string' ? contact.trim() : ''
    const isEmail = cleanContact.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContact)
    const isPhone = cleanContact.length <= 40 && /^[+\d][\d\s()-]{6,38}$/.test(cleanContact)
    if (!isEmail && !isPhone) return fail(res, 400, 'Enter a valid phone number or email address')
    if (!['English', 'Hindi', 'Telugu'].includes(language)) return fail(res, 400, 'Language must be English, Hindi, or Telugu')
    if (typeof receiveAlerts !== 'boolean') return fail(res, 400, 'Alert consent must be true or false')
    const farmer = { id: randomUUID(), name: name.trim(), contact: cleanContact, language, receiveAlerts, kind: 'farmer', createdAt: new Date().toISOString() }
    await putRecord(farmer)
    let alertSubscription = 'not-requested'
    if (receiveAlerts && !useMockAws && process.env.SNS_TOPIC_ARN) {
      try {
        const response = await sns.send(new SubscribeCommand({ TopicArn: process.env.SNS_TOPIC_ARN, Protocol: isEmail ? 'email' : 'sms', Endpoint: cleanContact, ReturnSubscriptionArn: true }))
        alertSubscription = response.SubscriptionArn === 'PendingConfirmation' ? 'confirmation-required' : 'subscribed'
      } catch {
        alertSubscription = 'subscription-unavailable'
      }
    } else if (receiveAlerts) {
      alertSubscription = 'in-app-only'
    }
    return ok(res, { ...farmer, alertSubscription }, 201)
  } catch { return fail(res, 500, 'Unable to save farmer') }
})

router.get('/farmers/:id', async (req, res) => {
  try { const farmer = await getRecord(req.params.id); return farmer?.kind === 'farmer' ? ok(res, farmer) : fail(res, 404, 'Farmer not found') }
  catch { return fail(res, 500, 'Unable to retrieve farmer') }
})

router.post('/farms', async (req, res) => {
  try {
    const { farmerId, name, latitude, longitude, crop, acreage, growthStage } = req.body ?? {}
    if (typeof farmerId !== 'string' || !farmerId || typeof name !== 'string' || !name.trim() || name.length > 100 || !validCoords(latitude, longitude)) return fail(res, 400, 'Farmer, farm name, and valid coordinates are required')
    if (!crops.has(crop)) return fail(res, 400, 'Unsupported crop')
    if (!Number.isFinite(Number(acreage)) || Number(acreage) <= 0 || Number(acreage) > 10000) return fail(res, 400, 'Acreage must be greater than 0 and no more than 10,000')
    const farmer = await getRecord(farmerId)
    if (!farmer || farmer.kind !== 'farmer') return fail(res, 404, 'Farmer not found')
    const farm = { id: randomUUID(), farmerId, name: name.trim().slice(0, 100), latitude: Number(latitude), longitude: Number(longitude), crop, acreage: Number(acreage), growthStage: String(growthStage || 'vegetative').slice(0, 40), receiveAlerts: farmer.receiveAlerts === true, kind: 'farm', createdAt: new Date().toISOString() }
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
  const { crop, language = 'English', riskLevel = 'MEDIUM', includeAudio = false } = req.body ?? {}
  if (!crops.has(crop) || !['English', 'Hindi', 'Telugu'].includes(language) || !['LOW', 'MEDIUM', 'HIGH'].includes(riskLevel) || typeof includeAudio !== 'boolean') return fail(res, 400, 'Valid crop, language, risk level, and audio preference are required')
  const guidance = {
    English: {
      text: `Forecast-based ${riskLevel.toLowerCase()} winter watch for ${crop}. Check several plants after fog clears. If frost is forecast, consider light irrigation before sunset; avoid waterlogging. Weather conditions alone do not confirm disease.`,
      steps: [
        { title: 'Before sunset', text: 'If frost is forecast, consider light irrigation. Avoid leaving standing water in the field.' },
        { title: 'At first light', text: 'Check a few plants in different parts of the field. Note leaves that look dry, dark, or water-soaked.' },
        { title: 'Before treating', text: 'Ask a local agriculture expert to confirm what you see. Do not choose treatment from weather risk alone.' },
      ],
    },
    Hindi: {
      text: `${crop} के लिए सर्दी का ${riskLevel.toLowerCase()} पूर्वानुमान। कोहरा छंटने के बाद कई पौधों की जांच करें। पाले की आशंका में हल्की सिंचाई पर विचार करें; जलभराव से बचें। केवल मौसम से रोग की पुष्टि नहीं होती।`,
      steps: [
        { title: 'सूर्यास्त से पहले', text: 'पाला आने का अनुमान हो तो हल्की सिंचाई पर विचार करें। खेत में पानी जमा न होने दें।' },
        { title: 'सुबह जल्दी', text: 'खेत के अलग-अलग हिस्सों में कुछ पौधों को देखें। सूखी, गहरी या पानी जैसी दिखने वाली पत्तियों पर ध्यान दें।' },
        { title: 'उपचार से पहले', text: 'फसल विशेषज्ञ से जांच करवाएं। केवल मौसम के जोखिम के आधार पर उपचार न चुनें।' },
      ],
    },
    Telugu: {
      text: `${crop} పంటకు శీతాకాల ${riskLevel.toLowerCase()} అంచనా. మంచు తొలగిన తర్వాత పలు మొక్కలను పరిశీలించండి. మంచు ప్రమాదం ఉంటే తేలికపాటి నీటిపారుదల చేయండి; నీరు నిల్వ ఉండనివ్వకండి. వాతావరణం మాత్రమే వ్యాధిని నిర్ధారించదు.`,
      steps: [
        { title: 'సూర్యాస్తమయానికి ముందు', text: 'మంచు అంచనా ఉంటే తేలికపాటి నీటిపారుదల చేయండి. పొలంలో నీరు నిల్వ ఉండనివ్వకండి.' },
        { title: 'తెల్లవారుజామున', text: 'పొలంలోని వేర్వేరు ప్రాంతాల్లో కొన్ని మొక్కలను పరిశీలించండి. ఎండిన లేదా తడి మచ్చలున్న ఆకులను గమనించండి.' },
        { title: 'చికిత్సకు ముందు', text: 'మీరు గమనించిన వాటిని వ్యవసాయ నిపుణుడితో నిర్ధారించండి. వాతావరణ ప్రమాదం మాత్రమే ఆధారంగా చికిత్స ఎంచుకోవద్దు.' },
      ],
    },
  }
  const result = { crop, language, riskLevel, ...guidance[language], generatedBy: 'deterministic-safe-guidance', disclaimer: 'General guidance, not a guaranteed diagnosis or pesticide recommendation.' }
  if (!includeAudio) return ok(res, result)
  if (useMockAws) return ok(res, { ...result, audioAvailable: false, audioUnavailableReason: 'Polly is not connected in demo mode. Your written action plan is still available.' })
  if (language === 'Telugu') return ok(res, { ...result, audioAvailable: false, audioUnavailableReason: 'Amazon Polly does not currently offer Telugu speech in this setup. Your written plan remains available.' })
  try {
    const response = await polly.send(new SynthesizeSpeechCommand({
      Text: result.steps.map((step, index) => `${index + 1}. ${step.title}. ${step.text}`).join(' '),
      TextType: 'text',
      OutputFormat: 'mp3',
      VoiceId: language === 'Hindi' ? 'Kajal' : 'Aditi',
      LanguageCode: language === 'Hindi' ? 'hi-IN' : 'en-IN',
    }))
    const audioBytes = await response.AudioStream?.transformToByteArray()
    if (!audioBytes) throw new Error('Polly returned no audio stream')
    return ok(res, { ...result, audioAvailable: true, audioBase64: Buffer.from(audioBytes).toString('base64'), audioContentType: 'audio/mpeg' })
  } catch {
    return ok(res, { ...result, audioAvailable: false, audioUnavailableReason: 'Voice could not be prepared. Your written action plan is still available.' })
  }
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
