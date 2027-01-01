import {createServer} from 'node:http';
import {handleRequest} from './web.ts';

const port=Number(process.env.PORT??3000);
createServer(handleRequest).listen(port,process.env.HOST??'127.0.0.1',()=>{
  console.log(`QShield: http://localhost:${port}`);
});
