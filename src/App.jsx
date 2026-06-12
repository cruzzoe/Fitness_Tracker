import { useEffect, useMemo, useState } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import './App.css'

const EXERCISES = ['Bench press', 'Squats', 'Lat pulldowns', 'RDL']
const SET_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8]
const REP_OPTIONS = Array.from({ length: 25 }, (_, i) => i + 1)
const GRAPH_OPTIONS = [
  { value: 'topWeight', label: 'Top weight (kg)' },
  { value: 'estimated1RM', label: 'Estimated 1RM' },
  { value: 'volume', label: 'Volume' },
  { value: 'totalReps', label: 'Total reps' },
  { value: 'averageWeight', label: 'Average weight' },
]
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const EXERCISE_MIN_WEIGHT = {
  'Bench press': 40,
  Squats: 60,
  'Lat pulldowns': 30,
  RDL: 20,
}

const TENS_OPTIONS = Array.from({ length: 31 }, (_, i) => i * 10)
const ONES_OPTIONS = Array.from({ length: 10 }, (_, i) => i)
const HALF_OPTIONS = [0, 0.5]

const emptySet = (exercise = EXERCISES[0]) => ({
  weight: (EXERCISE_MIN_WEIGHT[exercise] ?? 0).toFixed(1),
  reps: '8',
})

function formatLocalDateKey(date) {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

const createInitialForm = () => ({
  date: formatLocalDateKey(new Date()),
  exercise: EXERCISES[0],
  sets: [emptySet(EXERCISES[0]), emptySet(EXERCISES[0]), emptySet(EXERCISES[0]), emptySet(EXERCISES[0])],
  notes: '',
})

function formatWeight(value) {
  const num = Number(value)
  return Number.isInteger(num) ? `${num}` : `${num.toFixed(1)}`
}

function splitWeightParts(value) {
  const rounded = Math.round(Number(value || 0) * 2) / 2
  const safeValue = Number.isFinite(rounded) ? Math.max(0, rounded) : 0
  const whole = Math.floor(safeValue)

  return {
    tens: Math.floor(whole / 10) * 10,
    ones: whole % 10,
    half: safeValue % 1 >= 0.5 ? 0.5 : 0,
  }
}

function buildWeightFromParts(parts) {
  const tens = Number(parts.tens || 0)
  const ones = Number(parts.ones || 0)
  const half = Number(parts.half || 0)
  return (tens + ones + half).toFixed(1)
}

function estimateOneRepMax(weight, reps) {
  const w = Number(weight)
  const r = Number(reps)
  if (!w || !r) return 0
  return w * (1 + r / 30)
}

function formatCalendarDay(dateString) {
  const date = new Date(`${dateString}T00:00:00`)
  return date.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })
}

function buildStreakSummary(entries) {
  const uniqueDates = [...new Set(entries.map((entry) => entry.date))].sort()
  if (uniqueDates.length === 0) {
    return { current: 0, best: 0 }
  }

  let best = 1
  let current = 1

  for (let i = 1; i < uniqueDates.length; i += 1) {
    const previous = new Date(`${uniqueDates[i - 1]}T00:00:00`)
    const next = new Date(`${uniqueDates[i]}T00:00:00`)
    const diffDays = Math.round((next - previous) / 86400000)

    if (diffDays === 1) {
      current += 1
      best = Math.max(best, current)
    } else {
      current = 1
    }
  }

  let currentStreak = 1
  for (let i = uniqueDates.length - 1; i > 0; i -= 1) {
    const previous = new Date(`${uniqueDates[i - 1]}T00:00:00`)
    const next = new Date(`${uniqueDates[i]}T00:00:00`)
    const diffDays = Math.round((next - previous) / 86400000)
    if (diffDays === 1) {
      currentStreak += 1
    } else {
      break
    }
  }

  return { current: currentStreak, best }
}

function getMonthAnchor(entries) {
  if (entries.length === 0) return new Date()
  const latest = [...entries]
    .map((entry) => new Date(`${entry.date}T00:00:00`))
    .sort((a, b) => b - a)[0]
  return latest
}

function shiftMonth(date, delta) {
  return new Date(date.getFullYear(), date.getMonth() + delta, 1)
}

function buildMonthGrid(monthDate, entries) {
  const counts = new Map()
  entries.forEach((entry) => {
    counts.set(entry.date, (counts.get(entry.date) || 0) + 1)
  })

  const firstOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1)
  const lastOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0)
  const startOffset = (firstOfMonth.getDay() + 6) % 7
  const startDate = new Date(firstOfMonth)
  startDate.setDate(firstOfMonth.getDate() - startOffset)

  const cells = []
  for (let i = 0; i < 42; i += 1) {
    const cellDate = new Date(startDate)
    cellDate.setDate(startDate.getDate() + i)
    const key = formatLocalDateKey(cellDate)
    const count = counts.get(key) || 0
    const dayOfWeek = cellDate.getDay()
    const isGymClosed = dayOfWeek === 4
    cells.push({
      key,
      dateNumber: cellDate.getDate(),
      count,
      inMonth: cellDate.getMonth() === monthDate.getMonth(),
      isGymClosed,
    })
  }

  return cells
}

function WeightPicker({ value, onChange }) {
  const parts = splitWeightParts(value)

  function updateWeightPart(field, nextValue) {
    onChange(buildWeightFromParts({ ...parts, [field]: Number(nextValue) }))
  }

  return (
    <div className="weight-picker" aria-label="Weight picker">
      <label className="weight-picker-field">
        <span className="weight-picker-label">10s</span>
        <select value={parts.tens} onChange={(event) => updateWeightPart('tens', event.target.value)}>
          {TENS_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <label className="weight-picker-field">
        <span className="weight-picker-label">1s</span>
        <select value={parts.ones} onChange={(event) => updateWeightPart('ones', event.target.value)}>
          {ONES_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      <label className="weight-picker-field">
        <span className="weight-picker-label">0.5</span>
        <select value={parts.half} onChange={(event) => updateWeightPart('half', event.target.value)}>
          {HALF_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option === 0 ? '0.0' : '0.5'}
            </option>
          ))}
        </select>
      </label>
      <strong className="weight-picker-total">{formatWeight(value)} kg</strong>
    </div>
  )
}

function App() {
  const [entries, setEntries] = useState([])
  const [form, setForm] = useState(createInitialForm)
  const [selectedExercise, setSelectedExercise] = useState(EXERCISES[0])
  const [selectedMetric, setSelectedMetric] = useState('topWeight')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [entryToDelete, setEntryToDelete] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [calendarMonth, setCalendarMonth] = useState(() => new Date())

  useEffect(() => {
    loadEntries()
  }, [])

  async function loadEntries() {
    try {
      setLoading(true)
      const response = await fetch('/api/entries')
      if (!response.ok) throw new Error('Failed to load entries')
      const data = await response.json()
      const nextEntries = data.entries ?? []
      setEntries(nextEntries)
      setCalendarMonth(new Date(getMonthAnchor(nextEntries).getFullYear(), getMonthAnchor(nextEntries).getMonth(), 1))
      setError('')
    } catch {
      setError('Could not load saved entries from the server.')
    } finally {
      setLoading(false)
    }
  }

  function updateSet(index, field, value) {
    setForm((current) => ({
      ...current,
      sets: current.sets.map((set, setIndex) =>
        setIndex === index ? { ...set, [field]: value } : set,
      ),
    }))
  }

  function updateSetCount(count) {
    setForm((current) => {
      const nextSets = Array.from({ length: count }, (_, index) => current.sets[index] ?? emptySet(current.exercise))
      return { ...current, sets: nextSets }
    })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    const payload = {
      date: form.date,
      exercise: form.exercise,
      notes: form.notes,
      sets: form.sets.map((set, index) => ({
        setNumber: index + 1,
        weight: Number(set.weight),
        reps: Number(set.reps),
      })),
    }

    try {
      const response = await fetch(editingId ? `/api/entries/${editingId}` : '/api/entries', {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Save failed')
      }

      const data = await response.json()
      const nextEntries = data.entries ?? []
      setEntries(nextEntries)
      setCalendarMonth(new Date(getMonthAnchor(nextEntries).getFullYear(), getMonthAnchor(nextEntries).getMonth(), 1))
      setSelectedExercise(form.exercise)
      setForm((current) => ({
        ...createInitialForm(),
        date: current.date,
        exercise: current.exercise,
      }))
      setEditingId(null)
      setSuccess(editingId ? 'Entry updated.' : 'Saved to server.')
    } catch (err) {
      setError(err.message || 'Could not save entry.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!entryToDelete) return

    try {
      const response = await fetch(`/api/entries/${entryToDelete.id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Delete failed')
      const data = await response.json()
      const nextEntries = data.entries ?? []
      setEntries(nextEntries)
      if (editingId === entryToDelete.id) {
        setEditingId(null)
        setForm(createInitialForm())
      }
      setEntryToDelete(null)
      setCalendarMonth(new Date(getMonthAnchor(nextEntries).getFullYear(), getMonthAnchor(nextEntries).getMonth(), 1))
      setSuccess('Entry deleted.')
      setError('')
    } catch {
      setError('Could not delete entry.')
    }
  }

  const filteredEntries = useMemo(
    () => entries.filter((entry) => entry.exercise === selectedExercise),
    [entries, selectedExercise],
  )

  const chartData = useMemo(() => {
    return filteredEntries
      .map((entry) => {
        const weights = entry.sets.map((set) => Number(set.weight))
        const reps = entry.sets.map((set) => Number(set.reps))
        const volumes = entry.sets.map((set) => Number(set.weight) * Number(set.reps))
        const estimatedMaxes = entry.sets.map((set) => estimateOneRepMax(set.weight, set.reps))

        return {
          date: entry.date,
          topWeight: Math.max(...weights, 0),
          volume: volumes.reduce((sum, value) => sum + value, 0),
          estimated1RM: Math.max(...estimatedMaxes, 0),
          totalReps: reps.reduce((sum, value) => sum + value, 0),
          averageWeight: weights.length ? weights.reduce((sum, value) => sum + value, 0) / weights.length : 0,
        }
      })
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [filteredEntries])

  const recentEntries = useMemo(
    () => [...filteredEntries].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    [filteredEntries],
  )

  const personalRecords = useMemo(() => {
    if (filteredEntries.length === 0) return null

    let heaviest = { value: 0, date: '', reps: 0 }
    let best1RM = { value: 0, date: '' }
    let bestVolume = { value: 0, date: '' }

    filteredEntries.forEach((entry) => {
      const dayVolume = entry.sets.reduce((sum, set) => sum + Number(set.weight) * Number(set.reps), 0)
      if (dayVolume > bestVolume.value) {
        bestVolume = { value: dayVolume, date: entry.date }
      }

      entry.sets.forEach((set) => {
        const weight = Number(set.weight)
        const reps = Number(set.reps)
        const estimated = estimateOneRepMax(weight, reps)

        if (weight > heaviest.value) {
          heaviest = { value: weight, date: entry.date, reps }
        }
        if (estimated > best1RM.value) {
          best1RM = { value: estimated, date: entry.date }
        }
      })
    })

    return { heaviest, best1RM, bestVolume }
  }, [filteredEntries])

  const notesHistory = useMemo(() => {
    return filteredEntries
      .filter((entry) => entry.notes && entry.notes.trim())
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 8)
  }, [filteredEntries])

  const streaks = useMemo(() => buildStreakSummary(entries), [entries])
  const selectedMetricLabel = GRAPH_OPTIONS.find((option) => option.value === selectedMetric)?.label ?? 'Metric'
  const monthCells = useMemo(() => buildMonthGrid(calendarMonth, entries), [calendarMonth, entries])
  const monthLabel = calendarMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })

  return (
    <div className="app-shell">
      <header className="page-header">
        <div>
          <p className="eyebrow">Fitness tracker</p>
          <h1>Lift log</h1>
          <p className="subtitle">Server-backed tracking for Bench press, Squats, Lat pulldowns, and RDL.</p>
        </div>
      </header>

      <main className="page-grid">
        <section className="card">
          <h2>Add workout entry</h2>
          <form className="entry-form" onSubmit={handleSubmit}>
            <label>
              <span>Date</span>
              <input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
            </label>

            <label>
              <span>Exercise</span>
              <select
                value={form.exercise}
                onChange={(event) => {
                  const exercise = event.target.value
                  setForm((current) => ({
                    ...current,
                    exercise,
                    sets: current.sets.map(() => emptySet(exercise)),
                  }))
                }}
              >
                {EXERCISES.map((exercise) => (
                  <option key={exercise} value={exercise}>
                    {exercise}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Number of sets</span>
              <select value={form.sets.length} onChange={(event) => updateSetCount(Number(event.target.value))}>
                {SET_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span>Notes</span>
              <textarea
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
                rows="4"
                placeholder="How did it feel? Energy, pain, sleep, confidence..."
              />
            </label>

            <div className="sets-block">
              {form.sets.map((set, index) => (
                <div className="set-card" key={`set-${index + 1}`}>
                  <h3>Set {index + 1}</h3>
                  <label>
                    <span>Weight (kg)</span>
                    <WeightPicker value={set.weight} onChange={(value) => updateSet(index, 'weight', value)} />
                  </label>
                  <label>
                    <span>Reps</span>
                    <select value={set.reps} onChange={(event) => updateSet(index, 'reps', event.target.value)}>
                      {REP_OPTIONS.map((reps) => (
                        <option key={reps} value={reps}>
                          {reps}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ))}
            </div>

            <button className="primary-button" type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update entry' : 'Save entry'}
            </button>
            {editingId ? (
              <button
                className="secondary-button"
                type="button"
                onClick={() => {
                  setEditingId(null)
                  setForm(createInitialForm())
                  setError('')
                  setSuccess('')
                }}
              >
                Cancel edit
              </button>
            ) : null}

            {error ? <p className="status error">{error}</p> : null}
            {success ? <p className="status success">{success}</p> : null}
          </form>
        </section>

        <section className="card">
          <div className="section-row">
            <div>
              <h2>Progress trends</h2>
              <p className="section-copy">Select the metric you want to track over time.</p>
            </div>
            <div className="filter-row">
              <label className="compact-label">
                <span>Exercise</span>
                <select value={selectedExercise} onChange={(event) => setSelectedExercise(event.target.value)}>
                  {EXERCISES.map((exercise) => (
                    <option key={exercise} value={exercise}>
                      {exercise}
                    </option>
                  ))}
                </select>
              </label>
              <label className="compact-label">
                <span>Metric</span>
                <select value={selectedMetric} onChange={(event) => setSelectedMetric(event.target.value)}>
                  {GRAPH_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="chart-card">
            {loading ? (
              <p className="empty-state">Loading entries…</p>
            ) : chartData.length === 0 ? (
              <p className="empty-state">No entries yet for {selectedExercise}. Add one above to start tracking.</p>
            ) : (
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={chartData} margin={{ top: 16, right: 12, left: -18, bottom: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d6d9df" />
                  <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(value) => Number(value).toFixed(1)} />
                  <Legend />
                  <Line type="monotone" dataKey={selectedMetric} name={selectedMetricLabel} stroke="#2563eb" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="card">
          <h2>Personal records</h2>
          {personalRecords ? (
            <div className="pr-grid">
              <div className="pr-card">
                <strong>{formatWeight(personalRecords.heaviest.value)} kg</strong>
                <span>Heaviest set · {selectedExercise}</span>
                <small>{personalRecords.heaviest.date} · {personalRecords.heaviest.reps} reps</small>
              </div>
              <div className="pr-card">
                <strong>{personalRecords.best1RM.value.toFixed(1)} kg</strong>
                <span>Best estimated 1RM · {selectedExercise}</span>
                <small>{personalRecords.best1RM.date}</small>
              </div>
              <div className="pr-card">
                <strong>{personalRecords.bestVolume.value.toFixed(1)}</strong>
                <span>Best volume day · {selectedExercise}</span>
                <small>{personalRecords.bestVolume.date}</small>
              </div>
            </div>
          ) : (
            <p className="empty-state">Add entries for {selectedExercise} to see PRs.</p>
          )}
        </section>

        <section className="card">
          <h2>Exercise notes history</h2>
          {notesHistory.length === 0 ? (
            <p className="empty-state">No saved notes yet for {selectedExercise}.</p>
          ) : (
            <div className="notes-list">
              {notesHistory.map((entry) => (
                <article key={`${entry.id}-note`} className="note-card">
                  <div className="history-head">
                    <strong>{entry.date}</strong>
                    <span>{entry.exercise}</span>
                  </div>
                  <p className="entry-notes">{entry.notes}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card full-width">
          <div className="section-row">
            <div>
              <h2>Training calendar</h2>
              <p className="section-copy">Month view with recent workout density and streaks.</p>
            </div>
            <div className="streak-boxes">
              <div className="streak-card">
                <strong>{streaks.current}</strong>
                <span>Current streak</span>
              </div>
              <div className="streak-card">
                <strong>{streaks.best}</strong>
                <span>Best streak</span>
              </div>
            </div>
          </div>

          <div className="calendar-toolbar">
            <button className="secondary-button small-button" type="button" onClick={() => setCalendarMonth((current) => shiftMonth(current, -1))}>
              ← Prev
            </button>
            <strong>{monthLabel}</strong>
            <button className="secondary-button small-button" type="button" onClick={() => setCalendarMonth((current) => shiftMonth(current, 1))}>
              Next →
            </button>
          </div>

          <div className="month-grid-header">
            {WEEKDAY_LABELS.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="month-grid">
            {monthCells.map((cell) => (
              <div key={cell.key} className={`month-cell ${cell.inMonth ? 'in-month' : 'out-month'} ${cell.isGymClosed ? 'gym-closed' : ''} intensity-${Math.min(cell.count, 4)}`}>
                <div className="month-cell-top">
                  <strong>{cell.dateNumber}</strong>
                  {cell.isGymClosed ? <span className="closed-badge">Closed</span> : null}
                </div>
                {cell.isGymClosed ? (
                  <small>Gym closed</small>
                ) : cell.count > 0 ? (
                  <div className="intensity-dots" aria-label={`${cell.count} workouts`}>
                    {Array.from({ length: Math.min(cell.count, 4) }, (_, index) => (
                      <span key={`${cell.key}-dot-${index}`} className="intensity-dot" />
                    ))}
                  </div>
                ) : (
                  <small> </small>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="card full-width">
          <h2>Recent entries</h2>
          {recentEntries.length === 0 ? (
            <p className="empty-state">No saved entries yet.</p>
          ) : (
            <div className="history-list">
              {recentEntries.map((entry) => (
                <article className="history-card" key={entry.id || `${entry.exercise}-${entry.date}-${entry.createdAt}`}>
                  <div className="history-head">
                    <strong>{entry.exercise}</strong>
                    <span>{entry.date}</span>
                  </div>
                  <div className="history-sets">
                    {entry.sets.map((set) => (
                      <span key={`${entry.id}-${set.setNumber}`} className="history-chip">
                        Set {set.setNumber}: {formatWeight(set.weight)} kg × {set.reps}
                      </span>
                    ))}
                  </div>
                  {entry.notes ? <p className="entry-notes">{entry.notes}</p> : null}
                  <div className="history-actions">
                    <button
                      className="secondary-button"
                      type="button"
                      onClick={() => {
                        setEditingId(entry.id)
                        setForm({
                          date: entry.date,
                          exercise: entry.exercise,
                          notes: entry.notes || '',
                          sets: entry.sets.map((set) => ({
                            weight: Number(set.weight).toFixed(1),
                            reps: String(set.reps),
                          })),
                        })
                        setSelectedExercise(entry.exercise)
                        setSuccess('')
                        setError('')
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                    >
                      Edit
                    </button>
                    <button className="danger-button" type="button" onClick={() => setEntryToDelete(entry)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {entryToDelete ? (
        <div className="modal-backdrop" role="presentation" onClick={() => setEntryToDelete(null)}>
          <div className="modal-card" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <h2>Delete entry?</h2>
            <p className="section-copy">
              This will remove the <strong>{entryToDelete.exercise}</strong> entry from <strong>{entryToDelete.date}</strong>.
            </p>
            <div className="history-sets modal-chips">
              {entryToDelete.sets.map((set) => (
                <span key={`${entryToDelete.id}-${set.setNumber}-confirm`} className="history-chip">
                  Set {set.setNumber}: {formatWeight(set.weight)} kg × {set.reps}
                </span>
              ))}
            </div>
            <div className="modal-actions">
              <button className="secondary-button" type="button" onClick={() => setEntryToDelete(null)}>
                Cancel
              </button>
              <button className="danger-button" type="button" onClick={confirmDelete}>
                Delete entry
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

export default App
