import {
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Gem,
  Gift,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { CHARACTER_SKINS, GLOO_SKINS, WEAPON_SKINS } from '../game/skins';
import {
  ALL_WEAPON_IDS,
  AdminUserSummary,
  AuthUser,
  BankOption,
  CharacterSkinId,
  GlooSkinId,
  MerchantConfig,
  PaymentOrder,
  WEAPONS,
  WeaponId,
  WeaponSkinId,
} from '../game/types';

interface AdminModalProps {
  authUser: AuthUser | null;
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onSyncUser: (user: AuthUser) => void;
  onClose: () => void;
}

const ADMIN_ALLOWED_EMAIL = 'bot522409@gmail.com';

export function AdminModal({
  authUser,
  adminToken,
  onSetAdminToken,
  onSyncUser,
  onClose,
}: AdminModalProps) {
  const [tab, setTab] = useState<'grant' | 'orders' | 'bank'>('grant');
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [orders, setOrders] = useState<PaymentOrder[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [revenueVnd, setRevenueVnd] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [merchant, setMerchant] = useState<MerchantConfig | null>(null);

  // Grant state
  const [targetUserId, setTargetUserId] = useState('');
  const [diamondsInput, setDiamondsInput] = useState('1000');
  const [goldInput, setGoldInput] = useState('10000');
  const [grantWeaponId, setGrantWeaponId] = useState<WeaponId | 'all'>('all');
  const [grantWeaponSkinId, setGrantWeaponSkinId] = useState<WeaponSkinId>('royal_gold');
  const [grantCharSkinId, setGrantCharSkinId] = useState<CharacterSkinId>('golden_emperor');
  const [grantGlooSkinId, setGrantGlooSkinId] = useState<GlooSkinId>('obsidian_titan');
  const [grantLoading, setGrantLoading] = useState(false);

  // Bank form
  const [bankBin, setBankBin] = useState('970422');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isAuthorizedAdmin =
    Boolean(adminToken) &&
    Boolean(authUser?.isAdmin) &&
    authUser?.email?.toLowerCase() === ADMIN_ALLOWED_EMAIL;

  const fetchAdminData = useCallback(
    async (token: string) => {
      try {
        const [ordersRes, usersRes] = await Promise.all([
          fetch('/api/admin/orders', {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch('/api/admin/users', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (
          ordersRes.status === 401 ||
          ordersRes.status === 403 ||
          usersRes.status === 401 ||
          usersRes.status === 403
        ) {
          onSetAdminToken(null);
          setErrorMsg('Phiên quản trị không hợp lệ hoặc không đúng email được phép.');
          return;
        }

        if (ordersRes.ok) {
          const data = await ordersRes.json();
          setOrders(data.orders || []);
          setRevenueVnd(data.revenueVnd || 0);
          setTotalUsers(data.totalUsers || 0);
          setBanks(data.banks || []);
          if (data.merchant) {
            setMerchant(data.merchant);
            setBankBin(data.merchant.bankBin);
            setAccountNumber(data.merchant.accountNumber);
            setAccountName(data.merchant.accountName);
          }
        }

        if (usersRes.ok) {
          const uData = await usersRes.json();
          const list: AdminUserSummary[] = uData.users || [];
          setUsers(list);
          setTargetUserId((prev) => {
            if (prev && list.some((u) => u.id === prev)) return prev;
            if (authUser?.id && list.some((u) => u.id === authUser.id)) return authUser.id;
            return list[0]?.id || '';
          });
        }
      } catch {
        setErrorMsg('Không thể tải dữ liệu quản trị.');
      }
    },
    [authUser?.id, onSetAdminToken]
  );

  useEffect(() => {
    if (isAuthorizedAdmin && adminToken) {
      fetchAdminData(adminToken);
    }
  }, [isAuthorizedAdmin, adminToken, fetchAdminData]);

  const showToast = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(null), 4000);
  };

  const executeGrant = async (payload: Record<string, unknown>) => {
    if (!adminToken || !targetUserId) {
      setErrorMsg('Vui lòng chọn tài khoản nhận đồ.');
      return;
    }
    setErrorMsg(null);
    setGrantLoading(true);
    try {
      const res = await fetch('/api/admin/grant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ targetUserId, ...payload }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Không thể cấp vật phẩm.');
        return;
      }
      if (data.targetUser && authUser && data.targetUser.id === authUser.id) {
        onSyncUser(data.targetUser);
      }
      showToast(data.message || 'Đã cấp thành công!');
      fetchAdminData(adminToken);
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ.');
    } finally {
      setGrantLoading(false);
    }
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setErrorMsg(null);
    const res = await fetch('/api/admin/merchant-config', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ bankBin, accountNumber, accountName }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data?.error || 'Không thể lưu tài khoản ngân hàng.');
      return;
    }
    setMerchant(data.merchant);
    showToast('Đã lưu tài khoản nhận tiền VietQR!');
  };

  const handleApprove = async (orderId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/orders/${orderId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showToast('Đã duyệt đơn & cộng Kim Cương cho người chơi!');
      fetchAdminData(adminToken);
    }
  };

  const handleReject = async (orderId: string) => {
    if (!adminToken) return;
    const res = await fetch(`/api/admin/orders/${orderId}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    if (res.ok) {
      showToast('Đã từ chối đơn nạp.');
      fetchAdminData(adminToken);
    }
  };

  const selectedTarget = users.find((u) => u.id === targetUserId) ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Khu Quản Trị Độc Quyền
              </h2>
              <p className="text-xs text-zinc-400">
                Chỉ dành riêng cho Google Admin: <span className="font-semibold text-amber-300">{ADMIN_ALLOWED_EMAIL}</span>
              </p>
            </div>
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

        <div className="flex-1 overflow-y-auto p-6">
          {!isAuthorizedAdmin ? (
            <div className="mx-auto max-w-md rounded-2xl border border-red-500/35 bg-zinc-950 p-6 text-center">
              <Lock className="mx-auto h-8 w-8 text-red-400" />
              <h3 className="font-display mt-3 text-base font-bold text-white">
                Không có quyền truy cập Khu Quản Trị
              </h3>
              <p className="mt-2 text-xs text-zinc-400">
                Khu vực này được khóa chặt và chỉ mở khi bạn đăng nhập bằng Google đúng email{' '}
                <strong className="text-amber-300">{ADMIN_ALLOWED_EMAIL}</strong>.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-amber-400"
              >
                Đã hiểu
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Top Stats */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-zinc-950 p-4">
                  <div className="text-xs text-zinc-400">Tổng doanh thu đã duyệt</div>
                  <div className="font-display font-mono-nums mt-1 text-2xl font-bold text-emerald-400">
                    {revenueVnd.toLocaleString('vi-VN')}đ
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-zinc-950 p-4">
                  <div className="text-xs text-zinc-400">Đơn chờ xác nhận</div>
                  <div className="font-display font-mono-nums mt-1 text-2xl font-bold text-amber-400">
                    {orders.filter((o) => o.status === 'pending_review' || o.status === 'awaiting_payment').length}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-zinc-950 p-4">
                  <div className="text-xs text-zinc-400">Tài khoản người chơi</div>
                  <div className="font-display font-mono-nums mt-1 text-2xl font-bold text-white">
                    {totalUsers}
                  </div>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: 'grant', label: 'Cấp Kim Cương, Tiền & Skin' },
                    { id: 'orders', label: `Duyệt Đơn Nạp (${orders.length})` },
                    { id: 'bank', label: 'Ngân Hàng VietQR' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id as typeof tab);
                        setErrorMsg(null);
                      }}
                      className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
                        tab === item.id
                          ? 'bg-amber-500 text-zinc-950'
                          : 'bg-zinc-950 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => adminToken && fetchAdminData(adminToken)}
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Làm mới</span>
                </button>
              </div>

              {statusMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-4 py-3 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}

              {/* TAB 1: GRANT CURRENCY & ITEMS */}
              {tab === 'grant' && (
                <div className="space-y-5">
                  {/* Target User Picker */}
                  <div className="rounded-xl border border-white/10 bg-zinc-950/90 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs font-bold text-white">
                        <UserCheck className="h-4 w-4 text-amber-400" />
                        <span>Chọn tài khoản nhận Kim Cương / Vàng / Skin:</span>
                      </div>
                      {selectedTarget && (
                        <div className="flex items-center gap-3 font-mono-nums text-xs">
                          <span className="text-sky-300">
                            {selectedTarget.email?.toLowerCase() === ADMIN_ALLOWED_EMAIL
                              ? '∞ KC'
                              : `${selectedTarget.diamonds.toLocaleString('vi-VN')} KC`}
                          </span>
                          <span className="text-amber-300">
                            {selectedTarget.email?.toLowerCase() === ADMIN_ALLOWED_EMAIL
                              ? '∞ Vàng'
                              : `${selectedTarget.gold.toLocaleString('vi-VN')} Vàng`}
                          </span>
                          <span className="text-emerald-300">
                            {selectedTarget.unlockedCount} vật phẩm
                          </span>
                        </div>
                      )}
                    </div>

                    <select
                      value={targetUserId}
                      onChange={(e) => setTargetUserId(e.target.value)}
                      className="mt-3 w-full rounded-xl border border-white/15 bg-zinc-900 px-3.5 py-2.5 text-xs font-medium text-white focus:border-amber-500 focus:outline-none"
                    >
                      {users.map((u) => {
                        const inf = u.email?.toLowerCase() === ADMIN_ALLOWED_EMAIL;
                        return (
                          <option key={u.id} value={u.id}>
                            {u.displayName} (@{u.username})
                            {u.email ? ` — ${u.email}` : ''} · {inf ? '∞ KC' : `${u.diamonds.toLocaleString()} KC`} · {inf ? '∞ Vàng' : `${u.gold.toLocaleString()} Vàng`}
                            {u.id === authUser?.id ? ' [Tài khoản của bạn]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  {/* Currency Granting + Unlock All */}
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                    <div className="space-y-4 rounded-xl border border-white/10 bg-zinc-950/90 p-4 lg:col-span-7">
                      <div className="flex items-center gap-2 text-sm font-bold text-white">
                        <Gem className="h-4 w-4 text-sky-400" />
                        <span>Cấp Kim Cương & Vàng nhanh</span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {[
                          { label: '+1.000 KC', d: 1000, g: 0 },
                          { label: '+10.000 KC', d: 10000, g: 0 },
                          { label: '+50.000 KC', d: 50000, g: 0 },
                          { label: '+10.000 Vàng', d: 0, g: 10000 },
                          { label: '+100.000 Vàng', d: 0, g: 100000 },
                        ].map((preset) => (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={grantLoading}
                            onClick={() =>
                              executeGrant({
                                action: 'add_currency',
                                diamondsDelta: preset.d,
                                goldDelta: preset.g,
                              })
                            }
                            className={`rounded-lg border px-3 py-1.5 font-mono-nums text-xs font-bold transition-colors ${
                              preset.d > 0
                                ? 'border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                                : 'border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] text-zinc-400">
                            Số Kim Cương tùy chỉnh (có thể âm để trừ)
                          </label>
                          <input
                            type="number"
                            value={diamondsInput}
                            onChange={(e) => setDiamondsInput(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono-nums text-xs text-white focus:border-sky-400 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] text-zinc-400">
                            Số Vàng (tiền game) tùy chỉnh
                          </label>
                          <input
                            type="number"
                            value={goldInput}
                            onChange={(e) => setGoldInput(e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 font-mono-nums text-xs text-white focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={grantLoading}
                        onClick={() =>
                          executeGrant({
                            action: 'add_currency',
                            diamondsDelta: Number(diamondsInput || 0),
                            goldDelta: Number(goldInput || 0),
                          })
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-zinc-950 hover:bg-sky-400 disabled:opacity-50"
                      >
                        <Coins className="h-4 w-4" />
                        <span>Cấp Kim Cương & Vàng theo số đã nhập</span>
                      </button>
                    </div>

                    {/* Unlock All Card */}
                    <div className="flex flex-col justify-between rounded-xl border border-amber-500/35 bg-gradient-to-br from-amber-500/15 via-zinc-950 to-zinc-950 p-4 lg:col-span-5">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
                          <Sparkles className="h-4 w-4" />
                          <span>Mở Khóa Toàn Bộ Kho Đồ</span>
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                          Cấp ngay lập tức toàn bộ 7 skin cho cả 10 loại súng, toàn bộ 7 trang phục nhân vật và toàn bộ 7 loại Bom Keo cho tài khoản đang chọn.
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={grantLoading}
                        onClick={() => executeGrant({ action: 'unlock_all' })}
                        className="font-display mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-xs font-bold text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
                      >
                        <Gift className="h-4 w-4" />
                        <span>MỞ KHÓA TẤT CẢ SKIN & BOM KEO</span>
                      </button>
                    </div>
                  </div>

                  {/* Specific Item Granters */}
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                    {/* Weapon Skin */}
                    <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-950/90 p-4">
                      <div className="space-y-3">
                        <div className="text-xs font-bold text-white">Tặng Skin Súng</div>
                        <select
                          value={grantWeaponId}
                          onChange={(e) => setGrantWeaponId(e.target.value as WeaponId | 'all')}
                          className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
                        >
                          <option value="all">Tất cả 10 khẩu súng</option>
                          {ALL_WEAPON_IDS.map((wId) => (
                            <option key={wId} value={wId}>
                              {WEAPONS[wId].name} ({WEAPONS[wId].category})
                            </option>
                          ))}
                        </select>
                        <select
                          value={grantWeaponSkinId}
                          onChange={(e) => setGrantWeaponSkinId(e.target.value as WeaponSkinId)}
                          className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
                        >
                          {(Object.keys(WEAPON_SKINS) as WeaponSkinId[]).map((sId) => (
                            <option key={sId} value={sId}>
                              {WEAPON_SKINS[sId].name} ({WEAPON_SKINS[sId].rarity})
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        disabled={grantLoading}
                        onClick={() =>
                          executeGrant({
                            action: 'grant_weapon_skin',
                            weaponId: grantWeaponId,
                            weaponSkinId: grantWeaponSkinId,
                          })
                        }
                        className="mt-4 w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        Cấp & Trang bị Skin Súng
                      </button>
                    </div>

                    {/* Character Skin */}
                    <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-950/90 p-4">
                      <div className="space-y-3">
                        <div className="text-xs font-bold text-white">Tặng Trang Phục Nhân Vật</div>
                        <select
                          value={grantCharSkinId}
                          onChange={(e) => setGrantCharSkinId(e.target.value as CharacterSkinId)}
                          className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
                        >
                          {(Object.keys(CHARACTER_SKINS) as CharacterSkinId[]).map((cId) => (
                            <option key={cId} value={cId}>
                              {CHARACTER_SKINS[cId].name} ({CHARACTER_SKINS[cId].rarity})
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-zinc-400">
                          {CHARACTER_SKINS[grantCharSkinId].description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={grantLoading}
                        onClick={() =>
                          executeGrant({
                            action: 'grant_character_skin',
                            characterSkinId: grantCharSkinId,
                          })
                        }
                        className="mt-4 w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        Cấp & Mặc Trang Phục
                      </button>
                    </div>

                    {/* Bom Keo Skin */}
                    <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-950/90 p-4">
                      <div className="space-y-3">
                        <div className="text-xs font-bold text-white">Tặng Skin Bom Keo</div>
                        <select
                          value={grantGlooSkinId}
                          onChange={(e) => setGrantGlooSkinId(e.target.value as GlooSkinId)}
                          className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white"
                        >
                          {(Object.keys(GLOO_SKINS) as GlooSkinId[]).map((gId) => (
                            <option key={gId} value={gId}>
                              {GLOO_SKINS[gId].name} ({GLOO_SKINS[gId].hp} HP)
                            </option>
                          ))}
                        </select>
                        <p className="text-[11px] text-zinc-400">
                          {GLOO_SKINS[grantGlooSkinId].description}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={grantLoading}
                        onClick={() =>
                          executeGrant({
                            action: 'grant_gloo_skin',
                            glooSkinId: grantGlooSkinId,
                          })
                        }
                        className="mt-4 w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-zinc-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        Cấp & Trang bị Bom Keo
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ORDERS */}
              {tab === 'orders' && (
                <div>
                  <h3 className="font-display mb-3 text-sm font-bold text-white">
                    Danh sách đơn nạp tiền VietQR từ người chơi
                  </h3>
                  {orders.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-zinc-950/60 p-6 text-center text-xs text-zinc-400">
                      Chưa có đơn nạp nào.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-zinc-950/85 px-4 py-3 text-xs"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono-nums font-bold text-white">
                                {ord.orderCode}
                              </span>
                              <span className="text-zinc-500">·</span>
                              <span className="font-semibold text-amber-400">@{ord.username}</span>
                              <span className="text-zinc-500">·</span>
                              <span className="font-mono-nums font-bold text-emerald-400">
                                {ord.priceVnd}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-zinc-400">
                              Nhận {ord.diamonds + ord.bonusDiamonds} KC · Nội dung CK:{' '}
                              <strong className="text-zinc-200">{ord.transferNote}</strong>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {ord.status === 'paid' ? (
                              <span className="text-xs font-bold text-emerald-400">Đã cộng KC</span>
                            ) : ord.status === 'rejected' ? (
                              <span className="text-xs font-bold text-red-400">Đã từ chối</span>
                            ) : (
                              <>
                                <span className="text-[11px] font-semibold text-amber-300">
                                  {ord.status === 'pending_review' ? 'Khách báo đã CK' : 'Chờ CK'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleApprove(ord.id)}
                                  className="flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-zinc-950 hover:bg-emerald-400"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Duyệt & Cộng KC</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReject(ord.id)}
                                  className="flex items-center gap-1 rounded-lg border border-red-500/35 bg-red-500/10 px-2.5 py-1.5 text-xs font-bold text-red-300 hover:bg-red-500/20"
                                >
                                  <XCircle className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: BANK SETTINGS */}
              {tab === 'bank' && (
                <form
                  onSubmit={handleSaveBank}
                  className="rounded-xl border border-white/10 bg-zinc-950/90 p-5"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2 text-sm font-bold text-white">
                      <Building2 className="h-4 w-4 text-sky-400" />
                      <span>Tài khoản ngân hàng nhận tiền (VietQR)</span>
                    </div>
                    {merchant && (
                      <span className="text-xs font-semibold text-emerald-400">
                        Đang nhận: {merchant.bankShortName} · {merchant.accountNumber}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">Ngân hàng</label>
                      <select
                        value={bankBin}
                        onChange={(e) => setBankBin(e.target.value)}
                        className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      >
                        {banks.map((b) => (
                          <option key={b.bin} value={b.bin}>
                            {b.shortName} - {b.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">Số tài khoản nhận tiền</label>
                      <input
                        type="text"
                        required
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        placeholder="vd: 0987654321"
                        className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs text-zinc-400">Tên chủ tài khoản</label>
                      <input
                        type="text"
                        required
                        value={accountName}
                        onChange={(e) => setAccountName(e.target.value)}
                        placeholder="NGUYEN VAN A"
                        className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      className="rounded-lg bg-sky-500 px-5 py-2.5 text-xs font-bold text-zinc-950 hover:bg-sky-400"
                    >
                      Lưu tài khoản nhận tiền
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
