// Turns Django REST Framework error bodies into { message, fields }.
export function parseErrors(data, status) {
  const fields = {}
  let message = ''
  if (data && typeof data === 'object') {
    for (const [key, value] of Object.entries(data)) {
      const text = Array.isArray(value) ? value.join(' ') : String(value)
      if (key === 'detail' || key === 'non_field_errors') message = text
      else if (key !== 'code' && key !== 'messages') fields[key] = text
    }
    if (Array.isArray(data)) message = data.join(' ')
  }
  if (!message) {
    if (Object.keys(fields).length) message = 'Please correct the highlighted fields.'
    else if (status >= 500) message = 'The server had a problem. Please try again.'
    else message = 'The request could not be completed.'
  }
  return { message, fields }
}

export class ApiError extends Error {
  constructor(status, data) {
    const { message, fields } = parseErrors(data, status)
    super(message)
    this.status = status
    this.fields = fields
  }
}
