import { bot } from "../bot/bot.js";

/**
 * Envia el resumen de la auditoría al grupo de Telegram.
 * @param {Object} datos - { nombre, username, hicisteBien, hicisteMal, puedesMejorar, fecha }
 */
export async function enviarResumenAlGrupo(datos) {
  const groupId = process.env.GROUP_CHAT_ID;

  if (!groupId) {
    console.warn("⚠️  GROUP_CHAT_ID no configurado en .env — no se envió al grupo.");
    return;
  }

  const fecha = new Date(datos.fecha).toLocaleDateString("es-MX", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  const mensaje =
    `📋 *AUDITORÍA DIARIA*\n\n` +
    `👤 *Nombre:*\n${datos.nombre}\n\n` +
    `👤 *Usuario:*\n${datos.username ? "@" + datos.username : "Sin usuario"}\n\n` +
    `📅 *Fecha:*\n${fecha}\n\n` +
    `────────────────────\n\n` +
    `✅ *¿Qué hiciste bien?*\n\n${datos.hicisteBien}\n\n` +
    `────────────────────\n\n` +
    `❌ *¿Qué hiciste mal?*\n\n${datos.hicisteMal}\n\n` +
    `────────────────────\n\n` +
    `📈 *¿Qué puedes mejorar?*\n\n${datos.puedesMejorar}\n\n` +
    `────────────────────`;

  await bot.api.sendMessage(groupId, mensaje, { parse_mode: "Markdown" });
}
