const BASE_URL = 'https://api.open-meteo.com/v1/forecast'

export async function getHourlyForecast({ latitude, longitude, timezone = 'Asia/Kolkata', forecastDays = 2 }) {
  const url = new URL(BASE_URL)
  url.search = new URLSearchParams({
    latitude: String(latitude), longitude: String(longitude), timezone,
    forecast_days: String(forecastDays),
    hourly: 'temperature_2m,relative_humidity_2m,dew_point_2m,wind_speed_10m,precipitation,cloud_cover',
  }).toString()
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) })
  if (!response.ok) throw new Error(`Weather provider returned ${response.status}`)
  const { hourly, timezone: resolvedTimezone } = await response.json()
  if (!hourly?.time?.length) throw new Error('Weather provider returned no hourly forecast')
  const rows = hourly.time.map((time, index) => ({
    time: resolvedTimezone === 'Asia/Kolkata' ? `${time}+05:30` : `${time}Z`,
    temperature_2m: hourly.temperature_2m[index],
    relative_humidity_2m: hourly.relative_humidity_2m[index],
    dew_point_2m: hourly.dew_point_2m[index],
    wind_speed_10m: hourly.wind_speed_10m[index],
    precipitation: hourly.precipitation[index],
    cloud_cover: hourly.cloud_cover[index],
  }))
  return { timezone: resolvedTimezone, source: 'Open-Meteo', hourly: rows }
}
