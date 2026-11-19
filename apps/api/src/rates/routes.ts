import type {FastifyInstance} from 'fastify';
import type {RatesService} from './service.js';
import type {OrderSide} from '@bridle/domain';
export function ratesRoutes(app:FastifyInstance,service:RatesService){
  app.get('/v1/rates/catalog',{schema:{querystring:{type:'object',additionalProperties:false,properties:{}}}},async(_request,reply)=>{
    reply.header('Cache-Control','no-store');return service.catalog();
  });
  app.get<{Querystring:{asset:string;fiat:string;side:OrderSide}}>('/v1/rates/indicative',{schema:{querystring:{type:'object',additionalProperties:false,required:['asset','fiat','side'],properties:{
    asset:{type:'string',pattern:'^[A-Z0-9]{2,12}$'},fiat:{type:'string',pattern:'^[A-Z]{3}$'},side:{type:'string',enum:['buy','sell']},
  }}}},async(request,reply)=>{reply.header('Cache-Control','no-store');const {asset,fiat,side}=request.query;return service.rate(asset,fiat,side);});
}
