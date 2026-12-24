import {Router} from 'express';
import {principalFrom,type Authorization} from '../../authorization/middleware/authorization.js';
import {NotificationAccessError,NotificationCursorError,type NotificationService} from '../services/notification-service.js';
import {notificationListQuery} from '../validators/notification-validators.js';
export function createNotificationRoutes(authorization:Authorization,service:NotificationService) {
 const router=Router();
 router.get('/',authorization.requireAuthenticated(),async(req,res,next)=>{
  const {value,error}=notificationListQuery.validate(req.query);if(error)return res.status(400).json({error:{code:'BAD_REQUEST'}});
  const principal=principalFrom(res);res.set('Cache-Control','private, no-store');
  try{return res.json({data:await service.list({userId:principal.user.id,sessionId:principal.sessionId},value.after??null)})}
  catch(err){if(err instanceof NotificationAccessError)return res.status(403).json({error:{code:'FORBIDDEN'}});if(err instanceof NotificationCursorError)return res.status(400).json({error:{code:'BAD_REQUEST'}});return next(err)}
 });
 return router;
}
