import { serverEnv } from "@/lib/env";
import { FormMasuk } from "./form-masuk";

export default function HalamanMasuk() {
  return (
    <main>
      <h1>Masuk</h1>
      <FormMasuk demo={serverEnv.DEMO_LOGIN_ENABLED} />
    </main>
  );
}
