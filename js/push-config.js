/* ============================================================
   SHOOT'N'CATS — настройки push-уведомлений (FCM).
   ЗАДАЮТСЯ ТОЛЬКО ЗДЕСЬ, В КОДЕ. Игроки ничего не настраивают
   и не могут менять адреса через интерфейс.
   ============================================================ */
window.PUSH_CONFIG = {
  // Публичный VAPID-ключ: Firebase Console → Project settings →
  // Cloud Messaging → Web Push certificates → Generate key pair
  vapidKey: 'BOAYJhU-UHeL8wuq4XVl_UPA4Z3LcUopb0b2q0TbHVceqnYCrVSk6OKuDg1tmGES_Mx3ZNeQSykn1VZJFUjEbd0',
  // URL развёрнутого бесплатного Cloudflare Worker из папки push-worker/
  // Например: https://shootncats-push.<ваш-аккаунт>.workers.dev
  workerUrl: 'https://shootncats-push.cat743000.workers.dev'
};

