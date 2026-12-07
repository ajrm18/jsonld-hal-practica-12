import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiProduces,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import {
  ColeccionHalDto,
  ProductoConEnlacesDto,
  ProductoDto,
} from './dto/producto.dto';
import { ProductosService } from './productos.service';
import { CrearProductoDto } from './dto/crear-producto.dto';
import { ActualizarPrecioDto } from './dto/actualizar-precio.dto';
import { JsonSchemaValidationPipe } from '../common/json-schema-validation.pipe';
import { IdDeRuta } from '../common/parse-id.pipe';
import producto from './schemas/producto.schema.v2.json';
import { API_PREFIX } from '../api-prefix';
import { baseUrlDe } from '../semantica/base-url';
import { MEDIA_TYPE_HAL, MEDIA_TYPE_JSON_LD } from '../semantica/constantes';
import { aJsonLd, type ProductoJsonLd } from '../semantica/jsonld.util';
import {
  coleccionHal,
  productoHal,
  type ColeccionHal,
  type ProductoHal,
} from '../semantica/hal.util';
import { transformarACanonico } from '../canonico/transformaciones';
import type { RecursoCanonico } from '../canonico/recurso-canonico';

const PARAM_ID = {
  name: 'id',
  type: Number,
  description: 'Entero entre 1 y 2147483647',
} as const;

const EJEMPLO_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'Product',
  '@id': 'https://ajrm18-p12-semantica-api.onrender.com/api/v1/productos/1',
  productID: '1',
  name: 'Teclado mecanico RGB',
  category: 'electronica',
  offers: { '@type': 'Offer', price: 55, priceCurrency: 'USD' },
};

@ApiTags('productos')
@Controller('productos')
export class ProductosController {
  constructor(private readonly productosService: ProductosService) {}

  @Get()
  @Header('Content-Type', MEDIA_TYPE_HAL)
  @ApiProduces(MEDIA_TYPE_HAL)
  @ApiOperation({
    summary: 'Listar productos (colección HAL con _embedded y _links)',
  })
  @ApiQuery({
    name: 'nombre',
    required: false,
    description: 'Filtro opcional por nombre',
  })
  @ApiOkResponse({
    type: ColeccionHalDto,
    description: 'Colección HAL ordenada por id.',
  })
  async listar(
    @Req() req: Request,
    @Query('nombre') nombre?: string,
  ): Promise<ColeccionHal> {
    const productos = await this.productosService.findAll(nombre);
    return coleccionHal(productos, baseUrlDe(req), nombre);
  }

  // Semana 12, Paso 2. La guía escribe ':id/ld+json', pero en Express 5 (path-to-regexp v8) el "+"
  // es reservado y la API no arranca ("Unexpected + at index 24", docs/evidencia-correccion-ruta.txt).
  // Escapado, la URL pública sigue siendo /productos/{id}/ld+json.
  @Get(':id/ld\\+json')
  @Header('Content-Type', MEDIA_TYPE_JSON_LD)
  @ApiProduces(MEDIA_TYPE_JSON_LD)
  @ApiParam(PARAM_ID)
  @ApiOperation({ summary: 'Producto como schema.org/Product en JSON-LD' })
  @ApiOkResponse({
    description: 'JSON-LD (schema.org)',
    schema: { example: EJEMPLO_JSON_LD },
  })
  @ApiNotFoundResponse({
    description: 'Producto no encontrado (application/json).',
  })
  @ApiBadRequestResponse({ description: 'El id no es un entero valido.' })
  async obtenerJsonLd(
    @IdDeRuta() id: number,
    @Req() req: Request,
  ): Promise<ProductoJsonLd> {
    return aJsonLd(await this.productosService.findOne(id), baseUrlDe(req));
  }

  // Alias sin caracteres especiales: el "Try it out" de Swagger UI codifica el "+" de la ruta
  // documentada, y algunos clientes lo confunden con un espacio. Misma respuesta.
  @Get(':id/jsonld')
  @Header('Content-Type', MEDIA_TYPE_JSON_LD)
  @ApiProduces(MEDIA_TYPE_JSON_LD)
  @ApiParam(PARAM_ID)
  @ApiOperation({ summary: 'Alias de /productos/{id}/ld+json (sin el "+")' })
  @ApiOkResponse({
    description: 'JSON-LD (schema.org)',
    schema: { example: EJEMPLO_JSON_LD },
  })
  @ApiNotFoundResponse({
    description: 'Producto no encontrado (application/json).',
  })
  async obtenerJsonLdAlias(
    @IdDeRuta() id: number,
    @Req() req: Request,
  ): Promise<ProductoJsonLd> {
    return this.obtenerJsonLd(id, req);
  }

  @Get(':id/canonico')
  @ApiParam(PARAM_ID)
  @ApiOperation({
    summary: 'Producto en el modelo canónico de integración (Paso 6)',
  })
  @ApiOkResponse({
    description: 'RecursoCanonico',
    schema: {
      example: {
        identificador: '1',
        denominacion: 'Teclado mecanico RGB',
        valorMonetario: { monto: 55, moneda: 'USD' },
        clasificacion: 'electronica',
      },
    },
  })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  async obtenerCanonico(@IdDeRuta() id: number): Promise<RecursoCanonico> {
    return transformarACanonico(await this.productosService.findOne(id));
  }

  @Get(':id')
  @Header('Content-Type', MEDIA_TYPE_HAL)
  @ApiProduces(MEDIA_TYPE_HAL)
  @ApiParam(PARAM_ID)
  @ApiOperation({ summary: 'Obtener un producto por id (HAL)' })
  @ApiOkResponse({
    type: ProductoConEnlacesDto,
    description: 'Producto con _links HAL.',
  })
  @ApiNotFoundResponse({
    description: 'Producto no encontrado (application/json).',
  })
  @ApiBadRequestResponse({
    description: 'El id no es un entero valido o no cabe en integer.',
  })
  async obtener(
    @IdDeRuta() id: number,
    @Req() req: Request,
  ): Promise<ProductoHal> {
    // P2-04 + Semana 12: los enlaces HATEOAS de siempre, ahora en HAL y con más relaciones.
    return productoHal(await this.productosService.findOne(id), baseUrlDe(req));
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Crear un producto nuevo (validado con JSON Schema)',
  })
  @ApiBody({ schema: producto as object })
  // P2-05: tipo de la respuesta y header Location documentados.
  @ApiCreatedResponse({
    type: ProductoDto,
    description: 'Producto creado; header Location con su URI.',
    headers: {
      Location: {
        description: 'URI del producto creado',
        schema: { type: 'string', example: '/api/v1/productos/5' },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'El cuerpo no cumple el contrato JSON Schema.',
  })
  async crear(
    @Body(new JsonSchemaValidationPipe(producto)) body: any,
    @Res({ passthrough: true }) res: Response,
  ) {
    const nuevo = await this.productosService.crear(body);
    res.setHeader('Location', `/${API_PREFIX}/productos/${nuevo.id}`);
    return nuevo;
  }

  @Put(':id')
  @ApiParam(PARAM_ID)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Reemplazar un producto completo' })
  @ApiNoContentResponse({ description: 'Producto reemplazado.' })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({
    description: 'Cuerpo invalido o id fuera de rango.',
  })
  async reemplazar(@IdDeRuta() id: number, @Body() dto: CrearProductoDto) {
    await this.productosService.reemplazar(id, dto);
  }

  @Patch(':id')
  @ApiParam(PARAM_ID)
  @ApiOperation({ summary: 'Actualizar parcialmente el precio de un producto' })
  @ApiOkResponse({
    type: ProductoDto,
    description: 'Producto con el precio guardado.',
  })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({
    description: 'Precio invalido o id fuera de rango.',
  })
  async actualizarPrecio(
    @IdDeRuta() id: number,
    @Body() dto: ActualizarPrecioDto,
  ) {
    return this.productosService.actualizarPrecio(id, dto);
  }

  @Delete(':id')
  @ApiParam(PARAM_ID)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un producto' })
  @ApiNoContentResponse({ description: 'Producto eliminado.' })
  @ApiNotFoundResponse({ description: 'Producto no encontrado.' })
  @ApiBadRequestResponse({
    description: 'El id no es un entero valido o no cabe en integer.',
  })
  async eliminar(@IdDeRuta() id: number) {
    await this.productosService.eliminar(id);
  }
}
