// app/components/ai/types.ts
export interface AiAssistantProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface ClassPayload {
  name: string;
  short_name: string;
  rate_per_session: number;
  type: 'FIXED' | 'EXTRA';
  selectedDays: number[];
  start_time: string;
  end_time: string;
  valid_from: string;
}

export interface UpdateSchedulePayload {
  classId: number;
  className: string;
  editSelectedDays: number[];
  editStartTime: string;
  editEndTime: string;
  editValidFrom: string;
}

export interface UpdateRatePayload {
  classId: number;
  className: string;
  rate_per_session: number;
  effectiveDate?: string;
}

export interface DeleteClassPayload {
  classId: number;
  className: string;
}

export interface CancelSessionPayload {
  classId: number;
  className: string;
  date: string;
  isCancelled: boolean;
}

export interface AddExtraSessionPayload {
  classId: number;
  className: string;
  date: string;
  start_time: string;
  end_time: string;
}

export interface CancelAndMakeupPayload {
  cancelSession: CancelSessionPayload;
  extraSession: AddExtraSessionPayload;
}

export interface DemoClassItem {
  id: number;
  name: string;
  short_name: string;
  rate_per_session: number;
  type: string;
  selectedDays: number[];
  start_time: string;
  end_time: string;
  valid_from: string;
  valid_to: string | null;
}

export interface Message {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  payload?: ClassPayload;
  updateSchedulePayload?: UpdateSchedulePayload;
  updateRatePayload?: UpdateRatePayload;
  deleteClassPayload?: DeleteClassPayload;
  cancelSessionPayload?: CancelSessionPayload;
  addExtraSessionPayload?: AddExtraSessionPayload;
  cancelAndMakeupPayload?: CancelAndMakeupPayload;
  resolved?: boolean;
  error?: boolean;
}

export interface AIResponse {
  type:
    | 'ANSWER'
    | 'CREATE_CLASS'
    | 'UPDATE_CLASS_SCHEDULE'
    | 'UPDATE_CLASS_RATE'
    | 'DELETE_CLASS'
    | 'CANCEL_CLASS_SESSION'
    | 'ADD_EXTRA_SESSION'
    | 'CANCEL_AND_MAKEUP';
  data: unknown;
  message: string;
}

export const DAYS_LABELS = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export const WELCOME_TEXT =
  'Xin chào! Tôi là Trợ lý Peanut AI. Bạn có thể trò chuyện với tôi để quản lý lịch dạy, đổi thù lao, báo nghỉ học và tính lương tự động.\n\n💡 Bạn muốn thử nghiệm mọi tính năng trợ lý ảo (tạo lớp, báo nghỉ bù, tính lương...) mà không ảnh hưởng đến dữ liệu thật?';

export const DEMO_WELCOME_TEXT =
  '🎮 **Đã bật Chế độ Chạy thử Tương tác (Demo)!**\n\nMọi thay đổi lịch học và lương ở chế độ này chỉ mang tính mô phỏng trên trình duyệt, không ảnh hưởng đến dữ liệu thực của bạn.\n\n👉 Bạn hãy bấm thử vào các gợi ý bên dưới hoặc tự gõ câu mô tả để trải nghiệm trợ lý nhé!';

export const DEFAULT_DEMO_CLASSES: DemoClassItem[] = [
  { id: 9001, name: 'Toán 7', short_name: 'T7', rate_per_session: 150000, type: 'FIXED', selectedDays: [2], start_time: '18:00', end_time: '20:00', valid_from: '2026-01-01', valid_to: null },
  { id: 9002, name: 'Anh 8', short_name: 'A8', rate_per_session: 180000, type: 'FIXED', selectedDays: [3], start_time: '19:30', end_time: '21:30', valid_from: '2026-01-01', valid_to: null },
  { id: 9003, name: 'Lý 11', short_name: 'L11', rate_per_session: 200000, type: 'FIXED', selectedDays: [5], start_time: '17:00', end_time: '19:00', valid_from: '2026-01-01', valid_to: null },
];

export const DEMO_SUGGESTIONS = [
  { label: '📝 Tạo lớp Toán 9', prompt: 'Tạo lớp Toán 9 thù lao 200k dạy Thứ 2, Thứ 4' },
  { label: '🕒 Sửa giờ học', prompt: 'Sửa giờ học lớp Toán 7 thành 19:30' },
  { label: '💰 Đổi thù lao', prompt: 'Đổi thù lao lớp Toán 7 thành 180k từ ngày mai' },
  { label: '❌ Báo nghỉ dạy', prompt: 'Hôm nay lớp Toán 7 xin nghỉ nhé' },
  { label: '🔄 Đổi lịch nghỉ bù', prompt: 'lớp Toán 7 hôm nay nghỉ bù sang Thứ 7 nhé' },
  { label: '📊 Tính lương', prompt: 'Tính thù lao tháng 5 được bao nhiêu tiền' },
];
