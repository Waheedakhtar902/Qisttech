import type { Request } from "express";
import type { z } from "zod";

/** Parses req.body with a Zod schema. Throws ZodError (→ 400 validation_error) on bad input. */
export function body<S extends z.ZodType>(req: Request, schema: S): z.output<S> {
  return schema.parse(req.body ?? {});
}
