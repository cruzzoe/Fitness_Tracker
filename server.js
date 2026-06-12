import express from 'express'
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()
const PORT = Number(process.env.PORT || 4173)
const HOST = process.env.HOST || '0.0.0.0'
const DATA_DIR = path.join(__dirname, 'data')
const DATA_FILE = path.join(DATA_DIR, 'entries.json')
const DIST_DIR = path.join(__dirname, 'dist')

fs.mkdirSync(DATA_DIR, { recursive: true })

function readEntries() {
  if (!fs.existsSync(DATA_FILE)) return []
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    return parsed.map((entry, index) => ({
      id: entry.id || `${entry.date}-${entry.exercise}-${entry.createdAt || index}`,
      notes: entry.notes || '',
      ...entry,
    }))
  } catch {
    return []
  }
}

function writeEntries(entries) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(entries, null, 2))
}

function isValidEntry(body) {
  return (
    body &&
    typeof body.date === 'string' &&
    typeof body.exercise === 'string' &&
    Array.isArray(body.sets) &&
    body.sets.length > 0 &&
    body.sets.every(
      (set) =>
        Number.isFinite(Number(set.weight)) &&
        Number.isFinite(Number(set.reps)) &&
        Number(set.reps) > 0,
    )
  )
}

app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/api/entries', (_req, res) => {
  const entries = readEntries().sort((a, b) => a.date.localeCompare(b.date) || a.exercise.localeCompare(b.exercise))
  res.json({ entries })
})

app.post('/api/entries', (req, res) => {
  if (!isValidEntry(req.body)) {
    return res.status(400).json({ error: 'Invalid entry payload.' })
  }

  const entries = readEntries()
  const cleanEntry = {
    id: crypto.randomUUID(),
    date: req.body.date,
    exercise: req.body.exercise,
    notes: req.body.notes || '',
    createdAt: new Date().toISOString(),
    sets: req.body.sets.map((set, index) => ({
      setNumber: index + 1,
      weight: Number(set.weight),
      reps: Number(set.reps),
    })),
  }

  entries.push(cleanEntry)
  writeEntries(entries)

  return res.status(201).json({ entries })
})

app.put('/api/entries/:id', (req, res) => {
  if (!isValidEntry(req.body)) {
    return res.status(400).json({ error: 'Invalid entry payload.' })
  }

  const entries = readEntries()
  const index = entries.findIndex((entry) => entry.id === req.params.id)

  if (index === -1) {
    return res.status(404).json({ error: 'Entry not found.' })
  }

  entries[index] = {
    ...entries[index],
    date: req.body.date,
    exercise: req.body.exercise,
    notes: req.body.notes || '',
    sets: req.body.sets.map((set, setIndex) => ({
      setNumber: setIndex + 1,
      weight: Number(set.weight),
      reps: Number(set.reps),
    })),
  }

  writeEntries(entries)
  return res.json({ entries })
})

app.delete('/api/entries/:id', (req, res) => {
  const entries = readEntries()
  const nextEntries = entries.filter((entry) => entry.id !== req.params.id)

  if (nextEntries.length === entries.length) {
    return res.status(404).json({ error: 'Entry not found.' })
  }

  writeEntries(nextEntries)
  return res.json({ entries: nextEntries })
})

app.use(express.static(DIST_DIR))

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) {
    return next()
  }
  return res.sendFile(path.join(DIST_DIR, 'index.html'))
})

app.listen(PORT, HOST, () => {
  console.log(`Fitness tracker server listening on http://${HOST}:${PORT}`)
  console.log(`Data file: ${DATA_FILE}`)
})
