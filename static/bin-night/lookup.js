// Map the council's actual dates back to the usual collection week before
// computing parity. Some feeds keep the normal date even during a holiday.
function inferRound(rows, now, actualDate) {
  const services = new Map()
  let weekday
  for (const row of rows) {
    const name = /^(?:Domestic )?(Refuse|Recycling|Food|Garden)(?: Waste)? Collection$/i.exec(row.name)
    const rule = /^Every (Monday|Tuesday|Wednesday|Thursday|Friday)( fortnightly)?$/i.exec(row.schedule)
    if (!name || !rule) return null
    const kind = name[1].toLowerCase()
    const index = weekdays.findIndex(w => w.toLowerCase() === rule[1].toLowerCase())
    if (services.has(kind) || (weekday !== undefined && weekday !== index)) return null
    if (!!rule[2] !== (kind !== 'food')) return null
    weekday = index
    const bases = []
    for (const value of [row.next, row.last]) {
      if (!value) continue
      const date = Date.parse(value)
      if (!Number.isFinite(date) || iso(date) !== value || Math.abs(date-now) > 42*day) return null
      const base = date - ((new Date(date).getUTCDay()+6-weekday)%7)*day
      if (base !== date && actualDate(base) !== date) return null
      bases.push(base)
    }
    if (!row.next || !bases.length) return null
    const due = Math.max(Date.parse(row.next), actualDate(bases[0]))
    if (due < now || due > now + (kind === 'garden' ? 42 : kind === 'food' ? 11 : 18)*day) return null
    if (bases.length === 2 && bases[1] >= bases[0]) return null
    if (bases.length === 2 && (bases[0]-bases[1]) % ((kind === 'food' ? 7 : 14)*day)) return null
    services.set(kind, bases[0])
  }
  const anchor = services.get('recycling')
  if (!services.has('food') || Math.abs(services.get('refuse')-anchor) !== 7*day) return null
  const garden = !services.has('garden') ? 'none' :
    (services.get('garden')-anchor) % (14*day) === 0 ? 'recycling' : 'rubbish'
  return {weekday, anchor, garden}
}

let pending
function clearLookup() {
  pending?.abort()
  pending = null
  $('content').replaceChildren()
}

async function lookup(body) {
  pending?.abort()
  const request = pending = new AbortController()
  const searching = 'postcode' in body
  show(searching ? 'Find your address' : 'Finding your round',
    '<p role="status" id="status">Checking with the council…</p><div id="choices"></div><div id="options"></div>')
  $('modal').scrollTop = 0
  const message = $('status'), choices = $('choices'), options = $('options')
  const action = (text, click, container=options) => {
    const button = document.createElement('button')
    button.textContent = text
    button.onclick = click
    container.append(button)
  }
  const timer = setTimeout(() => request.abort('timeout'), 9000)
  try {
    const response = await fetch('lookup.php', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body), cache:'no-store', signal:request.signal
    })
    if (response.status === 429) {
      message.textContent = 'Too many searches. Please try again in a minute.'
      return
    }
    if (!response.ok) throw Error()
    const rows = await response.json()
    if (pending !== request || !$('modal').open) return
    if (!Array.isArray(rows)) throw Error()
    if (searching) {
      if (!rows.length) {
        message.textContent = 'No addresses found for this postcode. Check the spelling. We only cover St Albans and District.'
        return
      }
      $('title').textContent = 'Choose your address'
      message.textContent = body.postcode
      for (const {label,id} of rows) action(label, () => lookup({id}), choices)
      choices.firstChild.focus({preventScroll:true})
    } else {
      const round = inferRound(rows, today, collectionDate)
      if (round) return save(round)
      message.textContent = 'We couldn’t confirm an alternating household round here. Check with the council or set your round manually if you know it.'
      const link = document.createElement('a')
      link.href = 'https://www.stalbans.gov.uk/rubbish-collections'
      link.textContent = 'Check with the council ↗'
      choices.append(link)
    }
  } catch {
    if (pending !== request) return
    message.textContent = 'We couldn’t reach the council just now. If you know your round, you can set it yourself.'
    action('Try again', () => lookup(body))
  } finally {
    clearTimeout(timer)
    if (pending === request && $('modal').open) {
      action('Search another postcode', startSearch)
      action('Set my round manually', manual)
    }
  }
}

function startSearch() {
  if (pattern) {
    show('Change my address', '<div id="newSearch"></div>')
    $('newSearch').append($('search').content.cloneNode(true))
    bindSearch()
  } else $('modal').close()
  $('postcode').focus()
}

function bindSearch() {
  const input = $('postcode')
  input.oninput = () => input.setCustomValidity('')
  input.form.onsubmit = event => {
    event.preventDefault()
    const compact = input.value.toUpperCase().replace(/\s/g,'')
    if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(compact)) {
      input.setCustomValidity('Enter a full UK postcode, such as AL4 8AA.')
      input.reportValidity()
      return
    }
    input.value = ''
    lookup({postcode:compact.slice(0,-3)+' '+compact.slice(-3)})
  }
}
