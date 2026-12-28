/* ============================================================
   SHOOT'N'CATS — публичные настройки push-уведомлений (FCM).
   Оба значения можно также задать прямо в игре:
   Настройки → «УВЕДОМЛЕНИЯ НА ТЕЛЕФОН (FCM)» — они сохранятся
   в Firebase (market/social/config/push) и подхватятся на всех устройствах.
   ============================================================ */
window.PUSH_CONFIG = {
  // Публичный VAPID-ключ: Firebase Console → Project settings →
  // Cloud Messaging → Web Push certificates → Generate key pair
  vapidKey: '',
  // URL развёрнутого бесплатного Cloudflare Worker из папки push-worker/
  // Например: https://shootncats-push.<ваш-аккаунт>.workers.dev
  workerUrl: ''
};
