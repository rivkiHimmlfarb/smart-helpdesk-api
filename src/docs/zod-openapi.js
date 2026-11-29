import { z } from 'zod';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

// הרחבה חד-פעמית. חייבת לרוץ לפני כל שימוש ב-.openapi()
extendZodWithOpenApi(z);

export const zOpenApi = z;
