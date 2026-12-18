# API contracts

All routes are mounted under `/api` and return `{ "success": true, "data": ... }` or `{ "success": false, "error": "..." }`.

- `POST /api/farmers`: `{ name, contact, language, receiveAlerts? }` → farmer record. Contact accepts a phone number or email; live SNS subscription is attempted only when the farmer opts in.
- `GET /api/farmers/:id` → farmer record.
- `POST /api/farms`: `{ farmerId, name, latitude, longitude, crop, acreage, growthStage }` → farm record.
- `GET /api/weather?latitude=..&longitude=..` → Open-Meteo hourly weather metrics.
- `GET /api/risk/:farmId` → separate `frostRisk` and `diseaseConduciveRisk` objects plus 48-hour timeline, factor lists and estimate disclaimer.
- `POST /api/diagnosis`: `{ farmId, imageBase64, mimeType }` → assistive assessment, possible conditions, weather reasoning, uncertainty and safe next steps. Mock mode does not call Bedrock or store image bytes in S3.
- `POST /api/advisory`: `{ crop, language, riskLevel, includeAudio? }` → three deterministic safe action steps in English, Hindi or Telugu. When `includeAudio` is true, optional Polly audio is returned for English and Hindi when live AWS mode is configured; Telugu and mock mode return a clear audio-unavailable reason.
- `GET /api/alerts/:farmerId` → alert history.
- `POST /api/alerts/test`: `{ farmerId, message? }` → SNS topic publish if configured in live mode, otherwise in-app demo alert.

The UI preview currently consumes demo data and does not call these endpoints. Add authentication and resource-level authorization before using real farmer data; farmer IDs are identifiers, not authorization credentials.
