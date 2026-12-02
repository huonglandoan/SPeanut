import { NextResponse } from 'next/server';
import { getAuthenticatedUserId, createClient } from '@/lib/server';
import { CalendarService } from '../../../services/calendar';
import { groupClassesFromV2Records } from '../../../services/class/types';
import {
  getTodayDateStr,
  parseDateParts,
  type CalendarBundle,
  type ClassRateRecord,
  type ClassRecord,
  type ClassScheduleRecord,
  type ExtraIncomeRecord,
} from '@/lib/payroll';
import { buildAiSystemPrompt, calculateSalaryStats } from './prompt';
import { callGemini, callNineRouter } from './gemini';

export const maxDuration = 60;

function isSafeExternalRouterUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\.|^10\.|^192\.168\.|^169\.254\.|^0\.|^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === '::1'
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

interface DemoClassPayload {
  id: number;
  name: string;
  short_name: string;
  rate_per_session: number;
  type: 'FIXED' | 'EXTRA';
  day_of_week?: number;
  selectedDays?: number[];
  start_time: string;
  end_time: string;
  valid_from: string;
  valid_to?: string | null;
}

async function buildAiContext(
  userId: string,
  currentYear: number,
  isDemoMode: boolean,
  demoClasses?: DemoClassPayload[]
) {
  if (isDemoMode) {
    const rawList: DemoClassPayload[] = demoClasses || [
      {
        id: 9001,
        name: 'Toán 7',
        short_name: 'T7',
        rate_per_session: 150000,
        type: 'FIXED',
        day_of_week: 2,
        start_time: '18:00',
        end_time: '20:00',
        valid_from: `${currentYear}-01-01`,
        valid_to: null,
      },
      {
        id: 9002,
        name: 'Anh 8',
        short_name: 'A8',
        rate_per_session: 180000,
        type: 'FIXED',
        day_of_week: 3,
        start_time: '19:30',
        end_time: '21:30',
        valid_from: `${currentYear}-01-01`,
        valid_to: null,
      },
      {
        id: 9003,
        name: 'Lý 11',
        short_name: 'L11',
        rate_per_session: 200000,
        type: 'FIXED',
        day_of_week: 5,
        start_time: '17:00',
        end_time: '19:00',
        valid_from: `${currentYear}-01-01`,
        valid_to: null,
      },
    ];

    const classes: ClassRecord[] = rawList.map((c) => ({
      id: c.id,
      name: c.name,
      short_name: c.short_name,
      type: c.type,
    }));
    const rates: ClassRateRecord[] = rawList.map((c, idx) => ({
      id: idx + 1,
      class_id: c.id,
      rate_per_session: Number(c.rate_per_session || 0),
      valid_from: c.valid_from,
      valid_to: null,
    }));
    const schedules: ClassScheduleRecord[] = rawList.flatMap((c) => {
      const days =
        Array.isArray(c.selectedDays) && c.selectedDays.length > 0
          ? c.selectedDays
          : [c.day_of_week ?? 1];
      return days.map((dow, idx) => ({
        id: c.id * 10 + idx,
        class_id: c.id,
        day_of_week: dow,
        start_time: c.start_time,
        end_time: c.end_time,
        valid_from: c.valid_from,
        valid_to: c.valid_to ?? null,
      }));
    });

    const bundle: CalendarBundle = { classes, rates, schedules, overrides: [] };
    return {
      statsYear: calculateSalaryStats(currentYear, bundle, []),
      dbContext: { classes: rawList, overrides: [], extraIncomes: [] },
    };
  }

  try {
    const supabase = await createClient();
    const [bundle, extraRes] = await Promise.all([
      CalendarService.fetchCalendarBundle(userId),
      supabase
        .from('extra_incomes')
        .select('id, year, month, name, amount, status, reject_reason')
        .eq('user_id', userId)
        .eq('year', currentYear),
    ]);

    const extraIncomes = (extraRes.data || []) as ExtraIncomeRecord[];
    const grouped = groupClassesFromV2Records(bundle.classes, bundle.rates, bundle.schedules);

    return {
      statsYear: calculateSalaryStats(currentYear, bundle, extraIncomes),
      dbContext: {
        classes: grouped.map((g) => ({
          id: g.classId,
          name: g.name,
          short_name: g.short_name,
          type: g.type,
          current_rate: g.currentRate,
          daysOfWeek: g.daysOfWeek,
          start_time: g.startTime,
          end_time: g.endTime,
          valid_from: g.validFrom,
          valid_to: g.validTo,
          rates: g.rates,
          periods: g.periods,
        })),
        overrides: bundle.overrides,
        extraIncomes,
      },
    };
  } catch (dbErr) {
    console.error('Lỗi khi truy vấn DB làm ngữ cảnh AI:', dbErr);
    return { statsYear: {}, dbContext: {} };
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json(
        { error: 'Phiên đăng nhập hết hạn hoặc chưa đăng nhập.' },
        { status: 401 }
      );
    }

    const { message, currentPayload, isDemoMode, demoClasses } = await request.json();
    if (!message || !message.trim()) {
      return NextResponse.json({ error: 'Nội dung tin nhắn trống.' }, { status: 400 });
    }

    const todayStr = getTodayDateStr();
    const currentYear = parseDateParts(todayStr).year;
    const { statsYear, dbContext } = await buildAiContext(
      userId,
      currentYear,
      Boolean(isDemoMode),
      demoClasses
    );

    const systemPrompt = buildAiSystemPrompt(todayStr, currentYear, statsYear, dbContext);
    const contextPrompt = currentPayload
      ? `\n\nDƯỚI ĐÂY LÀ NHÁP LỚP HỌC MỚI ĐANG ĐƯỢC CHỜ XÁC NHẬN:\n${JSON.stringify(currentPayload, null, 2)}\n\nNếu người dùng yêu cầu điều chỉnh chi tiết lớp mới này, hãy giữ nguyên các trường khác và trả về JSON có type = "CREATE_CLASS".`
      : '';

    const geminiResult = await callGemini(
      `${systemPrompt}${contextPrompt}\n\nYêu cầu của người dùng:\n"${message}"`
    );
    let assistantMessage = geminiResult.text;

    if (!assistantMessage) {
      const envUrl = process.env.NINEROUTER_URL;
      const headerUrl = request.headers.get('x-ninerouter-url');
      if (!envUrl && headerUrl && !isSafeExternalRouterUrl(headerUrl)) {
        return NextResponse.json(
          { error: 'URL 9Router không hợp lệ (chỉ chấp nhận HTTPS domain công khai).' },
          { status: 400 }
        );
      }

      const ninerouterUrl = envUrl || headerUrl;
      const ninerouterKey =
        process.env.NINEROUTER_KEY || request.headers.get('x-ninerouter-key');

      if (!ninerouterUrl) {
        return NextResponse.json(
          {
            error: 'Chưa cấu hình AI',
            message:
              geminiResult.attempted && geminiResult.failed
                ? 'Google AI không phản hồi và chưa cấu hình 9Router dự phòng. Vui lòng mở Cài đặt ⚙️ trong cửa sổ chat để nhập 9Router URL.'
                : 'Chưa cấu hình GEMINI_API_KEY hoặc 9Router URL. Vui lòng mở Cài đặt ⚙️ trong cửa sổ chat để nhập thông tin kết nối.',
          },
          { status: 400 }
        );
      }

      assistantMessage = await callNineRouter(
        ninerouterUrl,
        ninerouterKey,
        systemPrompt + contextPrompt,
        message
      );
    }

    let cleanJson = assistantMessage.trim();
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
    }

    try {
      const parsedData = JSON.parse(cleanJson);
      return NextResponse.json({ success: true, data: parsedData }, { status: 200 });
    } catch {
      return NextResponse.json(
        {
          error: 'Lỗi giải mã thông tin lớp',
          message:
            'Trợ lý ảo trả về dữ liệu không hợp lệ. Vui lòng thử lại với câu mô tả chi tiết hơn.',
          raw: assistantMessage,
        },
        { status: 500 }
      );
    }
  } catch (error: unknown) {
    const errObj = error as { _friendly?: boolean; code?: string; message?: string };
    const friendlyMessage = errObj?._friendly
      ? errObj.message || 'Lỗi AI'
      : 'Trợ lý AI gặp sự cố. Vui lòng thử lại sau.';
    return NextResponse.json(
      { error: 'Lỗi phân tích câu lệnh AI', message: friendlyMessage },
      { status: 500 }
    );
  }
}
