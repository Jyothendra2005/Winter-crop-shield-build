import { ConverseCommand } from '@aws-sdk/client-bedrock-runtime'
import { bedrock, useMockAws } from '../../config/aws.js'

const safeFallback = {
  visibleObservations: ['No live model assessment is available in mock mode.'],
  possibleConditions: [],
  weatherReasoning: 'Weather risk is evaluated separately using deterministic forecast rules. Weather alone cannot diagnose a leaf condition.',
  uncertaintyNote: 'This is an assistive assessment, not a guaranteed diagnosis. Have a local agriculture expert inspect the crop before treatment.',
  safeNextSteps: ['Photograph both sides of the leaf in natural light.', 'Check several plants and note whether marks are dry, water-soaked, or spreading.', 'Do not apply pesticide based only on this assessment.'],
}

export async function assessLeaf({ imageBase64, mimeType, crop, growthStage, weather }) {
  if (useMockAws) return safeFallback
  if (!bedrock || !process.env.BEDROCK_MODEL_ID) throw new Error('Bedrock model configuration is missing')
  const prompt = `Assess this ${crop} leaf at ${growthStage} stage using the supplied weather context: ${JSON.stringify(weather)}. Return ONLY JSON with keys visibleObservations (string[]), possibleConditions (array of {name, confidence, evidence}), weatherReasoning, uncertaintyNote, safeNextSteps (string[]). Treat as assistive, communicate uncertainty, distinguish cold/frost injury from possible disease, do not infer infection from humidity or temperature alone, and never prescribe pesticide or dosage.`
  const response = await bedrock.send(new ConverseCommand({
    modelId: process.env.BEDROCK_MODEL_ID,
    system: [{ text: 'You provide cautious crop-health observations, not a definitive diagnosis. Never prescribe pesticides or dosages.' }],
    messages: [{ role: 'user', content: [
      { text: prompt },
      { image: { format: mimeType.replace('image/', '') === 'jpg' ? 'jpeg' : mimeType.replace('image/', ''), source: { bytes: Buffer.from(imageBase64, 'base64') } } },
    ] }],
    inferenceConfig: { maxTokens: 900, temperature: 0.2 },
  }))
  const text = response.output?.message?.content?.find((part) => part.text)?.text
  if (!text) throw new Error('Bedrock returned no diagnosis content')
  return JSON.parse(text)
}

export { safeFallback }
