/** Indonesian text for the Supabase auth errors visitors can run into. */
export function authErrorMessage(error: { message: string; code?: string }): string {
  const text = `${error.code ?? ""} ${error.message}`.toLowerCase();

  if (text.includes("invalid_credentials") || text.includes("invalid login credentials"))
    return "Email, username, atau kata sandi salah. Periksa kembali lalu coba lagi.";
  if (text.includes("email_not_confirmed") || text.includes("not confirmed"))
    return "Email akun ini belum dikonfirmasi. Hubungi admin untuk bantuan.";
  if (text.includes("rate_limit") || text.includes("rate limit") || text.includes("security purposes"))
    return "Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.";
  if (text.includes("same_password") || text.includes("different from the old"))
    return "Kata sandi baru harus berbeda dari kata sandi lama.";
  if (text.includes("weak_password") || text.includes("password should be"))
    return "Kata sandi terlalu lemah. Gunakan kata sandi yang lebih panjang.";
  if (text.includes("expired") || text.includes("session") || text.includes("jwt"))
    return "Tautan atau sesi sudah tidak berlaku. Minta tautan reset yang baru.";
  return "Permintaan belum berhasil diproses. Coba lagi beberapa saat lagi.";
}
