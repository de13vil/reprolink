import {
  getReportIdFromRequest,
  handleSubmitVerdict,
  runWithApiErrorHandling,
} from '../../../server/reportsHandler.js'

export default async function handler(request, response) {
  const id = getReportIdFromRequest(request, '/verdict')
  await runWithApiErrorHandling(response, () => handleSubmitVerdict(request, response, id))
}
