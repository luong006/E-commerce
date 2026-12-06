import { JournalCards } from "./journal-cards"

export type JournalPost = {
  id: string
  title: string
  body: string
  image: string
  published_at?: string | null
  comment_count?: number
  like_count?: number
  view_count?: number
}

const API_ORIGIN = (
  process.env.API_PROXY_TARGET ||
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://e-commerce-7l62.onrender.com"
).replace(/\/$/, "")

async function readJournal(): Promise<{posts: JournalPost[]; subscriberCount: number}> {
  try {
    const response = await fetch(`${API_ORIGIN}/api/v1/journal?limit=20`, {
      cache: "no-store",
    })
    if (!response.ok) return {posts: [], subscriberCount: 0}
    const payload = (await response.json()) as {
      items?: Array<{
        id: string
        title: string
        body: string
        image_url?: string | null
        published_at?: string | null
        comment_count?: number
        like_count?: number
        view_count?: number
      }>
      subscriber_count?: number
    }
    return {
      posts: (payload.items ?? []).map((post) => ({
        id: post.id,
        title: post.title,
        body: post.body,
        image: post.image_url ?? "",
        published_at: post.published_at ?? null,
        comment_count: post.comment_count ?? 0,
        like_count: post.like_count ?? 0,
        view_count: post.view_count ?? 0,
      })),
      subscriberCount: payload.subscriber_count ?? 0,
    }
  } catch {
    return {posts: [], subscriberCount: 0}
  }
}

export async function JournalSection() {
  const {posts, subscriberCount} = await readJournal()
  return <JournalCards posts={posts} subscriberCount={subscriberCount} />
}
