'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { BookOpen, Eye, MessageCircle } from 'lucide-react'
import {
  createJournalComment,
  getJournalLikes,
  getJournalSubscription,
  listJournalComments,
  recordJournalView,
  subscribeJournal,
  toggleJournalLike,
  unsubscribeJournal,
} from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type { JournalComment } from '@/lib/types'

type JournalCardPost = {
  id: string
  title: string
  body: string
  image: string
  comment_count?: number
  like_count?: number
  view_count?: number
}

const VIEWED_STORAGE_KEY = 'h2h_journal_viewed'

export function JournalCards({posts, subscriberCount: initialSubscriberCount}: {posts: JournalCardPost[]; subscriberCount: number}) {
  const { token, openAuth } = useAuth()
  const [liked, setLiked] = useState<string[]>([])
  const [likeCounts, setLikeCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(posts.map((post) => [post.id, post.like_count ?? 0])),
  )
  const [viewCounts, setViewCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(posts.map((post) => [post.id, post.view_count ?? 0])),
  )
  const [subscribed, setSubscribed] = useState(false)
  const [subscriberCount, setSubscriberCount] = useState(initialSubscriberCount)
  const [pendingLike, setPendingLike] = useState('')
  const [subBusy, setSubBusy] = useState(false)
  const [fail, setFail] = useState<string[]>([])
  const [comments, setComments] = useState<Record<string, JournalComment[]>>({})
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(posts.map((post) => [post.id, post.comment_count ?? 0])),
  )
  const [openPost, setOpenPost] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const countedViews = useRef(false)

  useEffect(() => {
    if (countedViews.current) return
    countedViews.current = true
    let seen: string[] = []
    try {
      seen = JSON.parse(window.sessionStorage.getItem(VIEWED_STORAGE_KEY) ?? '[]') as string[]
    } catch {
      seen = []
    }
    const pending = posts.filter((post) => !seen.includes(post.id))
    if (!pending.length) return
    void Promise.all(
      pending.map((post) =>
        recordJournalView(post.id)
          .then((result) => setViewCounts((value) => ({...value, [post.id]: result.view_count})))
          .catch(() => undefined),
      ),
    ).then(() => {
      try {
        window.sessionStorage.setItem(VIEWED_STORAGE_KEY, JSON.stringify([...seen, ...pending.map((post) => post.id)]))
      } catch {
        // Session storage is optional; ignoring it only means another view count.
      }
    })
  }, [posts])

  useEffect(() => {
    if (!token) {
      setLiked([])
      setSubscribed(false)
      return
    }
    let cancelled = false
    void Promise.all([getJournalLikes(token), getJournalSubscription(token)])
      .then(([likes, subscription]) => {
        if (cancelled) return
        setLiked(likes.post_ids)
        setSubscribed(subscription.subscribed)
        setSubscriberCount(subscription.subscriber_count)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [token])

  const toggleLike = async (postId: string) => {
    if (!token) {
      openAuth('login')
      setError('Đăng nhập để thích bài viết.')
      return
    }
    setPendingLike(postId)
    setError('')
    try {
      const result = await toggleJournalLike(token, postId)
      setLiked((value) =>
        result.liked ? [...new Set([...value, postId])] : value.filter((id) => id !== postId),
      )
      setLikeCounts((value) => ({...value, [postId]: result.like_count}))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể cập nhật lượt thích.')
    } finally {
      setPendingLike('')
    }
  }

  const toggleSubscription = async () => {
    if (!token) {
      openAuth('login')
      setError('Đăng nhập để đăng ký nhận bài mới.')
      return
    }
    setSubBusy(true)
    setError('')
    try {
      const result = subscribed ? await unsubscribeJournal(token) : await subscribeJournal(token)
      setSubscribed(result.subscribed)
      setSubscriberCount(result.subscriber_count)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể cập nhật đăng ký.')
    } finally {
      setSubBusy(false)
    }
  }

  const toggleComments = async (postId: string) => {
    setError('')
    if (openPost === postId) {
      setOpenPost(null)
      return
    }
    setOpenPost(postId)
    if (comments[postId]) return
    try {
      const response = await listJournalComments(postId)
      setComments((value) => ({...value, [postId]: response.items}))
      setCounts((value) => ({...value, [postId]: response.items.length}))
    } catch {
      setError('Không tải được bình luận.')
    }
  }

  const submitComment = async (postId: string) => {
    if (!token) {
      openAuth('login')
      setError('Đăng nhập để bình luận.')
      return
    }
    if (draft.trim().length < 2) {
      setError('Bình luận cần ít nhất 2 ký tự.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const created = await createJournalComment(token, postId, draft.trim())
      setComments((value) => ({...value, [postId]: [...(value[postId] ?? []), created]}))
      setCounts((value) => ({...value, [postId]: (value[postId] ?? 0) + 1}))
      setDraft('')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể gửi bình luận.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="mt-10">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="mb-2 font-mono text-sm font-semibold tracking-widest text-rust">03 / TẠP CHÍ H²H</p>
        <h2 className="font-display text-3xl font-extrabold">Chuyện đồ cũ</h2>
      </div>
      <button
        aria-pressed={subscribed}
        disabled={subBusy}
        onClick={() => { void toggleSubscription() }}
        className={`inline-flex min-h-11 items-center justify-center rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-50 ${subscribed ? 'bg-verified text-paper' : 'border border-rust text-rust'}`}
      >
        {subscribed ? 'Đã đăng ký' : 'Đăng ký nhận bài mới'} · {subscriberCount}
      </button>
    </div>
    {!posts.length && <p className="text-sm text-muted">Chưa có bài viết được đăng.</p>}
    <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-5">{posts.map(post => <article key={post.id} className="overflow-hidden rounded-xl border border-ink/15">
      <div className="relative grid aspect-[4/3] place-items-center bg-sand">{post.image&&!fail.includes(post.id)?<Image src={post.image} alt={post.title} fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover" onError={()=>setFail(v=>[...v,post.id])}/>:<BookOpen aria-hidden="true"/>}</div>
      <div className="p-3">
        <details><summary className="min-h-11 cursor-pointer text-sm font-semibold">{post.title}</summary><p className="mt-2 text-sm leading-relaxed">{post.body}</p></details>
        <div className="flex flex-wrap items-center gap-1">
          <button aria-pressed={liked.includes(post.id)} disabled={pendingLike===post.id} className="min-h-11 text-sm font-semibold text-rust disabled:opacity-50" onClick={()=>{void toggleLike(post.id)}}>{liked.includes(post.id)?'Đã thích':'Thích'} · {likeCounts[post.id] ?? 0}</button>
          <button aria-expanded={openPost===post.id} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-rust" onClick={()=>{void toggleComments(post.id)}}><MessageCircle size={15}/>Bình luận · {counts[post.id] ?? 0}</button>
          <span className="inline-flex min-h-11 items-center gap-1 text-sm text-muted"><Eye size={15}/>{viewCounts[post.id] ?? 0}</span>
        </div>
        {openPost===post.id&&<div className="mt-2 space-y-2 border-t border-ink/10 pt-2">
          {comments[post.id]?.length?<ul className="space-y-2">{comments[post.id].map(comment=><li key={comment.id} className="rounded-lg bg-sand p-2 text-sm"><b>{comment.author_name}</b><p className="mt-1 leading-relaxed">{comment.body}</p><time className="mt-1 block font-mono text-xs text-muted" dateTime={comment.created_at}>{new Date(comment.created_at).toLocaleDateString('vi-VN')}</time></li>)}</ul>:<p className="text-sm text-muted">Chưa có bình luận. Hãy là người đầu tiên.</p>}
          <label className="block text-sm font-semibold">Viết bình luận<textarea value={draft} onChange={event=>setDraft(event.target.value)} maxLength={1200} rows={3} className="mt-1 block w-full rounded border border-ink/25 px-3 py-2 font-normal" placeholder="Chia sẻ cảm nhận của bạn…"/></label>
          <button disabled={busy} onClick={()=>{void submitComment(post.id)}} className="inline-flex min-h-11 items-center justify-center rounded-md bg-rust px-4 py-2 text-sm font-semibold text-paper disabled:opacity-50">{busy?'Đang gửi…':'Gửi bình luận'}</button>
          {error&&<p role="alert" className="text-sm text-rust">{error}</p>}
        </div>}
      </div>
    </article>)}</div>
  </section>
}
