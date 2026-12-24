/** Optional Telegram alert. It carries no name, phone or email: the broker opens the dashboard for those. */
export async function notifyBroker(id: number, grade: string) {
  const { TELEGRAM_BOT_TOKEN: t, TELEGRAM_CHAT_ID: c, SITE_URL } = process.env; if (!t || !c) return;
  try { await fetch(`https://api.telegram.org/bot${t}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(4000), body: JSON.stringify({ chat_id: c, text: `عميل جديد #${id}، تصنيف ${grade}\n${SITE_URL}/ar/dashboard` }) }); }
  catch { console.error('telegram alert failed for lead', id); }
}
