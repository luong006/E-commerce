'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import {
  adjustShopInventory,
  createShopShipment,
  listModerationListings,
  listShopInventory,
  listShopOrders,
  reviewModerationListing,
} from '@/lib/api'
import { useAuth } from '@/lib/auth'
import type {
  ModerationDecision,
  ModerationListingItem,
  ShopInventoryItem,
  ShopOrderItem,
} from '@/lib/types'

const money = (value: number) => `${new Intl.NumberFormat('vi-VN').format(value)}₫`

const ORDER_STATUS_LABELS: Record<string, string> = {
  awaiting_payment: 'Chờ thanh toán',
  paid: 'Đã thanh toán',
  confirmed: 'Đã xác nhận',
  processing: 'Đang xử lý',
  ready_to_ship: 'Chờ giao',
  shipped: 'Đang giao',
  delivered: 'Đã giao',
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
}

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  paid: 'Đã trả',
  unpaid: 'Chưa trả',
  pending: 'Đang chờ',
  due_on_delivery: 'Trả khi nhận',
  refunded: 'Đã hoàn',
}

const CONDITION_LABELS: Record<string, string> = {
  new: 'Mới',
  like_new: 'Như mới',
  used_good: 'Đã dùng – tốt',
  used_fair: 'Đã dùng – khá',
  used_poor: 'Đã dùng – kém',
}

const orderStatus = (value: string) => ORDER_STATUS_LABELS[value] ?? value
const paymentStatus = (value: string) => PAYMENT_STATUS_LABELS[value] ?? value
const conditionLabel = (value: string) => CONDITION_LABELS[value] ?? value

export default function AdminPage() {
  const { token, user, ready, openAuth, logout } = useAuth()
  const roles = user?.roles ?? []
  const canShop = roles.includes('ADMIN') || roles.includes('SHOP_OPERATOR')
  const canModerate = roles.includes('ADMIN') || roles.includes('MODERATOR')
  const canAny = canShop || canModerate

  const [tab, setTab] = useState<'orders' | 'listings' | 'inventory'>('orders')
  const [orders, setOrders] = useState<ShopOrderItem[]>([])
  const [inventory, setInventory] = useState<ShopInventoryItem[]>([])
  const [listings, setListings] = useState<ModerationListingItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [orderId, setOrderId] = useState('')
  const [carrier, setCarrier] = useState('GHN')
  const [tracking, setTracking] = useState('')
  const [skuId, setSkuId] = useState('')
  const [delta, setDelta] = useState('')
  const [reason, setReason] = useState('Kiểm kê kho')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    if (!token || !canAny) return
    setLoading(true)
    setError('')
    try {
      if (canShop) {
        const [orderData, inventoryData] = await Promise.all([
          listShopOrders(token),
          listShopInventory(token),
        ])
        setOrders(orderData.items)
        setInventory(inventoryData.items)
      }
      if (canModerate) {
        const listingData = await listModerationListings(token)
        setListings(listingData.items)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tải được dữ liệu quản trị.')
    } finally {
      setLoading(false)
    }
  }, [token, canAny, canShop, canModerate])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (!ready || !user) return
    setTab(canShop ? 'orders' : 'listings')
  }, [ready, user, canShop])

  const shipOrder = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!token || !orderId || !tracking.trim()) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await createShopShipment(token, orderId, {
        carrier_code: carrier,
        tracking_number: tracking.trim(),
      })
      setNotice(`Đã tạo vận đơn ${result.tracking_number} (${result.status}).`)
      setTracking('')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không tạo được vận đơn.')
    } finally {
      setBusy(false)
    }
  }

  const adjustStock = async (event: React.FormEvent) => {
    event.preventDefault()
    const quantity = Number(delta)
    if (!token || !skuId || !Number.isFinite(quantity) || quantity === 0) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await adjustShopInventory(token, skuId, {
        quantity_delta: quantity,
        reason,
      })
      setNotice(`Đã cập nhật tồn kho: còn ${result.on_hand_qty}, khả dụng ${result.available_qty}.`)
      setDelta('')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không cập nhật được tồn kho.')
    } finally {
      setBusy(false)
    }
  }

  const reviewListing = async (listingId: string, decision: ModerationDecision) => {
    if (!token) return
    const reasons: Record<ModerationDecision, string> = {
      approved: 'Duyệt từ trang quản trị',
      changes_requested: 'Cần bổ sung mô tả và ảnh',
      rejected: 'Không đáp ứng chính sách đăng bán',
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await reviewModerationListing(token, listingId, {
        decision,
        reason: reasons[decision],
      })
      setNotice('Đã cập nhật trạng thái tin đăng.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không duyệt được tin đăng.')
    } finally {
      setBusy(false)
    }
  }

  if (!ready) {
    return <main className="mx-auto max-w-5xl px-5 py-16">Đang kiểm tra đăng nhập…</main>
  }

  if (!token || !user) {
    return (
      <main className="mx-auto max-w-md px-5 py-16">
        <p className="font-mono text-sm font-semibold tracking-widest text-rust">H²H / QUẢN TRỊ</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold">Trang quản trị</h1>
        <p className="mt-2 text-sm text-muted">
          Đăng nhập bằng tài khoản quản trị để xem đơn hàng, tồn kho và duyệt tin đăng.
        </p>
        <button
          onClick={() => openAuth('login')}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-rust px-5 py-2 text-sm font-semibold text-paper"
        >
          Đăng nhập
        </button>
        <p className="mt-6 text-sm text-muted">
          <Link href="/" className="underline">← Về cửa hàng</Link>
        </p>
      </main>
    )
  }

  if (!canAny) {
    return (
      <main className="mx-auto max-w-md px-5 py-16">
        <p className="font-mono text-sm font-semibold tracking-widest text-rust">H²H / QUẢN TRỊ</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold">Không có quyền truy cập</h1>
        <p className="mt-2 text-sm text-muted">
          Tài khoản {user.display_name} không có quyền quản trị. Cần vai trò ADMIN, SHOP_OPERATOR hoặc MODERATOR.
        </p>
        <div className="mt-5 flex gap-2">
          <button onClick={() => { void logout() }} className="min-h-11 rounded-md border border-ink/20 px-4 text-sm font-semibold">
            Đăng xuất
          </button>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-md bg-rust px-4 text-sm font-semibold text-paper">
            Về cửa hàng
          </Link>
        </div>
      </main>
    )
  }

  const tabs: Array<['orders' | 'listings' | 'inventory', string]> = []
  if (canShop) tabs.push(['orders', 'Đơn hàng'])
  if (canModerate) tabs.push(['listings', 'Duyệt tin đăng'])
  if (canShop) tabs.push(['inventory', 'Tồn kho'])

  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-sm font-semibold tracking-widest text-rust">H²H / QUẢN TRỊ</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold">Bảng điều khiển</h1>
          <p className="mt-1 text-sm text-muted">
            {user.display_name} · {roles.join(', ')}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { void load() }} disabled={loading} className="min-h-11 rounded-md border border-ink/20 px-4 text-sm font-semibold disabled:opacity-50">
            {loading ? 'Đang tải…' : 'Tải lại'}
          </button>
          <button onClick={() => { void logout() }} className="min-h-11 rounded-md border border-ink/20 px-4 text-sm font-semibold">
            Đăng xuất
          </button>
          <Link href="/" className="inline-flex min-h-11 items-center rounded-md bg-rust px-4 text-sm font-semibold text-paper">
            Về cửa hàng
          </Link>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {canShop && <div className="rounded-xl border border-ink/15 bg-paper p-4"><p className="text-sm text-muted">Đơn hàng</p><p className="font-mono text-2xl font-semibold">{orders.length}</p></div>}
        {canModerate && <div className="rounded-xl border border-ink/15 bg-paper p-4"><p className="text-sm text-muted">Tin chờ duyệt</p><p className="font-mono text-2xl font-semibold">{listings.length}</p></div>}
        {canShop && <div className="rounded-xl border border-ink/15 bg-paper p-4"><p className="text-sm text-muted">SKU đang quản lý</p><p className="font-mono text-2xl font-semibold">{inventory.length}</p></div>}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`min-h-11 rounded-md px-4 text-sm font-semibold ${tab === key ? 'bg-ink text-paper' : 'border border-ink/20'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p className="mt-4 rounded-lg bg-[#e4f1e9] p-3 text-sm text-[#145d45]">{notice}</p>}

      {tab === 'orders' && canShop && (
        <section className="mt-5">
          <form onSubmit={shipOrder} className="flex flex-wrap items-end gap-2 rounded-xl border border-ink/15 bg-paper p-4">
            <label className="text-sm font-semibold">Đơn hàng
              <select value={orderId} onChange={(event) => setOrderId(event.target.value)} className="mt-1 block min-h-11 rounded border border-ink/25 px-2 font-normal">
                <option value="">Chọn đơn</option>
                {orders.filter((order) => ['paid', 'processing'].includes(order.status)).map((order) => (
                  <option key={order.id} value={order.id}>{order.order_number} · {money(order.total_minor)}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-semibold">Hãng vận chuyển
              <input value={carrier} onChange={(event) => setCarrier(event.target.value)} className="mt-1 block min-h-11 w-32 rounded border border-ink/25 px-2 font-normal" />
            </label>
            <label className="text-sm font-semibold">Mã vận đơn
              <input value={tracking} onChange={(event) => setTracking(event.target.value)} className="mt-1 block min-h-11 w-44 rounded border border-ink/25 px-2 font-normal" />
            </label>
            <button disabled={busy || !orderId || !tracking.trim()} className="min-h-11 rounded-md bg-rust px-4 text-sm font-semibold text-paper disabled:opacity-50">
              Tạo vận đơn
            </button>
          </form>
          <div className="mt-4 overflow-x-auto rounded-xl border border-ink/15">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-sand"><tr><th className="p-3">Mã đơn</th><th className="p-3">Trạng thái</th><th className="p-3">Thanh toán</th><th className="p-3">Tổng</th></tr></thead>
              <tbody>{orders.map((order) => <tr key={order.id} className="border-t border-ink/10"><td className="p-3 font-mono">{order.order_number}</td><td className="p-3">{orderStatus(order.status)}</td><td className="p-3">{paymentStatus(order.payment_status)}</td><td className="p-3 font-mono">{money(order.total_minor)}</td></tr>)}</tbody>
            </table>
            {!orders.length && <p className="p-4 text-sm text-muted">Chưa có đơn hàng.</p>}
          </div>
        </section>
      )}

      {tab === 'listings' && canModerate && (
        <section className="mt-5 space-y-3">
          {!listings.length && <p className="rounded-xl border border-ink/15 bg-paper p-4 text-sm text-muted">Không có tin đăng chờ duyệt.</p>}
          {listings.map((listing) => (
            <article key={listing.id} className="rounded-xl border border-ink/15 bg-paper p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold">{listing.title}</h2>
                  <p className="mt-1 text-sm text-muted">Tình trạng: {conditionLabel(listing.condition_code)}</p>
                  <p className="mt-2 max-w-2xl text-sm">{listing.description}</p>
                  {listing.defects_disclosure && <p className="mt-1 text-sm text-muted">Khuyết điểm: {listing.defects_disclosure}</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button disabled={busy} onClick={() => { void reviewListing(listing.id, 'approved') }} className="min-h-11 rounded-md bg-verified px-3 text-sm font-semibold text-paper disabled:opacity-50">Duyệt</button>
                  <button disabled={busy} onClick={() => { void reviewListing(listing.id, 'changes_requested') }} className="min-h-11 rounded-md border border-ink/20 px-3 text-sm font-semibold disabled:opacity-50">Yêu cầu sửa</button>
                  <button disabled={busy} onClick={() => { void reviewListing(listing.id, 'rejected') }} className="min-h-11 rounded-md border border-rust px-3 text-sm font-semibold text-rust disabled:opacity-50">Từ chối</button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'inventory' && canShop && (
        <section className="mt-5">
          <form onSubmit={adjustStock} className="flex flex-wrap items-end gap-2 rounded-xl border border-ink/15 bg-paper p-4">
            <label className="text-sm font-semibold">SKU
              <select value={skuId} onChange={(event) => setSkuId(event.target.value)} className="mt-1 block min-h-11 rounded border border-ink/25 px-2 font-normal">
                <option value="">Chọn SKU</option>
                {inventory.map((sku) => <option key={sku.sku_id} value={sku.sku_id}>{sku.sku_code} · khả dụng {sku.available_qty}</option>)}
              </select>
            </label>
            <label className="text-sm font-semibold">Thay đổi
              <input value={delta} onChange={(event) => setDelta(event.target.value)} inputMode="numeric" placeholder="+5 hoặc -2" className="mt-1 block min-h-11 w-32 rounded border border-ink/25 px-2 font-normal" />
            </label>
            <label className="text-sm font-semibold">Lý do
              <input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 block min-h-11 w-52 rounded border border-ink/25 px-2 font-normal" />
            </label>
            <button disabled={busy || !skuId || !delta || !reason.trim()} className="min-h-11 rounded-md bg-rust px-4 text-sm font-semibold text-paper disabled:opacity-50">
              Cập nhật tồn kho
            </button>
          </form>
          <div className="mt-4 overflow-x-auto rounded-xl border border-ink/15">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-sand"><tr><th className="p-3">SKU</th><th className="p-3">Trạng thái</th><th className="p-3">Trên kho</th><th className="p-3">Đã giữ</th><th className="p-3">Khả dụng</th></tr></thead>
              <tbody>{inventory.map((sku) => <tr key={sku.sku_id} className="border-t border-ink/10"><td className="p-3 font-mono">{sku.sku_code}</td><td className="p-3">{sku.status}</td><td className="p-3">{sku.on_hand_qty}</td><td className="p-3">{sku.reserved_qty}</td><td className="p-3">{sku.available_qty}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  )
}
