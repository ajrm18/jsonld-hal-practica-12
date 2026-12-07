import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { ProductosModule } from './productos/productos.module';
import { MedicamentosModule } from './medicamentos/medicamentos.module';
import { ProductosCategoria1763150000000 } from './migrations/1763150000000-ProductosCategoria';
import { DatosDemoSemana121765100000000 } from './migrations/1765100000000-DatosDemoSemana12';
import { CorrelationIdMiddleware } from './common/correlation-id.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = config.get<string>('DATABASE_URL');
        if (!url) {
          throw new Error('Falta la variable de entorno DATABASE_URL (ver .env.example)');
        }
        const produccion = config.get<string>('NODE_ENV') === 'production';
        return {
          type: 'postgres' as const,
          url,
          autoLoadEntities: true,
          // En produccion el esquema solo cambia por migraciones (fallo recurrente R18).
          synchronize: !produccion,
          migrations: [ProductosCategoria1763150000000, DatosDemoSemana121765100000000],
          migrationsRun: true,
          ssl:
            produccion || config.get<string>('DB_SSL') === 'true'
              ? // P8-09 / P9-10: se verifica el certificado del servidor (Neon usa una CA publica).
                { rejectUnauthorized: true }
              : false,
        };
      },
    }),
    ProductosModule,
    MedicamentosModule,
  ],
  controllers: [AppController],
})
export class AppModule implements NestModule {
  // Semana 8: log de trazabilidad en todas las rutas (incluye /api/v1/health).
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*path');
  }
}
