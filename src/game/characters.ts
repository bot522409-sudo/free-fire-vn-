import type { CharacterSkinId } from './types.ts';

export type ActiveCharacterId =
  | 'chrono_dash'
  | 'phantom_cloak'
  | 'alok_aura'
  | 'aegis_dome'
  | 'crimson_rage'
  | 'radar_hawk'
  | 'skyler_breaker'
  | 'tatsuya_blink'
  | 'k_master'
  | 'orion_drain'
  | 'iris_piercer'
  | 'homero_drone'
  | 'admin_destroyer';

export type PassiveCharacterId =
  | 'p_vamp'
  | 'p_rapid'
  | 'p_reload'
  | 'p_swift'
  | 'p_headshot'
  | 'p_medic'
  | 'p_gloo'
  | 'p_armor'
  | 'p_luqueta'
  | 'p_hayato'
  | 'p_laura'
  | 'p_antonio'
  | 'p_joseph'
  | 'p_maro'
  | 'p_admin_gloo'
  | 'p_admin_immortal'
  | 'p_admin_headshot';

export interface ActiveCharacterDef {
  id: ActiveCharacterId;
  name: string;
  title: string;
  skillName: string;
  skillShort: string;
  description: string;
  durationSec: number;
  cooldownSec: number;
  colorHex: string;
  auraColor: number;
  skinId: CharacterSkinId;
  adminOnly?: boolean;
}

export interface PassiveCharacterDef {
  id: PassiveCharacterId;
  name: string;
  title: string;
  skillName: string;
  statLabel: string;
  description: string;
  colorHex: string;
  skinId: CharacterSkinId;
  adminOnly?: boolean;
}

export interface TacticalLoadout {
  active: ActiveCharacterId;
  passives: [PassiveCharacterId, PassiveCharacterId, PassiveCharacterId];
}

export const ACTIVE_CHARACTERS: Record<ActiveCharacterId, ActiveCharacterDef> = {
  chrono_dash: {
    id: 'chrono_dash',
    name: 'Kaito Tốc Ảnh',
    title: 'Đột Kích · Chủ Động',
    skillName: 'Bức Tốc Siêu Thanh',
    skillShort: 'Bức Tốc',
    description: 'Tăng +45% tốc độ chạy và giảm -25% độ giật đạn trong 6 giây.',
    durationSec: 6,
    cooldownSec: 26,
    colorHex: '#38bdf8',
    auraColor: 0x38bdf8,
    skinId: 'shadow_ninja',
  },
  phantom_cloak: {
    id: 'phantom_cloak',
    name: 'Wukong Bóng Ma',
    title: 'Ám Sát · Chủ Động',
    skillName: 'Tàng Hình Vô Ảnh',
    skillShort: 'Tàng Hình',
    description: 'Tàng hình trong 5 giây khiến Bot mất mục tiêu và không khóa ngắm (bắn sẽ lộ diện).',
    durationSec: 5,
    cooldownSec: 32,
    colorHex: '#a78bfa',
    auraColor: 0xa78bfa,
    skinId: 'obsidian_phantom',
  },
  alok_aura: {
    id: 'alok_aura',
    name: 'DJ Alok',
    title: 'Hỗ Trợ · Chủ Động',
    skillName: 'Hào Quang Nhịp Điệu',
    skillShort: 'Hồi Máu',
    description: 'Tạo vòng năng lượng hồi +12 HP/giây và tăng +18% tốc chạy trong 6 giây.',
    durationSec: 6,
    cooldownSec: 28,
    colorHex: '#34d399',
    auraColor: 0x34d399,
    skinId: 'electric_titan',
  },
  aegis_dome: {
    id: 'aegis_dome',
    name: 'Chrono Băng Giá',
    title: 'Phòng Thủ · Chủ Động',
    skillName: 'Khiên Năng Lượng',
    skillShort: 'Khiên Giáp',
    description: 'Hồi ngay +70 Giáp và giảm -30% sát thương nhận vào trong 5 giây.',
    durationSec: 5,
    cooldownSec: 30,
    colorHex: '#22d3ee',
    auraColor: 0x22d3ee,
    skinId: 'ice_valkyrie',
  },
  crimson_rage: {
    id: 'crimson_rage',
    name: 'Huyết Ma Vương',
    title: 'Sát Thủ · Chủ Động',
    skillName: 'Cuồng Nộ Hỏa Lực',
    skillShort: 'Cuồng Bạo',
    description: 'Tăng +30% tốc độ bắn và +18% sát thương mọi vũ khí trong 5 giây.',
    durationSec: 5,
    cooldownSec: 32,
    colorHex: '#f87171',
    auraColor: 0xef4444,
    skinId: 'crimson_samurai',
  },
  radar_hawk: {
    id: 'radar_hawk',
    name: 'Ưng Nhãn Clu',
    title: 'Trinh Sát · Chủ Động',
    skillName: 'Quét Ra-đa Toàn Diện',
    skillShort: 'Quét Địch',
    description: 'Hiện đỏ vị trí mọi kẻ địch trong 85m trên bản đồ & tăng +25% sát thương Headshot trong 6s.',
    durationSec: 6,
    cooldownSec: 26,
    colorHex: '#fbbf24',
    auraColor: 0xf59e0b,
    skinId: 'solar_sovereign',
  },
  skyler_breaker: {
    id: 'skyler_breaker',
    name: 'Skyler Phá Keo',
    title: 'Đột Phá · Chủ Động',
    skillName: 'Sóng Âm Phá Keo',
    skillShort: 'Phá Keo',
    description: 'Phá tan lập tức các Bom Keo địch trong 45m & hồi ngay +18 HP cho mỗi bức keo vỡ (tối đa +72 HP).',
    durationSec: 3,
    cooldownSec: 24,
    colorHex: '#06b6d4',
    auraColor: 0x06b6d4,
    skinId: 'cyber_panda',
  },
  tatsuya_blink: {
    id: 'tatsuya_blink',
    name: 'Tatsuya Đột Kích',
    title: 'Áp Sát · Chủ Động',
    skillName: 'Phi Thân Tốc Biến',
    skillShort: 'Lướt Nhanh',
    description: 'Lướt tức thì 12m theo hướng nhìn để áp sát hoặc né đạn, kèm +25% tốc chạy trong 3s.',
    durationSec: 3,
    cooldownSec: 14,
    colorHex: '#fb923c',
    auraColor: 0xf97316,
    skinId: 'urban_runner',
  },
  k_master: {
    id: 'k_master',
    name: 'K Sư Phụ Jiujitsu',
    title: 'Bền Bỉ · Chủ Động',
    skillName: 'Chuyển Hóa Khí Công',
    skillShort: 'Hồi HP+Giáp',
    description: 'Hồi liên tục +8 HP và +12 Giáp mỗi giây trong 7 giây bất chấp đang giao tranh.',
    durationSec: 7,
    cooldownSec: 28,
    colorHex: '#eab308',
    auraColor: 0xfacc15,
    skinId: 'golden_emperor',
  },
  orion_drain: {
    id: 'orion_drain',
    name: 'Orion Hấp Huyết',
    title: 'Chiến Thần · Chủ Động',
    skillName: 'Vòng Xoáy Đỏ',
    skillShort: 'Hấp Huyết',
    description: 'Giảm -40% sát thương nhận & hút sinh lực kẻ địch trong 24m (+10 HP/s) suốt 4 giây.',
    durationSec: 4,
    cooldownSec: 30,
    colorHex: '#dc2626',
    auraColor: 0xdc2626,
    skinId: 'inferno_demon',
  },
  iris_piercer: {
    id: 'iris_piercer',
    name: 'Iris Xuyên Keo',
    title: 'Xạ Thủ · Chủ Động',
    skillName: 'Đạn Xuyên Phòng Thủ',
    skillShort: 'Xuyên Keo',
    description: 'Tăng +35% sát thương phá Bom Keo & +16% sát thương lên mục tiêu trong 6 giây.',
    durationSec: 6,
    cooldownSec: 26,
    colorHex: '#ec4899',
    auraColor: 0xec4899,
    skinId: 'crimson_valkyrie',
  },
  homero_drone: {
    id: 'homero_drone',
    name: 'Homer Mắt Bão',
    title: 'Điều Khiển · Chủ Động',
    skillName: 'Sóng Xung Kích Khóa Mục Tiêu',
    skillShort: 'Khóa Địch',
    description: 'Lộ diện kẻ địch gần nhất trong 65m, tăng +22% tốc bắn & giảm -35% độ giật trong 6 giây.',
    durationSec: 6,
    cooldownSec: 26,
    colorHex: '#818cf8',
    auraColor: 0x818cf8,
    skinId: 'shadow_ronin',
  },
  admin_destroyer: {
    id: 'admin_destroyer',
    name: 'Kẻ Hủy Diệt Trò Chơi',
    title: 'ĐỘC QUYỀN ADMIN · Chủ Động',
    skillName: 'Phán Quyết Diệt Thế',
    skillShort: 'DIỆT TẤT CẢ',
    description: 'Kích hoạt [X] giáng cột sấm tím hủy diệt toàn bản đồ, tiêu diệt TẤT CẢ kẻ địch ngay lập tức (kể cả trong phòng Online).',
    durationSec: 3,
    cooldownSec: 4,
    colorHex: '#c084fc',
    auraColor: 0x9333ea,
    skinId: 'alok_admin',
    adminOnly: true,
  },
};

export const PASSIVE_CHARACTERS: Record<PassiveCharacterId, PassiveCharacterDef> = {
  p_vamp: {
    id: 'p_vamp',
    name: 'Jota Huyết Thực',
    title: 'Phụ · Hồi phục',
    skillName: 'Hút Máu Hạ Gục',
    statLabel: '+35 HP / hạ gục',
    description: 'Hạ gục đối thủ hồi ngay +35 HP (nếu bắn headshot hồi +50 HP).',
    colorHex: '#fb7185',
    skinId: 'inferno_demon',
  },
  p_rapid: {
    id: 'p_rapid',
    name: 'Dasha Thần Tốc',
    title: 'Phụ · Tấn công',
    skillName: 'Xạ Thủ Liên Thanh',
    statLabel: '+14% tốc bắn',
    description: 'Tăng vĩnh viễn +14% tốc độ bắn cho tất cả súng AR, SMG, Shotgun và Sniper.',
    colorHex: '#f59e0b',
    skinId: 'golden_emperor',
  },
  p_reload: {
    id: 'p_reload',
    name: 'Nikita Băng Đạn',
    title: 'Phụ · Chiến thuật',
    skillName: 'Thay Đạn Siêu Tốc',
    statLabel: '-28% thay đạn',
    description: 'Giảm 28% thời gian thay đạn để luôn sẵn sàng giao tranh cận chiến.',
    colorHex: '#60a5fa',
    skinId: 'ghost_operator',
  },
  p_swift: {
    id: 'p_swift',
    name: 'Kelly Tia Chớp',
    title: 'Phụ · Cơ động',
    skillName: 'Chạy Nhanh Bứt Phá',
    statLabel: '+12% tốc chạy',
    description: 'Tăng vĩnh viễn +12% tốc độ di chuyển cơ bản khi đi bộ và chạy nhanh.',
    colorHex: '#38bdf8',
    skinId: 'arctic_ops',
  },
  p_headshot: {
    id: 'p_headshot',
    name: 'Moco Sát Thủ',
    title: 'Phụ · Sát thương',
    skillName: 'Ngắm Điểm Yếu',
    statLabel: '+20% Headshot',
    description: 'Tăng thêm +20% sát thương chí mạng khi bắn trúng đầu kẻ địch.',
    colorHex: '#ef4444',
    skinId: 'apex_assassin',
  },
  p_medic: {
    id: 'p_medic',
    name: 'Kapella Y Tá',
    title: 'Phụ · Hỗ trợ',
    skillName: 'Cấp Cứu Thần Kỳ',
    statLabel: 'Hồi nhanh +25 HP',
    description: 'Dùng Túi cứu thương nhanh hơn 30% và cộng thêm +25 HP mỗi lần hồi.',
    colorHex: '#4ade80',
    skinId: 'delta_commander',
  },
  p_gloo: {
    id: 'p_gloo',
    name: 'Nairi Bom Keo',
    title: 'Phụ · Phòng thủ',
    skillName: 'Gia Cố Keo Băng',
    statLabel: '+100 HP keo · +1 keo',
    description: 'Mỗi Bom Keo đặt ra tăng +100 độ bền và khởi đầu trận nhận thêm +1 Bom Keo.',
    colorHex: '#67e8f9',
    skinId: 'titanium_mech',
  },
  p_armor: {
    id: 'p_armor',
    name: 'Andrew Giáp Sắt',
    title: 'Phụ · Sinh tồn',
    skillName: 'Khung Giáp Bền Bỉ',
    statLabel: '-12% sát thương nhận',
    description: 'Giảm 12% sát thương từ đạn địch giúp bạn trụ vững trong giao tranh.',
    colorHex: '#94a3b8',
    skinId: 'storm_trooper',
  },
  p_luqueta: {
    id: 'p_luqueta',
    name: 'Luqueta Giáp Chiến',
    title: 'Phụ · Phòng thủ',
    skillName: 'Bất Khuất Chiến Trường',
    statLabel: '+25 Giáp / hạ gục',
    description: 'Mỗi khi hạ gục kẻ địch tự động hồi +25 Giáp để tiếp tục combat liên hoàn.',
    colorHex: '#38bdf8',
    skinId: 'frost_emperor',
  },
  p_hayato: {
    id: 'p_hayato',
    name: 'Hayato Xuyên Giáp',
    title: 'Phụ · Sát thương',
    skillName: 'Ý Chí Kiếm Sĩ',
    statLabel: '+22% DMG khi HP thấp',
    description: 'Khi máu dưới 60%, mọi phát bắn tăng thêm +22% sát thương chí tử.',
    colorHex: '#f43f5e',
    skinId: 'crimson_samurai',
  },
  p_laura: {
    id: 'p_laura',
    name: 'Laura Bắn Tỉa',
    title: 'Phụ · Chuẩn xác',
    skillName: 'Mắt Diều Hâu ADS',
    statLabel: '-35% độ tản đạn ADS',
    description: 'Khi bật ống ngắm (Scope), giảm -35% độ tản đạn & độ giật để ghim đầu cực chuẩn.',
    colorHex: '#2dd4bf',
    skinId: 'cyber_reaper',
  },
  p_antonio: {
    id: 'p_antonio',
    name: 'Antonio Săn Đạn',
    title: 'Phụ · Sinh tồn',
    skillName: 'Sức Bền Chiến Binh',
    statLabel: '+25 HP tối đa · +40 Giáp',
    description: 'Khởi đầu trận với +25 HP tối đa (225 HP) và có sẵn +40 Giáp bảo vệ.',
    colorHex: '#fbbf24',
    skinId: 'desert_rebel',
  },
  p_joseph: {
    id: 'p_joseph',
    name: 'Joseph Phản Xạ',
    title: 'Phụ · Cơ động',
    skillName: 'Bước Chân Né Đạn',
    statLabel: '+22% tốc chạy khi bị bắn',
    description: 'Mỗi khi trúng đạn địch, tăng +22% tốc độ di chuyển trong 1.8 giây để tránh combo.',
    colorHex: '#a3e635',
    skinId: 'urban_runner',
  },
  p_maro: {
    id: 'p_maro',
    name: 'Maro Tầm Xa',
    title: 'Phụ · Sát thương',
    skillName: 'Xạ Kích Đường Dài',
    statLabel: '+28% DMG tầm xa (>40m)',
    description: 'Sát thương tăng dần theo khoảng cách, cực mạnh cho AR và Sniper bắn từ trên cao.',
    colorHex: '#f97316',
    skinId: 'phoenix_lord',
  },
  p_admin_gloo: {
    id: 'p_admin_gloo',
    name: 'Vô Cực Keo (ADMIN)',
    title: 'ĐỘC QUYỀN ADMIN · Phụ',
    skillName: 'Tường Keo Vĩnh Cửu',
    statLabel: '∞ Keo · Bền +9999',
    description: 'Bom Keo vô hạn không bao giờ hết và mỗi bức keo đặt ra có thêm +9999 HP độ bền gần như không thể phá.',
    colorHex: '#22d3ee',
    skinId: 'alok_admin',
    adminOnly: true,
  },
  p_admin_immortal: {
    id: 'p_admin_immortal',
    name: 'Bất Tử Tuyệt Đối (ADMIN)',
    title: 'ĐỘC QUYỀN ADMIN · Phụ',
    skillName: 'Thân Thể Bất Hoại',
    statLabel: 'Miễn 100% DMG',
    description: 'Miễn nhiễm hoàn toàn 100% sát thương từ bot, người chơi online và vòng bo. Máu & giáp luôn khóa đầy.',
    colorHex: '#facc15',
    skinId: 'alok_admin',
    adminOnly: true,
  },
  p_admin_headshot: {
    id: 'p_admin_headshot',
    name: 'Tự Động Headshot (ADMIN)',
    title: 'ĐỘC QUYỀN ADMIN · Phụ',
    skillName: 'Khóa Đầu Chí Mạng',
    statLabel: '100% Auto Headshot',
    description: 'Mọi viên đạn trúng kẻ địch (dù vào thân hay chân) đều tính 100% Headshot chí mạng, kèm nam châm kéo tâm vào đầu.',
    colorHex: '#c084fc',
    skinId: 'alok_admin',
    adminOnly: true,
  },
};

export const ACTIVE_CHARACTER_LIST = Object.keys(ACTIVE_CHARACTERS) as ActiveCharacterId[];
export const PASSIVE_CHARACTER_LIST = Object.keys(PASSIVE_CHARACTERS) as PassiveCharacterId[];

export const DEFAULT_TACTICAL_LOADOUT: TacticalLoadout = {
  active: 'chrono_dash',
  passives: ['p_vamp', 'p_rapid', 'p_swift'],
};

export const ADMIN_COMBO_LOADOUT: TacticalLoadout = {
  active: 'admin_destroyer',
  passives: ['p_admin_gloo', 'p_admin_immortal', 'p_admin_headshot'],
};

export function normalizeTacticalLoadout(
  input?: Partial<TacticalLoadout> | null,
  isAdmin = false
): TacticalLoadout {
  const activeCandidate = input?.active;
  const activeDef = activeCandidate && activeCandidate in ACTIVE_CHARACTERS
    ? ACTIVE_CHARACTERS[activeCandidate]
    : null;
  const active: ActiveCharacterId =
    activeDef && (!activeDef.adminOnly || isAdmin)
      ? activeDef.id
      : DEFAULT_TACTICAL_LOADOUT.active;

  const picked: PassiveCharacterId[] = [];
  if (Array.isArray(input?.passives)) {
    for (const p of input.passives) {
      const pDef = p && p in PASSIVE_CHARACTERS ? PASSIVE_CHARACTERS[p] : null;
      if (pDef && (!pDef.adminOnly || isAdmin) && !picked.includes(pDef.id)) {
        picked.push(pDef.id);
      }
      if (picked.length === 3) break;
    }
  }
  for (const fallback of PASSIVE_CHARACTER_LIST) {
    if (picked.length === 3) break;
    const pDef = PASSIVE_CHARACTERS[fallback];
    if (pDef.adminOnly && !isAdmin) continue;
    if (!picked.includes(fallback)) picked.push(fallback);
  }
  return {
    active,
    passives: [picked[0], picked[1], picked[2]],
  };
}
