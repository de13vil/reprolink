import { handleCreateReport, runWithApiErrorHandling } from '../server/reportsHandler.js'

export default async function handler(request, response) {
  await runWithApiErrorHandling(response, () => handleCreateReport(request, response))
}
