const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || ''

async function request(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    })
  } catch {
    throw new Error('Could not reach Winter Crop Shield. Check your connection and try again.')
  }

  let envelope
  try { envelope = await response.json() } catch { throw new Error('The service returned an unreadable response. Please try again.') }
  if (!response.ok || envelope.success !== true) throw new Error(envelope.error || 'The request could not be completed.')
  return envelope.data
}

export const api = {
  getStatus: () => request('/health'),
  createFarmer: (data) => request('/api/farmers', { method: 'POST', body: JSON.stringify(data) }),
  getFarmer: (id) => request(`/api/farmers/${encodeURIComponent(id)}`),
  createFarm: (data) => request('/api/farms', { method: 'POST', body: JSON.stringify(data) }),
  getWeather: (latitude, longitude) => request(`/api/weather?${new URLSearchParams({ latitude, longitude })}`),
  getRisk: (farmId) => request(`/api/risk/${encodeURIComponent(farmId)}`),
  createDiagnosis: (data) => request('/api/diagnosis', { method: 'POST', body: JSON.stringify(data) }),
  createAdvisory: (data) => request('/api/advisory', { method: 'POST', body: JSON.stringify(data) }),
  getAlerts: (farmerId) => request(`/api/alerts/${encodeURIComponent(farmerId)}`),
  triggerTestAlert: (data) => request('/api/alerts/test', { method: 'POST', body: JSON.stringify(data) }),
}
