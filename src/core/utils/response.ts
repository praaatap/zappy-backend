import { Response } from 'express';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: any;
  timestamp: string;
}

export const sendResponse = <T>(
  res: Response,
  statusCode: number,
  success: boolean,
  message: string,
  data?: T,
  error?: any
) => {
  const response: ApiResponse<T> = {
    success,
    message,
    data,
    error,
    timestamp: new Date().toISOString(),
  };

  return res.status(statusCode).json(response);
};

export const successResponse = <T>(res: Response, data: T, message: string = 'Success') => {
  return sendResponse(res, 200, true, message, data);
};

export const errorResponse = (res: Response, statusCode: number, message: string, error?: any) => {
  return sendResponse(res, statusCode, false, message, undefined, error);
};
