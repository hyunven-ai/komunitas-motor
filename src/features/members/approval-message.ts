export interface ApprovedAccount {
  fullName: string;
  memberNumber: string;
  username: string;
  password: string;
}

/** WhatsApp text for a newly approved member. Text between asterisks is shown in bold. */
export function approvalMessage(account: ApprovedAccount, siteUrl: string): string {
  return `Halo *${account.fullName.trim()}*,

Selamat! Pendaftaran Anda di *Borneo Bikers* telah disetujui. 🏍

No. Anggota: *${account.memberNumber}*

*Data login portal anggota*
Username: ${account.username}
Kata sandi sementara:
${account.password}

Masuk di sini:
${siteUrl}/login

Demi keamanan, segera ganti kata sandi melalui menu *Lupa Kata Sandi* di halaman login. Jangan bagikan data ini kepada siapa pun, termasuk pengurus.

Jika ada kendala, balas pesan ini.

Salam persaudaraan,
Pengurus Borneo Bikers`;
}
