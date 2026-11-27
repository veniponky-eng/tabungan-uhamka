// Isi dua nilai ini dari Supabase: Project Settings → API
// (anon key memang boleh ada di web; keamanan dijaga oleh aturan RLS di database)
window.APP_CONFIG = {
  SUPABASE_URL: "https://ISI-PROJECT-ANDA.supabase.co",
  SUPABASE_ANON_KEY: "ISI-ANON-KEY-ANDA",
  // Domain email internal untuk login pakai username (tidak pernah dikirimi email)
  EMAIL_DOMAIN: "tabungan-uhamka.app"
};
