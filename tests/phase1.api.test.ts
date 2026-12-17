import crypto from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

interface UserRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface RefreshTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
}

interface MemberRecord {
  id: string;
  organizationId: string;
  userId: string;
  role: "OWNER" | "ADMIN" | "DEVELOPER" | "VIEWER";
  joinedAt: Date;
  updatedAt: Date;
}

interface ProjectRecord {
  id: string;
  organizationId: string;
  name: string;
  slug: string;
  platform: string;
  description: string | null;
  createdById: string | null;
  archivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

interface EnvironmentRecord {
  id: string;
  projectId: string;
  name: string;
  slug: string;
  type: "DEVELOPMENT" | "STAGING" | "PRODUCTION" | "CUSTOM";
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

interface ApiKeyRecord {
  id: string;
  projectId: string;
  environmentId: string | null;
  name: string;
  keyPrefix: string;
  keyHash: string;
  type: "INGESTION" | "MANAGEMENT";
  createdById: string | null;
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

interface AuditLogRecord {
  id: string;
  organizationId: string;
  actorUserId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Date;
}

const dbState = {
  users: [] as UserRecord[],
  refreshTokens: [] as RefreshTokenRecord[],
  organizations: [] as OrganizationRecord[],
  members: [] as MemberRecord[],
  projects: [] as ProjectRecord[],
  environments: [] as EnvironmentRecord[],
  apiKeys: [] as ApiKeyRecord[],
  auditLogs: [] as AuditLogRecord[],
  dbHealthy: true,
};

function resetDbState() {
  dbState.users = [];
  dbState.refreshTokens = [];
  dbState.organizations = [];
  dbState.members = [];
  dbState.projects = [];
  dbState.environments = [];
  dbState.apiKeys = [];
  dbState.auditLogs = [];
  dbState.dbHealthy = true;
}

function pickSelect<T extends Record<string, unknown>>(
  row: T,
  select?: Record<string, unknown>,
): Record<string, unknown> {
  if (!select) return { ...row };
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(select)) {
    if (v === true && k in row) {
      out[k] = row[k];
    }
  }
  return out;
}

function formatMemberWithUser(m: MemberRecord) {
  const u = dbState.users.find((x) => x.id === m.userId)!;
  return {
    ...m,
    user: {
      id: u.id,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
    },
  };
}

function formatApiKey(k: ApiKeyRecord) {
  const env = k.environmentId
    ? dbState.environments.find((e) => e.id === k.environmentId) ?? null
    : null;
  const user = k.createdById
    ? dbState.users.find((u) => u.id === k.createdById) ?? null
    : null;
  return {
    id: k.id,
    projectId: k.projectId,
    environmentId: k.environmentId,
    name: k.name,
    keyPrefix: k.keyPrefix,
    type: k.type,
    createdById: k.createdById,
    lastUsedAt: k.lastUsedAt,
    expiresAt: k.expiresAt,
    revokedAt: k.revokedAt,
    createdAt: k.createdAt,
    environment: env
      ? { id: env.id, name: env.name, slug: env.slug, type: env.type }
      : null,
    createdBy: user
      ? { id: user.id, name: user.name, email: user.email }
      : null,
  };
}

const mockPrisma: Record<string, unknown> = {
  $queryRaw: vi.fn(async () => {
    if (!dbState.dbHealthy) {
      throw new Error("DB down");
    }
    return [{ "?column?": 1 }];
  }),
  $disconnect: vi.fn(async () => {}),
  $transaction: vi.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(mockPrisma)),
  user: {
    findUnique: vi.fn(
      async ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: Record<string, unknown>;
      }) => {
        const user = dbState.users.find(
          (u) =>
            (where.id && u.id === where.id) ||
            (where.email && u.email === where.email),
        );
        if (!user) return null;
        if (!select) return { ...user };
        const result = pickSelect(user as unknown as Record<string, unknown>, select);
        if (select.memberships) {
          result.memberships = dbState.members
            .filter((m) => m.userId === user.id)
            .map((m) => ({
              role: m.role,
              organization: dbState.organizations.find(
                (o) => o.id === m.organizationId,
              )!,
            }));
        }
        return result;
      },
    ),
    create: vi.fn(
      async ({
        data,
        select,
      }: {
        data: { email: string; name: string; passwordHash: string };
        select?: Record<string, unknown>;
      }) => {
        const now = new Date();
        const user: UserRecord = {
          id: crypto.randomUUID(),
          email: data.email,
          name: data.name,
          passwordHash: data.passwordHash,
          isActive: true,
          lastLoginAt: null,
          createdAt: now,
          updatedAt: now,
        };
        dbState.users.push(user);
        return pickSelect(user as unknown as Record<string, unknown>, select);
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
        select,
      }: {
        where: { id: string };
        data: Partial<UserRecord>;
        select?: Record<string, unknown>;
      }) => {
        const user = dbState.users.find((u) => u.id === where.id)!;
        Object.assign(user, data, { updatedAt: new Date() });
        return pickSelect(user as unknown as Record<string, unknown>, select);
      },
    ),
  },
  refreshToken: {
    create: vi.fn(async ({ data }: { data: Omit<RefreshTokenRecord, "revokedAt" | "createdAt"> }) => {
      const record: RefreshTokenRecord = {
        ...data,
        userAgent: data.userAgent ?? null,
        ipAddress: data.ipAddress ?? null,
        revokedAt: null,
        createdAt: new Date(),
      };
      dbState.refreshTokens.push(record);
      return record;
    }),
    findUnique: vi.fn(async ({ where }: { where: { id: string } }) => {
      return dbState.refreshTokens.find((t) => t.id === where.id) ?? null;
    }),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<RefreshTokenRecord>;
      }) => {
        const token = dbState.refreshTokens.find((t) => t.id === where.id)!;
        Object.assign(token, data);
        return token;
      },
    ),
    updateMany: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { userId?: string; tokenHash?: string; revokedAt?: null };
        data: Partial<RefreshTokenRecord>;
      }) => {
        let count = 0;
        for (const t of dbState.refreshTokens) {
          if (where.userId && t.userId !== where.userId) continue;
          if (where.tokenHash && t.tokenHash !== where.tokenHash) continue;
          if (where.revokedAt === null && t.revokedAt !== null) continue;
          Object.assign(t, data);
          count += 1;
        }
        return { count };
      },
    ),
  },
  organization: {
    findUnique: vi.fn(
      async ({ where }: { where: { id?: string; slug?: string } }) => {
        const org = dbState.organizations.find(
          (o) =>
            (where.id && o.id === where.id) ||
            (where.slug && o.slug === where.slug),
        );
        if (!org) return null;
        return {
          ...org,
          _count: {
            members: dbState.members.filter((m) => m.organizationId === org.id).length,
            projects: dbState.projects.filter(
              (p) => p.organizationId === org.id && p.archivedAt === null,
            ).length,
          },
        };
      },
    ),
    create: vi.fn(
      async ({
        data,
      }: {
        data: {
          name: string;
          slug: string;
          createdById: string;
          members?: { create: { userId: string; role: MemberRecord["role"] } };
        };
      }) => {
        const now = new Date();
        const org: OrganizationRecord = {
          id: crypto.randomUUID(),
          name: data.name,
          slug: data.slug,
          createdById: data.createdById,
          createdAt: now,
          updatedAt: now,
        };
        dbState.organizations.push(org);
        if (data.members?.create) {
          dbState.members.push({
            id: crypto.randomUUID(),
            organizationId: org.id,
            userId: data.members.create.userId,
            role: data.members.create.role,
            joinedAt: now,
            updatedAt: now,
          });
        }
        return {
          ...org,
          _count: {
            members: dbState.members.filter((m) => m.organizationId === org.id).length,
            projects: 0,
          },
        };
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<OrganizationRecord>;
      }) => {
        const org = dbState.organizations.find((o) => o.id === where.id)!;
        Object.assign(org, data, { updatedAt: new Date() });
        return {
          ...org,
          _count: {
            members: dbState.members.filter((m) => m.organizationId === org.id).length,
            projects: dbState.projects.filter(
              (p) => p.organizationId === org.id && p.archivedAt === null,
            ).length,
          },
        };
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const idx = dbState.organizations.findIndex((o) => o.id === where.id);
      const [removed] = dbState.organizations.splice(idx, 1);
      dbState.members = dbState.members.filter((m) => m.organizationId !== where.id);
      return removed;
    }),
  },
  organizationMember: {
    findUnique: vi.fn(
      async ({
        where,
      }: {
        where: { organizationId_userId: { organizationId: string; userId: string } };
      }) => {
        return (
          dbState.members.find(
            (m) =>
              m.organizationId === where.organizationId_userId.organizationId &&
              m.userId === where.organizationId_userId.userId,
          ) ?? null
        );
      },
    ),
    findFirst: vi.fn(
      async ({
        where,
      }: {
        where: { id: string; organizationId: string };
      }) => {
        const m = dbState.members.find(
          (x) => x.id === where.id && x.organizationId === where.organizationId,
        );
        return m ? formatMemberWithUser(m) : null;
      },
    ),
    findMany: vi.fn(
      async ({
        where,
      }: {
        where: { userId?: string; organizationId?: string };
      }) => {
        if (where.userId) {
          return dbState.members
            .filter((m) => m.userId === where.userId)
            .map((m) => {
              const org = dbState.organizations.find((o) => o.id === m.organizationId)!;
              return {
                role: m.role,
                joinedAt: m.joinedAt,
                organization: {
                  ...org,
                  _count: {
                    members: dbState.members.filter((x) => x.organizationId === org.id)
                      .length,
                    projects: dbState.projects.filter(
                      (p) => p.organizationId === org.id && p.archivedAt === null,
                    ).length,
                  },
                },
              };
            });
        }
        return dbState.members
          .filter((m) => m.organizationId === where.organizationId)
          .map(formatMemberWithUser);
      },
    ),
    count: vi.fn(
      async ({
        where,
      }: {
        where: { organizationId: string; role?: MemberRecord["role"] };
      }) => {
        return dbState.members.filter(
          (m) =>
            m.organizationId === where.organizationId &&
            (!where.role || m.role === where.role),
        ).length;
      },
    ),
    create: vi.fn(
      async ({
        data,
      }: {
        data: { organizationId: string; userId: string; role: MemberRecord["role"] };
      }) => {
        const now = new Date();
        const member: MemberRecord = {
          id: crypto.randomUUID(),
          organizationId: data.organizationId,
          userId: data.userId,
          role: data.role,
          joinedAt: now,
          updatedAt: now,
        };
        dbState.members.push(member);
        return formatMemberWithUser(member);
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { role: MemberRecord["role"] };
      }) => {
        const m = dbState.members.find((x) => x.id === where.id)!;
        m.role = data.role;
        m.updatedAt = new Date();
        return formatMemberWithUser(m);
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const idx = dbState.members.findIndex((x) => x.id === where.id);
      const [removed] = dbState.members.splice(idx, 1);
      return removed;
    }),
  },
  project: {
    findUnique: vi.fn(
      async ({
        where,
      }: {
        where: {
          id?: string;
          organizationId_slug?: { organizationId: string; slug: string };
        };
      }) => {
        const p = dbState.projects.find(
          (x) =>
            (where.id && x.id === where.id) ||
            (where.organizationId_slug &&
              x.organizationId === where.organizationId_slug.organizationId &&
              x.slug === where.organizationId_slug.slug),
        );
        if (!p) return null;
        return {
          ...p,
          organization: dbState.organizations.find((o) => o.id === p.organizationId)!,
          environments: dbState.environments.filter((e) => e.projectId === p.id),
          _count: {
            apiKeys: dbState.apiKeys.filter(
              (k) => k.projectId === p.id && k.revokedAt === null,
            ).length,
          },
        };
      },
    ),
    findMany: vi.fn(
      async ({
        where,
      }: {
        where: {
          organization?: { members: { some: { userId: string } } };
          organizationId?: string;
          archivedAt?: null;
        };
      }) => {
        const userId = where.organization?.members.some.userId;
        const memberOrgIds = new Set(
          dbState.members.filter((m) => m.userId === userId).map((m) => m.organizationId),
        );
        return dbState.projects
          .filter(
            (p) =>
              memberOrgIds.has(p.organizationId) &&
              (!where.organizationId || p.organizationId === where.organizationId) &&
              (where.archivedAt === undefined || p.archivedAt === null),
          )
          .map((p) => ({
            ...p,
            organization: dbState.organizations.find((o) => o.id === p.organizationId)!,
            environments: dbState.environments.filter((e) => e.projectId === p.id),
            _count: {
              apiKeys: dbState.apiKeys.filter(
                (k) => k.projectId === p.id && k.revokedAt === null,
              ).length,
            },
          }));
      },
    ),
    count: vi.fn(
      async ({
        where,
      }: {
        where: {
          organization?: { members: { some: { userId: string } } };
          organizationId?: string;
          archivedAt?: null;
        };
      }) => {
        const userId = where.organization?.members.some.userId;
        const memberOrgIds = new Set(
          dbState.members.filter((m) => m.userId === userId).map((m) => m.organizationId),
        );
        return dbState.projects.filter(
          (p) =>
            memberOrgIds.has(p.organizationId) &&
            (!where.organizationId || p.organizationId === where.organizationId) &&
            (where.archivedAt === undefined || p.archivedAt === null),
        ).length;
      },
    ),
    create: vi.fn(
      async ({
        data,
      }: {
        data: {
          organizationId: string;
          name: string;
          slug: string;
          platform: string;
          description: string | null;
          createdById: string;
          environments?: {
            create: Array<{
              name: string;
              slug: string;
              type: EnvironmentRecord["type"];
              isDefault: boolean;
            }>;
          };
        };
      }) => {
        const now = new Date();
        const project: ProjectRecord = {
          id: crypto.randomUUID(),
          organizationId: data.organizationId,
          name: data.name,
          slug: data.slug,
          platform: data.platform,
          description: data.description,
          createdById: data.createdById,
          archivedAt: null,
          createdAt: now,
          updatedAt: now,
        };
        dbState.projects.push(project);
        const envs: EnvironmentRecord[] = (data.environments?.create ?? []).map((e) => {
          const rec: EnvironmentRecord = {
            id: crypto.randomUUID(),
            projectId: project.id,
            name: e.name,
            slug: e.slug,
            type: e.type,
            isDefault: e.isDefault,
            createdAt: now,
            updatedAt: now,
          };
          dbState.environments.push(rec);
          return rec;
        });
        return {
          ...project,
          organization: dbState.organizations.find(
            (o) => o.id === project.organizationId,
          )!,
          environments: envs,
        };
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<ProjectRecord>;
      }) => {
        const p = dbState.projects.find((x) => x.id === where.id)!;
        Object.assign(p, data, { updatedAt: new Date() });
        return {
          ...p,
          organization: dbState.organizations.find((o) => o.id === p.organizationId)!,
          environments: dbState.environments.filter((e) => e.projectId === p.id),
        };
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const idx = dbState.projects.findIndex((x) => x.id === where.id);
      const [removed] = dbState.projects.splice(idx, 1);
      return removed;
    }),
  },
  environment: {
    findMany: vi.fn(async ({ where }: { where: { projectId: string } }) => {
      return dbState.environments.filter((e) => e.projectId === where.projectId);
    }),
    findFirst: vi.fn(
      async ({
        where,
      }: {
        where: { id: string; projectId: string };
      }) => {
        return (
          dbState.environments.find(
            (e) => e.id === where.id && e.projectId === where.projectId,
          ) ?? null
        );
      },
    ),
    findUnique: vi.fn(
      async ({
        where,
      }: {
        where: { projectId_slug: { projectId: string; slug: string } };
      }) => {
        return (
          dbState.environments.find(
            (e) =>
              e.projectId === where.projectId_slug.projectId &&
              e.slug === where.projectId_slug.slug,
          ) ?? null
        );
      },
    ),
    count: vi.fn(async ({ where }: { where: { projectId: string } }) => {
      return dbState.environments.filter((e) => e.projectId === where.projectId).length;
    }),
    updateMany: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { projectId: string; isDefault?: boolean };
        data: Partial<EnvironmentRecord>;
      }) => {
        let count = 0;
        for (const e of dbState.environments) {
          if (e.projectId !== where.projectId) continue;
          if (where.isDefault !== undefined && e.isDefault !== where.isDefault) continue;
          Object.assign(e, data);
          count += 1;
        }
        return { count };
      },
    ),
    create: vi.fn(
      async ({
        data,
      }: {
        data: Omit<EnvironmentRecord, "id" | "createdAt" | "updatedAt">;
      }) => {
        const now = new Date();
        const env: EnvironmentRecord = {
          id: crypto.randomUUID(),
          ...data,
          createdAt: now,
          updatedAt: now,
        };
        dbState.environments.push(env);
        return env;
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<EnvironmentRecord>;
      }) => {
        const env = dbState.environments.find((e) => e.id === where.id)!;
        Object.assign(env, data, { updatedAt: new Date() });
        return env;
      },
    ),
    delete: vi.fn(async ({ where }: { where: { id: string } }) => {
      const idx = dbState.environments.findIndex((e) => e.id === where.id);
      const [removed] = dbState.environments.splice(idx, 1);
      return removed;
    }),
  },
  apiKey: {
    findMany: vi.fn(
      async ({
        where,
      }: {
        where: { projectId: string; revokedAt?: null };
      }) => {
        return dbState.apiKeys
          .filter(
            (k) =>
              k.projectId === where.projectId &&
              (where.revokedAt === undefined || k.revokedAt === null),
          )
          .map(formatApiKey);
      },
    ),
    findFirst: vi.fn(
      async ({ where }: { where: { id: string; projectId: string } }) => {
        const k = dbState.apiKeys.find(
          (x) => x.id === where.id && x.projectId === where.projectId,
        );
        return k ? formatApiKey(k) : null;
      },
    ),
    create: vi.fn(
      async ({
        data,
      }: {
        data: {
          projectId: string;
          environmentId?: string | null;
          name: string;
          keyPrefix: string;
          keyHash: string;
          type: ApiKeyRecord["type"];
          createdById: string;
          expiresAt?: Date | null;
        };
      }) => {
        const key: ApiKeyRecord = {
          id: crypto.randomUUID(),
          projectId: data.projectId,
          environmentId: data.environmentId ?? null,
          name: data.name,
          keyPrefix: data.keyPrefix,
          keyHash: data.keyHash,
          type: data.type,
          createdById: data.createdById,
          lastUsedAt: null,
          expiresAt: data.expiresAt ?? null,
          revokedAt: null,
          createdAt: new Date(),
        };
        dbState.apiKeys.push(key);
        return formatApiKey(key);
      },
    ),
    update: vi.fn(
      async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<ApiKeyRecord>;
      }) => {
        const key = dbState.apiKeys.find((x) => x.id === where.id)!;
        Object.assign(key, data);
        return formatApiKey(key);
      },
    ),
  },
  auditLog: {
    create: vi.fn(
      async ({
        data,
      }: {
        data: Omit<AuditLogRecord, "id" | "createdAt">;
      }) => {
        const log: AuditLogRecord = {
          id: crypto.randomUUID(),
          ...data,
          createdAt: new Date(),
        };
        dbState.auditLogs.push(log);
        return log;
      },
    ),
    findMany: vi.fn(
      async ({
        where,
      }: {
        where: {
          organizationId: string;
          action?: string;
          resourceType?: string;
          actorUserId?: string;
        };
      }) => {
        return dbState.auditLogs
          .filter(
            (l) =>
              l.organizationId === where.organizationId &&
              (!where.action || l.action === where.action) &&
              (!where.resourceType || l.resourceType === where.resourceType) &&
              (!where.actorUserId || l.actorUserId === where.actorUserId),
          )
          .reverse()
          .map((l) => {
            const actor = l.actorUserId
              ? dbState.users.find((u) => u.id === l.actorUserId) ?? null
              : null;
            return {
              ...l,
              actor: actor
                ? { id: actor.id, name: actor.name, email: actor.email }
                : null,
            };
          });
      },
    ),
    count: vi.fn(
      async ({
        where,
      }: {
        where: {
          organizationId: string;
          action?: string;
          resourceType?: string;
          actorUserId?: string;
        };
      }) => {
        return dbState.auditLogs.filter(
          (l) =>
            l.organizationId === where.organizationId &&
            (!where.action || l.action === where.action) &&
            (!where.resourceType || l.resourceType === where.resourceType) &&
            (!where.actorUserId || l.actorUserId === where.actorUserId),
        ).length;
      },
    ),
  },
};

vi.mock("../src/lib/prisma.js", () => ({
  prisma: mockPrisma,
  checkDatabaseConnection: vi.fn(async () => dbState.dbHealthy),
  disconnectDatabase: vi.fn(async () => {}),
}));

const { default: app } = await import("../src/app.js");

describe("PulseOps Phase 1 API", () => {
  beforeEach(() => {
    resetDbState();
  });

  it("serves health and readiness endpoints", async () => {
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body).toMatchObject({
      status: "ok",
      service: "pulseops-api",
    });
    expect(health.headers["x-request-id"]).toBeTruthy();

    const ready = await request(app).get("/health/ready");
    expect(ready.status).toBe(200);
    expect(ready.body.checks.database).toBe("up");

    dbState.dbHealthy = false;
    const degraded = await request(app).get("/health/ready");
    expect(degraded.status).toBe(503);
    expect(degraded.body.status).toBe("degraded");
  });

  it("handles signup, signin, refresh rotation with reuse detection, and /me", async () => {
    const registerRes = await request(app).post("/api/auth/register").send({
      name: "Alice Owner",
      email: "alice@pulseops.io",
      password: "Password123",
      organizationName: "Acme Corp",
    });

    expect(registerRes.status).toBe(201);
    expect(registerRes.body.success).toBe(true);
    expect(registerRes.body.data.user.email).toBe("alice@pulseops.io");
    expect(registerRes.body.data.user.passwordHash).toBeUndefined();
    expect(registerRes.body.data.organizations).toHaveLength(1);
    expect(registerRes.body.data.organizations[0].role).toBe("OWNER");

    const accessToken = registerRes.body.data.tokens.accessToken as string;
    const initialRefreshToken = registerRes.body.data.tokens.refreshToken as string;

    // Duplicate email rejected
    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Alice Two",
      email: "alice@pulseops.io",
      password: "Password123",
    });
    expect(dupRes.status).toBe(409);

    // Sign in
    const loginRes = await request(app).post("/api/auth/login").send({
      email: "alice@pulseops.io",
      password: "Password123",
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.tokens.accessToken).toBeTruthy();

    // /me requires auth
    const unauthMe = await request(app).get("/api/auth/me");
    expect(unauthMe.status).toBe(401);

    const meRes = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe("alice@pulseops.io");

    // Refresh rotates token
    const refreshRes = await request(app).post("/api/auth/refresh").send({
      refreshToken: initialRefreshToken,
    });
    expect(refreshRes.status).toBe(200);
    const rotatedRefreshToken = refreshRes.body.data.tokens.refreshToken as string;
    expect(rotatedRefreshToken).not.toBe(initialRefreshToken);

    // Replaying revoked initial refresh token triggers reuse detection and revokes all sessions
    const replayRes = await request(app).post("/api/auth/refresh").send({
      refreshToken: initialRefreshToken,
    });
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe("TOKEN_REUSE_DETECTED");

    const afterReplayRes = await request(app).post("/api/auth/refresh").send({
      refreshToken: rotatedRefreshToken,
    });
    expect(afterReplayRes.status).toBe(401);
  });

  it("enforces organization RBAC, tenant isolation, project/environment/key lifecycle, and audit logs", async () => {
    // 1. Register Owner + Org
    const ownerSignup = await request(app).post("/api/auth/register").send({
      name: "Owner User",
      email: "owner@acme.io",
      password: "Password123",
      organizationName: "Acme Engineering",
    });
    const ownerToken = ownerSignup.body.data.tokens.accessToken as string;
    const orgId = ownerSignup.body.data.organizations[0].id as string;

    // 2. Register Viewer & Outsider
    const viewerSignup = await request(app).post("/api/auth/register").send({
      name: "Viewer User",
      email: "viewer@acme.io",
      password: "Password123",
    });
    const viewerToken = viewerSignup.body.data.tokens.accessToken as string;

    const outsiderSignup = await request(app).post("/api/auth/register").send({
      name: "Outsider",
      email: "outsider@other.io",
      password: "Password123",
      organizationName: "Other Org",
    });
    const outsiderToken = outsiderSignup.body.data.tokens.accessToken as string;

    // 3. Add Viewer to Acme Engineering
    const addMemberRes = await request(app)
      .post(`/api/organizations/${orgId}/members`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ email: "viewer@acme.io", role: "VIEWER" });
    expect(addMemberRes.status).toBe(201);
    const viewerMemberId = addMemberRes.body.data.id as string;

    // 4. Outsider cannot view Acme Engineering
    const outsiderGetOrg = await request(app)
      .get(`/api/organizations/${orgId}`)
      .set("Authorization", `Bearer ${outsiderToken}`);
    expect(outsiderGetOrg.status).toBe(403);

    // 5. Viewer cannot create a project
    const viewerCreateProject = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${viewerToken}`)
      .send({ organizationId: orgId, name: "Forbidden Service" });
    expect(viewerCreateProject.status).toBe(403);

    // 6. Owner creates a project -> auto-provisions 3 environments + initial ingestion key
    const createProjectRes = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({
        organizationId: orgId,
        name: "Checkout Service",
        platform: "nodejs",
      });
    expect(createProjectRes.status).toBe(201);
    const project = createProjectRes.body.data.project;
    const initialKey = createProjectRes.body.data.initialApiKey;
    expect(project.environments.map((e: { slug: string }) => e.slug)).toEqual([
      "development",
      "staging",
      "production",
    ]);
    expect(initialKey.rawKey.startsWith("pk_test_")).toBe(true);
    expect(initialKey.type).toBe("INGESTION");

    // 7. Listing API keys does NOT expose rawKey or keyHash
    const listKeysRes = await request(app)
      .get(`/api/projects/${project.id}/api-keys`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(listKeysRes.status).toBe(200);
    expect(listKeysRes.body.data).toHaveLength(1);
    expect(listKeysRes.body.data[0].rawKey).toBeUndefined();
    expect(listKeysRes.body.data[0].keyHash).toBeUndefined();

    // 8. Rotate API key -> returns new rawKey once, revokes previous key
    const rotateRes = await request(app)
      .post(`/api/projects/${project.id}/api-keys/${initialKey.id}/rotate`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(rotateRes.status).toBe(200);
    expect(rotateRes.body.data.rawKey).toBeTruthy();
    expect(rotateRes.body.data.id).not.toBe(initialKey.id);

    // 9. Viewer can read project & environments, but cannot view audit logs
    const viewerGetProject = await request(app)
      .get(`/api/projects/${project.id}`)
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(viewerGetProject.status).toBe(200);

    const viewerAuditRes = await request(app)
      .get(`/api/organizations/${orgId}/audit-logs`)
      .set("Authorization", `Bearer ${viewerToken}`);
    expect(viewerAuditRes.status).toBe(403);

    // 10. Owner can read audit logs recording org, member, project, and key actions
    const ownerAuditRes = await request(app)
      .get(`/api/organizations/${orgId}/audit-logs`)
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerAuditRes.status).toBe(200);
    const actions = ownerAuditRes.body.data.map((l: { action: string }) => l.action);
    expect(actions).toContain("organization.created");
    expect(actions).toContain("member.added");
    expect(actions).toContain("project.created");
    expect(actions).toContain("api_key.rotated");

    // 11. Promote viewer to ADMIN, then verify ADMIN cannot promote self to OWNER
    const promoteRes = await request(app)
      .patch(`/api/organizations/${orgId}/members/${viewerMemberId}`)
      .set("Authorization", `Bearer ${ownerToken}`)
      .send({ role: "ADMIN" });
    expect(promoteRes.status).toBe(200);
    expect(promoteRes.body.data.role).toBe("ADMIN");

    const escalateRes = await request(app)
      .patch(`/api/organizations/${orgId}/members/${viewerMemberId}`)
      .set("Authorization", `Bearer ${viewerToken}`)
      .send({ role: "OWNER" });
    expect(escalateRes.status).toBe(403);
  });

  it("supports environment CRUD, project update/archive, profile update, password change, and logout", async () => {
    const signup = await request(app).post("/api/auth/register").send({
      name: "Bob Builder",
      email: "bob@pulseops.io",
      password: "Password123",
      organizationName: "Builder Org",
    });
    const token = signup.body.data.tokens.accessToken as string;
    const refreshToken = signup.body.data.tokens.refreshToken as string;
    const orgId = signup.body.data.organizations[0].id as string;

    // Create project
    const projRes = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${token}`)
      .send({ organizationId: orgId, name: "Billing API" });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id as string;

    // Create custom environment & set as default
    const createEnvRes = await request(app)
      .post(`/api/projects/${projectId}/environments`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "QA", type: "CUSTOM", isDefault: true });
    expect(createEnvRes.status).toBe(201);
    const envId = createEnvRes.body.data.id as string;
    expect(createEnvRes.body.data.slug).toBe("qa");
    expect(createEnvRes.body.data.isDefault).toBe(true);

    // Update environment
    const patchEnvRes = await request(app)
      .patch(`/api/projects/${projectId}/environments/${envId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "QA Sandbox" });
    expect(patchEnvRes.status).toBe(200);
    expect(patchEnvRes.body.data.name).toBe("QA Sandbox");

    // Delete environment
    const delEnvRes = await request(app)
      .delete(`/api/projects/${projectId}/environments/${envId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(delEnvRes.status).toBe(200);

    // Update and archive project
    const patchProjRes = await request(app)
      .patch(`/api/projects/${projectId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Billing Core API" });
    expect(patchProjRes.status).toBe(200);
    expect(patchProjRes.body.data.name).toBe("Billing Core API");

    const archiveProjRes = await request(app)
      .delete(`/api/projects/${projectId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(archiveProjRes.status).toBe(200);

    // Update profile
    const profileRes = await request(app)
      .patch("/api/auth/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Bob Updated" });
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.user.name).toBe("Bob Updated");

    // Change password revokes old refresh token and returns fresh tokens
    const changePwRes = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({
        currentPassword: "Password123",
        newPassword: "NewPassword456",
      });
    expect(changePwRes.status).toBe(200);
    const newRefreshToken = changePwRes.body.data.tokens.refreshToken as string;

    const oldRefreshTry = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken });
    expect(oldRefreshTry.status).toBe(401);

    // Logout revokes active refresh token
    const logoutRes = await request(app)
      .post("/api/auth/logout")
      .send({ refreshToken: newRefreshToken });
    expect(logoutRes.status).toBe(200);
  });

  it("returns 404 for unknown routes and 400 for malformed JSON", async () => {
    const notFoundRes = await request(app).get("/api/non-existent");
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.success).toBe(false);

    const badJsonRes = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{ invalid json");
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.body.error.code).toBe("MALFORMED_JSON");
  });
});
