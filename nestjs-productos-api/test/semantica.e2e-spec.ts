import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { configurarApp } from './../src/configurar-app';

/** Semana 12: JSON-LD, HAL, FHIR y modelo canónico sobre la app real (configurarApp + PostgreSQL). */
const BASE = '/api/v1/productos';

type Enlace = { href: string; method?: string; type?: string };

describe('Representaciones semánticas (e2e, PostgreSQL real)', () => {
  let app: INestApplication<App>;
  let conCategoria: number;
  let sinCategoria: number;

  beforeAll(async () => {
    delete process.env.PUBLIC_BASE_URL;
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication();
    configurarApp(app);
    await app.init();

    const a = await request(app.getHttpServer())
      .post(BASE)
      .send({
        nombre: 'E2E semantica teclado',
        precio: 55,
        categoria: 'electronica',
      })
      .expect(201);
    const b = await request(app.getHttpServer())
      .post(BASE)
      .send({ nombre: 'E2E semantica mouse', precio: 19.5 })
      .expect(201);
    conCategoria = a.body.id;
    sinCategoria = b.body.id;
  });

  afterAll(async () => {
    delete process.env.PUBLIC_BASE_URL;
    for (const id of [conCategoria, sinCategoria]) {
      if (id) await request(app.getHttpServer()).delete(`${BASE}/${id}`);
    }
    await app.close();
  });

  describe('JSON-LD (schema.org/Product)', () => {
    it.each(['ld+json', 'jsonld'])(
      'GET /productos/:id/%s -> 200 application/ld+json',
      async (sufijo) => {
        const res = await request(app.getHttpServer())
          .get(`${BASE}/${conCategoria}/${sufijo}`)
          .set('Host', 'api.ejemplo.test')
          .expect(200);
        expect(res.headers['content-type']).toMatch(/^application\/ld\+json/);
        expect(JSON.parse(res.text)).toEqual({
          '@context': 'https://schema.org',
          '@type': 'Product',
          '@id': `http://api.ejemplo.test${BASE}/${conCategoria}`,
          productID: String(conCategoria),
          name: 'E2E semantica teclado',
          category: 'electronica',
          offers: { '@type': 'Offer', price: 55, priceCurrency: 'USD' },
        });
      },
    );

    it('sin categoría no se emite "category"', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/${sinCategoria}/ld+json`)
        .expect(200);
      expect(JSON.parse(res.text)).not.toHaveProperty('category');
    });

    it('detrás de un proxy (X-Forwarded-Proto: https) el @id sale con https (trust proxy)', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/${conCategoria}/ld+json`)
        .set('Host', 'api.ejemplo.test')
        .set('X-Forwarded-Proto', 'https')
        .expect(200);
      expect(JSON.parse(res.text)['@id']).toBe(
        `https://api.ejemplo.test${BASE}/${conCategoria}`,
      );
    });

    it('con PUBLIC_BASE_URL el @id usa esa URL y no el Host de la petición', async () => {
      process.env.PUBLIC_BASE_URL = 'https://publica.ejemplo.test/';
      try {
        const res = await request(app.getHttpServer())
          .get(`${BASE}/${conCategoria}/ld+json`)
          .set('Host', 'atacante.test')
          .expect(200);
        expect(JSON.parse(res.text)['@id']).toBe(
          `https://publica.ejemplo.test${BASE}/${conCategoria}`,
        );
      } finally {
        delete process.env.PUBLIC_BASE_URL;
      }
    });

    it('id inexistente -> 404 y el error sigue en application/json', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/2147483647/ld+json`)
        .expect(404);
      expect(res.headers['content-type']).toMatch(/^application\/json/);
      expect(res.body.message).toBe('Producto 2147483647 no existe');
    });

    it('id inválido -> 400 en application/json', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/1e3/ld+json`)
        .expect(400);
      expect(res.headers['content-type']).toMatch(/^application\/json/);
    });
  });

  describe('HAL', () => {
    it('detalle: application/hal+json, mismos campos de antes + _links (aditivo)', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/${conCategoria}`)
        .expect(200);
      expect(res.headers['content-type']).toMatch(/^application\/hal\+json/);
      const cuerpo = JSON.parse(res.text);
      expect(cuerpo).toMatchObject({
        id: conCategoria,
        nombre: 'E2E semantica teclado',
        precio: 55,
        categoria: 'electronica',
      });
      const enlaces = cuerpo._links as Record<string, Enlace>;
      expect(new URL(enlaces.self.href).pathname).toBe(
        `${BASE}/${conCategoria}`,
      );
      expect(new URL(enlaces.coleccion.href).pathname).toBe(BASE);
      expect(enlaces['ld+json']).toMatchObject({ type: 'application/ld+json' });
      expect(new URL(enlaces['ld+json'].href).pathname).toBe(
        `${BASE}/${conCategoria}/ld+json`,
      );
      expect(new URL(enlaces.canonico.href).pathname).toBe(
        `${BASE}/${conCategoria}/canonico`,
      );
    });

    it('colección: _embedded.productos con self en cada uno y self con ?nombre=', async () => {
      const res = await request(app.getHttpServer())
        .get(BASE)
        .query({ nombre: 'E2E semantica' })
        .expect(200);
      expect(res.headers['content-type']).toMatch(/^application\/hal\+json/);
      const cuerpo = JSON.parse(res.text);
      expect(new URL(cuerpo._links.self.href).search).toBe(
        '?nombre=E2E%20semantica',
      );
      const ids = cuerpo._embedded.productos.map((p: { id: number }) => p.id);
      expect(ids).toEqual([conCategoria, sinCategoria]);
      expect(cuerpo.total).toBe(2);
      for (const p of cuerpo._embedded.productos) {
        expect(new URL(p._links.self.href).pathname).toBe(`${BASE}/${p.id}`);
      }
    });

    it('cada href del detalle responde 200 (se puede navegar sin construir URLs)', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/${conCategoria}`)
        .expect(200);
      const enlaces = Object.values(
        JSON.parse(res.text)._links as Record<string, Enlace>,
      );
      const navegables = enlaces.filter((e) => !e.method || e.method === 'GET');
      expect(navegables).toHaveLength(4);
      for (const e of navegables) {
        await request(app.getHttpServer())
          .get(new URL(e.href).pathname)
          .expect(200);
      }
    });

    it('detalle inexistente -> 404 en application/json (no hal+json)', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/2147483647`)
        .expect(404);
      expect(res.headers['content-type']).toMatch(/^application\/json/);
    });
  });

  describe('Modelo canónico', () => {
    it('GET /productos/:id/canonico -> sin claves internas', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/${conCategoria}/canonico`)
        .expect(200);
      expect(res.body).toEqual({
        identificador: String(conCategoria),
        denominacion: 'E2E semantica teclado',
        valorMonetario: { monto: 55, moneda: 'USD' },
        clasificacion: 'electronica',
      });
      for (const interna of ['id', 'nombre', 'precio', 'categoria']) {
        expect(res.body).not.toHaveProperty(interna);
      }
    });

    it('sin categoría no hay "clasificacion"', async () => {
      const res = await request(app.getHttpServer())
        .get(`${BASE}/${sinCategoria}/canonico`)
        .expect(200);
      expect(res.body).not.toHaveProperty('clasificacion');
    });
  });

  describe('FHIR Medication', () => {
    it('GET /medicamentos/med-001 -> 200 application/fhir+json', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/medicamentos/med-001')
        .expect(200);
      expect(res.headers['content-type']).toMatch(/^application\/fhir\+json/);
      expect(JSON.parse(res.text)).toEqual({
        resourceType: 'Medication',
        id: 'med-001',
        code: { text: 'Paracetamol 500mg' },
        status: 'active',
      });
    });

    it('inexistente -> 404 OperationOutcome not-found', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/medicamentos/med-999')
        .expect(404);
      expect(res.headers['content-type']).toMatch(/^application\/fhir\+json/);
      expect(JSON.parse(res.text)).toEqual({
        resourceType: 'OperationOutcome',
        issue: [
          {
            severity: 'error',
            code: 'not-found',
            diagnostics: 'Medication/med-999 no existe',
          },
        ],
      });
    });

    it.each(['a%20b', 'x'.repeat(65), 'med_001'])(
      'id con formato no FHIR (%s) -> 400 OperationOutcome invalid',
      async (id) => {
        const res = await request(app.getHttpServer())
          .get(`/api/v1/medicamentos/${id}`)
          .expect(400);
        expect(JSON.parse(res.text).issue[0]).toMatchObject({
          severity: 'error',
          code: 'invalid',
        });
      },
    );
  });
});
