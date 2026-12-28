/* ============================================================
   SHOOT'N'CATS — настройки push-уведомлений (FCM).
   ЗАДАЮТСЯ ТОЛЬКО ЗДЕСЬ, В КОДЕ. Игроки ничего не настраивают
   и не могут менять адреса через интерфейс.
   ============================================================ */
window.PUSH_CONFIG = {
  // Публичный VAPID-ключ: Firebase Console → Project settings →
  // Cloud Messaging → Web Push certificates → Generate key pair
  vapidKey: '',
  // URL развёрнутого бесплатного Cloudflare Worker из папки push-worker/
  // Например: https://shootncats-push.<ваш-аккаунт>.workers.dev
  workerUrl: ''
};

