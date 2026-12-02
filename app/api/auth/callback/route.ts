import { NextResponse } from 'next/server';
import { createClient, ensureUserProfileExists } from '@/lib/server';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';
  
  // Kiểm tra xem Supabase/Google có trả về lỗi trực tiếp không
  const oauthError = searchParams.get('error_description') || searchParams.get('error');
  if (oauthError) {
    console.error("[auth-callback] Lỗi từ OAuth provider:", oauthError);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(oauthError)}`);
  }

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    
    if (error) {
      console.error("[auth-callback] Lỗi trao đổi code lấy session:", error.message);
      return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(error.message)}`);
    }
    
    if (data?.user) {
      // Đảm bảo thông tin user tồn tại trong bảng public.users
      await ensureUserProfileExists(supabase, data.user);
      
      // Đồng bộ profile cơ bản cho người dùng đăng nhập lần đầu; quyền Google Calendar được xin riêng khi đồng bộ lịch.
      
      // Đăng nhập thành công, chuyển hướng về trang chủ
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  // Nếu không có code và không có lỗi cụ thể
  return NextResponse.redirect(`${origin}/login?error=Google auth failed`);
}
