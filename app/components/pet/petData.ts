export interface PetStage {
  level: number;
  title: string;
  shortTitle: string;
  minExp: number;
  image: string;
  tagline: string;
}

export interface StoredPetState {
  nickname: string;
  lastWaterDate: string | null;
  streak: number;
  careExp: number;
  dailyPatDate: string | null;
  dailyPatCount: number;
  totalPats: number;
  selectedStageLevel: number | null;
}

export const HAPPY_MASCOT_IMAGE = '/mascot/peanut-happy.png';
export const MAX_DAILY_PAT_EXP = 10;
export const WATER_DAILY_EXP = 15;
export const EXP_PER_SESSION = 20;

export const PET_STAGES: PetStage[] = [
  {
    level: 1,
    title: 'Đậu Mầm Ngại Ngùng',
    shortTitle: 'Đậu Mầm',
    minExp: 0,
    image: '/mascot/peanut-1.png',
    tagline: 'Mới nhú mầm thôi, nhớ ghé tưới nước cho mình mỗi ngày nha!',
  },
  {
    level: 2,
    title: 'Đậu Năng Động',
    shortTitle: 'Năng Động',
    minExp: 40,
    image: '/mascot/peanut-2.png',
    tagline: 'Bắt nhịp đi dạy đều đặn rồi, tinh thần phơi phới luôn!',
  },
  {
    level: 3,
    title: 'Đậu Trợ Giảng',
    shortTitle: 'Trợ Giảng',
    minExp: 100,
    image: '/mascot/peanut-3.png',
    tagline: 'Đeo kính mở giáo án — chuẩn phong thái gia sư uy tín!',
  },
  {
    level: 4,
    title: 'Đậu Phù Thủy Tri Thức',
    shortTitle: 'Phù Thủy',
    minExp: 200,
    image: '/mascot/peanut-4.png',
    tagline: 'Vung đũa sao một cái là học sinh hiểu bài rẹt rẹt!',
  },
  {
    level: 5,
    title: 'Đậu Hoàng Gia',
    shortTitle: 'Hoàng Gia',
    minExp: 350,
    image: '/mascot/peanut-5.png',
    tagline: 'Đỉnh chóp tháng này! Đội vương miện thong thả đếm lương thôi!',
  },
];

const DEFAULT_PET_STATE: StoredPetState = {
  nickname: 'Bé Đậu',
  lastWaterDate: null,
  streak: 0,
  careExp: 0,
  dailyPatDate: null,
  dailyPatCount: 0,
  totalPats: 0,
  selectedStageLevel: null,
};

function getStorageKey(userEmail?: string | null): string {
  const safeId = (userEmail || 'guest').trim().toLowerCase();
  return `speanut_pet_v1_${safeId}`;
}

export function loadPetState(userEmail?: string | null): StoredPetState {
  if (typeof window === 'undefined') return { ...DEFAULT_PET_STATE };
  try {
    const raw = window.localStorage.getItem(getStorageKey(userEmail));
    if (!raw) return { ...DEFAULT_PET_STATE };
    const parsed = JSON.parse(raw) as Partial<StoredPetState>;
    return {
      nickname:
        typeof parsed.nickname === 'string' && parsed.nickname.trim()
          ? parsed.nickname.trim().slice(0, 20)
          : DEFAULT_PET_STATE.nickname,
      lastWaterDate: typeof parsed.lastWaterDate === 'string' ? parsed.lastWaterDate : null,
      streak: Number.isFinite(Number(parsed.streak)) ? Math.max(0, Number(parsed.streak)) : 0,
      careExp: Number.isFinite(Number(parsed.careExp)) ? Math.max(0, Number(parsed.careExp)) : 0,
      dailyPatDate: typeof parsed.dailyPatDate === 'string' ? parsed.dailyPatDate : null,
      dailyPatCount: Number.isFinite(Number(parsed.dailyPatCount))
        ? Math.max(0, Number(parsed.dailyPatCount))
        : 0,
      totalPats: Number.isFinite(Number(parsed.totalPats))
        ? Math.max(0, Number(parsed.totalPats))
        : 0,
      selectedStageLevel:
        typeof parsed.selectedStageLevel === 'number' &&
        parsed.selectedStageLevel >= 1 &&
        parsed.selectedStageLevel <= PET_STAGES.length
          ? parsed.selectedStageLevel
          : null,
    };
  } catch {
    return { ...DEFAULT_PET_STATE };
  }
}

export function savePetState(userEmail: string | null | undefined, state: StoredPetState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(userEmail), JSON.stringify(state));
  } catch {}
}

export function getYesterdayDateStr(todayStr: string): string {
  const [y, m, d] = todayStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) - 1);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function hasWateredToday(userEmail: string | null | undefined, todayStr: string): boolean {
  const state = loadPetState(userEmail);
  return state.lastWaterDate === todayStr;
}

export function resolvePetStage(totalExp: number) {
  let currentStage = PET_STAGES[0];
  for (const stage of PET_STAGES) {
    if (totalExp >= stage.minExp) {
      currentStage = stage;
    }
  }
  const nextStage = PET_STAGES.find((s) => s.level === currentStage.level + 1) || null;
  if (!nextStage) {
    return { currentStage, nextStage: null, progressPct: 100, expToNext: 0 };
  }
  const span = Math.max(1, nextStage.minExp - currentStage.minExp);
  const gained = Math.max(0, totalExp - currentStage.minExp);
  return {
    currentStage,
    nextStage,
    progressPct: Math.min(100, Math.round((gained / span) * 100)),
    expToNext: Math.max(0, nextStage.minExp - totalExp),
  };
}

export function buildGreetingQuote(params: {
  todaySessionsCount: number;
  completedSessionsCount: number;
  stage: PetStage;
}): string {
  const { todaySessionsCount, completedSessionsCount, stage } = params;
  if (todaySessionsCount >= 3) {
    return `Hôm nay tận ${todaySessionsCount} ca dạy lận! Nhớ uống nước giữ giọng nha!`;
  }
  if (todaySessionsCount > 0) {
    return `Hôm nay có ${todaySessionsCount} ca dạy — cố lên, mình cổ vũ bạn nè!`;
  }
  if (completedSessionsCount > 0) {
    return `Tháng này bạn đã cày ${completedSessionsCount} buổi rồi, hôm nay xả hơi chút nhé!`;
  }
  return stage.tagline;
}

export const PAT_QUOTES = [
  'Hehe nhột quá, thương bạn ghê!',
  'Chạm cái là tụt hết mệt mỏi luôn nè!',
  'Dạy giỏi, lương cao, học sinh ngoan ngoãn nha!',
  'Tặng bạn 100 điểm năng lượng tích cực!',
  'Hôm nay nhớ tự thưởng món ngon sau giờ dạy nhé!',
  'Đậu mũm mĩm lên là nhờ công bạn đó!',
];
