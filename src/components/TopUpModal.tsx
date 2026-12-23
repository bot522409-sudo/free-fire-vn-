import {
  CheckCircle2,
  Coins,
  Copy,
  Gem,
  Gift,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { SoundEngine } from '../game/audio';
import { TOP_UP_PACKAGES, TopUpPackage } from '../game/skins';
import {
  AuthUser,
  MerchantConfig,
  PaymentOrder,
  PlayerInventory,
} from '../game/types';

interface TopUpModalProps {
  authToken: string | null;
  authUser: AuthUser | null;
  inventory: PlayerInventory;
  sound: SoundEngine;
  onSyncUser: (user: AuthUser) => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
  onClose: () => void;
}

export function TopUpModal({
  authToken,
  authUser,
  inventory,
  sound,
  onSyncUser,
  onOpenAuth,
  onOpenAdmin,
  onClose,
}: TopUpModalProps) {
  const [tab, setTab] = useState<'topup' | 'luck' | 'orders'>('topup');
  const [merchant, setMerchant] = useState<MerchantConfig | null>(null);
  const [merchantConfigured, setMerchantConfigured] = useState(true);
  const [activeOrder, setActiveOrder] = useState<{
    order: PaymentOrder;
    qrDataUrl: string;
    merchant: MerchantConfig;
  } | null>(null);
  const [myOrders, setMyOrders] = useState<PaymentOrder[]>([]);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [spinResult, setSpinResult] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);

  const loadConfigAndOrders = useCallback(async () => {
    try {
      const cfgRes = await fetch('/api/payments/config');
      const cfgData = await cfgRes.json();
      setMerchantConfigured(Boolean(cfgData.merchantConfigured));
      setMerchant(cfgData.merchant || null);

      if (authToken) {
        const [ordRes, meRes] = await Promise.all([
          fetch('/api/payments/my-orders', {
            headers: { Authorization: `Bearer ${authToken}` },
          }),
          fetch('/api/auth/me', {
            headers: { Authorization: `Bearer ${authToken}` },
          }),
        ]);
        if (ordRes.ok) {
          const ordData = await ordRes.json();
          setMyOrders(ordData.orders || []);
        }
        if (meRes.ok) {
          const meData = await meRes.json();
          if (meData.user) onSyncUser(meData.user);
        }
      }
    } catch {
      // ignore
    }
  }, [authToken, onSyncUser]);

  useEffect(() => {
    loadConfigAndOrders();
  }, [loadConfigAndOrders]);

  const handleSelectPackage = async (pkg: TopUpPackage) => {
    setError(null);
    if (!authToken || !authUser) {
      onOpenAuth();
      return;
    }

    setLoadingOrder(true);
    try {
      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ packageId: pkg.id, method: 'VietQR Ngân Hàng' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Không thể tạo mã thanh toán.');
        return;
      }
      sound.playPickup();
      setActiveOrder({
        order: data.order,
        qrDataUrl: data.qrDataUrl,
        merchant: data.merchant,
      });
      loadConfigAndOrders();
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setLoadingOrder(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!activeOrder || !authToken) return;
    const res = await fetch(`/api/payments/${activeOrder.order.id}/mark-paid`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    const data = await res.json();
    if (res.ok && data.order) {
      sound.playPurchase();
      setActiveOrder((prev) => (prev ? { ...prev, order: data.order } : null));
      setToast('Đã gửi xác nhận chuyển khoản! Chủ game kiểm tra nhận tiền xong sẽ cộng Kim Cương ngay.');
      loadConfigAndOrders();
    }
  };

  const handleCopy = (val: string, label: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setToast(`Đã sao chép ${label}: ${val}`);
    window.setTimeout(() => setToast(null), 2200);
  };

  const handleLuckSpin = async () => {
    if (!authToken || !authUser) {
      setError('Chế độ Chơi thử không thể quay thưởng hoặc nạp Kim Cương. Hãy đăng nhập đúng tài khoản!');
      return;
    }
    if (inventory.diamonds < 40 || spinning) return;
    sound.unlock();

    setSpinning(true);
    setSpinResult(null);
    try {
      const res = await fetch('/api/shop/spin', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Không thể quay.');
        setSpinning(false);
        return;
      }
      sound.playPurchase();
      onSyncUser(data.user);
      setSpinResult(data.rewardText);
    } catch {
      setError('Lỗi kết nối máy chủ.');
    } finally {
      setSpinning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-zinc-950/90 p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Cửa Hàng Nạp Kim Cương</h2>
            <p className="text-xs text-zinc-400">
              {authUser
                ? `Tài khoản: @${authUser.username} · Thanh toán VietQR trực tiếp tới Chủ Game`
                : 'Đăng nhập hoặc tạo tài khoản để nạp tiền & lưu Kim Cương'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-3 py-1.5 font-mono-nums text-xs font-bold text-sky-300">
              <Gem className="h-4 w-4 text-sky-400" />
              <span>{authUser?.isInfinite || authUser?.isAdmin ? '∞' : inventory.diamonds.toLocaleString()}</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 font-mono-nums text-xs font-bold text-amber-300">
              <Coins className="h-4 w-4 text-amber-400" />
              <span>{authUser?.isInfinite || authUser?.isAdmin ? '∞' : inventory.gold.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="rounded-lg border border-white/10 bg-zinc-800 p-2 text-zinc-300 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-zinc-950/60 px-6 py-2.5">
          <div className="flex items-center gap-2">
            {[
              { id: 'topup', label: 'Nạp VietQR Ngân Hàng' },
              { id: 'luck', label: 'Vòng Quay Skin Hiếm' },
              { id: 'orders', label: `Đơn Nạp (${myOrders.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id as typeof tab);
                  setError(null);
                }}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {authUser?.isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:underline"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Khu Quản Trị: Cài đặt STK / Cấp đồ</span>
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!authUser || !authToken ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-amber-500/35 bg-zinc-950/90 px-6 py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <KeyRound className="h-7 w-7" />
              </div>
              <h3 className="font-display mt-4 text-xl font-bold text-white">
                Chế độ Chơi thử không thể nạp Kim Cương
              </h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-zinc-400">
                Bạn đang ở chế độ <strong className="text-zinc-200">Chơi thử (0 Kim Cương · 0 Vàng)</strong>.
                Vui lòng đăng nhập đúng tài khoản (hoặc tạo tài khoản mới) để xem số dư thật, nạp tiền qua VietQR và quay Skin hiếm.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                >
                  <KeyRound className="h-4 w-4" />
                  <span>Đăng nhập / Tạo tài khoản</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-white/15 bg-zinc-800 px-5 py-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
                >
                  Tiếp tục chơi thử
                </button>
              </div>
            </div>
          ) : (
            <>
              {toast && (
                <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{toast}</span>
                </div>
              )}

              {error && (
                <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs text-red-300">
                  {error}
                </div>
              )}

              {tab === 'topup' && (
                <div className="space-y-5">
              {/* Require Account Login Banner */}
              {!authUser && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-sky-500/40 bg-sky-500/10 p-4">
                  <div>
                    <div className="font-display text-sm font-bold text-white">
                      Cần đăng nhập tài khoản trước khi nạp
                    </div>
                    <div className="text-xs text-zinc-300">
                      Đăng nhập bằng Google hoặc tạo tài khoản tên đăng nhập & mật khẩu để nhận Kim Cương vào đúng nick của bạn.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-sky-400"
                  >
                    <KeyRound className="h-4 w-4" />
                    <span>Đăng nhập / Tạo tài khoản</span>
                  </button>
                </div>
              )}

              {/* Merchant Not Configured Prompt */}
              {!merchantConfigured && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-amber-500/15 p-4">
                  <div>
                    <div className="font-display text-sm font-bold text-amber-300">
                      Chủ Game chưa cài đặt Số Tài Khoản Ngân Hàng nhận tiền
                    </div>
                    <div className="text-xs text-zinc-200">
                      {authUser?.isAdmin
                        ? 'Nhấn nút bên phải để nhập STK ngân hàng VietQR của bạn và bắt đầu nhận tiền.'
                        : 'Kênh thanh toán VietQR đang được Quản Trị Viên cập nhật. Vui lòng quay lại sau.'}
                    </div>
                  </div>
                  {authUser?.isAdmin && (
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
                    >
                      Cài đặt STK nhận tiền
                    </button>
                  )}
                </div>
              )}

              {/* Active VietQR Checkout View */}
              {activeOrder ? (
                <div className="grid grid-cols-1 gap-6 rounded-2xl border border-sky-500/35 bg-zinc-950/90 p-6 md:grid-cols-12">
                  <div className="flex flex-col items-center justify-center md:col-span-5">
                    <div className="overflow-hidden rounded-2xl bg-white p-3 shadow-xl">
                      <img
                        src={activeOrder.qrDataUrl}
                        alt={`Mã QR chuyển khoản đơn ${activeOrder.order.orderCode}`}
                        className="h-56 w-56 object-contain"
                      />
                    </div>
                    <div className="mt-2.5 text-center text-xs font-semibold text-sky-300">
                      Quét bằng App Ngân Hàng / MoMo / ZaloPay
                    </div>
                  </div>

                  <div className="flex flex-col justify-between space-y-4 md:col-span-7">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="font-display text-lg font-bold text-white">
                          Đơn nạp {activeOrder.order.orderCode}
                        </span>
                        <span className="font-mono-nums text-lg font-bold text-amber-400">
                          {activeOrder.order.priceVnd}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-zinc-400">
                        Nhận ngay{' '}
                        <strong className="text-sky-300">
                          {activeOrder.order.diamonds + activeOrder.order.bonusDiamonds} Kim Cương
                        </strong>{' '}
                        vào tài khoản <strong className="text-white">@{activeOrder.order.username}</strong>
                      </p>

                      <div className="mt-4 space-y-2.5 rounded-xl border border-white/10 bg-zinc-900 p-4 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Ngân hàng nhận</span>
                          <span className="font-bold text-white">{activeOrder.merchant.bankShortName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Số tài khoản</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(activeOrder.merchant.accountNumber, 'STK')}
                            className="flex items-center gap-1.5 font-mono-nums font-bold text-sky-300 hover:underline"
                          >
                            <span>{activeOrder.merchant.accountNumber}</span>
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Chủ tài khoản</span>
                          <span className="font-bold text-white">{activeOrder.merchant.accountName}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-zinc-400">Nội dung chuyển khoản</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(activeOrder.order.transferNote, 'Nội dung CK')}
                            className="flex items-center gap-1.5 font-mono-nums font-bold text-amber-400 hover:underline"
                          >
                            <span>{activeOrder.order.transferNote}</span>
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {activeOrder.order.status === 'paid' ? (
                        <div className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500/20 py-3 text-sm font-bold text-emerald-300">
                          <CheckCircle2 className="h-5 w-5" />
                          <span>Đã nhận tiền & cộng Kim Cương thành công!</span>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={handleMarkPaid}
                            disabled={activeOrder.order.status === 'pending_review'}
                            className="font-display flex-1 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-60"
                          >
                            {activeOrder.order.status === 'pending_review'
                              ? 'Đang chờ Chủ Game duyệt...'
                              : 'TÔI ĐÃ CHUYỂN KHOẢN'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveOrder(null)}
                            className="rounded-xl border border-white/15 bg-zinc-800 px-4 py-3 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
                          >
                            Chọn gói khác
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* First Top-Up Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/35 bg-gradient-to-r from-amber-500/15 via-red-500/10 to-zinc-900 p-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400">
                        <Gift className="h-6 w-6" />
                      </div>
                      <div>
                        <div className="font-display text-sm font-bold text-white">
                          Quà Nạp Lần Đầu: Skin SCAR-L Hỏa Long Titan
                        </div>
                        <div className="text-xs text-zinc-300">
                          Tự động mở khóa ngay khi đơn nạp đầu tiên được xác nhận (+8% sát thương).
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-amber-400">
                      {inventory.firstTopUpClaimed ? 'Đã nhận quà' : 'Chưa nhận'}
                    </span>
                  </div>

                  {merchant && (
                    <div className="text-xs text-zinc-400">
                      Kênh nhận tiền: <strong className="text-zinc-200">{merchant.bankShortName}</strong> · STK{' '}
                      <strong className="font-mono-nums text-zinc-200">{merchant.accountNumber}</strong> ·{' '}
                      <strong className="text-zinc-200">{merchant.accountName}</strong>
                    </div>
                  )}

                  {/* Packages Grid */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {TOP_UP_PACKAGES.map((pkg) => (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={loadingOrder}
                        onClick={() => handleSelectPackage(pkg)}
                        className="group flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-950/85 p-4 text-left transition-colors hover:border-sky-400/60 hover:bg-zinc-950 disabled:opacity-50"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Gem className="h-6 w-6 text-sky-400" />
                            <div>
                              <div className="font-display font-mono-nums text-xl font-bold text-white">
                                {pkg.diamonds.toLocaleString()}
                              </div>
                              <div className="text-[11px] font-semibold text-emerald-400">
                                +{pkg.bonusDiamonds} Kim Cương thưởng
                              </div>
                            </div>
                          </div>
                          {pkg.tag && (
                            <span className="text-[11px] font-bold text-amber-400">{pkg.tag}</span>
                          )}
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                          <span className="font-mono-nums text-sm font-bold text-amber-400">
                            {pkg.priceVnd}
                          </span>
                          <span className="rounded-md bg-sky-500/20 px-2.5 py-1 text-[11px] font-bold text-sky-300 group-hover:bg-sky-500 group-hover:text-zinc-950">
                            Lấy mã QR
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'luck' && (
            <div className="flex flex-col items-center rounded-2xl border border-white/10 bg-zinc-950/85 p-8 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
                <Sparkles className="h-8 w-8" />
              </div>
              <h3 className="font-display mt-4 text-2xl font-bold text-white">
                Vòng Quay May Mắn · Skin Huyền Thoại
              </h3>
              <p className="mt-1 max-w-md text-xs text-zinc-400">
                Cơ hội nhận ngay trang phục Đế Vương Hoàng Kim, Hiệp Sĩ Bóng Đêm, Bom Keo Huyết Long hoặc Skin súng Hoàng Kim / Hỏa Long.
              </p>

              {spinResult && (
                <div className="mt-5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-5 py-3 text-sm font-bold text-amber-300">
                  {spinResult}
                </div>
              )}

              <div className="mt-6 flex items-center gap-4">
                <button
                  type="button"
                  disabled={inventory.diamonds < 40 || spinning}
                  onClick={handleLuckSpin}
                  className="font-display flex items-center gap-2 rounded-xl bg-amber-500 px-8 py-3.5 text-sm font-bold text-zinc-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Gem className="h-4 w-4" />
                  <span>{spinning ? 'Đang quay...' : 'QUAY NGAY (40 Kim Cương)'}</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-zinc-400">
                  Trạng thái các đơn nạp tiền VietQR của bạn
                </span>
                <button
                  type="button"
                  onClick={loadConfigAndOrders}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Cập nhật số dư</span>
                </button>
              </div>

              {myOrders.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-8 text-center text-xs text-zinc-400">
                  {authUser
                    ? 'Bạn chưa tạo đơn nạp Kim Cương nào.'
                    : 'Hãy đăng nhập tài khoản để xem đơn nạp của bạn.'}
                </div>
              ) : (
                myOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-zinc-950/80 px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-white">
                        {ord.orderCode} · {ord.diamonds + ord.bonusDiamonds} Kim Cương
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
                        Nội dung CK: {ord.transferNote} · {new Date(ord.createdAt).toLocaleTimeString('vi-VN')}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono-nums font-bold text-amber-400">{ord.priceVnd}</div>
                      <div
                        className={`text-[11px] font-bold ${
                          ord.status === 'paid'
                            ? 'text-emerald-400'
                            : ord.status === 'rejected'
                            ? 'text-red-400'
                            : 'text-sky-300'
                        }`}
                      >
                        {ord.status === 'paid'
                          ? 'Đã cộng KC'
                          : ord.status === 'rejected'
                          ? 'Đã từ chối'
                          : ord.status === 'pending_review'
                          ? 'Chờ Chủ Game duyệt'
                          : 'Chờ thanh toán'}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
