import {
  getReportIdFromRequest,
  handleGetReport,
  runWithApiErrorHandling,
} from '../../server/reportsHandler.js'

export default async function handler(request, response) {
  const id = getReportIdFromRequest(request)
  await runWithApiErrorHandling(response, () => handleGetReport(request, response, id))
}
