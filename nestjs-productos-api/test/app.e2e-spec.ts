import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configurarApp } from './../src/configurar-app';

const BASE = '/api/v1/productos';

type Embebido = { id: number; nombre: string };
/** Semana 12: GET /productos devuelve una colección HAL; los productos están en _embedded.productos. */
const embebidos = (body: { _embedded: { productos: Embebido[] } }): Embebido[] => body._embedded.productos;
/** Semana 12: los href de HAL son absolutos; se compara la ruta, que no depende del host del test. */
const ruta = (href: string): string => new URL(href).pathname;

describe('API de productos (e2e, PostgreSQL real)', () => {
  let app: INestApplication<App>;
  const creados: number[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    for (const id of creados) {
      await request(app.getHttpServer()).delete(`${BASE}/${id}`);
    }
    await app.close();
  });

  it('GET /api/v1/health -> 200 con la base conectada y sin X-Powered-By', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(res.body).toEqual({ status: 'ok', baseDatos: 'conectada' });
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  describe('POST /api/v1/productos (contrato JSON Schema v2)', () => {
    it('peticion formato v1 (sin categoria) -> 201 con Location', async () => {
      const res = await request(app.getHttpServer())
        .post(BASE)
        .send({ nombre: 'E2E sin categoria', precio: 10 })
        .expect(201);
      creados.push(res.body.id);
      expect(res.headers.location).toBe(`${BASE}/${res.body.id}`);
      expect(res.body).toMatchObject({ nombre: 'E2E sin categoria', precio: 10, categoria: null });
    });

    it('con categoria "electronica" -> 201 y se persiste', async () => {
      const res = await request(app.getHttpServer())
        .post(BASE)
        .send({ nombre: 'E2E laptop', precio: 899.99, categoria: 'electronica' })
        .expect(201);
      creados.push(res.body.id);
      const leido = await request(app.getHttpServer()).get(`${BASE}/${res.body.id}`).expect(200);
      expect(leido.body.categoria).toBe('electronica');
      // P2-04: enlaces HATEOAS del GET por id. Semana 12: siguen las 4 relaciones con su method
      // (cambio aditivo); el href pasa de relativo a absoluto y resuelve a la misma ruta.
      const enlaces = leido.body._links as Record<string, { href: string; method?: string }>;
      const esperado = `${BASE}/${res.body.id}`;
      expect(
        ['self', 'actualizar', 'actualizarPrecio', 'eliminar'].map((rel) => [
          ruta(enlaces[rel].href),
          enlaces[rel].method,
        ]),
      ).toEqual([
        [esperado, 'GET'],
        [esperado, 'PUT'],
        [esperado, 'PATCH'],
        [esperado, 'DELETE'],
      ]);
    });

    it('precio con 3 decimales -> 201 y la respuesta coincide con lo guardado (P8-03)', async () => {
      const res = await request(app.getHttpServer())
        .post(BASE)
        .send({ nombre: 'E2E tres decimales', precio: 10.555 })
        .expect(201);
      creados.push(res.body.id);
      const leido = await request(app.getHttpServer()).get(`${BASE}/${res.body.id}`).expect(200);
      expect(res.body.precio).toBe(leido.body.precio);
      expect(leido.body.precio).toBe(10.56);
    });

    it.each([
      ['sin precio', { nombre: 'Auriculares' }, 'required'],
      ['campo stock', { nombre: 'Auriculares', precio: 10, stock: 5 }, 'additionalProperties'],
      ['precio negativo', { nombre: 'Auriculares', precio: -1 }, 'minimum'],
      ['precio gigante', { nombre: 'Auriculares', precio: 100000000 }, 'maximum'],
      ['categoria invalida', { nombre: 'Pelota', precio: 5, categoria: 'juguetes' }, 'enum'],
      ['nombre de solo espacios (P8-05)', { nombre: '   ', precio: 1 }, 'pattern'],
    ])('%s -> 400 del pipe ajv (%s)', async (_caso, body, keyword) => {
      const res = await request(app.getHttpServer()).post(BASE).send(body).expect(400);
      expect(res.body.mensaje).toBe('El cuerpo de la peticion no cumple el contrato JSON Schema');
      expect(res.body.errores[0].keyword).toBe(keyword);
    });
  });

  describe('PUT y PATCH siguen con DTOs de class-validator', () => {
    it('PUT con campo extra -> 400 del ValidationPipe', async () => {
      const res = await request(app.getHttpServer())
        .put(`${BASE}/1`)
        .send({ nombre: 'X', precio: 1, stock: 5 })
        .expect(400);
      expect(res.body.message).toContain('property stock should not exist');
    });

    it('precio 0 y categoria: POST y PUT aceptan lo mismo (P8-02)', async () => {
      const creado = await request(app.getHttpServer())
        .post(BASE)
        .send({ nombre: 'E2E gratis', precio: 0 })
        .expect(201);
      creados.push(creado.body.id);
      await request(app.getHttpServer())
        .put(`${BASE}/${creado.body.id}`)
        .send({ nombre: 'E2E gratis', precio: 0, categoria: 'hogar' })
        .expect(204);
      const leido = await request(app.getHttpServer()).get(`${BASE}/${creado.body.id}`).expect(200);
      expect(leido.body).toMatchObject({ precio: 0, categoria: 'hogar' });
      await request(app.getHttpServer())
        .put(`${BASE}/${creado.body.id}`)
        .send({ nombre: 'E2E gratis', precio: 0, categoria: 'juguetes' })
        .expect(400);
      await request(app.getHttpServer())
        .patch(`${BASE}/${creado.body.id}`)
        .send({ precio: -1 })
        .expect(400);
    });

    it('PUT con nombre de solo espacios -> 400 (P8-05)', async () => {
      const res = await request(app.getHttpServer())
        .put(`${BASE}/1`)
        .send({ nombre: '   ', precio: 1 })
        .expect(400);
      expect(res.body.message).toContain('nombre no puede ser solo espacios');
    });

    it('?nombre= busca % y _ de forma literal (P3-12)', async () => {
      const creado = await request(app.getHttpServer())
        .post(BASE)
        .send({ nombre: 'E2E 100% algodon', precio: 3 })
        .expect(201);
      creados.push(creado.body.id);
      const conPorcentaje = await request(app.getHttpServer()).get(BASE).query({ nombre: '100%' }).expect(200);
      // Semana 12: la colección es HAL; los productos se leen de _embedded.productos.
      expect(embebidos(conPorcentaje.body).map((p) => p.id)).toContain(creado.body.id);
      const soloComodin = await request(app.getHttpServer()).get(BASE).query({ nombre: '%' }).expect(200);
      expect(embebidos(soloComodin.body).every((p) => p.nombre.includes('%'))).toBe(true);
      const guionBajo = await request(app.getHttpServer()).get(BASE).query({ nombre: '_' }).expect(200);
      expect(embebidos(guionBajo.body).every((p) => p.nombre.includes('_'))).toBe(true);
    });

    it('PATCH con precio gigante -> 400', async () => {
      await request(app.getHttpServer())
        .patch(`${BASE}/1`)
        .send({ precio: 100000000 })
        .expect(400);
    });
  });

  describe('entradas fuera de rango no producen 500', () => {
    it.each(['1e3', '0', 'abc'])('GET con id %s -> 400 (P1-05)', async (id) => {
      const res = await request(app.getHttpServer()).get(`${BASE}/${id}`).expect(400);
      expect(res.body.message).toBe('El id debe ser un entero entre 1 y 2147483647');
    });

    it.each(['get', 'delete'] as const)('%s con id 2147483648 -> 400', async (metodo) => {
      await request(app.getHttpServer())[metodo](`${BASE}/2147483648`).expect(400);
    });

    it('id inexistente -> 404', async () => {
      await request(app.getHttpServer()).get(`${BASE}/2147483647`).expect(404);
    });
  });
});
