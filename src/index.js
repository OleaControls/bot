import dotenv from "dotenv";
dotenv.config();

import cron from "node-cron";
import { bot } from "./bot/bot.js";
import { handleStart, handleAuditoria, handleMensaje, handleHistorial } from "./bot/handlers.js";

// ─── Comandos ─────────────────────────────────────────────────────────────────

bot.command("start", handleStart);
bot.command("auditoria", handleAuditoria);
bot.command("chatid", (ctx) => ctx.reply(`Chat ID: ${ctx.chat.id}`));
bot.command("historial", handleHistorial);

// ─── Mensajes de texto ────────────────────────────────────────────────────────

bot.on("message:text", handleMensaje);

// ─── Recordatorio diario (lunes a viernes a las 6:00 PM) ──────────────────────

cron.schedule("0 18 * * 1-5", async () => {
  const groupId = process.env.GROUP_CHAT_ID;
  if (!groupId) return;

  try {
    await bot.api.sendMessage(
      groupId,
      `⏰ *Recordatorio*\n\nNo olvides registrar tu *auditoría del día*.\n\nEscribe /auditoria para comenzar.`,
      { parse_mode: "Markdown" }
    );
    console.log("✅ Recordatorio enviado al grupo.");
  } catch (error) {
    console.error("Error al enviar recordatorio:", error.message);
  }
});

// ─── Iniciar bot ──────────────────────────────────────────────────────────────

bot.start({
  onStart: () => {
    console.log("🤖 Bot de auditoría iniciado correctamente.");
    console.log("📋 Comandos disponibles: /start, /auditoria");
  },
});
