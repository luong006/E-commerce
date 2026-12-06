'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowDownRight, ArrowRight, Box, Camera, Check, ChevronDown, Eye, EyeOff, Gavel, Gift, Home, LayoutGrid, Monitor, Package, Plus, Recycle, Search, ShieldCheck, Shirt, ShoppingBag, Smartphone, Sparkles, Ticket, UserRound, Wallet, X, Zap } from 'lucide-react'
import {
  addBlindboxCartItem,
  addShoppingCartItem,
  checkoutBlindbox,
  checkoutShopping,
  confirmAuctionRoomEntryDeposit,
  confirmBlindboxCodOrder,
  confirmShoppingOrder,
  createBlindboxCart,
  createShoppingReview,
  getAuctionRoom,
  getWallet,
  joinAuctionRoom,
  listAuctionRooms,
  listAuctions,
  listBlindboxes,
  listShoppingCategories,
  listShoppingProductReviews,
  listShoppingProducts,
  onboardSeller,
  payBlindboxWithWallet,
  payShoppingWithWallet,
  placeAuctionBid,
  refundAuctionRoomEntry,
  simulateBlindboxPayment,
  topUpWallet,
  withdrawWallet,
} from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type {
  AuctionRoom,
  AuctionSummary,
  BlindboxProduct,
  RecommerceProduct,
  ShoppingCategory,
  ShoppingReviewListResponse,
} from '@/lib/types'

const tabs = ['Nhận diện', 'Trang chủ', 'Blindbox', 'Đấu giá', 'Thanh toán', 'Hoàn tất', 'Sàn đồ cũ', 'Chi tiết đồ cũ', 'Chi tiết Blindbox', 'An toàn & Chính sách']
const keys = ['nhan-dien','trang-chu','blindbox','dau-gia','thanh-toan','hoan-tat','do-cu','chi-tiet','chi-tiet-blindbox','chinh-sach']
const money = (n: number) => `${new Intl.NumberFormat('vi-VN').format(Math.round(n))}₫`
const solid = 'bg-rust text-paper hover:bg-[#a73818]'
const outline = 'border border-current hover:bg-black/5'
const card = 'rounded-xl border border-ink/15 bg-paper'
const tag = 'inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold'
const FALLBACK_IMAGE = '/h2h-hero.png'
const colors = [['Alabaster','#FAF9F6','60% · Bề mặt'],['Soft Sand','#F2F0EB','60% · Bề mặt'],['Navy Slate','#2D3142','30% · Cấu trúc'],['Muted Slate','#4E515F','30% · Cấu trúc'],['Rust Orange','#BF4520','10% · Hành động'],['Live Coral','#FF784F','10% · Trực tiếp'],['Verified Emerald','#1B7F5C','Ngữ nghĩa'],['Bid Amber','#D97706','Ngữ nghĩa'],['Alert Crimson','#DC2626','Ngữ nghĩa']]

type MarketProduct = {
  id: string
  title: string
  group: string
  price: number
  image: string
  condition: string
  description: string
  defects: string
  seller: string
}

type BlindboxBox = {
  id: string
  skuId: string
  skus: { id: string; label: string; price: number }[]
  name: string
  price: number
  stock: number
  range: [number, number]
  options: string[]
  image: string
  gallery: string[]
  items: [number, string][]
  description: string
  series: string
}

type RoomLot = NonNullable<AuctionRoom['lots']>[number]

const CATEGORY_ICONS: Record<string, typeof Shirt> = {
  'thoi-trang-vintage': Shirt,
  'tui-denim-da-tai-che': ShoppingBag,
  'cong-nghe-retro': Camera,
  'do-choi-retro': Box,
  'trang-suc-tai-che': Sparkles,
  'dong-ho-kinh-mat': Sparkles,
  'gom-su-decor': Home,
  'sach-bang-dia-cu': Package,
  'phu-kien-thu-cung-xanh': Recycle,
  'ky-vat-qua-tai-sinh': Gift,
  'pre-loved-collectibles': Sparkles,
  'blindbox': Box,
}

const CATEGORY_DESCRIPTIONS: Record<string, string> = {
  'thoi-trang-vintage': 'Vintage & streetwear',
  'tui-denim-da-tai-che': 'Denim & da tái chế',
  'cong-nghe-retro': 'Film, audio & retro',
  'do-choi-retro': 'Mô hình & đồ chơi cũ',
  'trang-suc-tai-che': 'Trang sức tái sinh',
  'dong-ho-kinh-mat': 'Đồng hồ & kính cổ',
  'gom-su-decor': 'Gốm sứ & decor',
  'sach-bang-dia-cu': 'Sách, băng đĩa cũ',
  'phu-kien-thu-cung-xanh': 'Đồ thú cưng tái chế',
  'ky-vat-qua-tai-sinh': 'Kỷ vật & quà tặng',
  'pre-loved-collectibles': 'Những món độc bản',
  'blindbox': 'Hộp mù tuyển chọn',
}

function conditionLabel(code: string): string {
  const map: Record<string, string> = {
    used_like_new: '9.5/10',
    used_good: '9/10',
    used_fair: '8/10',
    upcycled: '9/10',
    new: '10/10',
  }
  return map[code] ?? code.replaceAll('_', ' ')
}

function imageOf(url: string | null | undefined): string {
  if (!url) return FALLBACK_IMAGE
  return url
}

function defaultOdds(title: string): [number, string][] {
  // Fallback only: the API discloses the real mix of different 2hand product
  // groups. These are product tiers, never condition grades of one product.
  return [
    [40, `${title} · Nhóm phổ biến`],
    [30, `${title} · Nhóm tuyển chọn`],
    [20, `${title} · Nhóm hiếm`],
    [10, `${title} · Nhóm sưu tầm`],
  ]
}

function parseOdds(disclosure: Record<string, unknown> | null | undefined, title: string): [number, string][] {
  const contents = disclosure?.contents
  if (Array.isArray(contents) && contents.length > 0) {
    const parsed = contents
      .map((item) => {
        if (!item || typeof item !== 'object') return null
        const record = item as Record<string, unknown>
        const percent = Number(record.percent)
        const label = typeof record.label === 'string' ? record.label : ''
        if (!Number.isFinite(percent) || !label) return null
        return [percent, label] as [number, string]
      })
      .filter((item): item is [number, string] => item !== null)
    if (parsed.length > 0) return parsed
  }
  return defaultOdds(title)
}

function mapMarketProduct(product: RecommerceProduct): MarketProduct {
  return {
    id: product.id,
    title: product.title,
    group: product.category_name ?? 'Đồ cũ',
    price: product.price_minor,
    image: imageOf(product.images?.[0]?.url),
    condition: conditionLabel(product.condition_code),
    description: product.description,
    defects: product.defects_disclosure ?? 'Đã kiểm tra và vệ sinh trước khi đăng bán.',
    seller: product.seller_name,
  }
}

function mapBlindbox(product: BlindboxProduct): BlindboxBox {
  const activeSkus = (product.skus ?? []).filter((sku) => sku.status === 'active')
  const sku = activeSkus[0]
  const price = sku?.price_minor ?? 0
  const disclosure = product.randomness_disclosure ?? null
  const rawGallery = disclosure?.gallery
  const gallery = Array.isArray(rawGallery)
    ? rawGallery.map((url) => imageOf(String(url)))
    : []
  const image = imageOf(
    (disclosure?.image_url as string | undefined) ??
      (disclosure?.image as string | undefined) ??
      gallery[0],
  )
  const rawRange = disclosure?.value_range_minor
  const range: [number, number] =
    Array.isArray(rawRange) && rawRange.length === 2
      ? [Number(rawRange[0]), Number(rawRange[1])]
      : [price, Math.max(price, Math.round(price * 1.8))]
  const options = activeSkus
    .map((item) => item.variant_label)
    .filter((label): label is string => Boolean(label))
  return {
    id: product.id,
    skuId: sku?.id ?? '',
    skus: activeSkus.map((item) => ({
      id: item.id,
      label: item.variant_label ?? '',
      price: item.price_minor,
    })),
    name: product.title,
    price,
    stock: sku?.available_quantity ?? 0,
    range,
    options,
    image,
    gallery: gallery.length ? gallery : [image],
    items: parseOdds(disclosure, product.title),
    description: product.description,
    series: product.series_name ?? product.category_name ?? 'H2H Curated',
  }
}

function Button({children, onClick, primary=false, disabled=false, type='button'}: {children: ReactNode; onClick?:()=>void; primary?:boolean; disabled?:boolean; type?:'button'|'submit'}) {
  return <button type={type} disabled={disabled} onClick={onClick} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${primary ? solid : outline}`}>{children}</button>
}
function Mark({large=false}: {large?:boolean}) {
  return <svg viewBox="0 0 60 60" className={large?'size-20':'size-11'} aria-hidden="true"><rect x="2" y="3" width="54" height="54" rx="15" fill="#2D3142" stroke="#FAF9F6" strokeWidth="1"/><path d="M14 19v23M44 19v23" stroke="#FAF9F6" strokeWidth="5" strokeLinecap="round"/><path d="M22 23c1-9 17-8 15 1-1 5-13 10-14 15h15m-4-4 5 4-5 4" fill="none" stroke="#BF4520" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/><circle cx="49" cy="11" r="9" fill="#BF4520" stroke="#FAF9F6" strokeWidth="2"/><path d="m45 11 3 3 5-6" fill="none" stroke="#FAF9F6" strokeWidth="2" strokeLinecap="round"/></svg>
}
function Logo(){return <span className="inline-flex items-center gap-2 text-left"><Mark/><span><span className="block font-display text-2xl font-extrabold tracking-tight">Hype<span className="text-rust">2</span>Hand</span><span className="hidden font-mono text-xs tracking-widest @md:block">VERIFIED RESALE · BLINDBOX · AUCTION</span></span></span>}
function Photo({src,alt,ratio='aspect-[4/3]'}:{src:string;alt:string;ratio?:string}){
  const [failed,setFailed]=useState('')
  return <div className={`relative overflow-hidden bg-sand ${ratio}`}>{failed===src ? <div className="grid h-full place-content-center gap-2 p-4 text-center text-sm"><Package className="mx-auto"/>{alt}</div>:<Image src={src} alt={alt} fill sizes="(max-width: 640px) 100vw, 55vw" onError={()=>setFailed(src)} className="object-cover"/>}</div>
}
function Title({eyebrow,title,desc}:{eyebrow:string;title:string;desc?:string}){return <div className="mb-6"><p className="mb-2 font-mono text-sm font-semibold tracking-widest text-rust">{eyebrow}</p><h1 className="font-display text-3xl font-extrabold tracking-tight @3xl:text-5xl">{title}</h1>{desc&&<p className="mt-3 text-sm text-muted">{desc}</p>}</div>}

function TrustAndPolicies(){
  const paymentSteps = [
    ['01','Kiểm tra đơn','Xác nhận món, tình trạng, phí vận chuyển và tổng tiền.'],
    ['02','Chọn cách trả','Ví H²H, VietQR, MoMo / ZaloPay, thẻ, BNPL hoặc COD.'],
    ['03','Xác thực','OTP / 3D Secure hoặc xác nhận trong ứng dụng của nhà cung cấp.'],
    ['04','Escrow & biên nhận','H²H giữ tiền 48 giờ và gửi mã đơn để theo dõi, khiếu nại.'],
  ]
  return <div className="mt-8 space-y-6">
    <section className={`${card} p-5 @4xl:p-6`} aria-labelledby="payment-workflow">
      <p className="font-mono text-xs font-semibold tracking-widest text-rust">E-PAYMENT WORKFLOW</p>
      <h2 id="payment-workflow" className="mt-2 font-display text-2xl font-extrabold">Quy trình thanh toán điện tử</h2>
      <p className="mt-2 max-w-3xl text-sm text-muted">Một luồng thống nhất cho Blindbox, đồ cũ và đơn thắng đấu giá; người mua luôn thấy số tiền, thời hạn và trạng thái trước khi xác nhận.</p>
      <ol className="mt-5 grid gap-3 @3xl:grid-cols-2 @5xl:grid-cols-4">{paymentSteps.map(([number,title,desc])=><li key={number} className="rounded-lg bg-sand p-4"><span className="font-mono text-sm font-semibold text-rust">{number}</span><h3 className="mt-2 font-display font-bold">{title}</h3><p className="mt-1 text-sm text-muted">{desc}</p></li>)}</ol>
      <div className="mt-4 flex flex-wrap gap-2">{['Ví Hype2Hand','VietQR','MoMo / ZaloPay','Thẻ tín dụng / ghi nợ','BNPL','COD'].map(item=><span key={item} className={`${tag} bg-paper ring-1 ring-ink/15`}>{item}</span>)}</div>
    </section>
    <section className="rounded-xl bg-ink p-5 text-paper @4xl:p-6" aria-labelledby="security-safeguards">
      <div className="flex items-start gap-3"><ShieldCheck className="mt-1 shrink-0 text-live"/><div><p className="font-mono text-xs font-semibold tracking-widest text-live">SECURITY SAFEGUARDS</p><h2 id="security-safeguards" className="mt-2 font-display text-2xl font-extrabold">Bảo vệ dữ liệu, tài khoản và tính xác thực</h2></div></div>
      <div className="mt-5 grid gap-4 @3xl:grid-cols-2">
        <div className="rounded-lg bg-white/10 p-4"><h3 className="font-display font-bold">Kỹ thuật & quản lý</h3><ul className="mt-2 space-y-2 text-sm text-paper/85"><li>• Mã hóa TLS khi truyền và AES-256 khi lưu; token hóa dữ liệu thẻ, không lưu CVV.</li><li>• OTP / 3D Secure cho thanh toán; MFA, phân quyền tối thiểu và rà soát quyền cho quản trị viên.</li><li>• WAF, giới hạn tần suất, phát hiện giao dịch bất thường, nhật ký kiểm toán và cảnh báo truy cập.</li><li>• Thu thập tối thiểu, thời hạn lưu rõ ràng, sao lưu mã hóa và quy trình ứng phó sự cố / rò rỉ.</li></ul></div>
        <div className="rounded-lg bg-white/10 p-4"><h3 className="font-display font-bold">Kiểm tra hàng cũ</h3><ul className="mt-2 space-y-2 text-sm text-paper/85"><li>• Đối chiếu nhãn, serial / IMEI, chi tiết vật liệu và nguồn gốc khi có.</li><li>• Ảnh thật nhiều góc, ảnh lỗi cận cảnh, Cond và số đo được lưu cùng hồ sơ kiểm định.</li><li>• Tem niêm phong có mã kiểm định; người mua quét mã để so sánh hồ sơ trước khi nhận.</li><li>• Quay video mở kiện và báo sai mô tả trong 48 giờ để tạm dừng giải ngân Escrow.</li></ul></div>
      </div>
    </section>
    <section className="grid gap-4 @3xl:grid-cols-2" aria-labelledby="information-policies">
      <div className={`${card} p-5`}><p className="font-mono text-xs font-semibold tracking-widest text-rust">INFORMATION POLICY SET</p><h2 id="information-policies" className="mt-2 font-display text-xl font-extrabold">Bảo mật & bảo vệ dữ liệu</h2><p className="mt-3 text-sm leading-relaxed text-muted">H²H chỉ thu thập dữ liệu cần để vận hành tài khoản, giao hàng, thanh toán và chống gian lận. Dữ liệu không được bán; chỉ chia sẻ cho đơn vị thanh toán, vận chuyển hoặc cơ quan có thẩm quyền khi cần. Người dùng có thể yêu cầu xem, sửa, tải xuống hoặc xóa dữ liệu, trừ phần phải lưu theo nghĩa vụ pháp lý và giải quyết tranh chấp.</p></div>
      <div className={`${card} p-5`}><p className="font-mono text-xs font-semibold tracking-widest text-rust">RETURN · REFUND · DISPUTE</p><h2 className="mt-2 font-display text-xl font-extrabold">Đổi trả, hoàn tiền & tranh chấp</h2><p className="mt-3 text-sm leading-relaxed text-muted">Báo lỗi ẩn, hàng giả, sai món, sai Cond hoặc sai số đo trong 48 giờ sau khi nhận; Blindbox lỗi ẩn được hỗ trợ trong 7 ngày. Cung cấp ảnh / video mở kiện và mã đơn. H²H tạm giữ Escrow, phản hồi ban đầu trong 24 giờ và ưu tiên hoàn tiền về phương thức gốc; nếu không thể, hoàn vào Ví H²H. Sản phẩm đổi ý cá nhân hoặc hư hỏng do sử dụng không thuộc phạm vi hoàn tiền.</p></div>
    </section>
  </div>
}

export default function Showcase({journal}: {journal:ReactNode}){
  const { token, user, openAuth, logout } = useAuth()
  const [view,setView]=useState(1),[mobile,setMobile]=useState(false),[tools,setTools]=useState(false)
  const [query,setQuery]=useState(''),[category,setCategory]=useState('Tất cả'),[sort,setSort]=useState('Mới nhất')
  const [product,setProduct]=useState(0),[box,setBox]=useState(0),[size,setSize]=useState(''),[photo,setPhoto]=useState(0)
  const [balance,setBalance]=useState(0),[passes,setPasses]=useState(0),[cart,setCart]=useState(0)
  const [gate,setGate]=useState(false),[ticket,setTicket]=useState(0),[entry,setEntry]=useState<number|null>(null)
  const [preview,setPreview]=useState(false),[seconds,setSeconds]=useState(195),[bid,setBid]=useState(0),[leading,setLeading]=useState(false),[anti,setAnti]=useState(false)
  const [feed,setFeed]=useState<{who:string;amount:number;time:string}[]>([])
  const [source,setSource]=useState(false),[mode,setMode]=useState<'box'|'auction'|'used'>('box'),[method,setMethod]=useState('VietQR')
  const [done,setDone]=useState(false),[listed,setListed]=useState(false),[refund,setRefund]=useState(0),[notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const [reviews,setReviews]=useState<ShoppingReviewListResponse | null>(null)
  const [reviewStars,setReviewStars]=useState(5)
  const [reviewComment,setReviewComment]=useState('')
  const [reviewBusy,setReviewBusy]=useState(false)
  const [reviewError,setReviewError]=useState('')
  const [market,setMarket]=useState<MarketProduct[]>([])
  const [boxes,setBoxes]=useState<BlindboxBox[]>([])
  const [categories,setCategories]=useState<ShoppingCategory[]>([])
  const [auctions,setAuctions]=useState<AuctionSummary[]>([])
  const [rooms,setRooms]=useState<AuctionRoom[]>([])
  const [room,setRoom]=useState<AuctionRoom | null>(null)
  const [loading,setLoading]=useState(true)
  const dialog=useRef<HTMLDialogElement>(null),frame=useRef<HTMLDivElement>(null)

  const notify=(s:string)=>setNotice(s)

  useEffect(()=>{const read=()=>{const n=keys.indexOf(location.hash.slice(1));if(n>=0)setView(n)};read();window.addEventListener('hashchange',read);return()=>window.removeEventListener('hashchange',read)},[])

  useEffect(()=>{
    let active=true
    const load=async()=>{
      const results=await Promise.allSettled([
        listShoppingCategories(),
        listShoppingProducts({sort:'newest',limit:100,offset:0}),
        listShoppingProducts({sort:'newest',limit:100,offset:100}),
        listBlindboxes({limit:100,offset:0}),
        listBlindboxes({limit:100,offset:100}),
        listAuctions({limit:100,offset:0}),
        listAuctions({limit:100,offset:100}),
        listAuctionRooms(),
      ])
      if(!active) return
      const [catRes,p1,p2,bb1,bb2,au1,au2,roomRes]=results
      if(catRes.status==='fulfilled') setCategories(catRes.value.items)
      if(p1.status==='fulfilled') setMarket([...p1.value.items,...(p2.status==='fulfilled'?p2.value.items:[])].map(mapMarketProduct))
      if(bb1.status==='fulfilled'){
        const raw=[...bb1.value.items,...(bb2.status==='fulfilled'?bb2.value.items:[])]
        raw.sort((a,b)=>Number((a.randomness_disclosure?.display_order as number|undefined)??999)-Number((b.randomness_disclosure?.display_order as number|undefined)??999))
        setBoxes(raw.map(mapBlindbox))
      }
      if(au1.status==='fulfilled') setAuctions([...au1.value.items,...(au2.status==='fulfilled'?au2.value.items:[])])
      if(roomRes.status==='fulfilled') setRooms(roomRes.value.items)
      setLoading(false)
    }
    void load()
    return ()=>{active=false}
  },[])

  useEffect(()=>{
    if(!token){setBalance(0);setPasses(0);return}
    let active=true
    getWallet(token).then((wallet)=>{if(active){setBalance(wallet.balance_minor);setPasses(wallet.session_passes)}}).catch(()=>{})
    return ()=>{active=false}
  },[token])

  const refreshRoom=useCallback(async()=>{
    const candidate=rooms.find((item)=>item.status==='live') ?? rooms.find((item)=>item.status==='scheduled') ?? rooms[0]
    if(!candidate) return
    try{
      const detail=await getAuctionRoom(candidate.room_id)
      setRoom(detail)
    }catch{}
  },[rooms])

  useEffect(()=>{
    if(view!==3) return
    void refreshRoom()
    const id=setInterval(()=>{void refreshRoom()},4000)
    return ()=>clearInterval(id)
  },[view,refreshRoom])

  const activeLot: RoomLot | null = useMemo(()=>{
    if(!room?.lots?.length) return null
    return room.lots.find((lot)=>lot.status==='bidding') ?? room.lots.find((lot)=>lot.position===room.current_position) ?? room.lots[0]
  },[room])

  const featuredAuction = useMemo(()=>auctions.find((auction)=>auction.status==='live') ?? auctions[0],[auctions])
  const roomDeposit = room?.entry_deposit_minor ?? 0
  const canBid = activeLot?.status === 'bidding' && seconds > 0 && !preview && !busy
  const heroBid = activeLot ? bid : (featuredAuction?.current_bid_minor ?? featuredAuction?.starting_bid_minor ?? 0)

  useEffect(()=>{
    if(!activeLot) return
    setBid(activeLot.current_bid_minor ?? activeLot.minimum_bid_minor)
    setFeed((activeLot.callouts ?? []).map((callout)=>({
      who: 'H²H callout',
      amount: callout.amount_minor,
      time: new Date(callout.occurred_at).toLocaleTimeString('vi-VN',{hour12:false}),
    })).reverse())
    if(activeLot.ends_at){
      const diff=Math.max(0,Math.floor((new Date(activeLot.ends_at).getTime()-Date.now())/1000))
      setSeconds(diff)
    }else if(room){
      setSeconds(room.countdown_seconds)
    }
  },[activeLot,room])

  useEffect(()=>{
    if(view!==3)return
    const i=setInterval(()=>setSeconds(s=>Math.max(0,s-1)),1000)
    return ()=>clearInterval(i)
  },[view])

  useEffect(()=>{if(gate&&!dialog.current?.open)dialog.current?.showModal();if(!gate&&dialog.current?.open)dialog.current.close()},[gate])

  useEffect(()=>{
    const close=(event:PointerEvent)=>{
      const menu=document.querySelector('details[data-account-menu][open]')
      if(menu&&!menu.contains(event.target as Node))menu.removeAttribute('open')
    }
    document.addEventListener('pointerdown',close)
    return ()=>document.removeEventListener('pointerdown',close)
  },[])

  const go=(n:number)=>{setView(n);history.replaceState(null,'',`#${keys[n]}`);frame.current?.scrollTo(0,0);window.scrollTo(0,0)}
  const buy=(m:'box'|'auction'|'used')=>{setMode(m);go(4)}
  const isStaff=Boolean(user?.roles.some(r=>['ADMIN','SHOP_OPERATOR','MODERATOR'].includes(r)))
  const closeAccountMenu=(e:React.MouseEvent<HTMLElement>)=>{e.currentTarget.closest('details')?.removeAttribute('open')}
  const handleLogout=()=>{void logout();setBalance(0);setPasses(0);setEntry(null);setDone(false);setListed(false);setRefund(0);notify('Đã đăng xuất. Bạn có thể đăng nhập bằng tài khoản khác.');go(1)}
  const currentBox=boxes[box]
  const currentProduct=market[product]
  const boxName=currentBox?.name ?? 'Blindbox H²H'
  const boxPrice=currentBox?.price ?? 0
  const stock=currentBox?.stock ?? 0
  const range=currentBox?.range ?? [0,0]
  const boxItems=currentBox?.items ?? []
  const samplePhoto=currentBox?.image ?? FALLBACK_IMAGE
  const boxGallery=currentBox?.gallery?.length?currentBox.gallery:[samplePhoto]
  const photoTabs=boxGallery.length>1?['Hộp niêm phong','Xem mẫu sản phẩm']:[]
  const name=currentProduct?.title ?? 'Sản phẩm'
  const usedPrice=currentProduct?.price ?? 0
  const remaining=entry===null?0:Math.max(entry*10,500000)
  const lotTotal=mode==='auction'?bid:mode==='used'?usedPrice:boxPrice
  const locked=mode==='auction'?Math.round(lotTotal/10):0
  const total=lotTotal-locked+25000

  const currentProductId=currentProduct?.id

  useEffect(()=>{
    if(view!==7||!currentProductId) return
    let active=true
    setReviews(null)
    setReviewError('')
    listShoppingProductReviews(currentProductId)
      .then((response)=>{if(active)setReviews(response)})
      .catch(()=>{if(active)setReviews(null)})
    return ()=>{active=false}
  },[view,currentProductId])

  const submitReview=async()=>{
    if(!requireAuth()||!currentProduct) return
    if(reviewComment.trim().length<2){setReviewError('Đánh giá cần ít nhất 2 ký tự.');return}
    setReviewBusy(true);setReviewError('')
    try{
      await createShoppingReview(token,currentProduct.id,{stars:reviewStars,comment:reviewComment.trim()})
      const response=await listShoppingProductReviews(currentProduct.id)
      setReviews(response)
      setReviewComment('')
      notify('Đã gửi đánh giá đã xác thực người mua.')
    }catch(reason){
      setReviewError(reason instanceof Error?reason.message:'Không thể gửi đánh giá.')
    }finally{setReviewBusy(false)}
  }

  const cats = useMemo(()=>categories.slice(0,4).map((category)=>({
    name: category.name,
    desc: CATEGORY_DESCRIPTIONS[category.slug] ?? `${category.product_count} món`,
    Icon: CATEGORY_ICONS[category.slug] ?? Sparkles,
    slug: category.slug,
  })),[categories])

  const grid=market.map((p,i)=>({p,i})).filter(({p})=>(category==='Tất cả'||p.group===category)&&`${p.title} ${p.group}`.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi'))).sort((a,b)=>sort==='Giá thấp đến cao'?a.p.price-b.p.price:sort==='Giá cao đến thấp'?b.p.price-a.p.price:a.i-b.i)

  const boxCards=<div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @4xl:grid-cols-5">{boxes.slice(0,10).map((item,i)=><button key={item.id} onClick={()=>{setBox(i);setSize(item.options[0]??'');setPhoto(0);go(8)}} className={`${card} overflow-hidden text-left hover:border-rust`}><Photo src={item.image} alt={item.name}/><div className="p-3"><span className={`${tag} bg-[#e4f1e9] text-[#145d45]`}>+01 Vé miễn phí</span><h3 className="mt-2 font-display font-bold">{item.name}</h3><span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-rust">Xem chi tiết <ArrowRight size={14}/></span><p className="mt-1 text-sm text-muted">Còn {item.stock} hộp</p></div></button>)}</div>

  const footNav=[['Trang chủ',Home,()=>go(1)],['Blindbox',Box,()=>go(2)],['Đấu giá',Gavel,()=>go(3)],['Đồ cũ',ShoppingBag,()=>marketNow()],['Ví / Tôi',Wallet,()=>{if(!token){openAuth('login');return}go(5)}]] as const

  function marketNow(c='Tất cả'){setCategory(c);setQuery('');go(6)}

  const requireAuth=()=>{if(!token){openAuth('login');notify('Đăng nhập để tiếp tục.');return false}return true}

  const addBoxToCart=async()=>{
    if(!requireAuth()||!currentBox) return
    try{
      setBusy(true)
      const sku=currentBox.skus.find(item=>item.label===size)??currentBox.skus[0]
      if(!sku) throw new Error('Hộp chưa có SKU khả dụng.')
      const session=await createBlindboxCart()
      await addBlindboxCartItem(session.cart_id,session.guest_token,{sku_id:sku.id,quantity:1})
      setCart(cart+1)
      notify(`Đã thêm ${boxName}${size?' · '+size:''} vào giỏ.`)
    }catch(reason){
      notify(reason instanceof Error?reason.message:'Không thể thêm vào giỏ.')
    }finally{setBusy(false)}
  }

  const addUsedToCart=async()=>{
    if(!requireAuth()||!currentProduct) return
    try{
      setBusy(true)
      const session=await createBlindboxCart()
      await addShoppingCartItem({cart_id:session.cart_id,guest_token:session.guest_token,product_id:currentProduct.id,quantity:1})
      setCart(cart+1)
      notify('Đã thêm món đồ vào giỏ.')
    }catch(reason){
      notify(reason instanceof Error?reason.message:'Không thể thêm vào giỏ.')
    }finally{setBusy(false)}
  }

  const bidNow=async(delta:number)=>{
    if(!requireAuth()) return
    if(!activeLot) return
    if(activeLot.status!=='bidding'){notify('Lot chưa mở đấu giá. Hãy mở cổng vé để bắt đầu phòng.');return}
    if(preview||seconds===0){notify('Lot chưa mở hoặc đã đóng trả giá.');return}
    const amount=bid+delta
    if(entry!==null&&amount>remaining){notify('Giá vượt hạn mức của vé phiên.');return}
    try{
      setBusy(true)
      const result=await placeAuctionBid(token,activeLot.auction_session_id,{amount_minor:amount})
      setBid(result.amount_minor)
      setLeading(true)
      setFeed([{who:'Bạn',amount:result.amount_minor,time:new Date().toLocaleTimeString('vi-VN',{hour12:false})},...feed].slice(0,8))
      if(seconds<=20){setSeconds(seconds+20);setAnti(true)}
      await refreshRoom()
    }catch(reason){
      notify(reason instanceof Error?reason.message:'Không thể đặt giá.')
    }finally{setBusy(false)}
  }

  const refreshWallet=async()=>{
    if(!token) return
    try{
      const wallet=await getWallet(token)
      setBalance(wallet.balance_minor)
      setPasses(wallet.session_passes)
    }catch{}
  }

  const confirmTicket=async()=>{
    if(!requireAuth()) return
    if(!room) return
    try{
      setBusy(true)
      const joined=await joinAuctionRoom(token,room.room_id)
      if(joined.confirmation_required){
        await confirmAuctionRoomEntryDeposit(token,room.room_id)
      }
      setEntry(ticket)
      setGate(false)
      await refreshWallet()
      notify(ticket===0?'Đã dùng vé miễn phí để vào phòng.':'Đã mở khóa đấu giá trong phiên.')
      await refreshRoom()
    }catch(reason){
      notify(reason instanceof Error?reason.message:'Không thể mở cổng vé.')
    }finally{setBusy(false)}
  }

  const topUp=async()=>{
    if(!requireAuth()) return
    try{
      setBusy(true)
      const wallet=await topUpWallet(token,100000)
      setBalance(wallet.balance_minor)
      setPasses(wallet.session_passes)
      notify('Đã nạp 100.000₫ vào Ví H²H.')
    }catch(reason){
      notify(reason instanceof Error?reason.message:'Không thể nạp ví.')
    }finally{setBusy(false)}
  }

  const requestSellerOnboarding=async()=>{
    if(!requireAuth())return
    try{
      setBusy(true)
      await onboardSeller(token,{seller_name:user?.display_name??'H²H Seller'})
      setListed(true)
      notify('Đã gửi hồ sơ người bán. Tin đăng mở sau khi được kiểm duyệt.')
    }catch(reason){
      const status=(reason as {status?:number}).status
      if(status===409){
        setListed(true)
        notify('Hồ sơ người bán đã có. Tin đăng mở sau khi được kiểm duyệt.')
      }else{
        notify(reason instanceof Error?reason.message:'Không thể gửi hồ sơ người bán.')
      }
    }finally{setBusy(false)}
  }

  const submitCheckout=async(event:React.FormEvent<HTMLFormElement>)=>{
    event.preventDefault()
    if(!requireAuth()) return
    const form=new FormData(event.currentTarget)
    const shipping={
      full_name:String(form.get('Họ và tên')??''),
      phone:String(form.get('Số điện thoại')??''),
      address:String(form.get('Địa chỉ nhận hàng')??''),
    }
    const paymentMethod=method==='COD'?'cod':method==='Ví Hype2Hand'?'wallet':'bank_transfer'
    try{
      setBusy(true)
      if(mode==='box'){
        if(!currentBox) throw new Error('Chưa chọn Blindbox.')
        const sku=currentBox.skus.find(item=>item.label===size)??currentBox.skus[0]
        if(!sku) throw new Error('Hộp chưa có SKU khả dụng.')
        const session=await createBlindboxCart()
        await addBlindboxCartItem(session.cart_id,session.guest_token,{sku_id:sku.id,quantity:1})
        const order=await checkoutBlindbox(token,{cart_id:session.cart_id,guest_token:session.guest_token,shipping_address:shipping,payment_method:paymentMethod})
        if(paymentMethod==='wallet'){
          await payBlindboxWithWallet(token,order.order_id)
        }else if(paymentMethod==='bank_transfer'){
          await simulateBlindboxPayment(token,order.payment_attempt_id,{result:'success'})
        }else{
          await confirmBlindboxCodOrder(token,order.order_id)
        }
      }else if(mode==='used'){
        if(!currentProduct) throw new Error('Chưa chọn sản phẩm.')
        const session=await createBlindboxCart()
        await addShoppingCartItem({cart_id:session.cart_id,guest_token:session.guest_token,product_id:currentProduct.id,quantity:1})
        const order=await checkoutShopping(token,{cart_id:session.cart_id,guest_token:session.guest_token,shipping_address:shipping,payment_method:paymentMethod})
        if(paymentMethod==='wallet'){
          await payShoppingWithWallet(token,order.order_id)
        }else{
          await confirmShoppingOrder(token,order.order_id)
        }
      }else{
        notify('Đơn đấu giá được tạo khi phiên kết thúc và bạn là người thắng.')
      }
      if(token){
        try{
          const wallet=await getWallet(token)
          setBalance(wallet.balance_minor)
          setPasses(wallet.session_passes)
        }catch{}
      }
      setDone(true);setCart(0);go(5)
      notify('Đơn hàng đã được ghi nhận.')
    }catch(reason){
      notify(reason instanceof Error?reason.message:'Không thể tạo đơn hàng.')
    }finally{setBusy(false)}
  }

  return <div className="min-h-screen bg-[#e8e7e2] font-sans text-ink">
    {tools?<div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/15 bg-[#f4f3ef] px-4 py-2">
      <div className="flex items-center gap-2 font-mono text-xs font-semibold tracking-widest"><LayoutGrid size={15}/> H²H / GIAO DIỆN</div>
      <nav aria-label="Điều hướng màn hình" className="flex flex-wrap gap-1">{tabs.map((t,i)=><button key={t} aria-current={i===view?'page':undefined} onClick={()=>go(i)} className={`min-h-11 rounded px-2.5 text-sm ${i===view?'bg-ink text-paper':'hover:bg-sand'}`}>{t}</button>)}</nav>
      <div className="flex gap-1">{[[false,Monitor,'Desktop 1440'],[true,Smartphone,'Mobile 390']].map(([m,Icon,t])=>{const Device=Icon as typeof Monitor;return <button key={String(t)} aria-pressed={mobile===m} onClick={()=>setMobile(Boolean(m))} className={`flex min-h-11 items-center gap-1 rounded px-2 text-sm ${mobile===m?'bg-white shadow-sm':''}`}><Device size={15}/>{String(t)}</button>})}<button aria-label="Ẩn thanh công cụ" onClick={()=>setTools(false)} className="grid size-11 place-items-center"><EyeOff size={17}/></button></div>
    </div>:<button aria-label="Hiện thanh công cụ" onClick={()=>setTools(true)} className="fixed bottom-20 right-3 z-40 grid size-11 place-items-center rounded-full bg-ink text-paper shadow-lg"><Eye size={18}/></button>}
    <div ref={frame} className={`@container relative mx-auto bg-paper ${mobile?'my-4 h-[min(820px,85dvh)] w-full max-w-[390px] overflow-y-auto rounded-[24px] border-[5px] border-ink shadow-2xl':'min-h-screen max-w-[1440px]'}`}>
      <div className="bg-ink px-3 py-2.5 text-center text-xs font-semibold text-paper">✓ Kiểm định & khử khuẩn 100% <span className="mx-2 text-live">·</span> Tặng vé đấu giá khi mua Blindbox <span className="mx-2 text-live">·</span> Escrow 48h</div>
      <header className="sticky top-0 z-20 border-b border-ink/15 bg-paper">
        <div className="mx-auto flex max-w-[1300px] flex-wrap items-center justify-between gap-2 px-4 py-3 @4xl:px-8">
          <button onClick={()=>go(1)} className="min-h-11"><Logo/></button>
          <form className="order-last flex h-11 w-full items-center gap-2 rounded-md bg-sand px-3 @4xl:order-0 @4xl:w-[30%]" onSubmit={e=>{e.preventDefault();setCategory('Tất cả');go(6)}}><Search size={17}/><input aria-label="Tìm sản phẩm" className="w-full bg-transparent text-sm" placeholder="Tìm hộp mù vintage, áo khoác, đồ sưu tầm..." value={query} onChange={e=>setQuery(e.target.value)}/></form>
          <div className="flex items-center gap-1"><button onClick={()=>{if(!token){openAuth('login');return}go(5)}} className="flex min-h-11 items-center gap-2 rounded-md bg-sand px-2 text-left text-sm"><Wallet size={17}/><span className="hidden @md:block"><b>{user?user.display_name:'Ví H²H'}</b><small className="block font-mono text-xs">{money(balance)} · {passes} vé</small></span></button><button aria-label={`Giỏ hàng, ${cart} món`} onClick={()=>buy(mode)} className="flex min-h-11 min-w-11 items-center justify-center gap-1"><ShoppingBag size={19}/>{cart>0&&<span className="text-xs">{cart}</span>}</button>{token?<details data-account-menu className="relative"><summary aria-label="Tài khoản" className="grid size-11 cursor-pointer list-none place-items-center rounded-full border border-ink/15 [&::-webkit-details-marker]:hidden"><UserRound size={17}/></summary><div className="absolute right-0 z-30 mt-2 w-60 rounded-lg border border-ink/15 bg-paper p-1 text-sm shadow-xl"><div className="px-3 py-2"><p className="font-semibold">{user?.display_name??'Tài khoản H²H'}</p><p className="break-all text-xs text-muted">{user?.email||user?.roles.join(', ')}</p></div>{isStaff&&<Link href="/admin" onClick={closeAccountMenu} className="flex min-h-11 items-center rounded px-3 font-semibold hover:bg-sand">Trang quản trị</Link>}<button type="button" onClick={(e)=>{closeAccountMenu(e);go(5)}} className="flex min-h-11 w-full items-center rounded px-3 text-left hover:bg-sand">Ví và đơn hàng</button><button type="button" onClick={(e)=>{closeAccountMenu(e);handleLogout();openAuth('login')}} className="flex min-h-11 w-full items-center rounded px-3 text-left hover:bg-sand">Đổi tài khoản</button><button type="button" onClick={(e)=>{closeAccountMenu(e);handleLogout()}} className="flex min-h-11 w-full items-center rounded px-3 text-left text-rust hover:bg-sand">Đăng xuất</button></div></details>:<button aria-label="Đăng nhập" onClick={()=>openAuth('login')} className="grid size-11 place-items-center rounded-full border border-ink/15"><UserRound size={17}/></button>}</div>
        </div>
        <nav aria-label="Danh mục cửa hàng" className="mx-auto hidden max-w-[1300px] gap-7 px-8 @4xl:flex">{[['Blindbox 2Hand',()=>go(2)],['Sàn đấu giá',()=>go(3)],['Sàn đồ cũ',()=>marketNow()],['Đăng bán C2C',()=>go(5)],['An toàn & Chính sách',()=>go(9)]].map(([label,fn])=><button key={String(label)} onClick={fn as ()=>void} className="min-h-11 text-sm font-semibold hover:text-rust">{String(label)}</button>)}</nav>
      </header>
      <main className="mx-auto max-w-[1300px] px-4 py-6 @4xl:px-8 @4xl:py-9">
        {loading&&<div className={`${card} mb-4 p-4 text-sm text-muted`}>Đang tải dữ liệu sản phẩm…</div>}
        {view===1&&<>
          <section className="grid overflow-hidden rounded-2xl border border-ink/10 bg-sand @4xl:grid-cols-[1fr_1.04fr]">
            <div className="flex flex-col justify-center p-5 @4xl:p-10">
              <div className="mb-5 flex items-center gap-2 font-mono text-xs font-semibold tracking-widest text-rust"><span className="size-2 rounded-full bg-rust"/> SÀN ĐỒ CŨ ĐÃ KIỂM ĐỊNH</div>
              <h1 className="font-display text-[clamp(2.05rem,6cqw,4.35rem)] leading-[1.05] font-extrabold tracking-[-0.055em]">Đập hộp bất ngờ.<br/>Săn đồ độc bản.<br/><span className="text-rust">Mở vòng đời mới.</span></h1>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-muted @4xl:text-base">Đồ cũ có gu, được kiểm định kỹ. Chọn một hộp bí ẩn hoặc săn món độc bản ngay trong phiên đấu giá.</p>
              <div className="mt-6 flex flex-wrap gap-2"><Button primary onClick={()=>go(2)}>Khám phá Blindbox <ArrowRight size={16}/></Button><Button onClick={()=>go(3)}><Gavel size={16}/> Vào phòng đấu giá</Button></div>
              <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 text-sm font-semibold">{['Kiểm định 3 bước','Hoàn cọc 100%','Escrow 48h'].map(t=><span key={t} className="flex items-center gap-1"><ShieldCheck size={15} className="text-verified"/>{t}</span>)}</div>
            </div>
            <div className="relative min-w-0 bg-[#c1a68b]"><Photo src="/h2h-hero.png" alt="Hộp carton niêm phong và áo khoác vintage" ratio="aspect-[1.16] @4xl:aspect-auto @4xl:h-full @4xl:min-h-[450px]"/><span className="absolute top-4 left-4 rounded bg-paper px-3 py-2 font-mono text-xs font-semibold">H²H SELECTS / 01</span><button onClick={()=>go(3)} className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2 rounded-lg bg-ink p-3 text-left text-paper @4xl:right-5 @4xl:bottom-5 @4xl:left-auto @4xl:min-w-72"><span><span className="block font-mono text-xs font-semibold text-live">{activeLot||featuredAuction?.status==='live'?'● ĐANG ĐẤU':'● SẮP DIỄN RA'} · {activeLot?`LOT ${String(activeLot.position).padStart(2,'0')}`:'LOT 01'}</span><b className="mt-1 block text-sm">{activeLot?.title ?? featuredAuction?.title ?? 'Phiên đấu giá H²H'}</b><span className="font-mono text-xs">{money(heroBid)}</span></span><ArrowDownRight size={23} className="text-live"/></button></div>
          </section>
          <section className="mt-4 grid gap-3 @3xl:grid-cols-2" aria-label="Hai trải nghiệm chính">
            <button onClick={()=>go(2)} className="flex items-center justify-between gap-4 rounded-xl bg-rust p-5 text-left text-paper">
              <span><span className="font-mono text-xs font-semibold tracking-widest">BLINDBOX 2HAND · {boxes.length} HỘP</span><b className="mt-1 block font-display text-2xl font-extrabold">Mở hộp bất ngờ, nhận vé đấu giá</b><span className="mt-1 block text-sm text-paper/85">Đồ cũ tuyển chọn · Tỷ lệ công khai · Hoàn tiền lỗi ẩn 7 ngày</span></span>
              <Gift size={38} className="shrink-0"/>
            </button>
            <button onClick={()=>go(3)} className="flex items-center justify-between gap-4 rounded-xl bg-ink p-5 text-left text-paper">
              <span><span className="font-mono text-xs font-semibold tracking-widest text-live">PHÒNG ĐẤU GIÁ · {rooms.length} PHÒNG</span><b className="mt-1 block font-display text-2xl font-extrabold">Săn món độc bản theo từng lô</b><span className="mt-1 block text-sm text-paper/85">Cọc hoàn 100% · Anti-sniping +20s · Kết phiên minh bạch</span></span>
              <Gavel size={38} className="shrink-0 text-live"/>
            </button>
          </section>
          <section className="mt-6 grid grid-cols-2 gap-3 @4xl:grid-cols-4">{cats.map(({name:categoryName,desc,Icon,slug})=><button key={slug} onClick={()=>marketNow(categoryName)} className={`${card} flex items-center gap-3 p-3 text-left hover:border-rust @4xl:p-4`}><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-sand text-rust"><Icon size={21}/></span><span><b className="block text-sm">{categoryName}</b><span className="block text-sm text-muted">{desc}</span></span><ArrowRight size={15} className="ml-auto hidden @4xl:block"/></button>)}</section>
          <section id="blindbox-collection" className="mt-10 scroll-mt-40"><Title eyebrow="01 / MỞ HỘP" title="Blindbox đồ cũ tuyển chọn" desc="Một món bất ngờ, một vé đấu giá. Tất cả đều đã vệ sinh và kiểm định."/>{boxCards}</section>
          <section className="mt-10"><Title eyebrow="02 / SĂN ĐỘC BẢN" title="Phiên đấu giá tuyển chọn"/><div className="grid gap-3 @3xl:grid-cols-2">{auctions.slice(0,2).map((auction,i)=><button key={auction.auction_session_id} onClick={()=>{setSource(Boolean(i));go(3)}} className="rounded-xl bg-ink p-5 text-left text-paper"><span className="font-mono text-xs text-live">{auction.status==='live'?'● ĐANG DIỄN RA':'SẮP LÊN'}</span><h3 className="mt-2 font-display text-xl font-bold">{auction.title}</h3><p className="mt-2 text-sm">Giá hiện tại {money(auction.current_bid_minor ?? auction.starting_bid_minor)} <ArrowRight className="inline" size={16}/></p></button>)}</div></section>
          <section className="mt-10 rounded-xl bg-sand p-5 @4xl:p-7"><Recycle className="mb-3 text-rust"/><h2 className="font-display text-2xl font-extrabold">Một món đồ, nhiều vòng đời.</h2><p className="my-3 text-sm">01 Mua Blindbox → 02 Mở hộp → 03 Đưa món chưa hợp gu lên sàn với nhãn Hype2Hand Curated.</p><Button onClick={()=>go(5)}>Xem cách đăng lại <ArrowRight size={16}/></Button></section>
          {journal}
        </>}
        {view===0&&<><Title eyebrow="H²H / BRAND GUIDE" title="Bộ nhận diện thương hiệu" desc="Logo, màu sắc, kiểu chữ và các cấu phần đặc trưng của Hype2Hand."/><div className="grid gap-3 @3xl:grid-cols-3">{['Nền sáng','Nền tối','Biểu tượng ứng dụng'].map((t,i)=><div key={t} className={`rounded-xl border border-ink/15 p-5 ${i===1?'bg-ink text-paper':'bg-sand'}`}><p className="mb-5 text-sm">{t}</p>{i===2?<Mark large/>:<Logo/>}</div>)}</div><h2 className="mt-8 mb-4 font-display text-2xl font-extrabold">Bảng màu 60 / 30 / 10</h2><div className="grid grid-cols-2 gap-3 @4xl:grid-cols-5">{colors.map(([n,c,g])=><div key={n} className={`${card} overflow-hidden`}><div className="h-16" style={{backgroundColor:c}}/><div className="p-3"><b className="text-sm">{n}</b><p className="font-mono text-sm">{c}</p><p className="text-sm text-muted">{g}</p></div></div>)}</div><div className={`${card} mt-6 space-y-3 p-5`}><p className="text-sm">Tương phản trên nền kem: Navy Slate ≥ 7:1 (AAA); Rust Orange và Verified Emerald ≥ 4,5:1 (AA).</p><p className="font-display text-4xl font-extrabold">Plus Jakarta Sans · Tiêu đề</p><p>Be Vietnam Pro · Nội dung và điều khiển</p><p className="font-mono">JetBrains Mono · 299.000₫ · 03:15</p></div><div className="my-5 flex flex-wrap gap-2">{['✓ Hype2Hand Curated','✓ Verified User Listing','Cond 9/10','Dài 68 × Rộng 56 cm','+20s Anti-sniping','🎁 Free Session Pass'].map((t,i)=><span key={t} className={`${tag} ${i===0?'bg-rust text-paper':i===1?'bg-verified text-paper':i===4?'bg-ink text-live':'bg-sand'}`}>{t}</span>)}</div>{boxCards}<div className={`${card} mt-4 p-5`}><b>Ví Hype2Hand · {money(balance)}</b><p className="mt-2 text-sm">Cọc 50.000₫ → Sức mua 500.000₫</p><meter className="mt-2 w-full" min={0} max={100} value={58}>58%</meter><Button onClick={()=>go(3)}>Xem bảng điều khiển đấu giá</Button></div></>}
        {view===2&&<><div className="mb-6 rounded-xl bg-ink p-6 text-paper"><p className="font-mono text-sm tracking-widest text-live">H²H MARKET / BLINDBOX 2HAND</p><h1 className="mt-2 font-display text-4xl font-extrabold">Blindbox 2Hand</h1><p className="mt-3 text-sm">Chọn một hộp để xem giá và tỷ lệ nhận từng nhóm vật phẩm.</p></div><p className="mb-3 text-sm text-muted">{boxes.length} hộp tuyển chọn</p>{boxCards}</>}
        {view===8&&<><div className="mb-4"><Button onClick={()=>go(2)}>← Xem tất cả Blindbox</Button></div><Title eyebrow="CỬA HÀNG / BLINDBOX 2HAND" title={`H2H Curated ${boxName} Blindbox`}/><div className="grid gap-6 @4xl:grid-cols-2"><div><Photo src={boxGallery[Math.min(photo,boxGallery.length-1)]??samplePhoto} alt={boxName}/>{photoTabs.length>0&&<div className="mt-3 flex flex-wrap gap-2">{photoTabs.map((t,i)=><Button key={t} primary={photo===i} onClick={()=>setPhoto(i)}>{t}</Button>)}</div>}<details className={`${card} mt-3 p-4`}><summary className="min-h-11 cursor-pointer">Thẻ kiểm định & vệ sinh</summary><p className="text-sm">H²H / LÔ 01 · Kiểm tra bề mặt, số đo thực tế, ghi nhận khuyết điểm và vệ sinh trước khi niêm phong. Món bên trong là đồ 2hand đã qua sử dụng, không phải hàng nguyên seal.</p></details></div><div><span className={`${tag} bg-rust text-paper`}>✓ Hype2Hand Curated</span><p className="my-3 font-mono text-4xl font-semibold text-rust">{money(boxPrice)}</p><p className="text-sm">Giá trị tham khảo {money(range[0])} – {money(range[1])} · Còn {stock} hộp</p>{currentBox?.options?.length?<div className="my-4 flex gap-2">{currentBox.options.map(s=><Button key={s} primary={size===s} onClick={()=>setSize(s)}>{s}</Button>)}</div>:null}<div className={`${card} p-4`}><h2 className="font-display font-extrabold">Tỷ lệ trúng vật phẩm</h2><p className="mt-1 text-sm text-muted">Mỗi hộp có một món 2hand khác nhau. Tổng tỷ lệ: 100%.</p>{boxItems.map(([percent,t])=><div key={t} className="flex justify-between gap-3 border-b border-ink/10 py-2 text-sm"><span>{t}</span><b className="font-mono">{percent}%</b></div>)}</div><div className="my-4 rounded-lg bg-[#e4f1e9] p-4 text-sm text-[#145d45]"><Gift className="mb-2" size={18}/><b>+01 Free Session Pass · 0₫ tiền cọc</b><p className="mt-1">Chưa hợp size hoặc gu? Đăng lại lên sàn trong một lần bấm.</p></div><div className="flex flex-wrap gap-2"><Button primary disabled={busy} onClick={()=>buy('box')}>Mua ngay · {money(boxPrice)}</Button><Button disabled={busy} onClick={()=>{void addBoxToCart()}}>Thêm vào giỏ</Button></div><p className="mt-3 text-sm text-muted">Hoàn tiền 100% trong 7 ngày nếu phát hiện lỗi rách hoặc ố không đúng mô tả.</p></div></div></>}
        {view===3&&<><Title eyebrow="C2C / PHÒNG ĐẤU GIÁ" title="Phòng đấu giá tuyển chọn" desc="Đấu giá theo thời gian thực trên thiết bị này · Không video, không chat."/><div className="mb-4 grid grid-cols-3 gap-2 @3xl:grid-cols-6">{(room?.lots??[]).map((lot)=><div key={lot.room_lot_id} className={`rounded-lg p-3 text-sm ${lot.status==='bidding'?'bg-rust text-paper':'bg-sand'}`}><b>Lot #{lot.position}</b><span className="block text-xs">{lot.status==='sold'?`Đã chốt ${money(lot.current_bid_minor??lot.minimum_bid_minor)}`:lot.status==='bidding'?'Đang đấu':'Sắp lên'}</span></div>)}</div><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold text-[#145d45]">● {room?.title ?? 'Phòng đấu giá'} · {room?.status==='live'?'Đang diễn ra':'Sắp mở'}</span><Button primary onClick={()=>setGate(true)}><Ticket size={17}/>{entry===null?'Mở cổng vé':'Quản lý vé phiên'}</Button></div><div className="grid gap-5 @4xl:grid-cols-2"><div><Photo src={activeLot?.image_url ?? imageOf(market[source?1:0]?.image)} alt={activeLot?.title ?? 'Lot đấu giá'}/><div className="my-3 flex flex-wrap gap-2"><Button primary={!source} onClick={()=>setSource(false)}>Nguồn H²H</Button><Button primary={source} onClick={()=>setSource(true)}>Tin người dùng</Button></div><span className={`${tag} ${source?'bg-verified':'bg-rust'} text-paper`}>✓ {source?'Verified User Listing':'Hype2Hand Curated'}</span><h2 className="mt-3 font-display text-2xl font-extrabold">{activeLot?.title ?? 'Chưa có lot đang mở'}</h2><p className="mt-2 text-sm">{activeLot?.description ?? 'Phòng đấu giá sẽ mở khi có lot được duyệt.'}</p>{!source&&<><p className="mt-3 font-mono text-sm">Cond {conditionLabel(activeLot?.condition_code ?? 'used_good')} · Đã kiểm định bởi H²H</p><details className={`${card} mt-3 p-3`}><summary className="min-h-11 cursor-pointer">Chi tiết hao mòn</summary><p className="text-sm">Tình trạng và khuyết điểm được ghi nhận trong hồ sơ kiểm định của lot.</p></details></>}</div><div className="rounded-xl bg-ink p-4 text-paper @4xl:p-6"><div className="flex flex-wrap gap-2"><Button onClick={()=>{setPreview(true);setSeconds(30);setAnti(false)}}>LOT_PREVIEW</Button><Button onClick={()=>{setPreview(false);setSeconds(195);setAnti(false)}}>LOT_BIDDING</Button></div><div className="mt-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm">{preview?'Xem thông số':'Giá dẫn đầu'}</p><p className="font-mono text-3xl font-semibold">{money(bid)}</p><p className="text-sm">{leading?'Bạn đang dẫn đầu':'Người dẫn đầu hiện tại'}</p></div><p className="font-mono text-4xl font-semibold text-live tabular-nums">{String(Math.floor(seconds/60)).padStart(2,'0')}:{String(seconds%60).padStart(2,'0')}</p></div>{anti&&<p role="status" className="mt-2 flex items-center gap-1 text-sm text-live"><Zap size={16}/> Anti-sniping +20s kích hoạt!</p>}<p className="mt-3 text-sm">Bước giá tối thiểu: {money(activeLot?.minimum_bid_minor?Math.round(activeLot.minimum_bid_minor/10):20000)}</p><div className="my-3 flex flex-wrap gap-2">{[20000,50000].map(n=><Button key={n} primary disabled={!canBid} onClick={()=>{void bidNow(n)}}>+{money(n)} → {money(bid+n)}</Button>)}</div><p className="mt-3 text-sm">Không rút lại giá đã đặt. Hệ thống chặn trùng IP/thiết bị và ghi nhận mọi lần trả giá.</p><div className="my-4 rounded-lg bg-white/10 p-3"><b className="text-sm">Hạn mức sức mua</b><p className="mt-2 text-sm">Cọc phiên: {money(entry??0)} · Sức mua: {money(remaining)}</p><p className="text-sm">Khóa khi thắng (10%): {money(leading?Math.round(bid/10):0)}</p><meter className="my-2 w-full" min={0} max={Math.max(1,remaining)} value={leading?bid:0}/><Button disabled={busy} onClick={()=>{void topUp()}}>+ Nạp thêm 100.000₫</Button></div><h3 className="font-display font-bold">Lịch sử trả giá</h3><ul className="my-2 max-h-44 overflow-auto font-mono text-sm">{feed.map((b,i)=><li key={`${b.time}-${i}`} className="flex flex-wrap justify-between gap-1 border-b border-white/15 py-2"><span>{b.time}</span><span>{b.who}</span><b>{money(b.amount)}</b></li>)}</ul><div className="flex flex-wrap gap-2"><Button onClick={()=>buy('auction')}>Xem tất toán</Button><Button disabled={entry===null||leading||room?.status!=='completed'} onClick={async()=>{if(!requireAuth()||!room)return;try{setBusy(true);const result=await refundAuctionRoomEntry(token,room.room_id);await refreshWallet();setRefund(result.refunded_minor||(result.idempotent?(entry??0):0));setEntry(null);go(5);notify(result.idempotent?'Cọc đã được hoàn trước đó.':'Đã hoàn cọc về Ví H²H.')}catch(reason){notify(reason instanceof Error?reason.message:'Không thể hoàn cọc.')}finally{setBusy(false)}}}>Kết phiên · Không thắng</Button></div></div></div></>}
        {view===4&&<><Title eyebrow="THANH TOÁN / BẢO VỆ ĐƠN" title="Thanh toán an toàn" desc="Xác nhận thông tin giao hàng và phương thức thanh toán."/><div className="mb-5 flex flex-wrap gap-2">{([['box','Đơn Blindbox B2C'],['auction','Đơn thắng đấu giá'],['used','Đơn đồ cũ']] as const).map(([m,t])=><Button key={m} primary={mode===m} onClick={()=>setMode(m)}>{t}</Button>)}</div><form className="grid gap-5 @4xl:grid-cols-[1fr_.65fr]" onSubmit={submitCheckout}><div className={`${card} space-y-4 p-5`}><h2 className="font-display text-xl font-extrabold">Thông tin giao hàng</h2>{[['Họ và tên','text'],['Số điện thoại','tel'],['Địa chỉ nhận hàng','text']].map(([t,type])=><label key={t} className="block text-sm font-semibold">{t}<input required name={t} type={type} className="mt-1 block min-h-11 w-full rounded border border-ink/25 px-3 font-normal" placeholder={t}/></label>)}<fieldset><legend className="mb-2 font-display font-bold">Phương thức thanh toán</legend>{['Ví Hype2Hand','VietQR','MoMo / ZaloPay','Thẻ tín dụng / ghi nợ','Mua trước trả sau (BNPL)','COD'].map(t=><label key={t} className="flex min-h-11 items-center gap-2 text-sm"><input type="radio" name="method" checked={method===t} onChange={()=>setMethod(t)}/>{t}</label>)}</fieldset></div><div className={`${card} h-fit space-y-3 bg-sand p-5`}><h2 className="font-display text-xl font-extrabold">Tóm tắt đơn hàng</h2><p className="text-sm">{mode==='box'?`${boxName}${size?' · '+size:''}`:mode==='auction'?(activeLot?.title??'Lot đấu giá'):name}</p><p className="font-mono text-sm">{money(lotTotal)} + 25.000₫ vận chuyển</p>{mode==='auction'&&<p className="text-sm">Khấu trừ cọc 10%: −{money(locked)}. Thanh toán 90% còn lại trong 24 giờ để không mất cọc đã khóa.</p>}<div className="rounded-lg bg-[#e4f1e9] p-3 text-sm text-[#145d45]"><ShieldCheck size={20}/><b>Escrow 48h & cọc hai đầu</b><p className="mt-1">Tiền được giữ 48 giờ sau khi nhận hàng để đối chiếu tình trạng và số đo. Khi giải ngân, phí sàn 5%–8%.</p></div><p className="font-mono text-2xl font-semibold">{money(total)}</p><Button primary type="submit" disabled={busy}>Xác nhận đơn hàng <ArrowRight size={16}/></Button></div></form><TrustAndPolicies/></>}
        {view===5&&<> {user&&<div className={`${card} mb-4 flex flex-wrap items-center justify-between gap-3 p-4`}><div><p className="font-mono text-xs font-semibold tracking-widest text-rust">TÀI KHOẢN H²H</p><p className="mt-1 font-display text-lg font-extrabold">{user.display_name}</p><p className="text-sm text-muted">{user.email||'Đã đăng nhập'} · {user.roles.join(', ')}</p></div><div className="flex flex-wrap gap-2">{isStaff&&<Link href="/admin" className="inline-flex min-h-11 items-center rounded-md bg-ink px-4 text-sm font-semibold text-paper">Trang quản trị</Link>}<Button onClick={handleLogout}>Đăng xuất</Button></div></div>}<Title eyebrow="SAU MUA / VÍ H²H" title={done?'Đặt hàng thành công':'Ví và vòng đời món đồ'} desc={done?'Đơn hàng đã được ghi nhận và sẽ được xử lý.':'Quản lý vé, hoàn cọc và đăng lại món đồ.'}/><div className="grid gap-4 @3xl:grid-cols-2"><div className="rounded-xl bg-ink p-5 text-paper"><Wallet className="mb-3 text-live"/><b>Ví Hype2Hand</b><p className="my-3 font-mono text-4xl">{money(balance)}</p><p className="text-sm">{passes} vé miễn phí · {done&&mode==='box'?'+01 Free Session Pass đã kích hoạt':'Số dư khả dụng'}</p></div><div className={`${card} p-5`}><ShieldCheck className="mb-3 text-verified"/><b>{refund?`Đã hoàn 100% tiền cọc (${money(refund)}) về Ví Hype2Hand`:'Hoàn cọc khi không thắng'}</b><p className="my-3 text-sm">{refund?'Bạn có thể dùng số dư để mua Blindbox hoặc rút về ngân hàng.':'Vào phòng đấu giá, đặt cọc và chọn kết phiên không thắng để xem hoàn cọc.'}</p><div className="flex flex-wrap gap-2"><Button onClick={()=>go(2)}>Dùng mua Blindbox</Button><Button disabled={!refund||balance<refund} onClick={async()=>{if(!requireAuth())return;try{const wallet=await withdrawWallet(token,refund);setBalance(wallet.balance_minor);setRefund(0);notify('Đã rút tiền hoàn cọc, phí 0₫.')}catch(reason){notify(reason instanceof Error?reason.message:'Không thể rút tiền.')}}}>Rút về ngân hàng · 0₫ phí</Button></div></div></div><div className={`${card} mt-5 p-5`}><h2 className="font-display text-xl font-extrabold">Lịch sử mở hộp B2C</h2><p className="my-3 text-sm">Món gần nhất · {market[0]?.title ?? 'Đồ cũ'} · Cond {market[0]?.condition ?? '9/10'}</p><Button primary disabled={listed||busy} onClick={()=>{void requestSellerOnboarding()}}>{listed?<Check size={17}/>:<Plus size={17}/>} {listed?'Hồ sơ người bán đã gửi':'Đăng bán món này'}</Button><p className="mt-3 text-sm text-rust">✓ Hype2Hand Curated</p></div></>}
        {view===6&&<><div className="mb-6 rounded-xl bg-ink p-6 text-paper"><p className="font-mono text-sm tracking-widest text-live">H²H MARKET / MUA BÁN ĐỒ CŨ</p><h1 className="mt-2 font-display text-4xl font-extrabold">Tìm món đồ tiếp theo.</h1><p className="mt-3 text-sm">Mua trực tiếp từ cộng đồng, xem rõ tình trạng trước khi chọn.</p></div><div className="mb-5 flex flex-wrap items-center gap-2">{['Tất cả',...categories.map(c=>c.name)].map(c=><Button key={c} primary={category===c} onClick={()=>setCategory(c)}>{c}</Button>)}<label className="ml-auto flex items-center gap-2 text-sm">Sắp xếp <select className="min-h-11 rounded border border-ink/20 px-2" value={sort} onChange={e=>setSort(e.target.value)}>{['Mới nhất','Giá thấp đến cao','Giá cao đến thấp'].map(t=><option key={t}>{t}</option>)}</select></label></div><p className="mb-3 text-sm text-muted">{grid.length} sản phẩm {query&&`cho “${query}”`}</p><div className="grid grid-cols-2 gap-3 @4xl:grid-cols-5">{grid.map(({p,i})=><button key={p.id} onClick={()=>{setProduct(i);go(7)}} className={`${card} overflow-hidden text-left hover:border-rust`}><Photo src={p.image} alt={p.title}/><div className="p-3"><span className={`${tag} bg-sand`}>Cond {p.condition}</span><h2 className="mt-2 font-display font-bold">{p.title}</h2><p className="mt-2 font-mono text-sm font-semibold text-rust">{money(p.price)}</p><p className="mt-1 text-sm text-muted">{p.group}</p></div></button>)}</div>{!grid.length&&<Button onClick={()=>{setQuery('');setCategory('Tất cả')}}>Xóa bộ lọc</Button>}</>}
        {view===7&&<><div className="mb-4"><Button onClick={()=>go(6)}>← Quay về sàn đồ cũ</Button></div><div className="grid gap-6 @4xl:grid-cols-2"><Photo src={imageOf(currentProduct?.image)} alt={name}/><div><Title eyebrow={`SÀN ĐỒ CŨ / ${(currentProduct?.group??'ĐỒ CŨ').toLocaleUpperCase('vi')}`} title={name}/><span className={`${tag} bg-verified text-paper`}>✓ Đã kiểm định</span><p className="my-4 font-mono text-4xl font-semibold text-rust">{money(usedPrice)}</p><p className="text-sm">Tình trạng: {currentProduct?.condition ?? '9/10'} · Còn 1 món · {currentProduct?.seller ?? 'H2H Seller'}</p><div className={`${card} my-5 p-4`}><h2 className="font-display font-bold">Thông tin món đồ</h2><p className="mt-2 text-sm">{currentProduct?.description}</p>{currentProduct?.defects&&<p className="mt-2 text-sm text-muted">Khuyết điểm: {currentProduct.defects}</p>}</div><div className={`${card} my-5 p-4`}><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display font-bold">Đánh giá người mua</h2><span className="font-mono text-sm">{reviews?.count?`${reviews.average.toFixed(1)} ★ · ${reviews.count} đánh giá`:'Chưa có đánh giá'}</span></div>{reviews&&reviews.count>0&&<div className="mt-3 space-y-1">{([5,4,3,2,1] as const).map(star=>{const n=reviews.star_counts[String(star)]??0;const pct=reviews.count?Math.round(n/reviews.count*100):0;return <div key={star} className="flex items-center gap-2 text-xs"><span className="w-8 font-mono">{star}★</span><div className="h-2 flex-1 rounded bg-sand"><div className="h-2 rounded bg-rust" style={{width:`${pct}%`}}/></div><span className="w-8 text-right font-mono text-muted">{n}</span></div>})}</div>}<ul className="mt-4 space-y-3">{reviews?.items.map(review=><li key={review.id} className="rounded-lg bg-sand p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-1"><b>{review.buyer_name}</b><span className="font-mono text-xs text-rust">{'★'.repeat(review.stars)}</span></div><p className="mt-1 leading-relaxed">{review.comment}</p><time className="mt-1 block font-mono text-xs text-muted" dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString('vi-VN')}</time></li>)}</ul>{reviews&&!reviews.items.length&&<p className="mt-3 text-sm text-muted">Chưa có đánh giá. Người đã mua có thể chia sẻ cảm nhận đầu tiên.</p>}<div className="mt-4 border-t border-ink/10 pt-3"><p className="text-sm font-semibold">Viết đánh giá</p><div className="my-2 flex gap-1" role="radiogroup" aria-label="Số sao">{([1,2,3,4,5] as const).map(star=><button key={star} type="button" role="radio" aria-checked={reviewStars===star} aria-label={`${star} sao`} onClick={()=>setReviewStars(star)} className={`grid size-11 place-items-center text-xl ${star<=reviewStars?'text-rust':'text-ink/25'}`}>★</button>)}</div><textarea value={reviewComment} onChange={e=>setReviewComment(e.target.value)} rows={3} maxLength={4000} className="block w-full rounded border border-ink/25 px-3 py-2 text-sm" placeholder="Tình trạng thực tế, đóng gói, trải nghiệm giao hàng…"/><div className="mt-2 flex flex-wrap items-center gap-2"><Button primary disabled={reviewBusy} onClick={()=>{void submitReview()}}>{reviewBusy?'Đang gửi…':'Gửi đánh giá'}</Button><span className="text-xs text-muted">Chỉ người đã mua sản phẩm mới đánh giá được.</span></div>{reviewError&&<p role="alert" className="mt-2 text-sm text-rust">{reviewError}</p>}</div></div><div className="flex flex-wrap gap-2"><Button primary disabled={busy} onClick={()=>buy('used')}>Mua ngay <ArrowRight size={16}/></Button><Button disabled={busy} onClick={()=>{void addUsedToCart()}}>Thêm vào giỏ</Button></div></div></div></>}
        {view===9&&<><Title eyebrow="PART 3.3 / AN TOÀN & CHÍNH SÁCH" title="An toàn giao dịch & chính sách thông tin" desc="Quy trình thanh toán điện tử, biện pháp bảo vệ dữ liệu và bộ chính sách thông tin áp dụng cho Blindbox, sàn đồ cũ và phòng đấu giá."/><div className="mb-6 grid gap-3 @3xl:grid-cols-3">{[['Thanh toán điện tử','Ví H²H, VietQR, MoMo / ZaloPay, thẻ, BNPL và COD; Escrow 48 giờ.','ShieldCheck'],['Bảo vệ dữ liệu & tài khoản','TLS, AES-256, token hóa thẻ, OTP / 3D Secure, MFA và nhật ký kiểm toán.','Wallet'],['Đổi trả & tranh chấp','Báo lỗi ẩn trong 48 giờ; Blindbox lỗi ẩn 7 ngày; phản hồi trong 24 giờ.','Recycle']].map(([title,desc,Icon])=>{const Feature=Icon==='ShieldCheck'?ShieldCheck:Icon==='Wallet'?Wallet:Recycle;return <div key={title} className={`${card} p-4`}><Feature className="mb-2 text-rust" size={22}/><b className="font-display">{title}</b><p className="mt-1 text-sm text-muted">{desc}</p></div>})}</div><TrustAndPolicies/></>}
      </main>
      <footer className="mt-6 bg-ink px-5 py-8 text-paper @4xl:px-12"><Logo/><div className="mt-4 flex flex-wrap gap-4 text-sm"><Link className="inline-flex min-h-11 items-center underline" href="/">Trang cửa hàng</Link><button onClick={()=>go(9)} className="inline-flex min-h-11 items-center underline">An toàn & Chính sách</button><Link className="inline-flex min-h-11 items-center underline" href="/admin">Quản trị</Link><span className="inline-flex min-h-11 items-center">Hype2Hand · Đồ cũ, vòng đời mới</span></div></footer>
      <nav aria-label="Điều hướng di động" className="sticky bottom-0 z-20 grid grid-cols-5 border-t border-ink/15 bg-paper @4xl:hidden">{footNav.map(([t,I,f],i)=><button key={t} aria-current={([1,2,3,6,5][i]===view)?'page':undefined} onClick={f} className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-xs ${[1,2,3,6,5][i]===view?'text-rust':'text-ink'}`}><I size={19}/>{t}</button>)}</nav>
      {notice&&<div role="status" className="sticky bottom-16 z-30 mx-3 flex items-center justify-between gap-2 rounded-lg bg-ink px-3 text-sm text-paper shadow-xl">{notice}<button aria-label="Đóng thông báo" onClick={()=>setNotice('')} className="grid size-11 shrink-0 place-items-center"><X size={17}/></button></div>}
    </div>
    <dialog ref={dialog} aria-labelledby="entry-title" onClose={()=>setGate(false)} className={`m-auto w-[calc(100%-24px)] max-w-md rounded-xl bg-paper p-5 text-ink shadow-2xl backdrop:bg-black/50 ${mobile?'!mt-auto !mb-2 max-w-[380px]':''}`}><div className="flex justify-between gap-2"><h2 id="entry-title" className="font-display text-2xl font-extrabold">Cổng vé vào phòng</h2><button aria-label="Đóng cổng vé" onClick={()=>setGate(false)} className="grid size-11 shrink-0 place-items-center"><X size={20}/></button></div><p className="mb-4 text-sm">Một vé mở khóa cả phiên. Cọc được hoàn nếu không thắng món nào.</p><fieldset className="space-y-2"><legend className="sr-only">Chọn loại vé</legend>{Array.from(new Set([0,roomDeposit])).map(v=><label key={v} className={`${card} flex min-h-12 items-center gap-3 p-3 text-sm`}><input type="radio" name="ticket" checked={ticket===v} onChange={()=>setTicket(v)} disabled={v===0&&(passes===0||entry!==null)}/><span>{v===0?`Free Session Pass · 0₫ · Còn ${passes} vé`:`Cọc ${money(v)} · Sức mua ${money(v*10)}`}</span></label>)}</fieldset><div className="mt-4"><Button primary disabled={busy||(ticket===0?(passes===0||entry!==null):entry!==null||balance<ticket)} onClick={()=>{void confirmTicket()}}>Xác nhận vé <ChevronDown size={15}/></Button></div></dialog>
  </div>
}
