import prisma from "../database/prisma.js";
import { enviarResumenAlGrupo } from "../services/telegram.js";

// Sesiones en memoria: Map<telegramId, { step, hicisteBien, hicisteMal, puedesMejorar }>
const sesiones = new Map();

// ─── Utilidades ──────────────────────────────────────────────────────────────

function obtenerInicioDia() {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  return hoy;
}

async function yaRegistroHoy(telegramId) {
  const empleado = await prisma.empleado.findUnique({
    where: { telegramId },
    include: {
      auditorias: {
        where: { fecha: { gte: obtenerInicioDia() } },
      },
    },
  });
  return empleado && empleado.auditorias.length > 0;
}

async function obtenerOCrearEmpleado(ctx) {
  const telegramId = String(ctx.from.id);
  const nombre =
    `${ctx.from.first_name || ""} ${ctx.from.last_name || ""}`.trim() ||
    ctx.from.username ||
    "Sin nombre";
  const username = ctx.from.username || null;

  return prisma.empleado.upsert({
    where: { telegramId },
    update: { nombre, username },
    create: { telegramId, nombre, username },
  });
}

async function guardarAuditoria(empleadoId, sesion) {
  return prisma.auditoria.create({
    data: {
      hicisteBien: sesion.hicisteBien,
      hicisteMal: sesion.hicisteMal,
      puedesMejorar: sesion.puedesMejorar,
      empleadoId,
    },
  });
}

// ─── Handlers ─────────────────────────────────────────────────────────────────

export async function handleStart(ctx) {
  const telegramId = String(ctx.from.id);
  const nombre = ctx.from.first_name || "amigo";

  // Limpiar sesión previa si existe
  sesiones.delete(telegramId);

  if (await yaRegistroHoy(telegramId)) {
    await ctx.reply(
      `Hola ${nombre} 👋\n\nYa registraste tu auditoría del día de hoy.\n\nGracias. ✅`
    );
    return;
  }

  sesiones.set(telegramId, { step: 1, hicisteBien: "", hicisteMal: "", puedesMejorar: "" });

  await ctx.reply(
    `Hola *${nombre}* 👋\n\nVamos a registrar tu *auditoría diaria*.\n\n` +
      `*Pregunta 1 de 3*\n\n✅ ¿Qué hiciste *bien* hoy?`,
    { parse_mode: "Markdown" }
  );
}

export async function handleAuditoria(ctx) {
  const telegramId = String(ctx.from.id);
  const nombre = ctx.from.first_name || "amigo";

  if (await yaRegistroHoy(telegramId)) {
    await ctx.reply(
      `Hola ${nombre} 👋\n\nYa registraste tu auditoría del día de hoy.\n\nGracias. ✅`
    );
    return;
  }

  sesiones.set(telegramId, { step: 1, hicisteBien: "", hicisteMal: "", puedesMejorar: "" });

  await ctx.reply(
    `Hola *${nombre}* 👋\n\nVamos a registrar tu *auditoría diaria*.\n\n` +
      `*Pregunta 1 de 3*\n\n✅ ¿Qué hiciste *bien* hoy?`,
    { parse_mode: "Markdown" }
  );
}

export async function handleMensaje(ctx) {
  const telegramId = String(ctx.from.id);
  const texto = ctx.message?.text?.trim();

  if (!texto) return;

  // Si no hay sesión activa, ignorar
  const sesion = sesiones.get(telegramId);
  if (!sesion) {
    await ctx.reply(
      "Para iniciar tu auditoría escribe /auditoria o /start 📋"
    );
    return;
  }

  switch (sesion.step) {
    case 1:
      sesion.hicisteBien = texto;
      sesion.step = 2;
      sesiones.set(telegramId, sesion);
      await ctx.reply(
        `*Pregunta 2 de 3*\n\n❌ ¿Qué hiciste *mal* hoy?`,
        { parse_mode: "Markdown" }
      );
      break;

    case 2:
      sesion.hicisteMal = texto;
      sesion.step = 3;
      sesiones.set(telegramId, sesion);
      await ctx.reply(
        `*Pregunta 3 de 3*\n\n📈 ¿Qué puedes *mejorar*?`,
        { parse_mode: "Markdown" }
      );
      break;

    case 3:
      sesion.puedesMejorar = texto;
      sesiones.delete(telegramId);

      try {
        // Guardar en base de datos
        const empleado = await obtenerOCrearEmpleado(ctx);
        const auditoria = await guardarAuditoria(empleado.id, sesion);

        // Enviar resumen al grupo
        await enviarResumenAlGrupo({
          nombre: empleado.nombre,
          username: empleado.username,
          hicisteBien: sesion.hicisteBien,
          hicisteMal: sesion.hicisteMal,
          puedesMejorar: sesion.puedesMejorar,
          fecha: auditoria.fecha,
        });

        await ctx.reply(
          `✅ ¡Gracias!\n\nTu auditoría fue *registrada correctamente*.\n\nHasta mañana 👋`,
          { parse_mode: "Markdown" }
        );
      } catch (error) {
        console.error("Error al guardar auditoría:", error);
        await ctx.reply(
          "❌ Ocurrió un error al guardar tu auditoría. Por favor intenta de nuevo con /auditoria"
        );
      }
      break;
  }
}
