import type { Tx } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
export async function assertDayOpen(tx:Tx,date:Date,role:'owner'|'staff'){const closing=await tx.cashClosing.findUnique({where:{date}});if(closing&&!closing.reopened)throw new AppError('DAY_CLOSED',role==='owner'?'দিনটি আগে পুনরায় খুলতে হবে।':undefined);}
