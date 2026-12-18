# Winter Crop Shield

A winter crop risk demonstration for Indian farmers, built for Winter Hacks (Bharat Builds Tour — Event 03, Dec 17–20, 2026).

## What is included

- Responsive, multilingual dashboard preview in the existing Next.js app scaffold.
- Separate frost and disease-conducive estimates, hourly forecast visualization, advisory cards, leaf-photo selection/validation, and in-app alert interactions.
- Express API source in `backend/`, wrapped for Lambda by `backend/lambda.js`.
- Open-Meteo hourly weather service and deterministic crop risk engine independent of AI.
- Optional AWS SDK v3 clients for DynamoDB, S3, Bedrock Converse, SNS and Polly.
- `USE_MOCK_AWS=true` by default; the preview contains visibly simulated data and does not claim a live AWS connection.

## Preview app

The primary workspace preview is the existing Next.js app scaffold. A deployable Vite SPA also lives in `frontend/`, using the same React dashboard and shared design styles. To build that deployment target, install dependencies in `frontend/` and use its `build` script; its Vercel SPA rewrite is included.

## Backend

From `backend/`, install the package dependencies, copy `.env.example` to a local environment file, and start `src/server.js`. Keep `USE_MOCK_AWS=true` for local mock mode. The API defaults to port 4000. The Lambda handler export is `backend/lambda.js`.

To use your AWS account, provision the required resources and least-privilege Lambda execution role first, then configure the backend runtime variables in `backend/.env.example`. The backend uses the Lambda execution role; do not create or place long-lived AWS access keys in the application. Configure a Bedrock model ID and model access, DynamoDB table/index, private S3 bucket, and optional SNS topic before switching mock mode off. No AWS resource provisioning or deployment has been run by this project.

## Safety and limitations

The dashboard preview shows simulated forecast data, not live field measurements. Risk levels are estimates, not diagnosis. Humidity and cold do not independently confirm disease. The leaf workflow is assistive and communicates uncertainty; no pesticide product or dosage is prescribed. The API starter does not yet implement user authentication/authorization and must not be exposed to real farmer data until resource-level access control is added.
