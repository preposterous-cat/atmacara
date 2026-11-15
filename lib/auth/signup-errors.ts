import type { AuthError } from "@supabase/supabase-js";

/**
 * Maps Supabase sign-up failures to user-safe Indonesian messages. Raw provider
 * messages are never surfaced, and rate limiting is reported without revealing
 * whether an address is already registered.
 */
export function mapSignUpError(error: AuthError): string {
  if (error.status === 429) {
    return "Terlalu banyak percobaan. Silakan coba lagi beberapa saat lagi.";
  }
  if (error.code === "weak_password") {
    return "Password terlalu lemah. Gunakan kombinasi huruf dan angka.";
  }
  if (error.code === "signup_disabled") {
    return "Pendaftaran akun sedang dinonaktifkan.";
  }
  if (error.code === "email_address_invalid") {
    return "Alamat email tidak valid. Periksa kembali.";
  }
  if (error.code === "email_address_not_authorized") {
    return "Email ini tidak diizinkan untuk mendaftar. Hubungi administrator.";
  }
  return "Pendaftaran gagal. Periksa kembali data Anda.";
}
