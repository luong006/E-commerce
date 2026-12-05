import { JournalCards } from "./journal-cards"

export type JournalPost = {
  id: string
  title: string
  body: string
  image: string
  published_at?: string | null
  comment_count?: number
}

const API_ORIGIN = (
  process.env.API_PROXY_TARGET ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://e-commerce-7l62.onrender.com"
).replace(/\/$/, "")

async function readJournal(): Promise<JournalPost[]> {
  try {
    const response = await fetch(`${API_ORIGIN}/api/v1/journal?limit=20`, {
      cache: "no-store",
    })
    if (!response.ok) return []
    const payload = (await response.json()) as {
      items?: Array<{
        id: string
        title: string
        body: string
        image_url?: string | null
        published_at?: string | null
        comment_count?: number
      }>
    }
    return (payload.items ?? []).map((post) => ({
      id: post.id,
      title: post.title,
      body: post.body,
      image: post.image_url ?? "",
      published_at: post.published_at ?? null,
      comment_count: post.comment_count ?? 0,
    }))
  } catch {
    return []
  }
}

export async function JournalSection() {
  return <JournalCards posts={await readJournal()} />
}
