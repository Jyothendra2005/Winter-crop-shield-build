# Winter Crop Shield architecture

## Current demo

The guided five-step journey is implemented in the Vite SPA in `frontend/`. It calls the local Express API in mock-AWS mode by default, and shows live Open-Meteo forecast data when the weather request succeeds. The existing Next.js scaffold at the repository root is a separate legacy preview surface.

## Target deployment

- Frontend: deploy the guided Vite SPA in `frontend/` on Vercel (set the project root to `frontend/`). Configure `VITE_API_BASE_URL` to the API Gateway URL. The local Vite server proxies `/api` and `/health` to port 4000.
- API: Node.js 20+ Express app wrapped by `serverless-http`, deployed to AWS Lambda behind API Gateway HTTP API.
- Weather: Open-Meteo hourly forecast supplies temperature, relative humidity, dew point, wind speed, precipitation and cloud cover. It is external to AWS.
- Risk: deterministic crop/growth-stage thresholds run independently from Bedrock and return separate frost and disease-conducive scores with contributing factors.
- Persistence: DynamoDB stores farmers, farms, risk results, diagnosis summaries and alerts. The API's mock mode uses process memory only and is not durable.
- Images: S3 server-side encryption for leaf photos. Do not make the bucket public. Production IAM should allow only the Lambda role to write/read the required prefix.
- AI: Amazon Bedrock Converse provides uncertain, assistive observations with weather context. AI failure does not suppress deterministic risk results.
- Alerts: SNS topic publish is optional; local mock mode stores in-app test alerts only. Configure subscriptions out-of-band and obtain consent before sending SMS/email.
- Scheduling: the optional CloudFormation template in `infrastructure/lambda/template.yaml` wires an EventBridge rule to a dedicated scheduled-risk Lambda that scans farms, persists deterministic risk records, and creates at most one high-risk alert per farm per UTC day. It stores in-app history and publishes to SNS only for farmers who opted in. The template is not deployed by the demo; resources still require explicit provisioning in your AWS account.
- Voice: the advisory endpoint can optionally synthesize English and Hindi speech with Polly when live AWS mode is configured. Mock mode reports audio unavailable; Telugu remains text-only where Polly voice support is unavailable.
- Operations: Lambda logs flow to CloudWatch. Avoid logging image contents, contact details, or credentials.

## Security notes

Lambda uses its execution role; no access keys belong in source files or the browser. Keep mock mode enabled until DynamoDB, S3, Bedrock model access, SNS, IAM permissions, CORS origin and API Gateway are configured. The account owner should create least-privilege roles and resources in their AWS environment. Image uploads are limited by MIME type and size at the API boundary; production deployments should also consider direct presigned S3 uploads, content sniffing, malware scanning, retention controls and authenticated per-farmer authorization. The example does not implement user authentication, so do not expose it with real farmer records until authorization is added.

## Risk interpretation

Risk levels are forecast-based estimates, not field measurements or diagnoses. Humidity and low temperature alone are not proof of fungal infection. Advice is conservative, non-chemical, and asks farmers to seek qualified local guidance when unsure. Never use these estimates alone to make pesticide decisions.
