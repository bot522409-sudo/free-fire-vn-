import {
  Check,
  Copy,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Mail,
  Pencil,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AuthUser, getRankSubTier, getRankTier } from '../game/types';

interface MyAccountModalProps {
  authToken: string;
  authUser: AuthUser;
  onSyncSession: (nextToken: string, nextUser: AuthUser) => void;
  onLogout: () => void;
  onClose: () => void;
}

export function MyAccountModal({
  authToken,
  authUser,
  onSyncSession,
  onLogout,
  onClose,
}: MyAccountModalProps) {
  const hasPassword = Boolean(authUser.hasPassword);
  const isGoogle = authUser.authProvider === 'google';

  const [username, setUsername] = useState(authUser.username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showEditForm, setShowEditForm] = useState(!hasPassword);
  const [needsCurrentPass, setNeedsCurrentPass] = useState(hasPassword && !isGoogle);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Rename display name state
  const [displayNameDraft, setDisplayNameDraft] = useState(authUser.displayName);
  const [editingName, setEditingName] = useState(false);
  const [savingName, setSavingName] = useState(false);

  const tier = getRankTier(authUser.stats.rankPoints ?? 1000);
  const subTier = getRankSubTier(authUser.stats.rankPoints ?? 1000);

  const handleCopyUsername = async () => {
    try {
      await navigator.clipboard.writeText(authUser.username);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked in restricted iframes
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    const trimmed = displayNameDraft.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 2 || trimmed.length > 22) {
      setError('Tên nhân vật phải từ 2 đến 22 ký tự.');
      return;
    }
    setSavingName(true);
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ displayName: trimmed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.user) {
        setError(data?.error || 'Không thể đổi tên nhân vật.');
        return;
      }
      onSyncSession(authToken, data.user);
      setDisplayNameDraft(data.user.displayName);
      setEditingName(false);
      setSuccessMsg(`Đã đổi tên nhân vật thành "${data.user.displayName}".`);
    } catch {
      setError('Lỗi kết nối tới máy chủ khi đổi tên.');
    } finally {
      setSavingName(false);
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedUser = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(trimmedUser)) {
      setError('Tên đăng nhập phải từ 3–20 ký tự (chữ thường, số hoặc dấu gạch dưới _).');
      return;
    }
    if (password.length < 6 || password.length > 72) {
      setError('Mật khẩu phải từ 6 đến 72 ký tự.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu xác nhận không khớp.');
      return;
    }
    if (needsCurrentPass && !currentPassword) {
      setError('Vui lòng nhập mật khẩu hiện tại để đổi mật khẩu mới.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/auth/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          username: trimmedUser,
          password,
          currentPassword: currentPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 && hasPassword) {
          setNeedsCurrentPass(true);
        }
        setError(data?.error || 'Không thể lưu thông tin tài khoản.');
        return;
      }

      if (data.token && data.user) {
        onSyncSession(data.token, data.user);
      }
      setCurrentPassword('');
      setPassword('');
      setConfirmPassword('');
      setShowEditForm(false);
      setSuccessMsg(data?.message || 'Đã lưu thông tin đăng nhập dự phòng thành công!');
    } catch {
      setError('Lỗi kết nối tới máy chủ. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4">
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-zinc-900 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/15 text-amber-400">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold text-white">Tài khoản của tôi</h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                Xem tên tài khoản & thiết lập mật khẩu dự phòng khi Google lỗi.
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

        {/* Account Summary Card */}
        <div className="mt-4 space-y-3 rounded-xl border border-white/10 bg-zinc-950/80 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-zinc-400">Tên hiển thị trong trận</div>
              {!editingName ? (
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm font-bold text-white">
                  <span className="truncate">{authUser.displayName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDisplayNameDraft(authUser.displayName);
                      setEditingName(true);
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/25"
                  >
                    <Pencil className="h-2.5 w-2.5" />
                    <span>Đổi tên</span>
                  </button>
                  {authUser.isAdmin && (
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      <ShieldCheck className="h-3 w-3" /> ADMIN
                    </span>
                  )}
                  {isGoogle && (
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                      Google
                    </span>
                  )}
                </div>
              ) : (
                <form onSubmit={handleRenameSubmit} className="mt-1.5 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={displayNameDraft}
                    maxLength={22}
                    onChange={(e) => setDisplayNameDraft(e.target.value)}
                    placeholder="Nhập tên mới (2–22 ký tự)"
                    autoFocus
                    className="min-w-[150px] flex-1 rounded-lg border border-amber-400/60 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-black text-zinc-950 hover:bg-amber-400 disabled:opacity-60"
                  >
                    {savingName ? 'Lưu...' : 'Lưu tên'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingName(false);
                      setDisplayNameDraft(authUser.displayName);
                    }}
                    className="rounded-lg border border-white/15 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-300 hover:bg-zinc-700"
                  >
                    Hủy
                  </button>
                </form>
              )}
            </div>
            <div className="text-right shrink-0">
              <div className="text-[11px] text-zinc-400">Bậc Rank</div>
              <div
                className="mt-0.5 flex items-center justify-end gap-1 font-display text-xs font-bold"
                style={{ color: tier.colorHex }}
              >
                <Crown className="h-3.5 w-3.5" />
                <span>{subTier}</span>
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <div className="text-[11px] text-zinc-400">Tên đăng nhập (dùng để đăng nhập trực tiếp)</div>
            <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2">
              <span className="font-mono-nums text-sm font-bold text-amber-300">
                {authUser.username}
              </span>
              <button
                type="button"
                onClick={handleCopyUsername}
                className="flex items-center gap-1 rounded-md border border-white/10 bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span className="text-emerald-300">Đã sao chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>Sao chép</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {authUser.email && (
            <div className="flex items-center gap-2 text-zinc-300">
              <Mail className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span className="truncate">{authUser.email}</span>
            </div>
          )}

          {/* Password Status Row */}
          <div className="border-t border-white/10 pt-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-zinc-400">Mật khẩu dự phòng</div>
                {hasPassword ? (
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className="font-mono-nums text-sm tracking-widest text-white">
                      ••••••••••
                    </span>
                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      Đã thiết lập
                    </span>
                  </div>
                ) : (
                  <div className="mt-0.5 text-xs font-semibold text-amber-300">
                    Chưa có mật khẩu (đang chỉ dùng Google)
                  </div>
                )}
              </div>
              {hasPassword && !showEditForm && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setSuccessMsg(null);
                    setShowEditForm(true);
                  }}
                  className="rounded-lg border border-white/15 bg-zinc-800 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-zinc-700"
                >
                  Đổi mật khẩu
                </button>
              )}
            </div>
            {hasPassword && (
              <p className="mt-1.5 text-[11px] text-zinc-400">
                Vì lý do an toàn, mật khẩu được mã hóa bảo mật và không hiển thị lại dưới dạng chữ thường. Bạn có thể đổi mật khẩu mới bất kỳ lúc nào.
                {authUser.passwordUpdatedAt
                  ? ` (Cập nhật: ${new Date(authUser.passwordUpdatedAt).toLocaleDateString('vi-VN')})`
                  : ''}
              </p>
            )}
          </div>
        </div>

        {/* Status Feedback */}
        {!hasPassword && !successMsg && (
          <div className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
            Hãy tạo ngay tên đăng nhập và mật khẩu dự phòng bên dưới để khi Google bị lỗi bạn vẫn đăng nhập vào đúng tài khoản này (giữ nguyên Kim Cương, Skin & Rank).
          </div>
        )}

        {successMsg && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
            <Check className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="mt-3 rounded-xl border border-red-500/45 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200">
            {error}
          </div>
        )}

        {/* Create / Update Credentials Form */}
        {showEditForm && (
          <form onSubmit={handleSaveCredentials} className="mt-4 space-y-3 rounded-xl border border-white/10 bg-zinc-950/60 p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-xs font-bold text-white">
                <KeyRound className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {hasPassword
                    ? 'Cập nhật tên đăng nhập / mật khẩu mới'
                    : 'Tạo tên đăng nhập & mật khẩu dự phòng'}
                </span>
              </h3>
              {hasPassword && (
                <button
                  type="button"
                  onClick={() => {
                    setShowEditForm(false);
                    setError(null);
                  }}
                  className="text-[11px] font-semibold text-zinc-400 hover:text-white"
                >
                  Hủy
                </button>
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Tên đăng nhập (3–20 ký tự: a-z, 0-9, _)
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                placeholder="vd: pro_gamer99"
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            {needsCurrentPass && (
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                  Mật khẩu hiện tại
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="Nhập mật khẩu đang dùng"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Mật khẩu mới (ít nhất 6 ký tự)
              </label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  maxLength={72}
                  placeholder="Nhập mật khẩu dễ nhớ nhưng an toàn"
                  className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 pr-9 text-xs text-white focus:border-amber-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
                >
                  {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-zinc-300">
                Nhập lại mật khẩu mới
              </label>
              <input
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={6}
                maxLength={72}
                placeholder="Xác nhận lại mật khẩu"
                className="w-full rounded-lg border border-white/15 bg-zinc-900 px-3 py-2 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-2.5 text-xs font-black text-zinc-950 hover:bg-amber-400 disabled:opacity-60"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>
                {saving
                  ? 'Đang lưu...'
                  : hasPassword
                  ? 'Lưu mật khẩu mới'
                  : 'Tạo tài khoản & mật khẩu dự phòng'}
              </span>
            </button>
          </form>
        )}

        {/* Footer Actions */}
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-zinc-800 px-5 py-2 text-xs font-bold text-white hover:bg-zinc-700"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
