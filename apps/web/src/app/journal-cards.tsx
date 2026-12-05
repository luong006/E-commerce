'use client'

import Image from 'next/image'
import { useState } from 'react'
import { BookOpen, MessageCircle } from 'lucide-react'
import { createJournalComment, listJournalComments } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type { JournalComment } from '@/lib/types'

type JournalCardPost = {
  id: string
  title: string
  body: string
  image: string
  comment_count?: number
}

export function JournalCards({posts}: {posts: JournalCardPost[]}) {
  const { token, openAuth } = useAuth()
  const [likes, setLikes] = useState<string[]>([])
  const [fail, setFail] = useState<string[]>([])
  const [comments, setComments] = useState<Record<string, JournalComment[]>>({})
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(posts.map((post) => [post.id, post.comment_count ?? 0])),
  )
  const [openPost, setOpenPost] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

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
    <p className="mb-2 font-mono text-sm font-semibold tracking-widest text-rust">03 / TẠP CHÍ H²H</p>
    <h2 className="mb-5 font-display text-3xl font-extrabold">Chuyện đồ cũ</h2>
    {!posts.length && <p className="text-sm text-muted">Chưa có bài viết được đăng.</p>}
    <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-5">{posts.map(post => <article key={post.id} className="overflow-hidden rounded-xl border border-ink/15">
      <div className="relative grid aspect-[4/3] place-items-center bg-sand">{post.image&&!fail.includes(post.id)?<Image src={post.image} alt={post.title} fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover" onError={()=>setFail(v=>[...v,post.id])}/>:<BookOpen aria-hidden="true"/>}</div>
      <div className="p-3">
        <details><summary className="min-h-11 cursor-pointer text-sm font-semibold">{post.title}</summary><p className="mt-2 text-sm leading-relaxed">{post.body}</p></details>
        <div className="flex flex-wrap items-center gap-1">
          <button aria-pressed={likes.includes(post.id)} className="min-h-11 text-sm font-semibold text-rust" onClick={()=>setLikes(v=>v.includes(post.id)?v.filter(id=>id!==post.id):[...v,post.id])}>{likes.includes(post.id)?'Đã thích · 1':'Thích bài viết'}</button>
          <button aria-expanded={openPost===post.id} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-rust" onClick={()=>{void toggleComments(post.id)}}><MessageCircle size={15}/>Bình luận · {counts[post.id] ?? 0}</button>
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
