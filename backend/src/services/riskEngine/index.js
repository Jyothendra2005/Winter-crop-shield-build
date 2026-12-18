const profiles = {
  Potato: { frost: { medium: 3, high: 1 }, humidity: 88, diseaseTemp: [7, 22] },
  Wheat: { frost: { medium: 2, high: 0 }, humidity: 90, diseaseTemp: [8, 20] },
  Tomato: { frost: { medium: 4, high: 2 }, humidity: 86, diseaseTemp: [8, 24] },
  Mustard: { frost: { medium: 1, high: -2 }, humidity: 92, diseaseTemp: [7, 20] },
  Chickpea: { frost: { medium: 2, high: 0 }, humidity: 90, diseaseTemp: [8, 22] },
}

const levelFor = (score) => score >= 65 ? 'HIGH' : score >= 35 ? 'MEDIUM' : 'LOW'

export function assessHour(hour, farm) {
  const profile = profiles[farm.crop] ?? profiles.Potato
  let frost = 0
  const frostFactors = []
  if (hour.temperature_2m <= profile.frost.high) { frost += 52; frostFactors.push('Air temperature below crop threshold') }
  else if (hour.temperature_2m <= profile.frost.medium) { frost += 32; frostFactors.push('Low overnight temperature') }
  if (hour.dew_point_2m >= hour.temperature_2m - 2) { frost += 16; frostFactors.push('Dew point close to air temperature') }
  if (hour.cloud_cover <= 25) { frost += 12; frostFactors.push('Clear-sky radiative cooling') }
  if (hour.wind_speed_10m < 7) { frost += 8; frostFactors.push('Light wind') }
  if (farm.growthStage === 'seedling' || farm.growthStage === 'flowering') frost += 8
  frost = Math.min(100, frost)

  let disease = 0
  const diseaseFactors = []
  const [minTemp, maxTemp] = profile.diseaseTemp
  if (hour.relative_humidity_2m >= profile.humidity) { disease += 40; diseaseFactors.push('High relative humidity') }
  else if (hour.relative_humidity_2m >= 80) { disease += 22; diseaseFactors.push('Elevated relative humidity') }
  if (hour.temperature_2m >= minTemp && hour.temperature_2m <= maxTemp) { disease += 22; diseaseFactors.push('Temperature is within a conducive range') }
  if (hour.dew_point_2m >= hour.temperature_2m - 2) { disease += 15; diseaseFactors.push('Possible prolonged leaf wetness conditions') }
  if (hour.precipitation > 0) { disease += 12; diseaseFactors.push('Precipitation forecast') }
  if (farm.growthStage === 'seedling' || farm.growthStage === 'flowering') disease += 6
  disease = Math.min(100, disease)

  return {
    time: hour.time,
    temperatureC: hour.temperature_2m,
    relativeHumidity: hour.relative_humidity_2m,
    dewPointC: hour.dew_point_2m,
    windSpeedKmh: hour.wind_speed_10m,
    precipitationMm: hour.precipitation,
    cloudCoverPercent: hour.cloud_cover,
    frost: { score: frost, level: levelFor(frost), factors: frostFactors },
    diseaseConducive: { score: disease, level: levelFor(disease), factors: diseaseFactors },
  }
}

export function assessForecast(hours, farm) {
  const timeline = hours.map((hour) => assessHour(hour, farm))
  const peak = (key) => timeline.reduce((highest, item) => item[key].score > highest[key].score ? item : highest, timeline[0])
  return {
    farmId: farm.id,
    crop: farm.crop,
    growthStage: farm.growthStage,
    estimateType: 'forecast-based estimate',
    assessedAt: new Date().toISOString(),
    frostRisk: peak('frost').frost,
    diseaseConduciveRisk: peak('diseaseConducive').diseaseConducive,
    timeline,
    disclaimer: 'These are forecast-based estimates, not physical field measurements. Humidity and low temperature alone do not confirm infection.',
  }
}
