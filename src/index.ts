import './config/env';
import express from 'express';
import http from 'http';
import cors from 'cors';
import bodyParser from 'body-parser';
import helmet from 'helmet';
import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@as-integrations/express4';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { typeDefs } from './graphql/schema';
import { resolvers } from './graphql/resolvers';
import { createContext } from './types/context';

const PORT = parseInt(process.env.PORT || '4000', 10);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);

  app.use(helmet({ contentSecurityPolicy: process.env.NODE_ENV === 'production' }));

  const server = new ApolloServer({
    typeDefs,
    resolvers,
    plugins: [ApolloServerPluginDrainHttpServer({ httpServer })],
    formatError: (formattedError) => ({
      message: formattedError.message,
      code: formattedError.extensions?.code ?? 'INTERNAL_SERVER_ERROR',
    }),
  });

  await server.start();

  app.use(
    '/graphql',
    cors<cors.CorsRequest>({ origin: '*' }),
    bodyParser.json({ limit: '10mb' }),
    expressMiddleware(server, { context: createContext }),
  );

  app.get('/health', (_, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  await new Promise<void>((resolve) => httpServer.listen({ port: PORT, host: '0.0.0.0' }, resolve));
  console.log(`Server ready at http://localhost:${PORT}/graphql`);
  console.log(`Health check: http://localhost:${PORT}/health`);
}

startServer().catch(console.error);
