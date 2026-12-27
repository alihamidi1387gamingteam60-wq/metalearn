/** Fail over only for the optional pin table, never for other database errors. */
export function isMissingPodcastCommentPinTable(error:unknown):boolean {
 if(!error||typeof error!=='object')return false;
 const e=error as {code?:unknown;sqlMessage?:unknown;message?:unknown};
 const message=typeof e.sqlMessage==='string'?e.sqlMessage:typeof e.message==='string'?e.message:'';
 return e.code==='ER_NO_SUCH_TABLE' && /['`](?:[^'`]+\.)?podcast_comment_pins['`]/i.test(message);
}
