import type { Role } from "../src/lib/role";

/** Password bawaan akun demo. Jangan dipakai di database cloud. */
export const PASSWORD_DEMO_BAWAAN = "aduhai-demo-2026";

const PASSWORD_DEMO = process.env.DEMO_PASSWORD || PASSWORD_DEMO_BAWAAN;

/** Akun demo per role (OPD default: DPU). Dipakai login cepat dan seed. */
export const AKUN_DEMO: Record<Role, { email: string; password: string; nama: string }> = {
  warga: { email: "warga@demo.aduhai.id", password: PASSWORD_DEMO, nama: "Sumiyati (Demo Warga)" },
  admin: { email: "admin@demo.aduhai.id", password: PASSWORD_DEMO, nama: "Admin ADUHAI (Demo)" },
  operator: {
    email: "operator.dpu@demo.aduhai.id",
    password: PASSWORD_DEMO,
    nama: "Bambang Hartono (Demo Operator DPU)",
  },
  petugas: {
    email: "petugas.dpu@demo.aduhai.id",
    password: PASSWORD_DEMO,
    nama: "Slamet Riyadi (Demo Petugas DPU)",
  },
};

/** Seluruh akun demo yang di-seed, termasuk OPD kedua (Dishub). */
export const AKUN_DEMO_TAMBAHAN: {
  email: string;
  password: string;
  nama: string;
  role: Role;
  opdSingkatan: string;
}[] = [
  { ...AKUN_DEMO.operator, role: "operator", opdSingkatan: "DPU" },
  { ...AKUN_DEMO.petugas, role: "petugas", opdSingkatan: "DPU" },
  {
    email: "operator.dishub@demo.aduhai.id",
    password: PASSWORD_DEMO,
    nama: "Rina Wulandari (Demo Operator Dishub)",
    role: "operator",
    opdSingkatan: "Dishub",
  },
  {
    email: "petugas.dishub@demo.aduhai.id",
    password: PASSWORD_DEMO,
    nama: "Agus Prasetyo (Demo Petugas Dishub)",
    role: "petugas",
    opdSingkatan: "Dishub",
  },
];
