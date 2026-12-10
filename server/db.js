import 'dotenv/config'
import { MongoClient } from 'mongodb'

let clientPromise = null

function getDatabaseName(uri) {
  if (process.env.MONGODB_DB) {
    return process.env.MONGODB_DB
  }

  try {
    const parsed = new URL(uri)
    const pathName = parsed.pathname.replace(/^\//, '').trim()
    return pathName || 'reprolink'
  } catch {
    return 'reprolink'
  }
}

export async function getReportsCollection() {
  const uri = process.env.MONGODB_URI?.trim()
  if (!uri) {
    throw new Error('MONGODB_URI environment variable is not configured.')
  }

  if (!clientPromise) {
    const client = new MongoClient(uri)
    clientPromise = client.connect().catch((error) => {
      clientPromise = null
      throw error
    })
  }

  const client = await clientPromise
  const db = client.db(getDatabaseName(uri))
  return db.collection('reports')
}
