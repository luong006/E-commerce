'use client'

import Image from 'next/image'
import { useState } from 'react'
import { BookOpen } from 'lucide-react'

export function JournalCards({posts}: {posts: {id:string;title:string;body:string;image:string}[]}) {
  const [likes, setLikes] = useState<string[]>([])
  const [fail, setFail] = useState<string[]>([])
  return <section className="mt-10">
    <p className="mb-2 font-mono text-sm font-semibold tracking-widest text-rust">03 / TẠP CHÍ H²H</p>
    <h2 className="mb-5 font-display text-3xl font-extrabold">Chuyện đồ cũ</h2>
    {!posts.length && <p className="text-sm text-muted">Chưa có bài viết được đăng.</p>}
    <div className="grid grid-cols-2 gap-3 @4xl:grid-cols-5">{posts.map(post => <article key={post.id} className="overflow-hidden rounded-xl border border-ink/15">
      <div className="relative grid aspect-[4/3] place-items-center bg-sand">{post.image&&!fail.includes(post.id)?<Image src={post.image} alt={post.title} fill sizes="(max-width: 640px) 50vw, 20vw" className="object-cover" onError={()=>setFail(v=>[...v,post.id])}/>:<BookOpen aria-hidden="true"/>}</div>
      <div className="p-3"><details><summary className="min-h-11 cursor-pointer text-sm font-semibold">{post.title}</summary><p className="mt-2 text-sm leading-relaxed">{post.body}</p></details><button aria-pressed={likes.includes(post.id)} className="min-h-11 text-sm font-semibold text-rust" onClick={()=>setLikes(v=>v.includes(post.id)?v.filter(id=>id!==post.id):[...v,post.id])}>{likes.includes(post.id)?'Đã thích · 1':'Thích bài viết'}</button></div>
    </article>)}</div>
  </section>
}
