import app from './app.js'

const port = Number(process.env.API_PORT || 4000)
app.listen(port, '0.0.0.0', () => {
  console.info(`Winter Crop Shield API listening on ${port}; AWS mock mode: ${process.env.USE_MOCK_AWS !== 'false'}`)
})
