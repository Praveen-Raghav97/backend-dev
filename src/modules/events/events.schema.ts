import { z } from "zod";

const stackFrameSchema = z.object({
  filename: z.string().max(512).optional(),
  function: z.string().max(256).optional(),
  lineno: z.number().int().nonnegative().optional(),
  colno: z.number().int().nonnegative().optional(),
  inApp: z.boolean().optional(),
});

export const ingestEventSchema = {
  body: z.object({
    eventId: z.string().min(1).max(128).optional(),
    level: z.enum(["DEBUG", "INFO", "WARNING", "ERROR", "FATAL"]).optional(),
    exceptionType: z.string().trim().min(1).max(256),
    message: z.string().trim().min(1).max(4096),
    stacktrace: z.array(stackFrameSchema).max(100).optional(),
    environment: z.string().trim().min(1).max(64).optional(),
    release: z.string().trim().min(1).max(128).optional(),
    serviceName: z.string().trim().min(1).max(128).optional(),
    timestamp: z.string().datetime().optional(),
    tags: z
      .record(z.string().max(64), z.union([z.string().max(256), z.number(), z.boolean()]))
      .refine((obj) => Object.keys(obj).length <= 50, {
        message: "tags cannot exceed 50 keys",
      })
      .optional(),
    context: z.record(z.string().max(128), z.unknown()).optional(),
  }),
};
