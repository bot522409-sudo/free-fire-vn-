import { CheckCircle2, Cloud, KeyRound, Pencil, ShieldCheck, Swords, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import bootHeroUrl from '../assets/images/boot_splash_hero_1797988967588.jpg';
import { AuthUser } from '../game/types';
import { signInWithGoogleIdToken } from '../lib/firebase';

interface AuthModalProps {
  onSuccess: (token: string, user: AuthUser, adminToken?: string | null) => void;
  onClose: () => void;
  variant?: 'modal' | 'gate';
}

export function AuthModal({ onSuccess, onClose, variant = 'modal' }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body =
        mode === 'login'
          ? { username, password }
          : { username, displayName: displayName || username, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Không thể xử lý yêu cầu.');
        return;
      }
      onSuccess(data.token, data.user, data.adminToken ?? null);
    } catch {
      setError('Lỗi kết nối tới máy chủ.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const idToken = await signInWithGoogleIdToken();

      let res: Response | null = null;
      let lastNetErr: unknown = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          res = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ idToken }),
          });
          if (res.status < 500) break;
        } catch (netErr) {
          lastNetErr = netErr;
        }
        await new Promise((r) => setTimeout(r, 450));
      }

      if (!res) {
        throw lastNetErr ?? new Error('Không kết nối được tới máy chủ xác thực.');
      }

      const rawText = await res.text();
      let data: { error?: string; token?: string; user?: AuthUser; adminToken?: string | null } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!res.ok || !data.token || !data.user) {
        setError(
          data?.error ||
            `Máy chủ chưa xác thực được Google (HTTP ${res.status}). Vui lòng thử bấm lại hoặc dùng mật khẩu dự phòng.`
        );
        return;
      }
      onSuccess(data.token, data.user, data.adminToken ?? null);
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError('Bạn đã đóng cửa sổ đăng nhập Google.');
      } else if (code === 'auth/popup-blocked') {
        setError('Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup cho trang này rồi thử lại.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Tên miền hiện tại chưa được cấp quyền đăng nhập Google.');
      } else if (code === 'auth/network-request-failed') {
        setError('Kết nối tới Google bị gián đoạn. Vui lòng kiểm tra mạng hoặc thử bấm lại.');
      } else if (code === 'auth/too-many-requests') {
        setError('Bạn thao tác quá nhanh. Vui lòng chờ vài giây rồi thử lại.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Đăng nhập Google chưa được bật trên dự án Firebase.');
      } else if (code === 'auth/web-storage-unsupported') {
        setError('Trình duyệt đang chặn cookie/bộ nhớ bên thứ ba trong khung xem trước. Hãy mở app ở tab mới hoặc dùng tài khoản dự phòng.');
      } else if (code === 'auth/internal-error') {
        setError('Lỗi tạm thời từ cửa sổ đăng nhập Google trong khung xem trước. Vui lòng bấm thử lại (mã: internal-error).');
      } else if (code === 'auth/user-disabled') {
        setError('Tài khoản Google này đã bị vô hiệu hóa.');
      } else {
        const detail = code || (err instanceof Error ? err.message : '');
        setError(
          `Không thể đăng nhập bằng Google lúc này${detail ? ` (${detail})` : ''}. Vui lòng thử lại hoặc đăng nhập bằng tên & mật khẩu dự phòng bên dưới.`
        );
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const authFormContent = (
    <>
      {/* Google Sign-In Button */}
      <button
        type="button"
        onClick={handleGoogleLogin}
        disabled={googleLoading || loading}
        className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/20 bg-white px-4 py-3 text-sm font-bold text-zinc-900 shadow-lg shadow-black/30 transition-all hover:bg-amber-50 hover:shadow-amber-500/15 disabled:opacity-50"
      >
        <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>{googleLoading ? 'Đang xác thực Google...' : 'Đăng nhập nhanh bằng Google'}</span>
      </button>

      <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-zinc-500">
        <div className="h-px flex-1 bg-white/10" />
        <span>hoặc tài khoản</span>
        <div className="h-px flex-1 bg-white/10" />
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-white/10 bg-zinc-950/90 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition-colors ${
            mode === 'login' ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Đăng nhập
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setError(null);
          }}
          className={`rounded-lg py-2 text-xs font-bold transition-colors ${
            mode === 'register' ? 'bg-amber-500 text-zinc-950 shadow-md shadow-amber-500/20' : 'text-zinc-400 hover:text-white'
          }`}
        >
          Tạo tài khoản
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-300">
            Tên đăng nhập (không dấu, 3–20 ký tự)
          </label>
          <input
            type="text"
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="vd: sniper_vn99"
            className="w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
          />
        </div>

        {mode === 'register' && (
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Tên nhân vật hiển thị trong trận
            </label>
            <input
              type="text"
              maxLength={22}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="vd: HoangPro"
              className="w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
            />
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-300">
            Mật khẩu (tối thiểu 6 ký tự)
          </label>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••"
            className="w-full rounded-xl border border-white/15 bg-zinc-950/90 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400/40"
          />
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/15 px-3.5 py-2.5 text-xs leading-relaxed text-red-200">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="font-display flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500 py-3 text-sm font-black tracking-wide text-zinc-950 shadow-lg shadow-amber-500/25 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
        >
          {mode === 'login' ? <KeyRound className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
          <span>
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
              ? 'ĐĂNG NHẬP NGAY'
              : 'TẠO TÀI KHOẢN & VÀO SẢNH'}
          </span>
        </button>
      </form>
    </>
  );

  if (variant === 'gate') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950 p-4 sm:p-6">
        {/* Full-bleed cinematic backdrop */}
        <div className="pointer-events-none fixed inset-0">
          <img
            src={bootHeroUrl}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-105 object-cover object-center opacity-35 blur-[3px]"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-zinc-950/92 via-zinc-950/78 to-amber-950/45" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(245,158,11,0.18),transparent_52%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(249,115,22,0.14),transparent_52%)]" />
        </div>

        <div className="relative z-10 grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
          {/* Left Cinematic Identity Showcase */}
          <div className="hidden flex-col justify-between lg:col-span-6 lg:flex">
            <div>
              <div className="flex items-center gap-3">
                <div className="h-0.5 w-10 bg-amber-400" />
                <span className="text-[11px] font-bold uppercase tracking-[0.3em] text-amber-300">
                  Battle Royale 3D · Online
                </span>
              </div>
              <h1 className="font-display mt-3 text-5xl font-black tracking-wider text-white drop-shadow-[0_4px_24px_rgba(245,158,11,0.28)]">
                FIRE<span className="text-amber-400">ZONE</span>
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-zinc-300">
                Đăng nhập để đồng bộ trọn đời cài đặt, độ nhạy AWM, tên hiển thị trong trận và chiến đấu Độc Lang 1v1 trực tuyến cùng bạn bè.
              </p>

              <div className="mt-7 space-y-3">
                {[
                  {
                    icon: CheckCircle2,
                    title: 'Luôn ghi nhớ mọi cài đặt',
                    desc: 'Độ nhạy, tự động ngắm AWM, đồ họa và phím bấm được lưu tự động.',
                  },
                  {
                    icon: Pencil,
                    title: 'Đổi tên nhân vật linh hoạt',
                    desc: 'Tên hiển thị mới đồng bộ tức thì ở sảnh, bảng xếp hạng và trong trận.',
                  },
                  {
                    icon: Swords,
                    title: 'Khu Tạo Phòng Độc Lang · 0 Bot',
                    desc: '100% Online người thật 1v1 — chỉ cần nhập đúng mã phòng là vào đấu ngay.',
                  },
                  {
                    icon: Cloud,
                    title: 'Đồng bộ Rank, Skin & Kim Cương',
                    desc: 'Bảo toàn kho đồ và lịch sử Booyah trên mọi thiết bị.',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3 rounded-xl border border-white/10 bg-zinc-950/60 p-3 backdrop-blur-sm"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-300">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white">{item.title}</div>
                        <div className="mt-0.5 text-[11px] leading-snug text-zinc-400">{item.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-6 flex items-center gap-2 text-[11px] text-zinc-400">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              <span>Bảo mật tài khoản qua Google Firebase & mã hóa mật khẩu máy chủ.</span>
            </div>
          </div>

          {/* Right Glassmorphic Login Gate Card */}
          <div className="lg:col-span-6">
            <div className="mx-auto w-full max-w-md overflow-hidden rounded-3xl border border-amber-400/30 bg-zinc-900/85 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-7">
              <div className="h-1 -mx-6 -mt-6 mb-5 bg-gradient-to-r from-transparent via-amber-400 to-transparent sm:-mx-7 sm:-mt-7" />

              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="mb-1 flex items-center gap-2 lg:hidden">
                    <span className="font-display text-lg font-black tracking-wider text-white">
                      FIRE<span className="text-amber-400">ZONE</span>
                    </span>
                    <span className="h-1 w-1 rounded-full bg-amber-400" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Online</span>
                  </div>
                  <h2 className="font-display text-2xl font-black text-white">
                    {mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản chiến binh'}
                  </h2>
                  <p className="mt-1 text-xs text-zinc-400">
                    {mode === 'login'
                      ? 'Đăng nhập để mở khóa kho đồ, cài đặt đã lưu và phòng 1v1.'
                      : 'Tạo nhanh tài khoản để lưu Rank, Kim Cương và tên riêng.'}
                  </p>
                </div>
              </div>

              {authFormContent}

              <div className="mt-5 border-t border-white/10 pt-3.5 text-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs font-medium text-zinc-400 transition-colors hover:text-amber-300 hover:underline"
                >
                  Tiếp tục với tài khoản Khách (0 KC) →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/90 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-400/25 bg-zinc-900/95 p-6 shadow-2xl">
        <div className="h-0.5 -mx-6 -mt-6 mb-4 bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              {mode === 'login' ? 'Đăng nhập FIREZONE' : 'Tạo tài khoản mới'}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Lưu Kim Cương, Skin súng, cài đặt và tên nhân vật trên tài khoản của bạn.
            </p>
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

        {authFormContent}
      </div>
    </div>
  );
}
