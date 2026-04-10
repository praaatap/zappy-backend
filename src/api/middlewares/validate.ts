import { Request, Response, NextFunction } from 'express';
import { AnyZodObject, ZodError } from 'zod';
import { errorResponse } from '../../core/utils/response';

/**
 * Enterprise Validation Middleware
 * Supports validating req.body, req.query, or req.params.
 * If the schema contains 'body', 'query', or 'params' keys, it validates them specifically.
 * Otherwise, it validates the req.body by default.
 */
export const validate = (schema: AnyZodObject) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // If schema has body/query/params keys, validate the whole request object
      // Otherwise, assume the schema is for the body only
      const isFullSchema = schema.shape && ('body' in (schema.shape as any) || 'query' in (schema.shape as any) || 'params' in (schema.shape as any));
      
      if (isFullSchema) {
        await schema.parseAsync({
          body: req.body,
          query: req.query,
          params: req.params,
        });
      } else {
        await schema.parseAsync(req.body);
      }
      
      return next();
    } catch (error) {
      if (error instanceof ZodError) {
        return errorResponse(res, 400, 'Validation Error', error.errors);
      }
      return errorResponse(res, 400, 'Invalid Input');
    }
  };
};
