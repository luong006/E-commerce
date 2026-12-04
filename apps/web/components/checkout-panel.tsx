"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";

export type CheckoutPaymentMethod = "cod" | "bank_transfer";

export interface CheckoutAddress extends Record<string, unknown> {
  full_name: string;
  phone: string;
  line1: string;
  ward: string;
  district: string;
  city: string;
  country: string;
}

export interface CheckoutOrderSummary {
  order_number: string;
  subtotal_minor?: number;
  shipping_minor?: number;
  total_minor: number;
  payment_status: string;
  payment_method?: CheckoutPaymentMethod;
  paymentMethod?: CheckoutPaymentMethod;
}

interface CheckoutPanelProps {
  isAuthenticated: boolean;
  userName: string;
  subtotalMinor: number;
  shippingMinor: number;
  loading: boolean;
  result?: CheckoutOrderSummary | null;
  confirmed?: boolean;
  onLogin: () => void;
  onSubmit: (address: CheckoutAddress, method: CheckoutPaymentMethod) => void | Promise<void>;
  onConfirm?: () => void | Promise<void>;
  onBack?: () => void;
  onContinue?: () => void;
  continueLabel?: string;
  guestDescription: string;
  children?: ReactNode;
}

export function CheckoutPanel({
  isAuthenticated,
  userName,
  subtotalMinor,
  shippingMinor,
  loading,
  result = null,
  confirmed = false,
  onLogin,
  onSubmit,
  onConfirm,
  onBack,
  onContinue,
  continueLabel = "Tiếp tục mua sắm",
  guestDescription,
  children,
}: CheckoutPanelProps) {
  const [name, setName] = useState(userName);
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [ward, setWard] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [method, setMethod] = useState<CheckoutPaymentMethod>("cod");

  const activeMethod = result?.payment_method ?? result?.paymentMethod ?? method;
  const totalMinor = result?.total_minor ?? subtotalMinor + shippingMinor;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void onSubmit({
      full_name: name.trim() || userName,
      phone: phone.trim(),
      line1: line1.trim(),
      ward: ward.trim(),
      district: district.trim(),
      city: city.trim(),
      country: "VN",
    }, method);
  }

  if (result) {
    const dueOnDelivery = result.payment_status === "due_on_delivery";
    return (
      <section className="shared-checkout shared-checkout-result" aria-live="polite">
        <div className="shared-checkout-order">
          <span className="h2h-eyebrow">MÃ ĐƠN HÀNG</span>
          <strong>{result.order_number}</strong>
          <span>{formatPaymentStatus(result.payment_status)}</span>
          <div><span>Phương thức</span><b>{activeMethod === "bank_transfer" ? "Chuyển khoản QR (demo)" : "COD · thu khi giao"}</b></div>
          {result.subtotal_minor !== undefined ? <div><span>Tạm tính</span><b>{formatVnd(result.subtotal_minor)}</b></div> : null}
          {result.shipping_minor !== undefined ? <div><span>Vận chuyển</span><b>{result.shipping_minor === 0 ? "Miễn phí" : formatVnd(result.shipping_minor)}</b></div> : null}
          <div><span>Tổng đơn</span><b>{formatVnd(totalMinor)}</b></div>
        </div>

        {confirmed ? (
          <div className="shared-checkout-confirmation">
            <p>
              {dueOnDelivery
                ? "Đơn COD đã được xác nhận. Tiền sẽ được thu khi giao hàng; hiện chưa ghi nhận là đã thanh toán."
                : result.payment_status === "paid"
                  ? "Đã ghi nhận trạng thái thanh toán demo. Đây không phải xác minh giao dịch ngân hàng hoặc xác nhận đã nhận tiền."
                  : "Trạng thái đơn đã được cập nhật."}
            </p>
            {children}
            {onContinue ? <button type="button" className="h2h-btn h2h-btn-outline h2h-btn-full" onClick={onContinue}>{continueLabel}</button> : null}
          </div>
        ) : (
          <div className="shared-checkout-payment-result">
            {activeMethod === "bank_transfer" ? (
              <>
                <span className="h2h-eyebrow">MÃ QR MINH HỌA</span>
                <Image src="/images/h2h-payment-qr.png" alt="Mã QR minh họa, không dùng để chuyển tiền thật" width={300} height={300} sizes="250px" />
                <p>Không chuyển tiền thật qua mã này. Thao tác xác nhận bên dưới chỉ mô phỏng trạng thái, không đối soát với ngân hàng.</p>
              </>
            ) : (
              <p>Đơn sẽ ghi nhận số tiền cần thu khi giao hàng. Xác nhận COD không đánh dấu đã thu tiền.</p>
            )}
            {onConfirm ? (
              <button type="button" className="h2h-btn h2h-btn-obsidian h2h-btn-full" disabled={loading} onClick={() => void onConfirm()}>
                {loading ? "Đang cập nhật đơn..." : activeMethod === "bank_transfer" ? "Xác nhận mô phỏng chuyển khoản" : "Xác nhận đặt hàng COD"}
              </button>
            ) : null}
            {onBack ? <button type="button" className="h2h-text-action" onClick={onBack}>Quay lại giỏ hàng</button> : null}
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="shared-checkout">
      <div className="shared-checkout-summary" aria-label="Tóm tắt thanh toán">
        <div><span>Tạm tính</span><b>{formatVnd(subtotalMinor)}</b></div>
        <div><span>Phí vận chuyển</span><b>{shippingMinor === 0 ? "Miễn phí" : formatVnd(shippingMinor)}</b></div>
        <div className="shared-checkout-total"><strong>Tổng cộng</strong><strong>{formatVnd(subtotalMinor + shippingMinor)}</strong></div>
      </div>

      {!isAuthenticated ? (
        <div className="shared-checkout-guest">
          <span className="h2h-eyebrow">ĐĂNG NHẬP ĐỂ ĐẶT HÀNG</span>
          <p>{guestDescription}</p>
          <div className="shared-checkout-methods" aria-label="Phương thức thanh toán khả dụng">
            <PaymentMethodChoice method="cod" selected={method} onSelect={setMethod} />
            <PaymentMethodChoice method="bank_transfer" selected={method} onSelect={setMethod} />
          </div>
          <button type="button" className="h2h-btn h2h-btn-obsidian h2h-btn-full" onClick={onLogin}>Đăng nhập để thanh toán</button>
        </div>
      ) : (
        <form className="shared-checkout-form" onSubmit={submit}>
          <span className="h2h-eyebrow">THÔNG TIN GIAO HÀNG</span>
          <label className="h2h-field"><span className="h2h-field-label">Người nhận</span><input className="h2h-input" required minLength={2} value={name || userName} onChange={(event) => setName(event.target.value)} placeholder="Họ và tên" /></label>
          <div className="shared-checkout-grid">
            <label className="h2h-field"><span className="h2h-field-label">Số điện thoại</span><input className="h2h-input" type="tel" required minLength={8} value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="0901234567" /></label>
            <label className="h2h-field"><span className="h2h-field-label">Tỉnh / Thành phố</span><input className="h2h-input" required value={city} onChange={(event) => setCity(event.target.value)} placeholder="TP. Hồ Chí Minh" /></label>
          </div>
          <label className="h2h-field"><span className="h2h-field-label">Địa chỉ nhận hàng</span><input className="h2h-input" required minLength={5} value={line1} onChange={(event) => setLine1(event.target.value)} placeholder="Số nhà, đường" /></label>
          <div className="shared-checkout-grid">
            <label className="h2h-field"><span className="h2h-field-label">Phường / Xã</span><input className="h2h-input" value={ward} onChange={(event) => setWard(event.target.value)} placeholder="Phường / Xã" /></label>
            <label className="h2h-field"><span className="h2h-field-label">Quận / Huyện</span><input className="h2h-input" value={district} onChange={(event) => setDistrict(event.target.value)} placeholder="Quận / Huyện" /></label>
          </div>
          <fieldset className="shared-checkout-methods">
            <legend className="h2h-eyebrow">PHƯƠNG THỨC THANH TOÁN · DEMO</legend>
            <PaymentMethodChoice method="cod" selected={method} onSelect={setMethod} />
            <PaymentMethodChoice method="bank_transfer" selected={method} onSelect={setMethod} />
          </fieldset>
          <p className="shared-checkout-disclaimer">Chuyển khoản chưa được đối soát tự động. COD chỉ thu tiền khi giao hàng.</p>
          <button type="submit" className="h2h-btn h2h-btn-obsidian h2h-btn-full" disabled={loading}>
            {loading ? "Đang tạo đơn..." : `Đặt hàng · ${formatVnd(subtotalMinor + shippingMinor)}`}
          </button>
        </form>
      )}
    </section>
  );
}

function PaymentMethodChoice({ method, selected, onSelect }: {
  method: CheckoutPaymentMethod;
  selected: CheckoutPaymentMethod;
  onSelect: (method: CheckoutPaymentMethod) => void;
}) {
  const bankTransfer = method === "bank_transfer";
  return (
    <label className={`shared-checkout-option${selected === method ? " is-selected" : ""}`}>
      <input type="radio" name="checkout-payment-method" value={method} checked={selected === method} onChange={() => onSelect(method)} />
      <span><strong>{bankTransfer ? "Chuyển khoản QR" : "Thanh toán khi nhận hàng (COD)"}</strong><small>{bankTransfer ? "Demo, chưa xác minh giao dịch" : "Tiền thu khi giao hàng"}</small></span>
    </label>
  );
}

function formatVnd(value: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
}

function formatPaymentStatus(status: string): string {
  if (status === "paid") return "Đã ghi nhận thanh toán demo";
  if (status === "due_on_delivery") return "Chờ thu khi giao hàng";
  if (status === "failed") return "Thanh toán thất bại";
  return "Đang chờ xác nhận";
}