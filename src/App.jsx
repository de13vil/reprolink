import { useEffect, useState } from 'react'

const VERDICT_LABELS = {
  reproduced: 'Reproduced',
  not_reproduced: "Couldn't reproduce",
}

function getReportIdFromPath(pathname) {
  const match = pathname.match(/^\/reports\/([^/]+)\/?$/)
  return match ? decodeURIComponent(match[1]) : null
}

async function readJsonSafely(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function ReportDetails({ report }) {
  return (
    <>
      <h3>{report.title}</h3>
      <p className="report-id">
        Report ID: <code>{report.id}</code>
      </p>
      <div className="preview-field">
        <h4>Steps to reproduce</h4>
        <p>{report.steps}</p>
      </div>
      <div className="preview-field">
        <h4>Expected behavior</h4>
        <p>{report.expectedBehavior}</p>
      </div>
    </>
  )
}

function SharedReportView({ reportId, onNavigateHome }) {
  const [report, setReport] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [isSavingVerdict, setIsSavingVerdict] = useState(false)
  const [verdictError, setVerdictError] = useState('')

  useEffect(() => {
    let ignore = false

    async function fetchReport() {
      setIsLoading(true)
      setLoadError('')
      setVerdictError('')

      try {
        const response = await fetch(`/api/reports/${encodeURIComponent(reportId)}`)
        const payload = await readJsonSafely(response)

        if (!response.ok || !payload?.id) {
          throw new Error(payload?.error || 'Could not load this bug report.')
        }

        if (!ignore) {
          setReport(payload)
        }
      } catch (error) {
        if (!ignore) {
          setReport(null)
          setLoadError(
            error instanceof Error && error.message
              ? error.message
              : 'Could not load this bug report.',
          )
        }
      } finally {
        if (!ignore) {
          setIsLoading(false)
        }
      }
    }

    fetchReport()
    return () => {
      ignore = true
    }
  }, [reportId])

  async function handleVerdict(verdict) {
    if (isSavingVerdict) return

    setIsSavingVerdict(true)
    setVerdictError('')

    try {
      const response = await fetch(`/api/reports/${encodeURIComponent(reportId)}/verdict`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ verdict }),
      })

      const payload = await readJsonSafely(response)
      if (!response.ok || !payload?.id) {
        throw new Error(payload?.error || 'Could not save your verdict.')
      }

      setReport(payload)
    } catch (error) {
      setVerdictError(
        error instanceof Error && error.message ? error.message : 'Could not save your verdict.',
      )
    } finally {
      setIsSavingVerdict(false)
    }
  }

  return (
    <section className="report-card">
      <header className="page-header page-header-row">
        <div>
          <h1>ReproLink</h1>
          <p>Follow the steps below and record whether you could reproduce this bug.</p>
        </div>
        <a
          className="secondary-link"
          href="/"
          onClick={(event) => {
            event.preventDefault()
            onNavigateHome()
          }}
        >
          New report
        </a>
      </header>

      {isLoading && <p className="status-note">Loading report...</p>}

      {!isLoading && loadError && (
        <div className="form-error" role="alert">
          {loadError}
        </div>
      )}

      {!isLoading && report && (
        <div className="shared-report">
          <div className="verdict-banner">
            <span className="verdict-label">Current status:</span>
            <span
              className={`verdict-badge ${
                report.verdict ? `verdict-${report.verdict}` : 'verdict-pending'
              }`}
            >
              {report.verdict ? VERDICT_LABELS[report.verdict] || report.verdict : 'Awaiting tester verdict'}
            </span>
          </div>

          <ReportDetails report={report} />

          <section className="verdict-section" aria-labelledby="verdict-heading">
            <h4 id="verdict-heading">Tester verdict</h4>
            <p className="verdict-help">Did you observe the same bug?</p>
            <div className="verdict-actions">
              <button
                type="button"
                className={`verdict-btn verdict-btn-reproduced ${
                  report.verdict === 'reproduced' ? 'is-selected' : ''
                }`}
                disabled={isSavingVerdict}
                onClick={() => handleVerdict('reproduced')}
              >
                {isSavingVerdict ? 'Saving...' : 'Reproduced'}
              </button>
              <button
                type="button"
                className={`verdict-btn verdict-btn-not-reproduced ${
                  report.verdict === 'not_reproduced' ? 'is-selected' : ''
                }`}
                disabled={isSavingVerdict}
                onClick={() => handleVerdict('not_reproduced')}
              >
                {isSavingVerdict ? 'Saving...' : "Couldn't reproduce"}
              </button>
            </div>
            {verdictError && (
              <p className="form-error" role="alert">
                {verdictError}
              </p>
            )}
          </section>
        </div>
      )}
    </section>
  )
}

function App() {
  const [activeReportId, setActiveReportId] = useState(() =>
    getReportIdFromPath(window.location.pathname),
  )
  const [formData, setFormData] = useState({
    title: '',
    steps: '',
    expectedBehavior: '',
  })
  const [submittedReport, setSubmittedReport] = useState(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  useEffect(() => {
    function handlePopState() {
      setActiveReportId(getReportIdFromPath(window.location.pathname))
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  function navigateTo(path) {
    window.history.pushState({}, '', path)
    setActiveReportId(getReportIdFromPath(path))
  }

  function handleChange(event) {
    const { name, value } = event.target
    setFormData((currentFormData) => ({
      ...currentFormData,
      [name]: value,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isSaving) return

    setIsSaving(true)
    setSaveError('')
    setCopiedLink(false)

    try {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      })

      const payload = await readJsonSafely(response)
      if (!response.ok || !payload?.id) {
        throw new Error(payload?.error || 'Could not save the bug report. Please try again.')
      }

      setSubmittedReport({
        id: payload.id,
        ...formData,
      })
    } catch (error) {
      setSaveError(
        error instanceof Error && error.message
          ? error.message
          : 'Could not save the bug report. Please try again.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleCopyLink(shareUrl) {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopiedLink(true)
    } catch {
      const input = document.getElementById('share-link-input')
      if (input instanceof HTMLInputElement) {
        input.select()
        document.execCommand('copy')
        setCopiedLink(true)
      }
    }
  }

  const sharePath = submittedReport ? `/reports/${encodeURIComponent(submittedReport.id)}` : ''
  const shareUrl = submittedReport ? `${window.location.origin}${sharePath}` : ''

  return (
    <main className="page">
      {activeReportId ? (
        <SharedReportView reportId={activeReportId} onNavigateHome={() => navigateTo('/')} />
      ) : (
        <section className="report-card">
          <header className="page-header">
            <h1>ReproLink</h1>
            <p>Write up a bug so someone else can try to reproduce it.</p>
          </header>

          <form className="report-form" onSubmit={handleSubmit}>
            <label htmlFor="title">Title</label>
            <input
              id="title"
              name="title"
              value={formData.title}
              onChange={handleChange}
              disabled={isSaving}
              required
            />

            <label htmlFor="steps">Steps to reproduce</label>
            <textarea
              id="steps"
              name="steps"
              rows="4"
              value={formData.steps}
              onChange={handleChange}
              disabled={isSaving}
              required
            />

            <label htmlFor="expectedBehavior">Expected behavior</label>
            <textarea
              id="expectedBehavior"
              name="expectedBehavior"
              rows="3"
              value={formData.expectedBehavior}
              onChange={handleChange}
              disabled={isSaving}
              required
            />

            {saveError && (
              <p className="form-error" role="alert">
                {saveError}
              </p>
            )}

            <button type="submit" disabled={isSaving}>
              {isSaving ? 'Saving report...' : 'Save report'}
            </button>
          </form>

          {submittedReport && (
            <section className="report-preview" aria-labelledby="preview-title">
              <h2 id="preview-title">Report preview</h2>

              <div className="share-box">
                <label htmlFor="share-link-input">Shareable tester link</label>
                <div className="share-controls">
                  <input
                    id="share-link-input"
                    type="text"
                    readOnly
                    value={shareUrl}
                    aria-label="Shareable report link"
                    onFocus={(event) => event.target.select()}
                  />
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => handleCopyLink(shareUrl)}
                  >
                    {copiedLink ? 'Copied!' : 'Copy link'}
                  </button>
                  <a
                    className="secondary-link"
                    href={sharePath}
                    onClick={(event) => {
                      event.preventDefault()
                      navigateTo(sharePath)
                    }}
                  >
                    Open link
                  </a>
                </div>
              </div>

              <ReportDetails report={submittedReport} />
            </section>
          )}
        </section>
      )}
    </main>
  )
}

export default App
