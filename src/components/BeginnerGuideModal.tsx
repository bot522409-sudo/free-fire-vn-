import { useState } from 'react';
import {
  BookOpen,
  Crosshair,
  Gamepad2,
  Map as MapIcon,
  Play,
  Shield,
  Shirt,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import guideMapUrl from '../assets/images/guide_island_map_1797988967697.jpg';

interface BeginnerGuideModalProps {
  onClose: () => void;
  onStartMatch: () => void;
  onOpenTactics: () => void;
  onOpenWardrobe: () => void;
}

type GuideTab = 'controls' | 'modes' | 'characters' | 'combat' | 'map';

const TABS: { id: GuideTab; label: string; icon: typeof Gamepad2 }[] = [
  { id: 'controls', label: 'Điều khiển', icon: Gamepad2 },
  { id: 'modes', label: 'Chế độ chơi', icon: Swords },
  { id: 'characters', label: 'Nhân vật & Kỹ năng', icon: Zap },
  { id: 'combat', label: 'Bom Keo & Headshot', icon: Crosshair },
  { id: 'map', label: 'Bản đồ & Trang phục', icon: MapIcon },
];

export function BeginnerGuideModal({
  onClose,
  onStartMatch,
  onOpenTactics,
  onOpenWardrobe,
}: BeginnerGuideModalProps) {
  const [tab, setTab] = useState<GuideTab>('controls');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/88 p-4 sm:p-6">
      <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl">
        {/* Visual Header */}
        <div className="relative h-40 shrink-0 overflow-hidden sm:h-48">
          <img
            src={guideMapUrl}
            alt="Toàn cảnh đảo sinh tồn FIREZONE 420m"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/55 to-zinc-950/45" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-zinc-950/80 text-zinc-200 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="absolute inset-x-0 bottom-0 px-6 pb-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <BookOpen className="h-3.5 w-3.5" />
              <span>Cẩm nang tân thủ · Dành cho người mới chơi</span>
            </div>
            <h2 className="font-display mt-1 text-2xl font-black text-white sm:text-3xl">
              Hướng Dẫn Chơi FIREZONE
            </h2>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/10 bg-zinc-950/60 px-4 py-2.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-amber-500 text-zinc-950'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 text-sm text-zinc-200">
          {tab === 'controls' && (
            <div className="space-y-5">
              <p className="text-xs leading-relaxed text-zinc-300">
                Bạn có thể chơi bằng <strong className="text-white">Máy tính (PC)</strong> hoặc bật{' '}
                <strong className="text-amber-300">Nút Free Fire (Cảm ứng)</strong> ngay ở Sảnh Chính
                hoặc menu Tạm Dừng trong trận.
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2.5 rounded-xl border border-white/10 bg-zinc-950/65 p-4">
                  <div className="font-display text-sm font-bold text-amber-400">
                    Điều khiển trên Máy tính (PC)
                  </div>
                  <dl className="space-y-2 text-xs">
                    {[
                      ['W A S D', 'Di chuyển / leo cầu thang lên mái nhà'],
                      ['Shift', 'Chạy nhanh (hoặc bật Tự động chạy)'],
                      ['Space / C', 'Nhảy cao / Ngồi thụp né đạn'],
                      ['Chuột trái / F', 'Bắn súng (kéo nhẹ lên để Headshot)'],
                      ['Chuột phải / Q', 'Bật ống ngắm (Red Dot / 2x / 4x / AWM)'],
                      ['R', 'Thay đạn nhanh'],
                      ['G', 'Đặt Bom Keo chắn đạn ngay trước mặt'],
                      ['4 / H', 'Dùng Túi cứu thương hồi máu'],
                      ['X', 'Kích hoạt Kỹ năng Nhân Vật Chính'],
                      ['B / P', 'Mở Shop mua súng (TC/ST) / Tạm dừng & Độ nhạy'],
                    ].map(([key, desc]) => (
                      <div key={key} className="flex items-start justify-between gap-3 border-b border-white/5 pb-1.5 last:border-0">
                        <dt className="font-mono-nums font-bold text-amber-300 whitespace-nowrap">{key}</dt>
                        <dd className="text-right text-zinc-300">{desc}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="space-y-2.5 rounded-xl border border-white/10 bg-zinc-950/65 p-4">
                  <div className="font-display text-sm font-bold text-sky-400">
                    Nút bấm Free Fire (Cảm ứng / Điện thoại)
                  </div>
                  <ul className="space-y-2.5 text-xs text-zinc-300">
                    <li>
                      <strong className="text-white">Cần điều khiển trái:</strong> Di chuyển 360 độ mượt mà, bấm nút <strong className="text-sky-300">CHẠY</strong> để chạy liên tục.
                    </li>
                    <li>
                      <strong className="text-white">Nút BẮN trái & phải:</strong> Có cả 2 nút bắn đúng chuẩn Free Fire — kéo nhẹ nút bắn lớn bên phải lên trên để kéo tâm headshot.
                    </li>
                    <li>
                      <strong className="text-white">Vòng cung bên phải:</strong> Nút <strong className="text-white">Scope</strong>, <strong className="text-white">NHẢY</strong>, <strong className="text-white">NGỒI</strong>, <strong className="text-sky-300">Bom Keo</strong>, <strong className="text-emerald-300">Hồi máu</strong>, <strong className="text-amber-300">[X] Kỹ năng</strong> nằm gọn trong tầm ngón cái.
                    </li>
                    <li>
                      <strong className="text-white">Xoay góc nhìn:</strong> Vuốt trực tiếp ở vùng màn hình trống bên phải.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {tab === 'modes' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-amber-500/30 bg-zinc-950/70 p-4">
                <div className="font-display text-base font-bold text-amber-400">Sinh Tồn (Đảo 420m)</div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                  Nhảy dù xuống hòn đảo rộng lớn 420m với 20 địa danh, leo lên nhà 2 tầng & chòi bắn tỉa, nhặt vũ khí, tích xu mua hòm đồ và chạy bo để giành <strong className="text-amber-300">BOOYAH!</strong>
                </p>
                <div className="mt-3 text-[11px] text-zinc-400">33 người · Vòng bo thu hẹp dần</div>
              </div>
              <div className="rounded-xl border border-sky-500/30 bg-zinc-950/70 p-4">
                <div className="font-display text-base font-bold text-sky-400">Tử Chiến 4v4</div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                  Hai đội Xanh – Đỏ đối đầu theo hiệp. Đầu mỗi hiệp dùng tiền thưởng mua súng (MP40, M1887, AWM, Bom Keo, Giáp). Đội nào thắng đủ hiệp trước sẽ chiến thắng!
                </p>
                <div className="mt-3 text-[11px] text-zinc-400">Đấu đội · Có giai đoạn mua súng</div>
              </div>
              <div className="rounded-xl border border-orange-500/30 bg-zinc-950/70 p-4">
                <div className="font-display text-base font-bold text-orange-400">Lang Chiến 1v1</div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                  Solo BO9 trong lồng sắt cực căng! Cứ mỗi 2 vòng, bạn hoặc đối thủ được chọn cặp súng thi đấu. Khi chọn súng, con trỏ tự mở để bấm chọn nhanh chóng.
                </p>
                <div className="mt-3 text-[11px] text-zinc-400">Solo kỹ năng · Đổi lượt chọn súng</div>
              </div>
            </div>
          )}

          {tab === 'characters' && (
            <div className="space-y-4">
              <p className="text-xs leading-relaxed text-zinc-300">
                Vào mục <strong className="text-amber-300">Chiến Thuật</strong> để lắp đội hình gồm đúng{' '}
                <strong className="text-white">1 Nhân Vật Chính</strong> (kích hoạt bằng phím <strong className="text-amber-300">[X]</strong>) và{' '}
                <strong className="text-sky-300">3 Nhân Vật Phụ</strong> (tự động cộng chỉ số suốt trận, không cần bấm nút).
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-amber-500/25 bg-zinc-950/70 p-4">
                  <div className="flex items-center gap-2 font-display text-sm font-bold text-amber-300">
                    <Zap className="h-4 w-4" />
                    <span>Gợi ý Nhân Vật Chính nổi bật (12 tướng)</span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-zinc-300">
                    <li><strong className="text-white">Kaito Tốc Ảnh:</strong> Bức tốc +45% & giảm giật.</li>
                    <li><strong className="text-white">Wukong Bóng Ma:</strong> Tàng hình 5s khiến bot mất mục tiêu.</li>
                    <li><strong className="text-white">Skyler Phá Keo:</strong> Phá nổ ngay Bom Keo địch & hồi máu.</li>
                    <li><strong className="text-white">Tatsuya Đột Kích:</strong> Lướt nhanh 12m áp sát / thoát thân.</li>
                    <li><strong className="text-white">DJ Alok & K Sư Phụ:</strong> Hồi HP + Giáp liên tục khi giao tranh.</li>
                    <li><strong className="text-white">Iris Xuyên Keo:</strong> Bắn xuyên thẳng qua Bom Keo kẻ địch.</li>
                  </ul>
                </div>

                <div className="rounded-xl border border-sky-500/25 bg-zinc-950/70 p-4">
                  <div className="flex items-center gap-2 font-display text-sm font-bold text-sky-300">
                    <Shield className="h-4 w-4" />
                    <span>Combo 3 Nhân Vật Phụ khuyên dùng (14 tướng)</span>
                  </div>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-zinc-300">
                    <li><strong className="text-white">Tân thủ dễ thắng:</strong> Jota (hút máu) + Kapella (hồi máu mạnh) + Andrew (giảm sát thương).</li>
                    <li><strong className="text-white">Kéo tâm tốc độ:</strong> Dasha (+14% tốc bắn) + Moco (+20% Headshot) + Kelly (+12% tốc chạy).</li>
                    <li><strong className="text-white">Bắn tỉa tầm xa:</strong> Laura (giảm giật ADS) + Maro (+sát thương tầm xa) + Nairi (keo trâu +100 HP).</li>
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTactics();
                }}
                className="rounded-lg border border-amber-500/50 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-300 hover:bg-amber-500/25"
              >
                Mở Khu Chiến Thuật ngay →
              </button>
            </div>
          )}

          {tab === 'combat' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-4">
                <div className="font-display text-sm font-bold text-amber-400">
                  Mẹo kéo tâm Headshot & Độ Nhạy
                </div>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-300">
                  <li>
                    Mở <strong className="text-white">Độ Nhạy 6 thanh (0–200)</strong> ở Sảnh hoặc Tạm Dừng, thử chọn sẵn <strong className="text-amber-300">Kéo Tâm Pro</strong> nếu muốn vuốt nhẹ là lên đầu.
                  </li>
                  <li>
                    Khi địch ở tầm trung/xa, bật <strong className="text-white">Scope (Chuột phải / Q)</strong> và ngồi xuống (phím <strong className="text-white">C</strong>) để tâm thu cực nhỏ.
                  </li>
                  <li>
                    Nếu bắn tỉa <strong className="text-emerald-300">AWM</strong>, chọn preset <strong className="text-white">Sniper Êm</strong> để ghim đầu chuẩn từng pixel.
                  </li>
                </ul>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-4">
                <div className="font-display text-sm font-bold text-sky-400">
                  Mẹo đặt Bom Keo & Chống Bot Cao Thủ
                </div>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-zinc-300">
                  <li>
                    Vừa thấy máu tụt hoặc bị bắn tỉa, bấm ngay <strong className="text-sky-300">G / nút Bom Keo</strong> rồi ấn <strong className="text-emerald-300">4 / Hồi máu</strong> phía sau tường keo.
                  </li>
                  <li>
                    Bot hiện nay biết <strong className="text-white">đặt Bom Keo, đảo hướng, ngồi thụp và headshot</strong> — đừng đứng yên khi đấu súng!
                  </li>
                  <li>
                    Hãy tận dụng <strong className="text-white">mái nhà 2 tầng và chòi bắn tỉa</strong> để giữ lợi thế độ cao.
                  </li>
                </ul>
              </div>
            </div>
          )}

          {tab === 'map' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-4">
                <div className="font-display text-sm font-bold text-emerald-400">
                  Bản đồ Sinh Tồn mở rộng 420m · 20 Địa danh
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  Diện tích hòn đảo đã được mở rộng hơn gấp đôi với đại lộ kết nối các khu vực: Tháp Đồng Hồ, Xưởng Cơ Khí, Trạm Ra-đa, Đỉnh Quân Sự, Cảng Biển, Khu Dân Cư, Sân Bay Cổ, Rừng Nhiệt Đới, Nhà Máy Điện, Trạm Thiên Văn, Thành Cổ Đá, Cầu Cảng Nam...
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-4">
                <div className="flex items-center gap-2 font-display text-sm font-bold text-amber-400">
                  <Shirt className="h-4 w-4" />
                  <span>Chọn Trang Phục, Skin Súng & Bom Keo</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-300">
                  Bạn có thể đổi nhanh trang phục nhân vật ngay ở <strong className="text-white">thanh Chọn Trang Phục dưới mô hình 3D tại Sảnh Chính</strong>, hoặc vào tab <strong className="text-amber-300">Kho Đồ & Cửa Hàng</strong> để xem toàn bộ trang phục, skin súng (cộng tới +14% sát thương) và skin Bom Keo (tăng độ bền).
                </p>
                <p className="mt-2 text-[11px] text-zinc-400">
                  Chế độ chơi thử bắt đầu với 0 Kim Cương & 0 Vàng (mở sẵn 4 trang phục miễn phí để trải nghiệm). Đăng nhập tài khoản để tích lũy vàng, nạp Kim Cương và lưu bộ sưu tập!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWardrobe();
                  }}
                  className="mt-3 rounded-lg border border-white/20 bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800"
                >
                  Mở Kho Trang Phục →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-zinc-950/80 px-6 py-3.5">
          <span className="text-xs text-zinc-400">
            Bạn luôn có thể mở lại ô <strong className="text-zinc-200">Hướng Dẫn</strong> từ thanh trên cùng của Sảnh.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-zinc-800 px-4 py-2 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onStartMatch();
              }}
              className="font-display flex items-center gap-1.5 rounded-lg bg-amber-500 px-5 py-2 text-xs font-bold text-zinc-950 hover:bg-amber-400"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>VÀO TRẬN NGAY</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
