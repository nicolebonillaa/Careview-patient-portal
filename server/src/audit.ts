import type { FastifyRequest } from "fastify";
import { prisma } from "./db.js";

export type AuditEntry = {
  userId?: string | null;
  action: string;
  resourceType?: string | null;
  patientRef?: string | null;
  status: "success" | "failure" | "denied";
};

// Append-only: nothing in the app updates or deletes audit rows.
export async function audit(request: FastifyRequest, e: AuditEntry) {
  await prisma.auditLog.create({
    data: {
      userId: e.userId ?? null,
      action: e.action,
      resourceType: e.resourceType ?? null,
      patientRef: e.patientRef ?? null,
      status: e.status,
      ip: request.ip,
      userAgent: request.headers["user-agent"]?.slice(0, 300) ?? null,
    },
  });
}

export async function listAudit(page: number, pageSize: number) {
  const [total, rows] = await Promise.all([
    prisma.auditLog.count(),
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { user: { select: { displayName: true, role: true } } },
    }),
  ]);

  return {
    total,
    page,
    pageSize,
    items: rows.map((r) => ({
      id: r.id,
      createdAt: r.createdAt.toISOString(),
      action: r.action,
      resourceType: r.resourceType,
      patientRef: r.patientRef,
      status: r.status,
      ip: r.ip,
      user: r.user ? { displayName: r.user.displayName, role: r.user.role } : null,
    })),
  };
}